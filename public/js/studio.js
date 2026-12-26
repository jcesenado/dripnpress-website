// 2D design studio. Everything happens in the browser; nothing is uploaded until a quote is sent.
import { createProductRenderer } from './renderer.js';

const $ = (s) => document.querySelector(s);
const FB = ['front', 'back'];
// order = the matching choice in the quote form; quick = the matching top seller, when there is one
const PRODUCTS = [
  { id: 'tshirt', name: 'T-shirt', type: 'garment', style: 'tee', order: 'Apparel & Caps' }, { id: 'polo', name: 'Polo shirt', type: 'garment', style: 'polo', order: 'Apparel & Caps' },
  { id: 'jersey', name: 'Jersey', quick: 'Sublimation Varsity Jacket / Apparel', type: 'garment', style: 'jersey', order: 'Apparel & Caps' }, { id: 'jacket', name: 'Jacket', quick: 'Sublimation Varsity Jacket / Apparel', type: 'garment', style: 'jacket', order: 'Apparel & Caps' },
  { id: 'hoodie', name: 'Hoodie', type: 'garment', style: 'hoodie', order: 'Apparel & Caps' }, { id: 'tote', name: 'Tote bag', quick: 'Non-Woven Eco / Tote Bag', type: 'tote', order: 'Bags' },
  { id: 'banner', name: 'Pull-up banner', quick: 'Pull-Up Banner', type: 'banner', views: ['front'], order: 'Pull-Up Banner' }, { id: 'poster', name: 'A4 sintra board', quick: 'A4 Sintra Frame with Stand', type: 'paper', views: ['front'], order: 'Sintra' },
  { id: 'card', name: 'Card', quick: 'Trifold Brochures & Card Boxes', type: 'paper', order: 'Trifold Brochures & Card Boxes' }, { id: 'mug', name: 'Mug', type: 'mug', order: 'Custom job' }, { id: 'lanyard', name: 'Lanyard', type: 'lanyard', order: 'Custom job' },
];
const REGIONS = { garment: [340, 310, 320, 365], mug: [310, 354, 325, 280], tote: [320, 410, 360, 335], lanyard: [435, 180, 130, 560], paper: [290, 170, 420, 600], banner: [340, 150, 320, 610] };
const COLORS = [['#ffffff', 'White'], ['#1a1a1a', 'Black'], ['#ff6a00', 'Orange'], ['#1f3a8a', 'Navy blue'], ['#b91c1c', 'Red'], ['#15803d', 'Green'], ['#9ca3af', 'Grey']];
const MAX = 10 * 1024 * 1024;

export function startStudio({ use }) {
  const canvas = $('#canvas'), ctx = canvas.getContext('2d'), render = createProductRenderer(ctx), designs = new Map();
  let product = PRODUCTS[0], view = 'front', color = COLORS[0];
  const views = () => product.views || FB, key = (side = view) => `${product.id}:${side}`, art = () => designs.get(key());
  const region = () => { const [x, y, w, h] = product.id === 'card' ? [200, 360, 600, 340] : REGIONS[product.type]; return { x, y, w, h }; };
  const say = (text) => { $('#st-msg').textContent = text; };

  function box(d, r) { // art size that always stays inside the print area, also when turned
    const a = d.rotation * Math.PI / 180, ratio = d.image.width / d.image.height;
    let w = r.w, h = w / ratio; if (h > r.h) { h = r.h; w = h * ratio; }
    w *= d.scale / 100; h *= d.scale / 100;
    let bw = Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h, bh = Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h;
    const fit = Math.min(1, r.w / bw, r.h / bh);
    return { a, w: w * fit, h: h * fit, bw: bw * fit, bh: bh * fit };
  }
  const spot = (d, r, b) => ({ x: r.x + b.bw / 2 + (r.w - b.bw) * d.x / 100, y: r.y + b.bh / 2 + (r.h - b.bh) * d.y / 100 });

  function draw(clean = false) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#f3f3f3'; ctx.fillRect(0, 0, 1000, 1000);
    render(product, view, color[0]);
    const r = region(), d = art();
    if (d) { const b = box(d, r), p = spot(d, r, b); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.a); ctx.drawImage(d.image, -b.w / 2, -b.h / 2, b.w, b.h); ctx.restore(); }
    else if (!clean) {
      ctx.save(); ctx.strokeStyle = '#ff6a00'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]); ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = color[0] === '#1a1a1a' || color[0] === '#1f3a8a' ? '#fff' : '#111'; ctx.textAlign = 'center'; ctx.font = '500 26px Inter, sans-serif';
      if (r.w > 200) ctx.fillText('Your artwork here', r.x + r.w / 2, r.y + r.h / 2); ctx.restore();
    }
    canvas.setAttribute('aria-label', `${product.name}, ${view}, ${color[1]}. ${d ? `Artwork ${d.name} placed.` : 'No artwork yet.'}`);
  }
  function sync() {
    const d = art();
    $('#st-views').hidden = views().length < 2;
    document.querySelectorAll('#st-views button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === view));
    document.querySelectorAll('#st-colors button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.color === color[0]));
    $('#st-place').hidden = !d; $('#st-file-name').textContent = d ? d.name : 'Add your artwork';
    document.querySelector('.tools .file').classList.toggle('has', Boolean(d));
    if (d) for (const k of ['scale', 'rotation', 'x', 'y']) $(`#st-${k}`).value = d[k];
    $('#st-save').disabled = !d; $('#st-use').disabled = !views().some((s) => designs.has(key(s)));
    canvas.style.cursor = d ? 'grab' : '';
    draw();
  }

  $('#st-product').append(...PRODUCTS.map((p) => new Option(p.name, p.id)));
  const holder = () => document.createElement('div');
  const sides = holder(), swatches = holder();
  FB.forEach((s) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.onclick = () => { view = s; say(''); sync(); }; sides.append(b); });
  COLORS.forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.color = c[0]; b.style.background = c[0]; b.setAttribute('aria-label', c[1]); b.title = c[1]; b.onclick = () => { color = c; sync(); }; swatches.append(b); });
  $('#st-views').append(sides); $('#st-colors').append(swatches);
  $('#st-product').onchange = (e) => { product = PRODUCTS.find((p) => p.id === e.target.value); view = 'front'; say(''); sync(); };
  for (const k of ['scale', 'rotation', 'x', 'y']) $(`#st-${k}`).oninput = (e) => { if (art()) { art()[k] = Number(e.target.value); draw(); } };
  $('#st-remove').onclick = () => { designs.delete(key()); say('Artwork removed.'); sync(); };

  $('#st-file').onchange = async (e) => {
    const file = e.target.files[0], target = key(); e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return say('Use a PNG, JPG or WebP image.');
    if (file.size > MAX) return say('The image is larger than 10 MB. Choose a smaller one.');
    const image = new Image(), url = URL.createObjectURL(file);
    try { image.src = url; await image.decode(); } catch { URL.revokeObjectURL(url); return say('This image could not be opened. Try another file.'); }
    designs.set(target, { file, image, name: file.name.slice(0, 100), scale: 70, rotation: 0, x: 50, y: 40 });
    say('Artwork added.'); sync();
  };

  // Mouse only. On touch screens the sliders place the art, so a swipe over the picture always scrolls the page.
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || !art()) return; const d = art(); drag = { px: e.clientX, py: e.clientY, x: d.x, y: d.y }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !art()) return;
    const d = art(), r = region(), b = box(d, r), unit = 1000 / canvas.getBoundingClientRect().width, keep = (n) => Math.max(0, Math.min(100, n));
    if (r.w - b.bw > 1) d.x = keep(drag.x + (e.clientX - drag.px) * unit / (r.w - b.bw) * 100);
    if (r.h - b.bh > 1) d.y = keep(drag.y + (e.clientY - drag.py) * unit / (r.h - b.bh) * 100);
    draw();
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { if (drag) { drag = null; sync(); } });

  $('#st-save').onclick = () => { draw(true); canvas.toBlob((blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `drip-and-press-${product.id}-${view}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }, 'image/png'); };

  $('#st-use').onclick = async () => {
    const used = views().filter((s) => designs.has(key(s))).map((s) => ({ side: s, ...designs.get(key(s)) }));
    const where = (d) => `${d.y < 34 ? 'upper' : d.y > 66 ? 'lower' : 'middle'} ${d.x < 34 ? 'left' : d.x > 66 ? 'right' : 'center'}`;
    const lines = [`2D design: ${product.name}, ${color[1]}`, ...used.map((d) => `${d.side[0].toUpperCase() + d.side.slice(1)}: ${d.name} (${d.image.width} x ${d.image.height} px), ${d.scale}% of the print area, ${where(d)}, turned ${d.rotation}°`)];
    const files = new Set(used.map((d) => d.file));
    if (files.size > 1) lines.push(`Attached: ${used[0].name}. Ask the client for: ${used.slice(1).filter((d) => d.file !== used[0].file).map((d) => d.name).join(', ')}`);
    let file = used[0].file;
    if (file.type === 'image/webp') { // the order form takes PNG and JPG
      const c = document.createElement('canvas'); c.width = used[0].image.width; c.height = used[0].image.height; c.getContext('2d').drawImage(used[0].image, 0, 0);
      const png = await new Promise((ok) => c.toBlob(ok, 'image/png')); file = png && png.size <= 25 * 1024 * 1024 ? new File([png], file.name.replace(/\.webp$/i, '') + '.png', { type: 'image/png' }) : null;
    }
    await use({ summary: lines.join('\n'), product: product.order, quick: product.quick || '', file });
  };

  sync();
  document.fonts?.ready.then(() => draw());
}
