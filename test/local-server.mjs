// Local test server: serves public/, runs the real functions, and stands in for Supabase with the real V70 tables in a throwaway Postgres.
// LOCAL ONLY. Turnstile uses Cloudflare's published test keys. Never put live keys here.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { onRequestPost } from '../functions/api/submit-order.js';
import { onRequestGet } from '../functions/api/site-data.js';
const PORT = 8788, SB = 8799, DB = process.env.TEST_DB || 'v70_test';
const env = { SUPABASE_URL: `http://127.0.0.1:${SB}`, SUPABASE_SERVICE_ROLE_KEY: 'local-service', SUPABASE_ANON_KEY: 'local-anon', TURNSTILE_SITE_KEY: '1x00000000000000000000AA', TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA' };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
export const files = new Map(), log = { failInsert: false };
const sql = (role, text) => execFileSync('psql', ['-d', DB, '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', `set role ${role}`, '-c', text]).toString().trim();
const body = async (req) => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c); };

http.createServer(async (req, res) => {
  const send = (s, b) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(typeof b === 'string' ? b : JSON.stringify(b)); };
  const role = req.headers.apikey === 'local-service' ? 'service_role' : 'anon', data = await body(req), url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/__state') { if (req.method === 'POST') Object.assign(log, JSON.parse(data)); return send(200, { files: [...files].map(([k, v]) => [k, v.type, v.size]), rows: JSON.parse(sql('service_role', "select coalesce(json_agg(o order by created_at desc),'[]') from public.website_orders o where full_name like 'TEST P3%'")) }); }
    if (url.pathname.startsWith('/storage/v1/object/')) {
      if (role !== 'service_role') return send(403, { error: 'denied' });
      const name = url.pathname.slice(19);
      if (req.method === 'DELETE') files.delete(name); else files.set(name, { type: req.headers['content-type'], size: data.length });
      return send(200, { Key: name });
    }
    if (req.method === 'POST' && url.pathname === '/rest/v1/website_orders') {
      if (log.failInsert) return send(500, { message: 'forced failure' });
      const cols = Object.keys(JSON.parse(data)).join(','), json = data.toString().replaceAll("'", "''");
      return send(201, sql(role, `insert into public.website_orders (${cols}) select ${cols} from jsonb_populate_record(null::public.website_orders, '${json}'::jsonb) returning json_build_array(json_build_object('ref_code', ref_code))`));
    }
    const table = url.pathname.split('/').pop();
    return send(200, sql(role, `select coalesce(json_agg(t order by sort_order),'[]') from public.${table} t where published`));
  } catch (e) { send(400, { message: String(e.stderr || e.message) }); }
}).listen(SB);

const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
const csp = (await readFile(new URL('../public/_headers', import.meta.url), 'utf8')).match(/Content-Security-Policy: (.*)/)[1];
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/api/')) {
    const request = new Request(url, { method: req.method, headers: req.headers, ...(req.method === 'POST' ? { body: await body(req) } : {}) });
    const out = await (url.pathname.endsWith('submit-order') ? onRequestPost : onRequestGet)({ request, env, waitUntil: () => {} });
    res.writeHead(out.status, Object.fromEntries(out.headers)); return res.end(Buffer.from(await out.arrayBuffer()));
  }
  try {
    const path = url.pathname === '/' ? '/index.html' : url.pathname === '/studio' ? '/studio.html' : url.pathname, data = await readFile(new URL('../public' + path, import.meta.url));
    res.writeHead(200, { 'content-type': types[path.split('.').pop()] || 'application/octet-stream', 'content-security-policy': csp }); res.end(data);
  } catch { res.writeHead(404); res.end(); }
}).listen(PORT, () => console.log('ready'));
