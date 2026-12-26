// POST /api/submit-order — checks the visitor, stores the artwork privately, saves the order in the ERP.
// SUPABASE_SERVICE_ROLE_KEY and TURNSTILE_SECRET_KEY exist only here, on the server.
const MAX_FILE = 25 * 1024 * 1024; // the website-uploads bucket limit
const BUCKET = 'website-uploads';
const DESIGN = ['Ready to print', 'Have a reference or idea', 'Need design help'];

class Refusal extends Error { constructor(status, message, field) { super(message); this.status = status; this.field = field; } }
const refuse = (status, message, field) => { throw new Refusal(status, message, field); };

export async function onRequestPost({ request, env }) {
  try {
    return Response.json(await submit(request, env), { status: 201, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    if (!(err instanceof Refusal)) console.error('submit-order', err.message);
    const known = err instanceof Refusal;
    return Response.json({ error: known ? err.message : 'We could not save your order. Nothing was sent. Try again, or message us on Messenger.', field: err.field },
      { status: known ? err.status : 502, headers: { 'cache-control': 'no-store' } });
  }
}

async function submit(request, env) {
  for (const name of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'TURNSTILE_SECRET_KEY']) if (!env[name]) throw new Error(`${name} is not set`);
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) refuse(403, 'Send the order from our website.');
  if (Number(request.headers.get('content-length')) > MAX_FILE + 200000) refuse(413, 'The file is larger than 25 MB.', 'artwork');

  let form;
  try { form = await request.formData(); } catch { refuse(400, 'The order could not be read. Refresh the page and try again.'); }
  const order = readOrder(form);
  const file = await readFile(form.get('artwork'), order.order_type);
  await checkVisitor(form.get('cf-turnstile-response'), request, env);

  const supabase = (path, init) => fetch(env.SUPABASE_URL + path, { ...init, signal: AbortSignal.timeout(60000),
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, ...init.headers } });

  if (file) {
    order.artwork_path = `orders/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${file.ext}`;
    const up = await supabase(`/storage/v1/object/${BUCKET}/${order.artwork_path}`, { method: 'POST', headers: { 'content-type': file.mime }, body: file.bytes });
    if (!up.ok) throw new Error(`upload ${up.status} ${(await up.text()).slice(0, 200)}`);
  }
  try {
    const saved = await supabase('/rest/v1/website_orders?select=ref_code', { method: 'POST',
      headers: { 'content-type': 'application/json', prefer: 'return=representation' }, body: JSON.stringify(order) });
    if (!saved.ok) throw new Error(`insert ${saved.status} ${(await saved.text()).slice(0, 300)}`);
    return { ref_code: (await saved.json())[0].ref_code };
  } catch (err) {
    // No order, so no orphan file.
    if (file) await supabase(`/storage/v1/object/${BUCKET}/${order.artwork_path}`, { method: 'DELETE' }).catch(() => {});
    throw err;
  }
}

function readOrder(form) {
  const text = (name, max, label) => {
    const raw = form.get(name);
    const value = typeof raw === 'string' ? raw.replace(/\r\n/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim() : '';
    if (value.length > max) refuse(422, `${label} is too long. Keep it under ${max} characters.`, name);
    return value || null;
  };
  const need = (name, max, label, min = 2) => {
    const value = text(name, max, label);
    if (!value || value.length < min) refuse(422, `Add your ${label.toLowerCase()}.`, name);
    return value;
  };
  const type = form.get('order_type');
  if (type !== 'quick_order' && type !== 'quote') refuse(422, 'Choose Quick Order or Request a Quote.');
  const quick = type === 'quick_order';

  const product = need('product_or_kit', 200, 'Product or kit');
  const quantity = Number(form.get('quantity'));
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000) refuse(422, 'Add a quantity, 1 or more.', 'quantity');
  const date = form.get('date_needed') || '';
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  const real = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
  if (!real || date < today || Number(date.slice(0, 4)) > Number(today.slice(0, 4)) + 2) refuse(422, 'Choose the date you need it, today or later.', 'date_needed');
  const design = quick ? null : form.get('design_status');
  if (!quick && !DESIGN.includes(design)) refuse(422, 'Tell us where you are with the design.', 'design_status');

  return { order_type: type, status: 'New', product_or_kit: product, quantity, date_needed: date, design_status: design,
    full_name: need('full_name', 150, 'Full name'), contact: need('contact', 200, 'Contact', 5), company_name: text('company_name', 150, 'Company name'),
    delivery_location: need('delivery_location', 500, 'Delivery location'), notes: text('notes', 4000, 'Notes'),
    studio_summary: quick ? null : text('studio_summary', 4000, 'Studio summary') };
}

// The type comes from the file's own first bytes. Names and browser types can be faked.
async function readFile(file, type) {
  if (!file || typeof file === 'string' || !file.size) {
    if (type === 'quick_order') refuse(422, 'Upload your artwork.', 'artwork');
    return null;
  }
  if (file.size > MAX_FILE) refuse(413, 'The file is larger than 25 MB.', 'artwork');
  const bytes = await file.arrayBuffer(), head = new Uint8Array(bytes.slice(0, 1024)), start = String.fromCharCode(...head);
  const named = (file.name.split('.').pop() || '').toLowerCase();
  let kind = null;
  if (start.startsWith('\x89PNG\r\n\x1a\n')) kind = { ext: 'png', mime: 'image/png' };
  else if (start.startsWith('\xff\xd8\xff')) kind = { ext: 'jpg', mime: 'image/jpeg' };
  else if (start.includes('%PDF-')) kind = { ext: named === 'ai' ? 'ai' : 'pdf', mime: 'application/pdf' }; // Illustrator files are PDF inside
  else if (start.startsWith('%!PS') && named === 'ai') kind = { ext: 'ai', mime: 'application/postscript' };
  if (!kind) refuse(415, 'Use a PNG, JPG, PDF or AI file.', 'artwork');
  return { ...kind, bytes };
}

async function checkVisitor(token, request, env) {
  if (typeof token !== 'string' || !token || token.length > 2048) refuse(403, 'Finish the security check, then send again.', 'turnstile');
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: request.headers.get('cf-connecting-ip') || undefined }) });
  const result = await res.json().catch(() => ({}));
  if (!result.success) refuse(403, 'The security check expired. Complete it again, then send.', 'turnstile');
}
