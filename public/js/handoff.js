// Carries a finished design from /studio to the order form. It stays in this browser: nothing is uploaded until the order is sent.
const KEY = 'dnp-design';
function store(mode, work) {
  return new Promise((ok, fail) => {
    const open = indexedDB.open(KEY, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('design');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('design', mode), req = work(tx.objectStore('design'));
      tx.oncomplete = () => { db.close(); ok(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
    };
  });
}
// sessionStorage marks the design as belonging to this tab, so an old one never shows up in a later visit.
export async function saveDesign(design) {
  const id = crypto.randomUUID();
  await store('readwrite', (s) => s.put({ ...design, id }, 'latest'));
  sessionStorage.setItem(KEY, id);
}
export async function readDesign() {
  try {
    const id = sessionStorage.getItem(KEY);
    if (!id) return null;
    const design = await store('readonly', (s) => s.get('latest'));
    return design?.id === id ? design : null;
  } catch { return null; }
}
export function clearDesign() {
  try { sessionStorage.removeItem(KEY); store('readwrite', (s) => s.delete('latest')).catch(() => {}); } catch { /* nothing saved */ }
}
