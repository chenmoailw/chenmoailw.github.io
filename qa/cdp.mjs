// Minimal Chrome DevTools Protocol harness for testing the 医背 2.0 web preview.
// Uses only Node built-ins (http, child_process, global WebSocket in Node 22+).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function findEdge() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('No Chromium browser found');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ root, width = 402, height = 874, dsf = 2 } = {}) {
  const webRoot = path.resolve(root);
  const server = http.createServer((req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(webRoot, p);
      if (!f.startsWith(webRoot) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Service-Worker-Allowed': '/' });
      fs.createReadStream(f).pipe(res);
    } catch (e) { res.writeHead(500); res.end(String(e)); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const base = 'http://127.0.0.1:' + port;
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yibei-v2-qa-'));
  const edge = spawn(findEdge(), [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--hide-scrollbars',
    '--remote-debugging-port=0', '--user-data-dir=' + userDir,
    '--window-size=' + (width + 20) + ',' + (height + 160), 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  edge.stderr.on('data', (d) => { stderr += d.toString(); });
  // The DevTools port is written to DevToolsActivePort in the user data dir.
  let devPort = 0;
  for (let i = 0; i < 120; i++) {
    try {
      const f = path.join(userDir, 'DevToolsActivePort');
      if (fs.existsSync(f)) {
        const first = fs.readFileSync(f, 'utf8').split(/\r?\n/)[0].trim();
        if (/^\d+$/.test(first)) { devPort = Number(first); break; }
      }
    } catch (e) {}
    await sleep(150);
  }
  if (!devPort) throw new Error('Edge did not expose a DevTools port. ' + stderr.slice(-800));
  let pageTarget = null;
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + devPort + '/json/list')).json();
      pageTarget = list.find((t) => t.type === 'page');
      if (pageTarget) break;
    } catch (e) {}
    await sleep(150);
  }
  if (!pageTarget) throw new Error('No page target');
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  let seq = 0;
  const pending = new Map();
  const events = [];
  const consoleLogs = [];
  ws.addEventListener('message', (ev) => {
    let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; }
    if (msg.id) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message + ' ' + (msg.error.data || '')));
      else p.resolve(msg.result);
      return;
    }
    events.push(msg);
    if (msg.method === 'Runtime.consoleAPICalled') {
      consoleLogs.push({ type: msg.params.type, text: msg.params.args.map((a) => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' ') });
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      consoleLogs.push({ type: 'exception', text: (d.exception && d.exception.description) || d.text });
    }
    if (msg.method === 'Log.entryAdded') consoleLogs.push({ type: 'log/' + msg.params.entry.level, text: msg.params.entry.text });
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dsf, mobile: true });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('Eval error: ' + (d.exception && d.exception.description || d.text) + '\nExpr: ' + expression.slice(0, 200));
    }
    return r.result.value;
  };
  const screenshot = async (file) => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  };
  const goto = async (url, waitMs = 1500) => {
    await send('Page.navigate', { url }); await sleep(waitMs);
  };
  const mouse = async (type, x, y, button = 'left', buttons = 1, clickCount = 1) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button, buttons, clickCount });
  };
  const drag = async (points, stepDelay = 12) => {
    await mouse('mousePressed', points[0][0], points[0][1], 'left', 1, 1);
    for (let i = 1; i < points.length; i++) {
      await mouse('mouseMoved', points[i][0], points[i][1], 'left', 1, 0);
      await sleep(stepDelay);
    }
    const last = points[points.length - 1];
    await mouse('mouseReleased', last[0], last[1], 'left', 0, 1);
  };
  const close = async () => {
    try { ws.close(); } catch (e) {}
    try { edge.kill(); } catch (e) {}
    await new Promise((r) => server.close(r));
    try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) {}
  };
  return { base, port, evaluate, screenshot, goto, send, mouse, drag, close, consoleLogs, sleep, events };
}
