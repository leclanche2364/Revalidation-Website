import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { destination } from '../api/go.mjs';
const script = readFileSync(new URL('../js/tracker.js', import.meta.url), 'utf8');
function visit(url, referrer, data = new Map()) {
  let payload;
  const where = new URL(url);
  vm.runInNewContext(script, { location: where, window: { location: where }, document: { referrer, hidden: false },
    navigator: { webdriver: false }, URL, URLSearchParams, Date,
    localStorage: { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value) },
    fetch: (_, request) => { payload = JSON.parse(request.body); return Promise.resolve(); } });
  return { payload, data };
}
for (const [host, name] of [['www.google.com','Google'],['www.bing.com','Bing'],['search.yahoo.com','Yahoo'],['www.ecosia.org','Ecosia'],['duckduckgo.com','DuckDuckGo'],['search.brave.com','Brave']]) {
  test(`${name} is search`, () => { const { payload } = visit('https://www.revalidationaicopilot.co.uk/', `https://${host}/?q=mail`); assert.equal(payload.source, name); assert.equal(payload.medium, 'organic'); });
}
test('email app and misleading URL text are not search', () => {
  assert.equal(visit('https://www.revalidationaicopilot.co.uk/', 'https://mail.google.com/inbox').payload.medium, 'email');
  assert.equal(visit('https://www.revalidationaicopilot.co.uk/', 'https://example.org/google').payload.source, 'Referral');
});
test('own domain and Vercel previews are ignored', () => {
  assert.equal(visit('https://www.revalidationaicopilot.co.uk/', 'https://revalidationaicopilot.co.uk/blog').payload.source, 'Direct');
  assert.equal(visit('https://www.revalidationaicopilot.co.uk/', 'https://preview.vercel.app/').payload.source, 'Direct');
  assert.equal(visit('https://preview.vercel.app/', '').payload, undefined);
});
test('first and last sources and first page survive two pages', () => {
  const data = new Map();
  visit('https://www.revalidationaicopilot.co.uk/blog/a', 'https://tiktok.com/a', data);
  const second = visit('https://www.revalidationaicopilot.co.uk/download.html', 'https://www.revalidationaicopilot.co.uk/blog/a', data).payload;
  assert.equal(second.source, 'TikTok'); assert.equal(second.first_source, 'TikTok'); assert.equal(second.first_page, '/blog/a');
  const third = visit('https://www.revalidationaicopilot.co.uk/features.html', 'https://www.bing.com/', data).payload;
  assert.equal(third.first_source, 'TikTok'); assert.equal(third.last_source, 'Bing');
});
test('go validates code and selects fixed destinations', () => {
  const code='rc-my3nklc0-tiktok-video';
  assert.equal(destination('rc-bad', 'iPhone'), null);
  assert.equal(new URL(destination(code,'iPhone').url).searchParams.get('ct'),code);
  assert.match(new URL(destination(code,'Android').url).searchParams.get('referrer'),/utm_campaign=rc-my3nklc0-tiktok-video/);
  assert.match(destination(code,'Desktop').url,/^\/download\.html\?/);
});

test('go handler redirects even when logging fails and rejects bad codes', async () => {
  const { default: handler } = await import('../api/go.mjs');
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  const response = () => ({ headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(body) { this.body = body; } });
  try {
    const good = response();
    await handler({ method: 'GET', query: { code: 'rc-my3nklc0-email-post' }, headers: { 'user-agent': 'iPhone' } }, good);
    assert.equal(good.statusCode, 302); assert.match(good.headers.Location, /apps\.apple\.com/);
    const bad = response();
    await handler({ method: 'GET', query: { code: 'bad' }, headers: {} }, bad);
    assert.equal(bad.statusCode, 400); assert.match(bad.body, /download page/);
  } finally { globalThis.fetch = original; }
});
