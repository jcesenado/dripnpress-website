import './menu.js';
import { startStudio } from './studio.js';
import { saveDesign } from './handoff.js';

startStudio({ async use(design) {
  try { await saveDesign(design); location.assign('/#order'); }
  catch { document.querySelector('#st-msg').textContent = 'This browser could not carry the design to the order form. Save the preview, then attach it to your order.'; }
} });
