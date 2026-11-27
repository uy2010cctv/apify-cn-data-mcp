/** Native-fetch Apify transport. Starting a run is billable and never retried. */
export class ApifyError extends Error {}

function positive(value, fallback, max, label) {
  const n = Number(value ?? fallback);
  if (!Number.isFinite(n) || n <= 0 || n > max) throw new ApifyError(`Invalid ${label}; use a positive value up to ${max}.`);
  return n;
}

function endpoint(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new ApifyError('Invalid Apify API endpoint.'); }
  const production = url.origin === 'https://api.apify.com';
  const loopback = ['127.0.0.1', '[::1]'].includes(url.hostname) && ['http:', 'https:'].includes(url.protocol);
  if ((!production && !loopback) || url.username || url.password || url.search || url.hash || url.pathname.replace(/\/$/, '') !== '/v2') {
    throw new ApifyError('Apify endpoint must be https://api.apify.com/v2 or an explicit loopback /v2 mock endpoint.');
  }
  return url.href.replace(/\/$/, '');
}

async function readBounded(response, maxBytes) {
  const declared = Number(response.headers.get('content-length'));
  if (declared > maxBytes) { await response.body?.cancel(); throw new ApifyError('Apify response exceeds the size limit; request fewer results.'); }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new ApifyError('Apify response exceeds the size limit; request fewer results.');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString('utf8');
}

export async function runActor(actorId, input, options = {}) {
  const token = String(options.token ?? process.env.APIFY_TOKEN ?? '').trim();
  if (!token) throw new ApifyError('Set APIFY_TOKEN in your MCP client environment. Create an API token in Apify Console > Settings > API & Integrations, then restart the MCP client.');
  if (!/^[a-zA-Z0-9_-]+~[a-zA-Z0-9_-]+$/.test(actorId)) throw new ApifyError('Invalid Apify Actor identifier.');
  const base = endpoint(options.baseUrl ?? process.env.APIFY_API_BASE_URL ?? 'https://api.apify.com/v2');
  const timeoutMs = positive(options.timeoutMs ?? process.env.APIFY_TIMEOUT_MS, 295000, 300000, 'APIFY_TIMEOUT_MS');
  const maxBytes = positive(options.maxBytes, 8 * 1024 * 1024, 32 * 1024 * 1024, 'max response bytes');
  const limit = positive(options.maxItems ?? process.env.APIFY_MAX_ITEMS, 1000, 10000, 'APIFY_MAX_ITEMS');
  if (!Number.isInteger(limit)) throw new ApifyError('APIFY_MAX_ITEMS must be an integer.');
  const budget = positive(options.maxTotalChargeUsd ?? process.env.APIFY_MAX_TOTAL_CHARGE_USD, 1, 1000, 'APIFY_MAX_TOTAL_CHARGE_USD');
  const url = new URL(`${base}/acts/${actorId}/run-sync-get-dataset-items`);
  url.search = new URLSearchParams({ format: 'json', clean: 'true', limit: String(limit), timeout: '280', maxTotalChargeUsd: String(budget) });
  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input), redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      const guidance = {
        401: 'Check APIFY_TOKEN in your client environment and restart the client.',
        403: 'Check the Apify token permissions and Actor access or rental requirements.',
        402: 'Check your Apify account balance and spending budget in Console.',
        404: 'Check the Actor Store page; the Actor may not yet be published or accessible.',
        408: 'The synchronous run timed out. Check Apify Console Runs before retrying; the run may still exist.',
        429: 'Apify rate or concurrency limit reached. Check Console Runs before starting another run.',
      }[response.status] ?? 'Check Apify Console Runs and the Actor log before retrying; a run may already have started.';
      throw new ApifyError(`Apify HTTP ${response.status}. ${guidance} No automatic retry was made.`);
    }
    const text = await readBounded(response, maxBytes);
    let items;
    try { items = JSON.parse(text); } catch { throw new ApifyError('Apify returned empty or invalid JSON. Check Console Runs and the Actor log before retrying.'); }
    if (!Array.isArray(items) || items.some(x => !x || typeof x !== 'object' || Array.isArray(x))) throw new ApifyError('Apify returned an unexpected dataset format; expected an array of records. Check the Actor log.');
    return { actorId, count: items.length, items, resultLimit: limit, possiblyTruncated: items.length >= limit };
  } catch (error) {
    if (error instanceof ApifyError) throw error;
    if (['TimeoutError', 'AbortError'].includes(error?.name)) throw new ApifyError('Apify request timed out. Check Console Runs before retrying; this may already have started a billable run. No automatic retry was made.');
    throw new ApifyError('Apify network request failed or a redirect was blocked. Check connectivity and Console Runs before retrying; a run may already have started.');
  }
}
