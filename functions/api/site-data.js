// GET /api/site-data — published prices and photos from the ERP, plus the public Turnstile key.
// Uses the public (anon) key, so the database rules decide what is visible: published rows only.
const CACHE_SECONDS = 60;

export async function onRequestGet({ env, request, waitUntil }) {
  const cache = caches.default, key = new Request(new URL('/api/site-data', request.url));
  const hit = await cache.match(key);
  if (hit) return hit;

  const read = async (path) => {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${env.SUPABASE_ANON_KEY}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
    return res.json();
  };
  const body = { live: false, pricing: [], portfolio: [], turnstile_site_key: env.TURNSTILE_SITE_KEY || '' };
  try {
    const [pricing, portfolio] = await Promise.all([
      read('website_pricing?select=slug,label,category,starts_at_php,unit_label&published=is.true&order=sort_order'),
      read('website_portfolio?select=title,category,image_path,alt_text&published=is.true&order=sort_order,created_at&limit=200'),
    ]);
    body.pricing = pricing;
    body.portfolio = portfolio.map((p) => ({
      title: p.title, category: p.category, alt: p.alt_text || p.title,
      src: `${env.SUPABASE_URL}/storage/v1/object/public/website-portfolio/${p.image_path.split('/').map(encodeURIComponent).join('/')}`,
    }));
    body.live = true;
  } catch (err) {
    console.error('site-data', err.message); // The page still works: every price shows as Request a Quote.
  }
  const response = Response.json(body, { headers: { 'cache-control': body.live ? `public, max-age=0, s-maxage=${CACHE_SECONDS}` : 'no-store' } });
  if (body.live) waitUntil(cache.put(key, response.clone()));
  return response;
}
