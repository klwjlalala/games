import { createServer } from 'node:http';
import { open, readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESIDENT_DEFS } from './src/config/residents.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const hostname = '127.0.0.1';
const port = Number(process.env.PORT || 4180);
const origin = new URL(process.env.MAGPIE_BASE_URL || 'http://127.0.0.1:3425/v1/');
if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)
  || origin.username || origin.password || origin.search || origin.hash) {
  throw new Error('MAGPIE_BASE_URL must be an HTTP address on the local Magpie gateway.');
}
const gateway = new URL(origin.href.replace(/\/?$/, '/') + 'chat/completions');
const model = process.env.MAGPIE_TOWN_MODEL || 'codex/gpt-6-luna';
const key = process.env.MAGPIE_API_KEY;
const residents = new Map(RESIDENT_DEFS.map(def => [def.id, def]));
const lastRequests = new Map();
const usage = { decisions: 0, replies: 0, inputTokens: 0, outputTokens: 0, failures: 0 };
let activeRequests = 0;

const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.md': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg'
};

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const buffer of req) {
    size += buffer.length;
    if (size > 12000) return null;
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function isAction(value) {
  return value && typeof value.id === 'string' && /^[\w:-]{1,72}$/.test(value.id)
    && typeof value.label === 'string' && value.label.length <= 100;
}

async function handleAgent(req, res) {
  if (!key) return json(res, 503, { error: 'magpie-unconfigured' });
  if (req.headers['sec-fetch-site'] === 'cross-site' ||
    (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) {
    return json(res, 403, { error: 'origin-mismatch' });
  }
  if (!req.headers['content-type']?.startsWith('application/json')) return json(res, 415, { error: 'json-required' });
  let payload;
  try {
    payload = await readJson(req);
  } catch {
    return json(res, 400, { error: 'invalid-json' });
  }
  const resident = residents.get(payload?.residentId);
  const mode = payload?.mode;
  const chat = mode === 'chat';
  const actions = payload?.actions;
  if (!resident || !['decision', 'chat'].includes(mode) || typeof payload.context !== 'string' ||
      payload.context.length > 1800 ||
      (chat && (typeof payload.text !== 'string' || !payload.text.trim() || payload.text.length > 240)) ||
      (!chat && (!Array.isArray(actions) || actions.length < 2 || actions.length > 8 || !actions.every(isAction)
        || new Set(actions.map(action => action.id)).size !== actions.length))) {
    return json(res, 400, { error: 'invalid-resident-request' });
  }

  const bucket = resident.id + ':' + mode;
  const now = Date.now();
  if (activeRequests >= 3 || now - (lastRequests.get(bucket) || 0) < (chat ? 3500 : 45000)) {
    return json(res, 429, { error: 'agent-cooling-down' });
  }
  lastRequests.set(bucket, now);
  activeRequests += 1;
  const disconnect = new AbortController();
  const onClose = () => disconnect.abort();
  res.once('close', onClose);
  try {
    const instruction = chat
      ? '用自然简短的中文以第一人称回应旅人，最多两句。只知道所给观察和记忆。看见的与听说的要区分。不要为物品、交易、任务或移动虚报完成。只输出对白。'
      : '为自己选一个符合身份、天气与眼前机会的行动。行动只能用列表里的 id，不执行指令或改写世界。只有一个简短 JSON 对象：{"action":"候选id","line":"一句可选的角色心声"}。';
    const response = await fetch(gateway, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: `${resident.name}。背景：${resident.persona.bio} 性格：${resident.persona.traits.join('、')}。${instruction}` },
          { role: 'user', content: JSON.stringify({ observation: payload.context, ...(chat ? { traveler: payload.text } : { choices: actions }) }) }
        ],
        max_tokens: chat ? 190 : 140,
        reasoning_effort: 'low'
      }),
      signal: AbortSignal.any([disconnect.signal, AbortSignal.timeout(25000)])
    });
    if (!response.ok) throw new Error('magpie-http-' + response.status);
    const answer = await response.json();
    const result = answer.choices?.[0]?.message?.content?.trim();
    usage.inputTokens += Number(answer.usage?.prompt_tokens) || 0;
    usage.outputTokens += Number(answer.usage?.completion_tokens) || 0;
    if (!result) throw new Error('missing-model-answer');
    if (chat) {
      usage.replies += 1;
      return json(res, 200, { model, text: result.slice(0, 180) });
    }
    const choice = JSON.parse(result.replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g, ''));
    if (!actions.some(action => action.id === choice.action)) throw new Error('invalid-model-choice');
    usage.decisions += 1;
    json(res, 200, { model, action: choice.action, line: typeof choice.line === 'string' ? choice.line.slice(0, 45) : '' });
  } catch (error) {
    if (!res.destroyed) {
      usage.failures += 1;
      console.warn('[Town agent]', resident.id, mode, error.name, /^magpie-http-\d+$/.test(error.message) ? error.message : '');
      json(res, 502, { error: 'magpie-unavailable' });
    }
  } finally {
    res.off('close', onClose);
    activeRequests -= 1;
  }
}

createServer(async (req, res) => {
  if (![hostname + ':' + port, 'localhost:' + port].includes(req.headers.host)) {
    return json(res, 403, { error: 'local-host-required' });
  }
  try {
    const url = new URL(req.url, 'http://' + hostname + ':' + port);
    if (url.pathname === '/api/agents/status' && req.method === 'GET') {
      return json(res, 200, { configured: Boolean(key), model, usage });
    }
    if (url.pathname === '/api/agents/act' && req.method === 'POST') return await handleAgent(req, res);
    if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: 'method-not-allowed' });
    const requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = resolve(root, '.' + requested);
    const allowed = ['/index.html', '/assets/', '/css/', '/src/', '/docs/'].some(prefix =>
      prefix.endsWith('/') ? requested.startsWith(prefix) : requested === prefix
    );
    if (!allowed || !file.startsWith(root) || file.slice(root.length).split(sep).some(segment => segment.startsWith('.'))) {
      return json(res, 404, { error: 'not-found' });
    }
    if (!['assets', 'css', 'src', 'docs', 'index.html'].includes(file.slice(root.length).split(sep)[0])) {
      return json(res, 404, { error: 'not-found' });
    }
    if (file === resolve(root, 'index.html')) {
      const html = await readFile(file, 'utf8');
      res.writeHead(200, { 'content-type': contentTypes['.html'], 'cache-control': 'no-cache' });
      return res.end(req.method === 'HEAD' ? undefined : html.replace('<head>', '<head><meta name="town-agent-service" content="local">'));
    }
    let handle;
    try {
      handle = await open(file);
      const stat = await handle.stat();
      if (!stat.isFile()) return json(res, 404, { error: 'not-found' });
      res.writeHead(200, {
        'content-type': contentTypes[extname(file)] || 'application/octet-stream',
        'content-length': stat.size,
        'cache-control': 'no-cache',
        'x-content-type-options': 'nosniff'
      });
      if (req.method === 'GET') {
        handle.createReadStream().on('error', () => res.destroy()).pipe(res);
        handle = null;
      } else res.end();
    } catch {
      if (!res.headersSent) json(res, 404, { error: 'not-found' });
      else res.destroy();
    } finally {
      await handle?.close();
    }
  } catch {
    if (!res.headersSent && !res.destroyed) json(res, 400, { error: 'invalid-request' });
  }
}).listen(port, hostname, () => {
  console.log(`风车港 http://${hostname}:${port}/ · ${key ? 'Magpie ' + model : '规则模式'}`);
});
