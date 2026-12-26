import './menu.js';
import { readDesign, clearDesign } from './handoff.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const make = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// ── Live prices ──
const peso = (n) => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
function priceNode(row) {
  return [make('span', { textContent: 'Starts at ' }), make('b', { textContent: peso(row.starts_at_php) }), ...(row.unit_label ? [make('small', { textContent: row.unit_label })] : [])];
}
function showPrices(rows) {
  const bySlug = new Map(rows.filter((r) => Number(r.starts_at_php) > 0).map((r) => [r.slug, r]));
  $$('[data-price]').forEach((slot) => { const row = bySlug.get(slot.dataset.price); if (row) slot.replaceChildren(...priceNode(row)); });
  $$('[data-label]').forEach((h) => { const row = bySlug.get(h.dataset.label); if (row) h.textContent = row.label; });
  const placed = new Set($$('[data-price]').map((s) => s.dataset.price)), extra = [...bySlug.values()].filter((r) => !placed.has(r.slug));
  if (extra.length) {
    $('#more-prices ul').replaceChildren(...extra.map((r) => make('li', {}, make('span', { textContent: r.label }), make('span', { className: 'price' }, ...priceNode(r)))));
    $('#more-prices').hidden = false;
  }
}

// ── Portfolio ──
const CATEGORIES = ['Apparel & Caps', 'Banners & Signage', 'Sintra', 'Bags', 'Kits', 'Stickers'];
let photos = [], shown = 'All';
function emptyCard(category) {
  const link = make('a', { className: 'link', href: '#order', textContent: 'Request a quote' });
  link.dataset.mode = 'quote'; link.dataset.product = category;
  return make('li', { className: 'empty' }, make('h3', { textContent: category }), make('p', { textContent: 'Photos of this work are on the way.' }), link);
}
function showWork() {
  // The whole section stays hidden until the ERP has at least one published photo.
  const any = photos.length > 0;
  $('#work').hidden = $('#nav-work').hidden = !any;
  $('#hero-link').textContent = any ? 'See our work' : 'See top sellers';
  $('#hero-link').href = any ? '#work' : '#top-sellers';
  const list = photos.filter((p) => shown === 'All' || p.category === shown);
  const cards = list.map((p) => make('li', {}, make('img', { src: p.src, alt: p.alt, loading: 'lazy' }), make('p', {}, p.title, make('small', { textContent: p.category }))));
  const missing = shown !== 'All' && !list.length ? [shown] : [];
  $('.gallery').replaceChildren(...cards, ...missing.map(emptyCard));
  $$('.filters button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === shown));
}
$('.filters').append(...['All', ...CATEGORIES].map((c) => { const b = make('button', { type: 'button', textContent: c }); b.addEventListener('click', () => { shown = c; showWork(); }); return b; }));
showWork();

// ── Order form ──
const VARIANTS = {
  'A4 Sintra Frame with Stand': ['A4', 'Other size'],
  'Pull-Up Banner': ['60 x 160 cm', '85 x 200 cm', '100 x 200 cm'],
  'Non-Woven Eco / Tote Bag': ['Standard size', 'Other size'],
  'Trifold Brochures & Card Boxes': ['Trifold brochure', 'Box of cards'],
  'Stickers / Acrylic': ['Stickers', 'Stickers with lamination', 'Waterproof stickers', 'UV DTF stickers', 'Acrylic keychain', 'Acrylic, custom cut'],
  'Sublimation Varsity Jacket / Apparel': ['Varsity jacket', 'Zip jacket', 'Jersey', 'Jersey set'],
};
const MAX_FILE = 25 * 1024 * 1024;
const form = $('#order-form'), fileInput = $('#f-artwork');
let artwork = null, summary = '', widget = null, sending = false;
const mode = () => form.elements.order_type.value;
const manilaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());

function syncMode() {
  form.dataset.mode = mode();
  $('#send').textContent = mode() === 'quote' ? 'Send quote request' : 'Send quick order';
  $('#summary-box').hidden = !summary; $('#summary-text').textContent = summary;
  $('#form-error').hidden = true;
}
function syncVariants() { $('#q-variant').replaceChildren(...VARIANTS[$('#q-product').value].map((v) => make('option', { textContent: v }))); }
function setMode(value, product) {
  form.elements.order_type.value = value;
  const select = value === 'quote' ? $('#f-product_or_kit') : $('#q-product');
  if (product && [...select.options].some((o) => o.value === product)) { select.value = product; if (value !== 'quote') syncVariants(); }
  syncMode();
}
function setArtwork(file) {
  artwork = file;
  $('#art-name').textContent = file ? file.name : 'Choose your file';
  $('.order .file').classList.toggle('has', Boolean(file));
  $('#art-clear').hidden = !file;
  clearError(fileInput);
}
function clearError(field) { field?.classList.remove('bad'); $(`#err-${field?.id}`)?.remove(); field?.removeAttribute('aria-describedby'); field?.removeAttribute('aria-invalid'); }
function showError(field, message) {
  clearError(field);
  field.classList.add('bad'); field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', `err-${field.id}`);
  field.closest('.field').append(make('p', { className: 'err', id: `err-${field.id}`, textContent: message }));
}
function check() {
  const quote = mode() === 'quote', bad = [], need = (id, ok, message) => { const f = $(id); if (ok(f)) clearError(f); else { showError(f, message); bad.push(f); } };
  const filled = (min) => (f) => f.value.trim().length >= min;
  if (quote) need('#f-product_or_kit', filled(1), 'Choose a product or kit.');
  need('#f-quantity', (f) => /^\d+$/.test(f.value) && Number(f.value) >= 1 && Number(f.value) <= 1000000, 'Add a quantity, 1 or more.');
  need('#f-date_needed', (f) => f.value && f.value >= manilaToday(), 'Choose the date you need it, today or later.');
  if (quote) need('#f-design_status', filled(1), 'Tell us where you are with the design.');
  if (!quote) need('#f-artwork', () => Boolean(artwork), 'Upload your artwork. No file yet? Request a quote instead.');
  need('#f-full_name', filled(2), 'Add your full name.');
  need('#f-contact', filled(5), 'Add a phone number, email or Messenger name.');
  need('#f-delivery_location', filled(2), 'Add an address, or write “Pick up at the shop”.');
  return bad;
}
function formError(message) { const box = $('#form-error'); box.textContent = message; box.hidden = !message; }

document.addEventListener('click', (e) => { const a = e.target.closest('a[data-mode]'); if (a) { showForm(); setMode(a.dataset.mode, a.dataset.product); } });
$$('input[name=order_type]').forEach((r) => r.addEventListener('change', syncMode));
$('#q-product').addEventListener('change', syncVariants);
form.addEventListener('input', (e) => clearError(e.target));
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0]; fileInput.value = '';
  if (!file) return;
  if (!/\.(png|jpe?g|pdf|ai)$/i.test(file.name)) return showError(fileInput, 'Use a PNG, JPG, PDF or AI file.');
  if (file.size > MAX_FILE) return showError(fileInput, 'The file is larger than 25 MB. Choose a smaller one.');
  setArtwork(file);
});
$('#art-clear').addEventListener('click', () => setArtwork(null));
$('#summary-clear').addEventListener('click', () => { summary = ''; clearDesign(); syncMode(); });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sending) return;
  formError('');
  const bad = check();
  if (bad.length) { formError(bad.length === 1 ? 'One detail needs your attention.' : `${bad.length} details need your attention.`); bad[0].focus(); return; }
  const token = widget !== null ? window.turnstile.getResponse(widget) : '';
  if (!token) { formError(widget === null ? 'The security check did not load. Refresh the page, or turn off your ad blocker for this site.' : 'Finish the security check above, then send again.'); return; }

  const quote = mode() === 'quote', data = new FormData(form);
  data.set('product_or_kit', quote ? $('#f-product_or_kit').value : `${$('#q-product').value} (${$('#q-variant').value})`);
  data.set('cf-turnstile-response', token);
  if (summary) data.set('studio_summary', summary);
  if (!quote) ['design_status', 'notes'].forEach((n) => data.delete(n));
  if (artwork) data.set('artwork', artwork, artwork.name);
  const button = $('#send'); sending = button.disabled = true; button.textContent = 'Sending...';
  try {
    const res = await fetch('/api/submit-order', { method: 'POST', body: data });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const field = body.field && $(`#f-${body.field}`);
      if (field) { showError(field, body.error); field.focus(); }
      throw new Error(body.error || 'We could not send your order. Check your connection and try again.');
    }
    $('#done-ref').textContent = body.ref_code;
    $('#done-contact').textContent = data.get('contact').trim();
    $('.done h3').textContent = quote ? 'We have your request' : 'We have your order';
    form.hidden = true; $('#done').hidden = false; $('#done').focus({ preventScroll: true }); $('#done').scrollIntoView();
    form.reset(); setArtwork(null); summary = ''; clearDesign(); setMode(quote ? 'quote' : 'quick_order'); syncVariants();
  } catch (err) {
    formError(err instanceof TypeError ? 'We could not send your order. Check your connection and try again.' : err.message);
  } finally {
    sending = button.disabled = false;
    button.textContent = mode() === 'quote' ? 'Send quote request' : 'Send quick order';
    window.turnstile?.reset(widget); // each check works once
  }
});
function showForm() { form.hidden = false; $('#done').hidden = true; }
$('#again').addEventListener('click', () => { showForm(); $('#order').scrollIntoView(); });

function loadTurnstile(sitekey) {
  if (!sitekey) return;
  window.onTurnstileReady = () => { widget = window.turnstile.render('#turnstile', { sitekey, size: $('#turnstile').clientWidth < 300 ? 'compact' : 'flexible', theme: 'light' }); };
  document.head.append(make('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileReady', async: true }));
}

syncVariants(); syncMode();
$('#f-date_needed').min = manilaToday();

// A design made in /studio arrives with its file and summary. It opens as a quote; Quick Order keeps it too.
async function takeDesign() {
  const design = await readDesign();
  if (!design || design.summary === summary) return;
  summary = design.summary; showForm();
  if (design.quick) { $('#q-product').value = design.quick; syncVariants(); }
  setMode('quote', design.product);
  if (design.file) setArtwork(design.file);
  settle();
}
// Prices and photos load after the page and can push the form down. Bring the visitor back unless they already moved.
let moved = false;
for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, () => { moved = true; }, { once: true, passive: true });
function settle() {
  const target = !moved && /^#[\w-]+$/.test(location.hash) && $(location.hash);
  if (target && !target.hidden) (location.hash === '#order' && summary ? form : target).scrollIntoView({ behavior: 'instant' });
}
takeDesign();
addEventListener('pageshow', (e) => { if (e.persisted) takeDesign(); });

fetch('/api/site-data').then((r) => r.json()).then((data) => { showPrices(data.pricing); photos = data.portfolio; showWork(); settle(); loadTurnstile(data.turnstile_site_key); })
  .catch(() => {}); // Prices stay as Request a Quote and the empty cards stay in place.
