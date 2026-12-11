import { DEFAULT_PURCHASE_BUDGET, DEMOS, retryActivityReport, runDemo } from './demos.js';

const catalog = document.querySelector('#catalog');
const panel = document.querySelector('#demoPanel');
const welcome = document.querySelector('#welcome');
const search = document.querySelector('#search');
const providerStatus = document.querySelector('#providerStatus');
const stats = document.querySelector('#stats');
const params = new URLSearchParams(location.search);
let selectedId = params.get('id') || '';
const runs = new Map();
let purchaseBudget = String(DEFAULT_PURCHASE_BUDGET);
let previewFrame;

const groupNames = {
  A: 'A · 世界模拟基础',
  B: 'B · 世界工具系统',
  C: 'C · NPC 智能体',
  D: 'D · 多智能体社会',
  E: 'E · 游戏表现映射'
};
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const pretty = value => JSON.stringify(value, null, 2);
const modelDemos = new Set(['C03', 'C04', 'C05', 'D02', 'D03']);

async function checkProvider() {
  try {
    const response = await fetch('/api/status');
    if (!response.ok) throw new Error('local-server-not-running');
    const status = await response.json();
    providerStatus.textContent = status.configured
      ? '模型服务已配置 · ' + (status.model || '默认模型')
      : '功能 Demo 可运行 · LLM 尚未配置';
    providerStatus.className = 'provider-status ' + (status.configured ? 'ok' : 'warn');
    return status.configured;
  } catch {
    providerStatus.textContent = '静态页面模式 · 真实模型实验需启动 server.mjs';
    providerStatus.className = 'provider-status warn';
    return false;
  }
}

async function callModel(body) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); } catch { data = null; }
  if (!response.ok || !data) {
    const detail = typeof data?.error === 'string' ? data.error : data?.error?.message;
    const error = new Error(detail || (response.ok ? '模型响应不是 JSON' : '模型请求失败 · HTTP ' + response.status));
    error.code = data?.code;
    error.httpStatus = response.status;
    throw error;
  }
  return data;
}

function renderCatalog(filter = '') {
  const query = filter.trim().toLowerCase();
  catalog.innerHTML = '';
  for (const group of ['A', 'B', 'C', 'D', 'E']) {
    const items = DEMOS.filter(item => item.group === group &&
      (!query || (item.id + item.title + item.description).toLowerCase().includes(query)));
    if (!items.length) continue;
    const section = document.createElement('section');
    section.className = 'catalog-group';
    const heading = document.createElement('div');
    heading.className = 'group-title';
    heading.textContent = groupNames[group];
    section.append(heading);
    for (const item of items) {
      const link = document.createElement('button');
      link.className = 'catalog-link' + (selectedId === item.id ? ' active' : '');
      link.innerHTML = '<span class="catalog-code">' + item.id + '</span><span class="catalog-name">' + escapeHtml(item.title) + '</span>';
      link.addEventListener('click', () => selectDemo(item.id));
      section.append(link);
    }
    catalog.append(section);
  }
}

function selectDemo(id) {
  selectedId = id;
  const url = new URL(location.href);
  url.searchParams.set('id', id);
  history.replaceState(null, '', url);
  renderCatalog(search.value);
  renderDemoHeader();
}

function renderDemoHeader() {
  cancelAnimationFrame(previewFrame);
  const demo = DEMOS.find(item => item.id === selectedId);
  if (!demo) {
    welcome.hidden = false;
    panel.hidden = true;
    return;
  }
  welcome.hidden = true;
  panel.hidden = false;
  panel.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'demo-head';
  head.innerHTML =
    '<div><div class="demo-code">' + demo.id + ' · ' + groupNames[demo.group] +
    '</div><h2>' + escapeHtml(demo.title) + '</h2><p>' + escapeHtml(demo.description) +
    '</p></div><div class="demo-actions"><span class="status" id="runStatus">待运行</span>' +
    '<button class="primary" id="runDemo">运行实验</button><button id="copyResult">复制结果</button></div>';
  panel.append(head);

  const grid = document.createElement('div');
  grid.className = 'demo-grid';
  grid.innerHTML =
    '<section class="card"><h3>实验目标与运行说明</h3><div id="demoInstructions" class="controls"></div>' +
    '<p class="note">C03–C05、D02–D03 需要真实模型服务。其他实验不依赖 LLM。运行结果不会写入正式游戏存档。</p>' +
    '<div class="canvas-wrap hidden" id="visualWrap"><canvas id="visualCanvas" width="700" height="260"></canvas></div></section>' +
    '<section class="card"><h3>执行结果</h3><div id="result" class="result">尚未运行。点击「运行实验」开始。</div>' +
    '<h3 style="margin-top:16px">世界事件</h3><div id="events" class="event-list"><div class="event">暂无事件</div></div></section>';
  panel.append(grid);
  document.querySelector('#demoInstructions').innerHTML =
    '<div class="control-row"><span class="status">独立 Demo</span><span class="status">不接入正式游戏</span>' +
    '<span class="status">' + (modelDemos.has(demo.id) ? '需要 LLM' : '本地确定性运行') + '</span></div>' +
    '<p>' + escapeHtml(demo.description) + '</p>' +
    '<p class="note">验收时重点观察：输入是否正确、状态是否真实改变、事件是否可追踪、失败是否有明确原因。</p>';
  if (demo.id === 'D03') {
    const controls = document.querySelector('#demoInstructions');
    controls.insertAdjacentHTML('beforeend',
      '<label for="purchaseBudget">两条鱼的采购总预算（金币）</label>' +
      '<input id="purchaseBudget" type="number" min="0" max="100" step="1" required>');
    const budget = document.querySelector('#purchaseBudget');
    budget.value = purchaseBudget;
    budget.addEventListener('input', () => { purchaseBudget = budget.value; });
  }
  document.querySelector('#runDemo').addEventListener('click', executeSelectedDemo);
  document.querySelector('#copyResult').addEventListener('click', () => {
    const completed = runs.get(demo.id)?.result;
    if (completed) navigator.clipboard?.writeText(pretty(completed)).catch(error => {
      if (selectedId === demo.id) document.querySelector('#runStatus').textContent = '复制失败 · ' + error.message;
    });
  });
  renderRun(demo.id);
}

function drawVisual(canvas, visual, progress = 1) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#101c27';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#294050';
  ctx.lineWidth = 1;
  for (let x = 30; x < width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, height - 20); ctx.stroke();
  }
  for (let y = 20; y < height; y += 40) {
    ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(width - 20, y); ctx.stroke();
  }
  ctx.fillStyle = '#a8bac8';
  ctx.font = '12px sans-serif';
  ctx.fillText(visual.label || '世界行为表现预览', 24, 22);

  if (visual.type === 'movement') {
    const { nodes } = visual;
    ctx.strokeStyle = '#42685f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (const node of nodes.slice(1)) ctx.lineTo(node.x, node.y);
    ctx.stroke();
    const scaled = progress * (nodes.length - 1);
    const segment = Math.min(Math.floor(scaled), nodes.length - 2);
    const from = nodes[segment];
    const to = nodes[segment + 1];
    const interpolation = scaled - segment;
    const x = from.x + (to.x - from.x) * interpolation;
    const y = from.y + (to.y - from.y) * interpolation;
    ctx.fillStyle = visual.actors[0].color;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7eef5';
    ctx.fillText(visual.actors[0].name, x + 14, y - 12);
    ctx.fillText(progress === 1 ? '到达 ' + to.location : from.location + ' → ' + to.location, 24, height - 18);
    return;
  }
  if (visual.type === 'world-state') {
    (visual.bars || []).forEach((bar, index) => {
      const y = 65 + index * 62;
      ctx.fillStyle = '#253847'; ctx.fillRect(160, y, 420, 18);
      ctx.fillStyle = '#70c6b0'; ctx.fillRect(160, y, 420 * (bar.max > 0 ? Math.min(1, Math.max(0, bar.value / bar.max)) : 0), 18);
      ctx.fillStyle = '#e7eef5'; ctx.fillText(bar.label + '：' + bar.value + '/' + bar.max, 160, y - 8);
    });
    return;
  }
  (visual.actors || []).forEach((actor, index) => {
    const x = actor.x || 110 + index * 190;
    const y = actor.y || 130;
    ctx.fillStyle = actor.color || '#70c6b0';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e7eef5'; ctx.fillText(actor.name, x - 25, y + 30);
    if (actor.facing) ctx.fillText(actor.facing === 'left' ? '←' : '→', x + (actor.facing === 'left' ? -25 : 16), y + 4);
    if (actor.bubble) {
      ctx.fillStyle = '#eaf2f7'; ctx.fillRect(x - 52, y - 58, 120, 32);
      ctx.fillStyle = '#17232e'; ctx.fillText(actor.bubble.slice(0, 13), x - 46, y - 38);
    }
  });
  if (visual.action) {
    ctx.fillStyle = '#e5bc72'; ctx.fillText('Action: ' + visual.action, 24, height - 18);
  }
}

function playPreview(canvas, visual) {
  cancelAnimationFrame(previewFrame);
  if (visual.type !== 'movement' && visual.type !== 'timeline') {
    drawVisual(canvas, visual);
    return;
  }
  const startedAt = performance.now();
  if (visual.type === 'movement') {
    drawVisual(canvas, visual, 0);
    const update = now => {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / 1350));
      drawVisual(canvas, visual, progress);
      if (progress < 1) previewFrame = requestAnimationFrame(update);
    };
    previewFrame = requestAnimationFrame(update);
    return;
  }
  let stageIndex = 0;
  let nextAt = startedAt + visual.stages[0].duration;
  drawVisual(canvas, visual.stages[0]);
  const update = now => {
    if (now >= nextAt) {
      do {
        stageIndex += 1;
        nextAt += visual.stages[stageIndex].duration ?? Infinity;
      } while (now >= nextAt);
      drawVisual(canvas, visual.stages[stageIndex]);
    }
    if (stageIndex < visual.stages.length - 1) previewFrame = requestAnimationFrame(update);
  };
  previewFrame = requestAnimationFrame(update);
}

function renderRun(id) {
  if (selectedId !== id) return;
  const entry = runs.get(id);
  const status = document.querySelector('#runStatus');
  const output = document.querySelector('#result');
  const eventList = document.querySelector('#events');
  const visualWrap = document.querySelector('#visualWrap');
  const completed = entry?.result;
  const runButton = document.querySelector('#runDemo');
  runButton.disabled = Boolean(entry?.pending);
  runButton.textContent = completed?.status === 'partial' ? '重试模型汇报' : '运行实验';
  document.querySelector('#copyResult').disabled = !completed;
  const budget = document.querySelector('#purchaseBudget');
  if (budget) budget.disabled = Boolean(entry?.pending);
  cancelAnimationFrame(previewFrame);
  visualWrap.classList.toggle('hidden', !completed?.visual);
  if (!entry) return;
  if (!completed) {
    status.textContent = '运行中';
    status.className = 'status warn';
    output.textContent = '正在执行…';
    eventList.innerHTML = '';
    return;
  }
  output.textContent = pretty(completed);
  const labels = {
    'needs-model': ['等待模型配置', 'warn'],
    partial: [entry.pending ? '正在重试模型汇报' : '行动已执行 · 汇报待重试', 'warn'],
    error: ['运行失败', 'error'],
    ok: ['已完成', 'ok']
  };
  const [label, tone] = labels[completed.status] ?? labels.error;
  status.textContent = label;
  status.className = 'status ' + tone;
  const events = completed.events ?? [];
  eventList.innerHTML = events.length
    ? events.map(event => '<div class="event"><strong>' + escapeHtml(event.type) + '</strong> · Day ' +
      event.day + ' · ' + escapeHtml(JSON.stringify(event.payload)) + '</div>').join('')
    : '<div class="event">该实验没有产生世界事件。</div>';
  if (completed.visual) playPreview(document.querySelector('#visualCanvas'), completed.visual);
}

async function executeSelectedDemo() {
  const id = selectedId;
  const previous = runs.get(id);
  if (previous?.pending) return;
  const retry = id === 'C04' && previous?.result?.status === 'partial';
  const budgetInput = document.querySelector('#purchaseBudget');
  if (budgetInput && !budgetInput.reportValidity()) return;
  const budget = budgetInput?.valueAsNumber;
  runs.set(id, { pending: true, result: retry ? previous.result : undefined });
  renderRun(id);
  const storage = {
    getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: key => localStorage.removeItem(key)
  };
  let result;
  try {
    const provider = modelDemos.has(id) && await checkProvider() ? callModel : undefined;
    result = retry ? await retryActivityReport(previous.result, provider) : await runDemo(id, {
      callModel: provider, storage, purchaseBudget: budget
    });
  } catch (error) {
    result = { status: 'error', message: error.message };
  }
  runs.set(id, { result });
  renderRun(id);
}

search.addEventListener('input', () => renderCatalog(search.value));
stats.innerHTML =
  '<div class="stat"><strong>31</strong> 个独立实验</div>' +
  '<div class="stat"><strong>5</strong> 个技术方向</div>' +
  '<div class="stat"><strong>0</strong> 个正式游戏文件被修改</div>';
renderCatalog();
if (selectedId) renderDemoHeader();
checkProvider();
