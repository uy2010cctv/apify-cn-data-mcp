import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const serverPath = fileURLToPath(new URL('../src/server.mjs', import.meta.url));
const seen = [];
let reply = { status: 200, body: [{ status: 'ok', title: '离线 fixture' }] };

function client(env = {}) {
  const proc = spawn(process.execPath, ['--import', fileURLToPath(new URL('./mock_fetch.mjs', import.meta.url)), serverPath], {
    env: { ...process.env, APIFY_TOKEN: 'offline-apify-secret', JUSTONEAPI_TOKEN: 'offline-byok-secret',
      APIFY_API_BASE_URL: 'https://api.apify.com/v2', APIFY_MAX_TOTAL_CHARGE_USD: '1', APIFY_MAX_ITEMS: '1000', APIFY_TIMEOUT_MS: '1000', ...env },
    stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
  });
  proc.on('message', msg => {
    if (msg.kind !== 'mock-fetch') return;
    const url = new URL(msg.url);
    seen.push({ url: url.pathname + url.search, method: msg.options.method, auth: msg.options.headers.Authorization, body: JSON.parse(msg.options.body) });
    proc.send({ kind: 'mock-response', id: msg.id, reply });
  });
  const pending = new Map();
  const lines = [];
  let stderr = '';
  let nextId = 1;
  proc.stderr.on('data', d => { stderr += d; });
  createInterface({ input: proc.stdout }).on('line', line => {
    const msg = JSON.parse(line); // Any stdout pollution fails the test.
    lines.push(msg);
    pending.get(msg.id)?.(msg);
  });
  const request = (method, params = {}, raw) => {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`No reply for ${method}; stderr=${stderr}`)), 5000);
      pending.set(id, result => { clearTimeout(timer); pending.delete(id); resolve(result); });
      proc.stdin.write((raw ?? JSON.stringify({ jsonrpc: '2.0', id, method, params })) + '\n');
    });
  };
  return { proc, lines, request, notify(method, params = {}) {
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  }, async init(version = '2025-11-25') {
    const r = await request('initialize', { protocolVersion: version, capabilities: {}, clientInfo: { name: 'offline-test', version: '1' } });
    assert.equal(r.result.protocolVersion, version);
    this.notify('notifications/initialized');
    return r;
  }, async close() {
    const ended = once(proc, 'exit');
    proc.stdin.end();
    const [code] = await ended;
    assert.equal(code, 0, stderr);
    assert.ok(!stderr.includes('offline-apify-secret'));
    assert.ok(!stderr.includes('offline-byok-secret'));
  } };
}

test('MCP stdio protocol and socket-free mock HTTP acceptance', async t => {
  const c = client();
  t.after(() => { if (!c.proc.killed) c.proc.kill(); });
  const catalog = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../src/tools.json', import.meta.url), 'utf8'));
  // Independent expectation, checked against actors_manifest.json during audit.
  assert.deepEqual(catalog.map(x => [x.name, x.actorId]), [
    ['douyin_video_extract', 'flowery_bluebird_jay~douyin-nocookie-content-extractor'],
    ['douyin_ai_subtitles', 'flowery_bluebird_jay~douyin-ai-transcript-subtitles'],
    ['bilibili_video_danmaku', 'flowery_bluebird_jay~bilibili-all-in-one-scraper'],
    ['weibo_trends_posts', 'flowery_bluebird_jay~weibo-trends-posts-scraper'],
    ['cn_1688_wholesale_search', 'flowery_bluebird_jay~cn-1688-wholesale-supplier-scraper'],
    ['cn_taobao_product_search', 'flowery_bluebird_jay~cn-taobao-tmall-product-scraper'],
    ['cn_xiaohongshu_search', 'flowery_bluebird_jay~cn-xiaohongshu-rednote-scraper'],
    ['cn_douyin_search_comments', 'flowery_bluebird_jay~cn-douyin-search-comments-scraper'],
  ]);
  await t.test('gates calls before initialization', async () => {
    assert.equal((await c.request('tools/list')).error.code, -32002);
    assert.deepEqual((await c.request('ping')).result, {});
  });
  await t.test('initializes capabilities and lists exactly eight real slugs', async () => {
    const init = await c.init();
    assert.deepEqual(init.result.capabilities, { tools: { listChanged: false } });
    const result = (await c.request('tools/list')).result;
    assert.equal(result.tools.length, 8);
    assert.equal(new Set(result.tools.map(x => x.name)).size, 8);
    for (const tool of result.tools) {
      assert.equal(tool.inputSchema.type, 'object');
      assert.equal(tool.annotations.idempotentHint, false);
      assert.equal(tool.annotations.readOnlyHint, false);
    }
  });
  await t.test('all eight tools make authenticated POSTs and return both content forms', async () => {
    for (const tool of catalog) {
      reply = { status: 200, body: [{ status: 'ok', title: '离线 fixture' }] };
      const r = await c.request('tools/call', { name: tool.name, arguments: tool.exampleInput });
      assert.equal(r.result.isError, false, JSON.stringify(r));
      assert.equal(r.result.structuredContent.items[0].title, '离线 fixture');
      assert.deepEqual(JSON.parse(r.result.content[0].text), r.result.structuredContent);
      const req = seen.at(-1);
      assert.equal(req.method, 'POST');
      assert.equal(req.auth, 'Bearer offline-apify-secret');
      assert.ok(req.url.startsWith(`/v2/acts/${tool.actorId}/run-sync-get-dataset-items?`), req.url);
      assert.ok(!req.url.includes('secret'));
      assert.ok(req.url.includes('maxTotalChargeUsd=1'));
      assert.equal(req.body.justOneApiToken, tool.byok ? 'offline-byok-secret' : undefined);
    }
  });
  await t.test('per-call BYOK takes precedence without leaking to output', async () => {
    const r = await c.request('tools/call', { name: 'cn_taobao_product_search', arguments: { keywords: ['键盘'], justOneApiToken: 'custom-secret' } });
    assert.equal(r.result.isError, false);
    assert.equal(seen.at(-1).body.justOneApiToken, 'custom-secret');
    assert.ok(!JSON.stringify(r).includes('custom-secret'));
  });
  await t.test('quoted and backslash secrets are redacted recursively from returned data', async () => {
    const secret = 'SID="review-secret"\\cookie';
    reply = { status: 200, body: [{ status: 'ok', nested: [secret, { value: `echo: ${secret}` }] }] };
    const r = await c.request('tools/call', { name: 'weibo_trends_posts', arguments: { cookieString: secret } });
    assert.equal(r.result.structuredContent.items[0].nested[0], '[REDACTED]');
    assert.ok(!r.result.content[0].text.includes('review-secret'));
  });
  await t.test('invalid names, arguments, enums, booleans, numeric bounds do not start runs', async () => {
    const n = seen.length;
    for (const params of [
      { name: 'nope', arguments: {} }, { name: 'douyin_ai_subtitles', arguments: [] },
      { name: 'weibo_trends_posts', arguments: { mode: 'invalid' } },
      { name: 'weibo_trends_posts', arguments: { maxItems: 0 } },
      { name: 'douyin_ai_subtitles', arguments: { includeSrt: 'false' } },
      { name: 'douyin_video_extract', arguments: { inputs: [4] } },
      { name: 'douyin_video_extract', arguments: { surprise: true } },
    ]) assert.equal((await c.request('tools/call', params)).error.code, -32602);
    assert.equal(seen.length, n);
  });
  for (const status of [401, 402, 403, 404, 429, 500, 503, 408]) {
    await t.test(`HTTP ${status} is actionable and never repeats a billable POST`, async () => {
      reply = { status, body: { error: { message: 'offline-apify-secret offline-byok-secret' } } };
      const n = seen.length;
      const r = await c.request('tools/call', { name: 'weibo_trends_posts' });
      assert.equal(r.result.isError, true);
      assert.equal(seen.length, n + 1);
      assert.ok(!JSON.stringify(r).includes('offline-apify-secret'));
      assert.match(r.result.content[0].text, /Apify|run|token|budget|limit/i);
    });
  }
  await t.test('empty, malformed and wrong-shaped responses', async () => {
    for (const body of ['', '<html>oops</html>', { data: [] }]) {
      reply = { status: 200, body };
      assert.equal((await c.request('tools/call', { name: 'weibo_trends_posts' })).result.isError, true);
    }
    reply = { status: 200, body: [] };
    const r = await c.request('tools/call', { name: 'weibo_trends_posts' });
    assert.equal(r.result.isError, false);
    assert.deepEqual(r.result.structuredContent.items, []);
  });
  await t.test('redirects are rejected without forwarding credentials', async () => {
    reply = { status: 302, body: {}, headers: { Location: '/not-the-actor' } };
    const n = seen.length;
    assert.equal((await c.request('tools/call', { name: 'weibo_trends_posts' })).result.isError, true);
    assert.equal(seen.length, n + 1);
  });
  await t.test('dataset error records surface as tool errors', async () => {
    reply = { status: 200, body: [{ status: 'error', error: 'balance insufficient' }] };
    assert.equal((await c.request('tools/call', { name: 'weibo_trends_posts' })).result.isError, true);
  });
  await t.test('notifications never trigger billable calls or replies', async () => {
    const n = seen.length;
    const l = c.lines.length;
    c.notify('tools/call', { name: 'weibo_trends_posts' });
    c.notify('some/extension');
    await c.request('ping'); // Same pipe ordering is a barrier.
    assert.equal(seen.length, n);
    assert.equal(c.lines.length, l + 1);
  });
  await t.test('parse error, invalid request and unknown method use JSON-RPC errors', async () => {
    assert.equal((await c.request('x')).error.code, -32601);
    const p = once(c.proc.stdout, 'data');
    c.proc.stdin.write('{bad json\n');
    assert.match(String((await p)[0]), /-32700/);
    const p2 = once(c.proc.stdout, 'data');
    c.proc.stdin.write('[]\n');
    assert.match(String((await p2)[0]), /-32600/);
  });
  await t.test('oversized messages recover and unknown protocol versions negotiate a supported version', async () => {
    const got = once(c.proc.stdout, 'data');
    c.proc.stdin.write('x'.repeat(1024 * 1024 + 1) + '\n');
    assert.match(String((await got)[0]), /-32600/);
    assert.deepEqual((await c.request('ping')).result, {});
    const other = client();
    const result = await other.request('initialize', { protocolVersion: '2099-01-01', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    assert.equal(result.result.protocolVersion, '2025-11-25');
    await other.close();
  });
  await c.close();
  for (const version of ['2024-11-05', '2025-03-26', '2025-06-18']) {
    await t.test(`negotiates ${version}`, async () => {
      const legacy = client(); await legacy.init(version); await legacy.close();
    });
  }
  await t.test('missing APIFY_TOKEN fails before any HTTP request', async () => {
    const noToken = client({ APIFY_TOKEN: '' }); await noToken.init();
    const n = seen.length;
    const r = await noToken.request('tools/call', { name: 'weibo_trends_posts' });
    assert.equal(r.result.isError, true); assert.match(r.result.content[0].text, /APIFY_TOKEN/);
    assert.equal(seen.length, n); await noToken.close();
  });
  await t.test('managed China tools work with APIFY_TOKEN alone when JUSTONEAPI_TOKEN is unset', async () => {
    reply = { status: 200, body: [{ status: 'ok', title: 'managed fixture' }] };
    const managed = client({ JUSTONEAPI_TOKEN: '' }); await managed.init();
    const n = seen.length;
    const r = await managed.request('tools/call', { name: 'cn_1688_wholesale_search', arguments: { keywords: ['手机壳'], maxResults: 1 } });
    assert.equal(r.result.isError, false, JSON.stringify(r));
    assert.equal(seen.length, n + 1);
    assert.equal(seen.at(-1).body.justOneApiToken, undefined);
    await managed.close();
  });
});

test('HTTP transport bounds, timeout and endpoint restrictions', async () => {
  const { runActor } = await import('../src/apify_client.mjs');
  const tool = { actorId: 'flowery_bluebird_jay~weibo-trends-posts-scraper' };
  await assert.rejects(runActor(tool.actorId, {}, { token: 'x', baseUrl: 'http://evil.example/v2' }), /endpoint|HTTPS|loopback/);
  let attempts = 0;
  await assert.rejects(runActor(tool.actorId, {}, { token: 'x', fetchImpl: async () => { attempts++; throw new DOMException('timeout', 'TimeoutError'); } }), /timeout|timed out/i);
  assert.equal(attempts, 1);
  await assert.rejects(runActor(tool.actorId, {}, { token: 'x', maxBytes: 4, fetchImpl: async () => new Response('[12345]') }), /size|large|limit/i);
  await assert.rejects(runActor(tool.actorId, {}, { token: 'x', maxItems: 1.5 }), /integer/);
  await assert.rejects(runActor(tool.actorId, {}, { token: 'x', maxTotalChargeUsd: -1 }), /positive/);
  await assert.rejects(runActor(tool.actorId, {}, { token: 'x', maxBytes: 4, fetchImpl: async () => new Response('[]', { headers: { 'Content-Length': '100' } }) }), /size|large|limit/i);
});
