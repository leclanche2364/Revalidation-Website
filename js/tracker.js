// Revalidation Copilot source tracking. A real external touch survives later pages.
(function () {
  const host = location.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === 'vercel.app' || host.endsWith('.vercel.app')) return;
  if (navigator.webdriver || document.hidden) return;

  const params = new URLSearchParams(location.search);
  const path = location.pathname;
  const safePath = /^\/(?:go|invite|join|partner-invite)\//.test(path) ? '/' + path.split('/')[1] : path;
  const clean = (value, limit) => /^[a-z0-9_-]+$/i.test(value || '') ? value.slice(0, limit) : '';
  const category = path === '/' ? 'Home' : /download/.test(path) ? 'Download' :
    /feature/.test(path) ? 'Features' : /blog|seo/.test(path) ? 'Blog' :
    /pricing/.test(path) ? 'Pricing' : /contact/.test(path) ? 'Contact' :
    /affiliate/.test(path) ? 'Affiliate' : /consultation/.test(path) ? 'Consultation' : 'Other';
  let refHost = '';
  try { refHost = new URL(document.referrer).hostname.toLowerCase(); } catch (_) {}
  const own = refHost === host || refHost.endsWith('.' + host) ||
    refHost === 'revalidationaicopilot.co.uk' || refHost.endsWith('.revalidationaicopilot.co.uk') ||
    refHost === 'vercel.app' || refHost.endsWith('.vercel.app');
  if (own) refHost = '';
  const match = (domain) => refHost === domain || refHost.endsWith('.' + domain);
  const engines = [['google.com', 'Google'], ['google.co.uk', 'Google'], ['bing.com', 'Bing'],
    ['yahoo.com', 'Yahoo'], ['yahoo.co.uk', 'Yahoo'], ['ecosia.org', 'Ecosia'],
    ['duckduckgo.com', 'DuckDuckGo'], ['search.brave.com', 'Brave']];
  const social = [['tiktok.com', 'TikTok'], ['instagram.com', 'Instagram'], ['facebook.com', 'Facebook'],
    ['fb.com', 'Facebook'], ['youtube.com', 'YouTube'], ['youtu.be', 'YouTube'],
    ['x.com', 'Twitter/X'], ['twitter.com', 'Twitter/X'], ['linkedin.com', 'LinkedIn'], ['reddit.com', 'Reddit']];
  const email = ['mail.google.com', 'mail.yahoo.com', 'outlook.live.com', 'outlook.office.com', 'mail.proton.me', 'mail.aol.com'].some(match);
  const engine = !email && engines.find(([domain]) => match(domain));
  const network = social.find(([domain]) => match(domain));
  const tagged = clean(params.get('utm_source'), 100);
  const current = tagged ? { source: tagged, medium: clean(params.get('utm_medium'), 50) || 'campaign',
    campaign: clean(params.get('utm_campaign'), 200) } : engine ?
    { source: engine[1], medium: 'organic', campaign: '' } : network ?
    { source: network[1], medium: 'social', campaign: '' } : email ?
    { source: 'Email', medium: 'email', campaign: '' } : refHost ?
    { source: 'Referral', medium: 'referral', campaign: '' } : null;
  const parse = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (_) { return {}; } };
  let first = {}, last = {}, firstPage = safePath;
  try {
    first = parse('rc_first_utm'); last = parse('rc_last_utm');
    firstPage = localStorage.getItem('rc_first_page') || safePath;
    if (!localStorage.getItem('rc_first_page')) localStorage.setItem('rc_first_page', safePath);
    if (current) {
      const touch = { ...current, ts: Date.now() };
      if (!first.source || first.source === 'Direct') {
        first = touch; localStorage.setItem('rc_first_utm', JSON.stringify(touch));
      }
      last = touch; localStorage.setItem('rc_last_utm', JSON.stringify(touch));
    }
  } catch (_) {}
  const touch = current || last;
  window.rcUtmFallback = () => ({ first, last, firstPage });
  fetch('https://affiliate-signup.odubunmi.workers.dev', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'track_pageview', page: category, path: safePath,
      referrer: refHost, source: touch.source || 'Direct', medium: touch.medium || 'direct',
      campaign: touch.campaign || '', first_source: first.source || 'Direct',
      last_source: last.source || 'Direct', first_page: firstPage,
      url: location.origin + safePath }),
  }).catch(() => {});
})();
