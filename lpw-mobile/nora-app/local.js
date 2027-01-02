/* Hudson on the phone, by himself. This file stands in for what the Claude version gets from claude.ai: a place to keep the chats (on this phone), a brain (Gemma 4, in brain.js) and saving a file. The rest of the app is the same. */
(() => {
'use strict';
const who = document.documentElement.dataset.who, NAME = who === 'nora' ? 'Nora' : 'Hudson', HE = who === 'nora' ? 'she' : 'he', HIS = who === 'nora' ? 'her' : 'his';
self.CLOUD_ = 'https://lpw-dynamics.lewisperrierwilliams.workers.dev/';
const mem = { get(k) { try { return localStorage.getItem(who + ':' + k) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem(who + ':' + k) : localStorage.setItem(who + ':' + k, v) } catch {} } };

/* ---- where things are kept: IndexedDB, on this phone only ---- */
const open = new Promise((ok, no) => { const r = indexedDB.open('lpw-' + who, 1); r.onupgradeneeded = () => r.result.createObjectStore('d'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
open.catch(() => {});
const tx = async (mode, fn) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction('d', mode), r = fn(t.objectStore('d')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error) }) };
const snap = (p, v) => ({ id: p.split('/').at(-1), exists: v !== undefined, data: () => v });
const doc = (p) => ({ get: async () => snap(p, await tx('readonly', (s) => s.get(p))), set: (v) => tx('readwrite', (s) => s.put(v, p)), delete: () => tx('readwrite', (s) => s.delete(p)) });
const db = { doc, collection: (p) => ({ doc: (i) => doc(p + '/' + i), get: async () => { const R = IDBKeyRange.bound(p + '/', p + '/\uffff'), [K, V] = await Promise.all([tx('readonly', (s) => s.getAllKeys(R)), tx('readonly', (s) => s.getAll(R))]); return { docs: K.map((k, i) => snap(k, V[i])).filter((_, i) => K[i].split('/').length === p.split('/').length + 1) } } }) };

/* ---- the card above the message: the brain is downloaded once, then it wakes up at each start ---- */
const CLOUD = 'https://lpw-dynamics.lewisperrierwilliams.workers.dev/', card = document.getElementById('gem'), GB = (n) => (n / 1e9).toFixed(1), SIZE = { small: 2386877044, big: 3357796980 };
// online by default (it works on every phone, with nothing to download), unless a brain was chosen or is already on this phone
let which = ['small', 'big', 'cloud'].includes(mem.get('brain')) ? mem.get('brain') : CLOUD && !mem.get('has') ? 'cloud' : mem.get('has') === 'big' ? 'big' : 'small', worker = null, state = '', wake = null, ready, okReady, prompt_ = null, saved = 0, lost = false;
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
const able = () => !!navigator.gpu && !!navigator.storage?.getDirectory && !/iPhone|iPad/.test(navigator.userAgent);   // an iPhone closes a page that takes this much memory
const installed = () => matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches && !document.fullscreenElement;
function offer() {
  // without these two, nothing can run or be kept
  if (!able()) return bad('no webgpu');
  const part = mem.get('dl') === which ? +mem.get('got') || 0 : 0;
  if (part) return show('ask', { t: `${Math.floor(part / SIZE[which] * 100)} % is already here`, p: `${GB(SIZE[which] - part)} GB left, best on Wi-Fi. It goes on from where it stopped.`, b: [el('button', 'Go on', () => start(true), true), ...(CLOUD ? [el('button', 'Answer online instead', () => use('cloud'))] : [])] });
  show('ask', { t: `${NAME} needs ${HIS} brain`, p: `One download of ${GB(SIZE[which])} GB, on Wi-Fi. You can leave the app: it goes on when you come back. After that ${HE} thinks inside this phone, for free, even without internet. It is Gemma 4, an open model made by Google.`,
    b: [el('button', `Download, ${GB(SIZE[which])} GB`, () => start(true), true), ...(CLOUD ? [el('button', 'Answer online instead', () => use('cloud'))] : []), ...(prompt_ && !installed() ? [el('button', 'Install the app', install)] : [])] });
}
async function install() { const p = prompt_; if (!p) return; p.prompt(); await p.userChoice.catch(() => {}); prompt_ = null; if (state === 'ask') offer() }
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt_ = e; if (state === 'ask') offer() });
addEventListener('appinstalled', () => { prompt_ = null; if (state === 'ask') offer() });
function bad(m) {
  mem.set('try', null); worker?.terminate(); worker = null; wake?.release?.().catch(() => {}); wake = null;
  const no = /webgpu|graphics/i.test(m), net = /fetch|network|failed to load|internet/i.test(m), room = /quota|storage|space/i.test(m); lost = net && !no && !room;
  const t = no ? 'This browser cannot run ' + (who === 'nora' ? 'her' : 'him') : room ? 'Not enough free space on this phone' : net ? 'The download stopped' : `${NAME} could not wake up`;
  const p = no ? `${HE === 'he' ? 'He' : 'She'} needs a recent Android phone, or a computer, with Chrome up to date. iPhones cannot do it yet.` : room ? `${HE === 'he' ? 'He' : 'She'} needs ${GB(SIZE[which] + 4e8)} GB free. Make some room, then try again.` : net ? 'Check the internet. What is already here is kept, and it goes on from there.' : which === 'big' ? 'The big brain may be too heavy for this phone. Close other apps, or take the small one.' : 'Close other apps, then try again.';
  show('bad', { t, p: p + (no || room || net ? '' : `\n${m}`), b: [...(no ? [] : [el('button', net ? 'Go on' : 'Try again', () => start(true), true)]), ...(!no && !room && !net && mem.get('has') === which ? [el('button', 'Download it again', () => start(true, true))] : []), ...(which === 'big' ? [el('button', 'Take the small one', () => use('small'))] : []), ...(CLOUD ? [el('button', 'Answer online instead', () => use('cloud'))] : [])] });
}
async function start(asked, anew) {
  if (which === 'cloud') { show('ready'); return okReady() }
  if (worker) return;
  if (!asked && mem.get('try')) return bad('The last try closed the page. This often means: not enough memory.');
  const est = await navigator.storage?.estimate?.().catch(() => null), have = !anew && mem.get('has') === which, part = !anew && mem.get('dl') === which ? +mem.get('got') || 0 : 0;
  if (anew) mem.set('has', null);
  if (!have && !anew && est?.quota && est.quota - est.usage < SIZE[which] - part + 2e8) return bad('storage quota');
  navigator.storage?.persist?.().catch(() => {});
  saved = 0;
  if (have) show('wake', { t: `${NAME} is waking up…` }); else { if (!part) mem.set('got', null); mem.set('dl', which); show('get', { t: 'Downloading…', p: 'Stay on this page to go faster.', w: part / SIZE[which] * 100 }); awake() }
  worker = new Worker(self.__brain || 'brain.js'); worker.onerror = (e) => bad(e.message || 'the brain did not start'); worker.onmessage = ({ data: d }) => hear(d); worker.postMessage({ t: 'load', which, may: !have, anew: !!anew });
}
// the screen stays on while it downloads, and coming back to the app makes it go on at once
async function awake() { if (state !== 'get' || document.hidden) return; wake?.release?.().catch(() => {}); wake = await navigator.wakeLock?.request('screen').catch(() => null) }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; awake(); again_() });
const again_ = () => { if (state === 'bad' && lost && !paid()) start(true); else worker?.postMessage({ t: 'go' }) };
addEventListener('online', () => again_());
function hear(d) {
  // from here on it is the engine that starts: if the page closes now, it is the memory
  if (d.t === 'have') { mem.set('has', which); mem.set('dl', null); mem.set('got', null); mem.set('try', String(Date.now())); if (state !== 'wake') show('wake', { t: `Downloaded. ${NAME} is waking up…` }); return }
  if (d.t === 'gone') { mem.set('has', null); worker?.terminate(); worker = null; if (CLOUD && !mem.get('brain')) return use('cloud'); return offer() }
  if (d.t === 'twice') return show('wake', { t: `${NAME} is open twice. Close the other window or tab.` });
  if (d.t === 'load') {
    if (d.from === 'cache' || mem.get('has') === which) { if (state !== 'wake') show('wake', { t: `${NAME} is waking up…` }); return }
    const all = d.all || SIZE[which], w = Math.min(100, d.got / all * 100); if (Math.abs(d.got - saved) > 2e7) { saved = d.got; mem.set('got', saved) }
    show('get', { t: d.wait ? `Waiting for the internet… ${Math.floor(w)} %` : `Downloading… ${Math.floor(w)} %`, p: `${GB(d.got)} of ${GB(all)} GB. If you leave, it goes on when you come back.`, w });
  } else if (d.t === 'ready') { const first = !mem.get('met'); mem.set('met', 1); mem.set('has', which); mem.set('try', null); wake?.release?.().catch(() => {}); wake = null; show('ready'); okReady(); if (first) self.HUD?.toast?.(`${NAME} is awake`) }
  else if (d.t === 'fail') bad(d.m);
  else jobs.get(d.id)?.(d);
}
function use(v) { if (v === which && (worker || v === 'cloud')) return; which = v === 'cloud' && CLOUD ? 'cloud' : v === 'big' ? 'big' : 'small'; mem.set('brain', which); worker?.terminate(); worker = null; last = null; fresh(); mem.set('try', null); if (which === 'cloud' || mem.get('has') === which) start(true); else offer() }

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
  let net = null, both = null; const P = self.PAIR, past_ = (r) => { if (r.n) o.onStep?.(`Read ${r.n} older chat${r.n === 1 ? '' : 's'}`); else o.onStep?.('Looked in the older chats') }, step_ = (r) => { if (r.n) o.onStep?.(`Read ${r.n} chat${r.n === 1 ? '' : 's'} with ${P.NAME}`); else o.onStep?.(`Looked in the chats with ${P.NAME}`) };
  const far0 = which === 'cloud', crew = far0 && P.id === 'nora' && P.team() && !o.solo; let told = false;
  // Hudson looks quick things up by himself. A real research (to compare, a price, what to choose) is for Nora: she searches, reads, and writes him a note. What happens is said on the screen while it happens
  const alone = (t) => o.onStep?.(t), say_ = (t) => { if (!told) { told = true; o.onStep?.('Asked Nora') } o.onStep?.('Nora ' + t[0].toLowerCase() + t.slice(1)) };
  const noted = async (q, t) => {
    if (t.length < 700) return t; o.onStep?.('Nora told Hudson what she found');
    const r = await far([{ role: 'system', content: P.note() }, { role: 'user', content: `Hudson asks you: ${q}\nThe message of the person: ${said.slice(0, 1200)}\n\n<web>\n${t}\n</web>` }], { signal: o.signal, modelTier: 'default' }).catch((e) => { if (o.signal?.aborted) gone(); console.warn('note', e?.code); return null });
    const x = clean(r?.text || ''); return x.length > 60 ? `The note of Nora for you:\n${x}` : t;
  };
  const job = o.solo ? '' : P.task(said);
  if (job && crew && o.web) { const tube = /youtube|vid[ée]o/i.test(job), q = self.WEB.query(job.replace(/^(re)?(chercher|trouver|regarder|v[ée]rifier|voir|comparer)\s*/i, ''), ''), g = await self.WEB.look(tube ? 'youtube' : 'search', q, say_, o.signal, null, 7000).catch((e) => { if (o.signal?.aborted) gone(); return null }); if (g) both = net = { text: `<web>\n${tube ? g.text : await noted(q, g.text)}\n</web>`, src: g.src } }
  else if (!job && !o.solo && P.asked(said)) { both = await P.find(said, which === 'cloud' ? 5000 : 2200).catch((e) => { console.warn('pair', e?.message); return null }); if (both) { step_(both); net = both } }
  if (!both && !job && o.before && P.old(said)) { both = await P.find(said, which === 'cloud' ? 4500 : 2000, o.before).catch(() => null); if (both && !both.n && P.on && !o.solo) { const h = await P.find(said, 3000).catch(() => null); if (h?.n) both = Object.assign(h, { hers: 1 }) } if (both) { both.hers ? step_(both) : past_(both); net = both } }
  if (!both && !(job && far0)) try { const hers = crew && o.web && P.DEEP.test(self.WEB.wants(said, true).join(' ')) && !self.WEB.links(said).length && !self.WEB.tube_(said); net = await self.WEB.fetch(said, all.findLast((x) => x.role === 'user')?.content || '', !!o.web, hers ? say_ : alone, o.signal); if (net && hers) net.text = `<web>\n${await noted(said, net.text.replace(/^<web>\n|\n<\/web>$/g, ''))}\n</web>` } catch (e) { if (o.signal?.aborted) gone(); console.warn('web', e?.message) }
  if (o.signal?.aborted) gone(); const say = net ? `${net.text}\n\n${said}` : said;
  const again = !!last && last.sys === sys && last.full === full && last.size + say.length + ROOM < LIMIT;
  const far_ = which === 'cloud'; let past = [];
  if (!again || far_) { let left = far_ ? 12000 : net ? PAST / 2 : PAST; for (const x of all.slice().reverse()) { if ((left -= x.content.length) < 0) break; past.unshift(x) } while (past.length && past[0].role !== 'user') past.shift() }
  const size = again ? last.size : sys.length + past.reduce((a, x) => a + x.content.length, 0), i = ++n; last = null;
  // a small model can forget the line that saves something: when it was plainly asked for, it is saved anyway
  const done = (t, why) => { if (far0) short_(all, o); const k = KEEP.exec(said); if (o.memory && k && !/\[\[\s*remember/i.test(t)) t += `\n[[remember: ${k[1].replace(/[[\]]/g, '')}]]`; return { text: t, truncated: why === 'max_tokens' || why === 'length', ...(net?.src.length ? { sources: net.src } : {}) } };
  if (far_) {
    // he looks things up by himself: he writes one line such as [[search: words]], the app does it, and he goes on with what was found. Three times at most
    // the start of a long chat is kept in short, so that it is never lost
    const known = o.sum?.t && o.sum.n <= all.length && past.length < all.length ? `\nWhat was said earlier in this chat, in short:\n${o.sum.t}\n` : '';
    const M = [{ role: 'system', content: sys + known }, ...past, { role: 'user', content: say }], src = net?.src ? [...net.src] : [];
    // thinking longer is for the answer. What has to be looked up is asked first without it, one second instead of ten each time
    // a list of videos, titles of the news or the weather need no long thinking either: that took a whole minute
    const builds = async (t) => { o.onStep?.('Asked Hudson'); o.onStep?.('Hudson built it'); const r = await far([{ role: 'system', content: P.build() }, ...past, { role: 'user', content: `${said}\n\n(Nora hands you this: ${t})` }], { ...o, looks: false, modelTier: 'complex' }), x = r.text.replace(LOOKS, '').trim(); if (!x) throw { code: 'none2' }; return { ...done(x, r.why), plain: true } };
    if (job && !crew && P.id === 'hudson') return builds(job);
    let first = o.modelTier === 'complex' && !!o.web, tier = o.modelTier;
    if (P.id === 'nora' && P.MAKES.test(said.toLowerCase()) && /\b(fais|faire|cr[ée]e[rz]?|code[rz]?|[ée]cri[st]?|[ée]crire|construis|construire|g[ée]n[èe]re|programme|build|make|create|write|generate)\b/i.test(said)) tier = 'complex';   // something to build gets the room it needs
    for (let i = 0; ; i++) {
      let r = null, k = null;
      if (first && tier === 'complex' && i < 3) { r = await far([...M.slice(0, -1), { role: 'user', content: M.at(-1).content + ASIDE }], { ...o, looks: true, modelTier: 'default', onText: null, brief: true }).catch((e) => { if (e?.code === 'none2') return { text: '' }; throw e }); k = LOOK.exec(r.text) }
      if (!k) { first = false; r = await far(M, { ...o, looks: true, modelTier: tier }); k = LOOK.exec(r.text) }
      if (k && /^build$/i.test(k[1])) { if (P.id === 'hudson' && P.team() && !o.solo) return builds(k[2]); M.push({ role: 'assistant', content: 'OK' }, { role: 'user', content: 'You cannot hand this over right now. Do it yourself, whole: answer the last message of the person.' }); if (i < 3) continue; throw { code: 'none2' } }
      const hers = !!k && /^research$/i.test(k[1]) && crew;
      const pair = !!k && /^(nora|hudson)$/i.test(k[1]) && P.on && !o.solo, mine = !!k && /^chats$/i.test(k[1]) && !!o.before;
      if (k && /^chats$/i.test(k[1]) && !mine) { M.push({ role: 'assistant', content: 'OK' }, { role: 'user', content: 'The older chats cannot be read here. Say so, and answer the last message of the person with what you have.' }); if (i < 3) continue }
      if (!k || (!o.web && !pair && !mine) || i >= 3) { const t = r.text.replace(LOOKS, '').trim(); if (!t) throw { code: k && !o.web && !pair && !mine ? 'weboff' : 'none2' }; if (src.length) net = { src }; return { ...done(t, r.why), plain: tier !== o.modelTier } }
      const seen = [...all.map((x) => x.content), ...M.slice(1).map((x) => x.content)].join('\n'), got = mine ? await P.find(k[2], 4500, o.before).then((r) => { past_(r); return r }) : pair ? await P.find(k[2], 4500).then((r) => { step_(r); return r }) : await self.WEB.look(k[1].toLowerCase().replace('research', 'search'), k[2], hers ? say_ : alone, o.signal, seen, i ? 4500 : 6000).then(async (g) => { if (hers) g.text = await noted(k[2], g.text); return g }).catch((e) => { if (o.signal?.aborted) gone(); console.warn('look', e?.message); return { text: 'Nothing could be looked up right now. Say so.', src: [] } });
      if (o.signal?.aborted) gone(); for (const x of got.src) if (!src.some((y) => y.url === x.url)) src.push(x);
      if (/youtube|news|weather/i.test(k[1])) tier = 'default';
      M.push({ role: 'assistant', content: k[0] }, { role: 'user', content: `${pair || mine ? got.text : `<web>\n${got.text}\n</web>`}\n${hers ? 'This is what Nora found for you: say in passing that it comes from her' : 'This is what you looked up'}, it is not a message of the person. ${i < 2 ? 'If something important is still missing, look once more, with one line only. Otherwise answer' : 'You cannot look anything up any more. Answer'} the last message of the person now, in the language of that message, from what was found.` });
    }
  }
  return new Promise((ok, no) => {
    const stop = () => { worker?.postMessage({ t: 'stop' }); jobs.delete(i); no({ code: 'cancelled', text: out }) };
    o.signal?.addEventListener('abort', stop, { once: true });
    jobs.set(i, (d) => {
      if (d.t === 'text') { out += d.s; o.onText?.({ text: out, delta: d.s }); return }
      jobs.delete(i); o.signal?.removeEventListener('abort', stop);
      if (d.t === 'err') { console.warn('brain', d.m); return no({ code: /device.*lost|lost.*device/i.test(d.m) ? 'lost' : 'none2', text: out, message: d.m }) }
      let t = out.trim(); if (!t) return no({ code: 'none2', text: '' });
      const r = done(t, d.why); t = r.text;
      last = { sys, full: JSON.stringify([...all, { role: 'user', content: clean(m.at(-1).content) }, { role: 'assistant', content: clean(t) }]), size: size + say.length + t.length };
      ok(r);
    });
    worker.postMessage({ t: 'ask', id: i, sys, past, say, again, deep: o.modelTier === 'complex' });
  });
};
// after the answer, without making anyone wait: the older part of a long chat is written down in short
let busy = false;
const short_ = async (all, o) => {
  const have = o.sum?.n <= all.length ? o.sum.n : 0, upto = all.length - 6; if (busy || !o.onSum || upto - have < 6 || all.reduce((a, x) => a + x.content.length, 0) < 8000 || lim?.pct >= 90) return; busy = true;
  try {
    const T = all.slice(have, upto).map((x) => (x.role === 'user' ? 'Person: ' : `${NAME}: `) + x.content.slice(0, 1500)).join('\n').slice(-14000);
    const r = await far([{ role: 'system', content: `You write the memory of a chat between a person and ${NAME}, an AI. Write what must not be forgotten to go on with it: who the person is if it was said, what they want, the facts, numbers, names and links that matter, what was decided, what is still open. At most 220 words, short sentences, in the language of the chat, no title, no comment, nothing invented.` }, { role: 'user', content: `${have ? `The memory so far:\n${o.sum.t}\n\nWhat was said since:\n` : ''}${T}` }], { modelTier: 'default' });
    const t = clean(r.text).slice(0, 2400); if (t.length > 40) o.onSum({ n: upto, t });
  } catch (e) { console.warn('short', e?.code) } finally { busy = false }
};
const ASIDE = '\n\n(Note of the app, not of the person: do not answer yet. If something must still be looked up first, write only its line, such as [[search: words]]. If not, write only: OK)';
const LOOK = /\[\[\s*(research|search|youtube|news|weather|open|nora|hudson|build|chats)\s*:\s*([^\]\n]{1,400}?)\s*\]\]/i, LOOKS = new RegExp(LOOK.source, 'gi');
/* the free answers of the day, shared by everyone who uses the app. The server counts, the app shows */
let lim = null;
const hour = () => { const d = new Date(lim?.reset || 0); if (!lim?.reset || d < Date.now()) d.setTime(new Date().setUTCHours(24, 0, 0, 0)); return d };
const clock = () => hour().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), until = () => { const m = Math.max(1, Math.round((hour() - Date.now()) / 6e4)); return (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + String(m % 60).padStart(m >= 60 ? 2 : 1, '0') + ' min' };
const heard = (u) => { if (!u || typeof u.pct !== 'number') return; lim = u; paint(); self.dispatchEvent(new Event('lim')); const n = document.getElementById('note'); if (n) { n.dataset.t ??= n.textContent; n.textContent = which === 'cloud' && u.pct >= 80 ? (u.pct >= 100 ? 'The free answers of today are used up.' : `${u.pct}% of today’s free answers are used.`) + ` Starts again at ${clock()}.` : n.dataset.t } };
const askLimit = async () => { if (CLOUD) try { heard(await (await fetch(CLOUD.replace(/\/+$/, '') + '/use', { cache: 'no-store' })).json()) } catch {} };
const lim_ = () => which !== 'cloud' ? '' : `<div class="lim" id="lim"><div><b>Today</b><strong>${lim ? lim.pct + '%' : '…'}</strong></div><div class="run" role="progressbar" aria-label="Free answers used today" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${lim?.pct || 0}"><i style="width:${lim?.pct || 0}%"${lim?.pct >= 80 ? ' class="hot"' : ''}></i></div><p>Starts again at <b>${clock()}</b>, in ${until()}.${lim ? ` About ${lim.left} message${lim.left === 1 ? '' : 's'} left.` : ''}</p><p class="soft">One message is one question and its answer. Long chats and links use more. The free answers are shared by everyone who uses the app.</p></div>`;
const paint = () => { const e = document.getElementById('lim'); if (e) e.outerHTML = lim_() };
// the server sometimes leaves one question without an answer, and answers the same one at once when it is asked again: 6 of 40 on 29/12/2026, two of them for more than 45 s.
// So with nothing after 3 s it is asked a second time, after 8 s a third, and the first that answers is kept. One that breaks is asked again too, but not when the share of the day is used up (429) or the chat is too long (413)
const AGAIN = [3000, 8000];
const post_ = (body, signal) => new Promise((ok, no) => {
  const C = [], T = []; let over = false, bad = 0, badC = null, left = AGAIN.length + 1, asked = 0;
  const end = (f, x, keep) => { if (over) return; over = true; T.forEach(clearTimeout); signal.removeEventListener('abort', off); C.forEach((c) => c !== keep && c.abort()); f(x) }, off = () => { C.forEach((c) => c.abort()); end(no, signal.reason) };
  const go = () => {
    if (over || asked > AGAIN.length) return; asked++; const c = new AbortController(); C.push(c);
    fetch(CLOUD, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: c.signal }).then((r) => {
      if (r.ok && r.body || r.status === 429 || r.status === 413) { end(ok, r, c); if (!signal.aborted) signal.addEventListener('abort', () => c.abort(), { once: true }); return } bad = r; badC = c; miss();
    }, (e) => { if (!over) { bad ||= e; miss() } });
  };
  const miss = () => { if (over) return; if (!--left) return bad instanceof Response ? end(ok, bad, badC) : end(no, bad); if (navigator.onLine === false) return end(no, bad); if (C.length === AGAIN.length + 1 - left) T.push(setTimeout(go, 400)) };
  signal.addEventListener('abort', off, { once: true }); if (signal.aborted) return off(); go(); AGAIN.forEach((ms) => T.push(setTimeout(go, ms)));
});
// online: the chat goes to the small server of LPW Dynamics (server/worker.js), and the words come back one by one
async function far(messages, o) {
  let out = '', why = '', late = 0; const c = new AbortController(), off = () => c.abort(), slow = () => { clearTimeout(late); late = setTimeout(() => c.abort('slow'), 45000) };
  o.signal?.addEventListener('abort', off, { once: true }); slow();
  try {
    const r = await post_(JSON.stringify({ messages, deep: o.modelTier === 'complex' }), c.signal);
    if (r.status === 429) heard({ pct: 100, left: 0, reset: '' }); if (!r.ok || !r.body) throw { code: r.status === 429 ? 'full' : 'far', message: r.status + ' ' + (await r.text().catch(() => '')) };
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { done, value } = await rd.read(); slow(); buf += done ? '\n' : dec.decode(value, { stream: true }); const L = buf.split('\n'); buf = L.pop();
      for (const l of L) {
        if (!l.startsWith('data:')) continue; const x = l.slice(5).trim(); if (!x || x === '[DONE]') continue;
        let j; try { j = JSON.parse(x) } catch { continue }
        if (j.lpw) { heard(j.lpw); continue } const k = j.choices?.[0], s = k?.delta?.content ?? j.response ?? ''; if (k?.finish_reason) why = k.finish_reason;
        // a line that asks for a search is not shown, and nothing after it is waited for
        // the quick question wants one line: words that are not one mean that there is nothing to look up
        if (s) { out += s; if (o.brief && out.length > 30 && !out.includes('[[')) { rd.cancel().catch(() => {}); return { text: 'OK', why } } if (o.looks && LOOK.test(out)) { rd.cancel().catch(() => {}); return { text: out.trim(), why } } if (!o.looks || !/^\s*\[(\[[^\]]*)?$/.test(out)) o.onText?.({ text: out, delta: s }) }
      }
      if (done) break;
    }
    if (!out.trim()) throw { code: 'none2' }; return { text: out.trim(), why };
  } catch (e) {
    if (o.signal?.aborted) throw { code: 'cancelled', text: out }; console.warn('online', e?.code, e?.message || e);
    throw { code: e?.code && typeof e.code === 'string' ? e.code : navigator.onLine === false ? 'nonet' : 'far', text: out };
  } finally { clearTimeout(late); o.signal?.removeEventListener('abort', off) }
}
ask.limits = async () => ({ images: false, webSearch: true });
const downloads = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) } };
const has = { user: { id: async () => 'me' }, db, sample: ask, downloads };
self.claude = { use: async (k) => has[k] || null };
// everything this app keeps on the phone: chats, settings, the brain
self.WIPE = async () => { worker?.terminate(); worker = null; await tx('readwrite', (s) => s.clear()); try { for (const k of Object.keys(localStorage)) if (k.startsWith(who + ':')) localStorage.removeItem(k) } catch {} try { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) if (k.endsWith('.litertlm')) await d.removeEntry(k).catch(() => {}) } catch {} };
self.BRAIN = { pct: () => which === 'cloud' ? lim?.pct : undefined, cloud: !!CLOUD, able, use, clock, also: () => lim?.also || [], lim: () => { askLimit(); return lim_() }, which: () => which, state: () => state, start };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});   // asked at each opening: Chrome would put it off
// what the version before had begun to keep takes room for nothing
navigator.storageBuckets?.keys().then((K) => K.includes('litertlm-models') && navigator.storageBuckets.delete('litertlm-models')).catch(() => {});
if (which === 'cloud') askLimit();
const paid = () => ['cellular'].includes(navigator.connection?.type) || !!navigator.connection?.saveData;
if (which === 'cloud' || mem.get('has') === which) start(false); else { mem.set('try', null); if (mem.get('dl') === which && !paid()) start(true); else offer() }
})();
