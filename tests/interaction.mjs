import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const port = 9333;
const chrome = execFile('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-cache', `--remote-debugging-port=${port}`, '--user-data-dir=/tmp/emberfall-interaction', '--window-size=1280,800', 'http://127.0.0.1:4173/?seed=101']);
chrome.stderr.on('data', () => {});
async function json(path) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { return await new Promise((resolve, reject) => { request({ host: '127.0.0.1', port, path }, response => { let body = ''; response.on('data', chunk => body += chunk); response.on('end', () => resolve(JSON.parse(body))); }).on('error', reject).end(); }); } catch { await sleep(100); }
  }
  throw new Error('Chrome debugging endpoint unavailable');
}
const page = (await json('/json')).find(item => item.type === 'page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map(); let messageId = 0;
socket.onmessage = event => { const message = JSON.parse(event.data); if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); } };
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
await sleep(700);
function call(method, params = {}) { return new Promise((resolve, reject) => { const id = ++messageId; pending.set(id, message => message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result)); socket.send(JSON.stringify({ id, method, params })); }); }
async function evaluate(expression) { const result = await call('Runtime.evaluate', { expression, returnByValue: true }); return result.result?.value; }
async function click(x, y) { const rect = await evaluate('JSON.stringify(document.querySelector("canvas").getBoundingClientRect().toJSON())').then(JSON.parse); const scale = Math.min(rect.width / 1280, rect.height / 800); const sx = (rect.width - 1280 * scale) / 2 + x * scale; const sy = (rect.height - 800 * scale) / 2 + y * scale; await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sx, y: sy, button: 'left', clickCount: 1 }); await sleep(220); }

assert.equal(await evaluate('window.__game.mode'), 'title');
await click(200, 600);
assert.equal(await evaluate('window.__game.mode'), 'battle');
assert.equal(await evaluate('window.__game.state.phase'), 'player');
await click(250, 388);
await sleep(500);
assert.equal(await evaluate('window.__game.state.players.find(u => u.role === "blade").moved'), true);
await call('Browser.close');

const combat = execFile('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-cache', `--remote-debugging-port=${port + 1}`, '--user-data-dir=/tmp/emberfall-interaction-combat', '--window-size=1280,800', 'http://127.0.0.1:4173/?shot=combat&seed=101']);
combat.stderr.on('data', () => {});
const combatPage = (await (async () => { for (let attempt = 0; attempt < 60; attempt++) { try { return await new Promise((resolve, reject) => { request({ host: '127.0.0.1', port: port + 1, path: '/json' }, response => { let body = ''; response.on('data', chunk => body += chunk); response.on('end', () => resolve(JSON.parse(body))); }).on('error', reject).end(); }); } catch { await sleep(100); } } throw new Error('combat endpoint unavailable'); })()).find(item => item.type === 'page');
const combatSocket = new WebSocket(combatPage.webSocketDebuggerUrl); const combatPending = new Map(); let combatId = 0;
combatSocket.onmessage = event => { const message = JSON.parse(event.data); if (message.id && combatPending.has(message.id)) { combatPending.get(message.id)(message); combatPending.delete(message.id); } };
await new Promise((resolve, reject) => { combatSocket.onopen = resolve; combatSocket.onerror = reject; });
await sleep(700);
function combatCall(method, params = {}) { return new Promise((resolve, reject) => { const id = ++combatId; combatPending.set(id, message => message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result)); combatSocket.send(JSON.stringify({ id, method, params })); }); }
async function combatEval(expression) { const result = await combatCall('Runtime.evaluate', { expression, returnByValue: true }); return result.result?.value; }
const before = await combatEval('window.__game.state.enemies.find(u => u.name === "Graveljaw").hp');
const combatRect = await combatEval('JSON.stringify(document.querySelector("canvas").getBoundingClientRect().toJSON())').then(JSON.parse); const combatScale = Math.min(combatRect.width / 1280, combatRect.height / 800); const combatX = (combatRect.width - 1280 * combatScale) / 2 + 250 * combatScale; const combatY = (combatRect.height - 800 * combatScale) / 2 + 388 * combatScale; await combatCall('Input.dispatchMouseEvent', { type: 'mousePressed', x: combatX, y: combatY, button: 'left', clickCount: 1 }); await combatCall('Input.dispatchMouseEvent', { type: 'mouseReleased', x: combatX, y: combatY, button: 'left', clickCount: 1 });
await sleep(1000);
const after = await combatEval('window.__game.state.enemies.find(u => u.name === "Graveljaw").hp');
assert.ok(after < before, `expected attack damage, got ${before} -> ${after}`);
await combatCall('Browser.close');
console.log('interaction tests passed: title start, movement click, staged combat click');
