import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../affiliate-worker.js';

test('download click writes page and saved attribution to Supabase', async () => {
  const original = globalThis.fetch;
  const written = [];
  globalThis.fetch = async (url, options) => {
    if (String(url).includes('/rest/v1/website_events')) written.push(JSON.parse(options.body));
    return new Response(JSON.stringify({}), { status: 200 });
  };
  try {
    const request = new Request('https://worker.example/', { method: 'POST', body: JSON.stringify({
      type: 'track_download_click', store: 'ios', page: 'Download', first_page: '/blog/a',
      source: 'Bing', first_source: 'TikTok', last_source: 'Bing', campaign: 'rc-my3nklc0-tiktok-video',
    }) });
    const response = await worker.fetch(request, { SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'fixture', NOTION_TOKEN: 'fixture' });
    assert.equal(response.status, 200);
    assert.equal(written[0].page, 'Download');
    assert.equal(written[0].first_page, '/blog/a');
    assert.equal(written[0].first_source, 'TikTok');
    assert.equal(written[0].last_source, 'Bing');
  } finally { globalThis.fetch = original; }
});
