// Test-only preload: every HTTP request is intercepted; never uses sockets.
let id = 0;
const pending = new Map();
globalThis.fetch = (url, options = {}) => new Promise((resolve, reject) => {
  const requestId = ++id;
  pending.set(requestId, { resolve, reject });
  process.send({ kind: 'mock-fetch', id: requestId, url: String(url), options: {
    method: options.method, headers: options.headers, body: options.body,
    redirect: options.redirect,
  } });
});
process.on('message', msg => {
  if (msg.kind !== 'mock-response') return;
  const p = pending.get(msg.id);
  pending.delete(msg.id);
  const { status, body, headers } = msg.reply;
  p?.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers }));
});
process.channel?.unref();
