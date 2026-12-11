import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT || 4177);
const HOST = '127.0.0.1';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new Error('request-body-too-large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function sendJson(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://' + HOST + ':' + PORT);
  if (request.method === 'GET' && url.pathname === '/api/status') {
    return sendJson(response, 200, {
      configured: Boolean(process.env.OPENAI_API_KEY),
      model: process.env.OPENAI_MODEL || '',
      baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
    });
  }
  if (request.method === 'POST' && url.pathname === '/api/chat') {
    if (!process.env.OPENAI_API_KEY) {
      return sendJson(response, 503, {
        code: 'provider-not-configured',
        error: 'OPENAI_API_KEY is not configured on the local server.'
      });
    }
    try {
      const body = await readBody(request);
      const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
      if (!body || typeof body !== 'object' || !Array.isArray(body.messages)) {
        return sendJson(response, 400, { error: 'messages must be an array' });
      }
      const model = body.model || process.env.OPENAI_MODEL;
      if (!model) return sendJson(response, 400, { error: 'Set OPENAI_MODEL or provide a model.' });
      const upstream = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + process.env.OPENAI_API_KEY },
        body: JSON.stringify({ ...body, model }),
        signal: AbortSignal.timeout(120000)
      });
      const raw = await upstream.text();
      response.writeHead(upstream.status, {
        'content-type': upstream.headers.get('content-type') || 'application/json',
        'cache-control': 'no-store'
      });
      return response.end(raw);
    } catch (error) {
      if (error instanceof SyntaxError) return sendJson(response, 400, { error: 'invalid JSON request' });
      if (error.name === 'TimeoutError') return sendJson(response, 504, { error: 'model request timed out' });
      return sendJson(response, 502, { error: error.message });
    }
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return sendJson(response, 405, { error: 'method-not-allowed' });
  let requested;
  try {
    requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  } catch {
    return sendJson(response, 400, { error: 'invalid request path' });
  }
  const filePath = resolve(ROOT, '.' + requested);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) return sendJson(response, 403, { error: 'forbidden' });
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return sendJson(response, 404, { error: 'not-found' });
    const content = await readFile(filePath);
    response.writeHead(200, { 'content-type': MIME[extname(filePath)] || 'application/octet-stream', 'cache-control': 'no-store' });
    return response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    return sendJson(response, 404, { error: 'not-found' });
  }
});
server.listen(PORT, HOST, () => {
  process.stdout.write('Functional lab: http://' + HOST + ':' + PORT + '\n');
  process.stdout.write('LLM proxy: ' + (process.env.OPENAI_API_KEY ? 'configured' : 'not configured') + '\n');
});
