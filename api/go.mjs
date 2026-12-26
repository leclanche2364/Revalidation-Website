const APPLE = 'https://apps.apple.com/gb/app/revalidation-ai-copilot/id6760566022';
const PLAY = 'https://play.google.com/store/apps/details?id=com.beemal.revalidationcopilot';
const WORKER = 'https://affiliate-signup.odubunmi.workers.dev';
const CHANNEL = '(?:linkedin|instagram|tiktok|youtube|facebook|email|ad|qr|poster|invite|event|game)';
const KIND = '(?:video|carousel|post|tile)';
const CODE = new RegExp(`^rc-[a-z0-9]{7,10}-${CHANNEL}-${KIND}$`);

export function destination(code, agent = '') {
  if (typeof code !== 'string' || code.length > 30 || !CODE.test(code)) return null;
  const channel = code.split('-')[2];
  const medium = ['tiktok', 'instagram', 'youtube', 'facebook', 'linkedin'].includes(channel) ? 'social' : channel;
  const utm = new URLSearchParams({ utm_source: channel, utm_medium: medium, utm_campaign: code });
  if (/iPhone|iPad|iPod/.test(agent)) {
    const url = new URL(APPLE);
    url.search = new URLSearchParams({ pt: '128656301', ct: code, mt: '8' }).toString();
    return { url: url.href, store: 'ios', channel, medium };
  }
  if (/Android/i.test(agent)) {
    const url = new URL(PLAY);
    url.searchParams.set('referrer', utm.toString());
    return { url: url.href, store: 'android', channel, medium };
  }
  return { url: '/download.html?' + utm.toString(), store: 'web', channel, medium };
}

export default async function handler(req, res) {
  const code = req.query?.code;
  const target = destination(code, req.headers?.['user-agent'] || '');
  if (req.method !== 'GET' || !target) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html lang="en"><title>Invalid link</title><p>This link is invalid. Please use the <a href="/download.html">download page</a> to get the app.</p></html>');
    return;
  }
  try {
    await fetch(WORKER, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'track_go_click', code, store: target.store,
        source: target.channel, medium: target.medium }), signal: AbortSignal.timeout(1000) });
  } catch (_) {} // A logging outage must not prevent the redirect.
  res.statusCode = 302;
  res.setHeader('Location', target.url);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}
