/* Hudson on the phone, by himself. This file stands in for what the Claude version gets from claude.ai: a place to keep the chats (on this phone), a brain (Gemma 4, in brain.js) and saving a file. The rest of the app is the same. */
(() => {
'use strict';
const who = document.documentElement.dataset.who, NAME = who === 'nora' ? 'Nora' : 'Hudson', HE = who === 'nora' ? 'she' : 'he', HIS = who === 'nora' ? 'her' : 'his';
const mem = { get(k) { try { return localStorage.getItem(who + ':' + k) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem(who + ':' + k) : localStorage.setItem(who + ':' + k, v) } catch {} } };

/* ---- where things are kept: IndexedDB, on this phone only ---- */
const open = new Promise((ok, no) => { const r = indexedDB.open('lpw-' + who, 1); r.onupgradeneeded = () => r.result.createObjectStore('d'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
open.catch(() => {});
const tx = async (mode, fn) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction('d', mode), r = fn(t.objectStore('d')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error) }) };
const snap = (p, v) => ({ id: p.split('/').at(-1), exists: v !== undefined, data: () => v });
const doc = (p) => ({ get: async () => snap(p, await tx('readonly', (s) => s.get(p))), set: (v) => tx('readwrite', (s) => s.put(v, p)), delete: () => tx('readwrite', (s) => s.delete(p)) });
const db = { doc, collection: (p) => ({ doc: (i) => doc(p + '/' + i), get: async () => { const R = IDBKeyRange.bound(p + '/', p + '/\uffff'), [K, V] = await Promise.all([tx('readonly', (s) => s.getAllKeys(R)), tx('readonly', (s) => s.getAll(R))]); return { docs: K.map((k, i) => snap(k, V[i])).filter((_, i) => K[i].split('/').length === p.split('/').length + 1) } } }) };

/* ---- the card above the message: the brain is downloaded once, then it wakes up at each start ---- */
const card = document.getElementById('gem'), GB = (n) => (n / 1e9).toFixed(1), SIZE = { small: 2.01e9, big: 3.31e9 };
let which = mem.get('brain') === 'big' ? 'big' : 'small', worker = null, state = '', wake = null, ready, okReady, prompt_ = null, lastBytes = 0;
const fresh = () => { ready = new Promise((ok) => { okReady = ok }) }; fresh();
const el = (t, x, on, main) => { const e = document.createElement(t); e.textContent = x; if (t === 'button') { e.type = 'button'; e.className = main ? 'btn main' : 'btn'; e.onclick = on } return e };
function show(s, d = {}) {
  const same = state === s; state = s; card.hidden = s === 'ready'; card.dataset.s = s;
  if (s === 'get' && same) { card.querySelector('b').textContent = d.t; card.querySelector('p').textContent = d.p; card.querySelector('i').style.width = d.w + '%'; return }
  card.replaceChildren(); if (s === 'ready') return;
  if (d.t) card.append(el('b', d.t)); if (d.p) card.append(el('p', d.p));
  if (s === 'get') { const b = document.createElement('div'); b.className = 'run'; b.append(document.createElement('i')); b.firstChild.style.width = d.w + '%'; card.append(b) }
  if (d.b?.length) { const r = document.createElement('div'); r.className = 'do'; r.append(...d.b); card.append(r) }
}
const installed = () => matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches && !document.fullscreenElement;
function offer() {
  // without these two, nothing can run or the 2 GB would come down again at every start
  if (!navigator.gpu || !navigator.storageBuckets) return bad('no webgpu');
  show('ask', { t: `${NAME} needs ${HIS} brain`, p: `One download of ${GB(SIZE[which])} GB, best on Wi-Fi. After that ${HE} thinks inside this phone, for free, even without internet. It is Gemma 4, an open model made by Google.`,
    b: [el('button', `Download, ${GB(SIZE[which])} GB`, () => start(true), true), ...(prompt_ && !installed() ? [el('button', 'Install the app', install)] : [])] });
}
async function install() { const p = prompt_; if (!p) return; p.prompt(); await p.userChoice.catch(() => {}); prompt_ = null; if (state === 'ask') offer() }
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt_ = e; if (state === 'ask') offer() });
addEventListener('appinstalled', () => { prompt_ = null; if (state === 'ask') offer() });
function bad(m) {
  mem.set('try', null); worker?.terminate(); worker = null; wake?.release?.().catch(() => {}); wake = null;
  const no = /webgpu|graphics/i.test(m), net = /fetch|network|failed to load|internet/i.test(m), room = /quota|storage/i.test(m);
  const t = no ? 'This browser cannot run ' + (who === 'nora' ? 'her' : 'him') : room ? 'Not enough free space on this phone' : net ? 'The download stopped' : `${NAME} could not wake up`;
  const p = no ? `${HE === 'he' ? 'He' : 'She'} needs a recent Android phone, or a computer, with Chrome up to date. iPhones cannot do it yet.` : room ? `${HE === 'he' ? 'He' : 'She'} needs ${GB(SIZE[which] + 4e8)} GB free. Make some room, then try again.` : net ? 'Check the internet. What is already here is kept.' : which === 'big' ? 'The big brain may be too heavy for this phone. Close other apps, or take the small one.' : 'Close other apps, then try again.';
  show('bad', { t, p: p + (no || room || net ? '' : `\n${m}`), b: [...(no ? [] : [el('button', 'Try again', () => start(true), true)]), ...(which === 'big' ? [el('button', 'Take the small one', () => use('small'))] : [])] });
}
async function start(asked) {
  if (worker) return;
  if (!asked && mem.get('try')) return bad('The last try closed the page. This often means: not enough memory.');
  const est = await navigator.storage?.estimate?.().catch(() => null), have = mem.get('has') === which;
  if (!have && est?.quota && est.quota - est.usage < SIZE[which] + 2e8) return bad('storage quota');
  navigator.storage?.persist?.().catch(() => {});
  mem.set('try', String(Date.now())); lastBytes = 0;
  if (have) show('wake', { t: `${NAME} is waking up…` }); else { show('get', { t: 'Downloading…', p: 'Keep this page open.', w: 0 }); wake = await navigator.wakeLock?.request('screen').catch(() => null) }
  worker = new Worker(self.__brain || 'brain.js'); worker.onerror = (e) => bad(e.message || 'the brain did not start'); worker.onmessage = ({ data: d }) => hear(d); worker.postMessage({ t: 'load', which });
}
function hear(d) {
  if (d.t === 'load') {
    if (d.from === 'cache' || mem.get('has') === which) { if (state !== 'wake') show('wake', { t: `${NAME} is waking up…` }); return }
    const all = d.all || SIZE[which], w = Math.min(100, d.got / all * 100); lastBytes = d.got;
    if (w >= 99.9) show('wake', { t: 'Downloaded. ' + NAME + ' is waking up…' }); else show('get', { t: `Downloading… ${Math.floor(w)} %`, p: `${GB(d.got)} of ${GB(all)} GB. Keep this page open.`, w });
  } else if (d.t === 'ready') { const first = mem.get('has') !== which; mem.set('has', which); mem.set('try', null); wake?.release?.().catch(() => {}); wake = null; show('ready'); okReady(); if (first) self.HUD?.toast?.(`${NAME} is awake`) }
  else if (d.t === 'fail') bad(d.m);
  else jobs.get(d.id)?.(d);
}
function use(v) { if (v === which && worker) return; which = v === 'big' ? 'big' : 'small'; mem.set('brain', which); worker?.terminate(); worker = null; last = null; fresh(); mem.set('try', null); if (mem.get('has') === which) start(true); else offer() }

/* ---- a question to the brain. The same conversation goes on when nothing changed before the new message, which is much faster ---- */
const jobs = new Map(); let n = 0, last = null;
const clean = (t) => String(t).replace(/\n?[ \t]*\[\[[^\]]*\]\]/g, '').trim();
const LIMIT = 25000, ROOM = 4000, PAST = 6000;   // letters, for 8192 tokens
const KEEP = /^\s*(?:hudson|nora)?[\s,]*(?:please\s+|s'il te pla[iî]t\s+)?(?:remember(?: that)?|retiens(?: que)?|souviens[- ]toi(?: que)?|note(?: que| that))\s*:?\s+(.{4,300}?)\s*[.!]?\s*$/i;
const ask = async (m, o = {}) => {
  if (o.modelTier === 'quick' || typeof m === 'string') throw { code: 'none' };
  if (state === 'ask' || state === 'bad' || state === 'get') throw { code: state === 'get' ? 'loading' : 'nobrain' };
  const gone = () => { throw { code: 'cancelled', text: out } }; let out = '';
  await Promise.race([ready, new Promise((ok) => o.signal?.addEventListener('abort', ok, { once: true }))]); if (o.signal?.aborted) gone();
  const sys = o.system || '', all = m.map((x) => ({ role: x.role, content: clean(x.content) })), said = all.pop().content.slice(0, 7000), full = JSON.stringify(all);
  // the web first, when the message needs it. What was found goes in with the message
  let net = null; try { net = await self.WEB.fetch(said, all.findLast((x) => x.role === 'user')?.content || '', !!o.web, (t) => o.onStep?.(t), o.signal) } catch (e) { if (o.signal?.aborted) gone(); console.warn('web', e?.message) }
  if (o.signal?.aborted) gone(); const say = net ? `${net.text}\n\n${said}` : said;
  const again = !!last && last.sys === sys && last.full === full && last.size + say.length + ROOM < LIMIT;
  let past = [];
  if (!again) { let left = net ? PAST / 2 : PAST; for (const x of all.slice().reverse()) { if ((left -= x.content.length) < 0) break; past.unshift(x) } while (past.length && past[0].role !== 'user') past.shift() }
  const size = again ? last.size : sys.length + past.reduce((a, x) => a + x.content.length, 0), i = ++n; last = null;
  return new Promise((ok, no) => {
    const stop = () => { worker?.postMessage({ t: 'stop' }); jobs.delete(i); no({ code: 'cancelled', text: out }) };
    o.signal?.addEventListener('abort', stop, { once: true });
    jobs.set(i, (d) => {
      if (d.t === 'text') { out += d.s; o.onText?.({ text: out, delta: d.s }); return }
      jobs.delete(i); o.signal?.removeEventListener('abort', stop);
      if (d.t === 'err') { console.warn('brain', d.m); return no({ code: /device.*lost|lost.*device/i.test(d.m) ? 'lost' : 'none2', text: out, message: d.m }) }
      let t = out.trim(); if (!t) return no({ code: 'none2', text: '' });
      // a small model can forget the line that saves something: when he plainly asked for it, it is saved anyway
      const k = KEEP.exec(said); if (o.memory && k && !/\[\[\s*remember/i.test(t)) t += `\n[[remember: ${k[1].replace(/[[\]]/g, '')}]]`;
      last = { sys, full: JSON.stringify([...all, { role: 'user', content: clean(m.at(-1).content) }, { role: 'assistant', content: clean(t) }]), size: size + say.length + t.length };
      ok({ text: t, truncated: d.why === 'max_tokens', ...(net?.src.length ? { sources: net.src } : {}) });
    });
    worker.postMessage({ t: 'ask', id: i, sys, past, say, again, deep: o.modelTier === 'complex' });
  });
};
ask.limits = async () => ({ images: false, webSearch: true });
const downloads = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) } };
const has = { user: { id: async () => 'me' }, db, sample: ask, downloads };
self.claude = { use: async (k) => has[k] || null };
self.BRAIN = { use, which: () => which, state: () => state, start };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (mem.get('has') === which) start(false); else if (mem.get('try')) bad('The last try closed the page before the end.'); else offer();
})();
