// The opening of Master Terminal, about 3 seconds, at every start of the app. A line writes L, P and W, the letters fill, the last arm of the W goes up, and Dynamics slides out
// from behind it. Then the name goes to its place in the corner. A click or a key skips it.
(function (root) {
'use strict';
const b = document.getElementById('boot'), still = matchMedia('(prefers-reduced-motion: reduce)').matches; const root_ = document.documentElement, nora = root_.dataset.who === 'nora';
// the chosen theme, before anything is drawn
try { const u = JSON.parse(localStorage.getItem(root_.dataset.who + ':ui') || '{}'), t = u.theme || 'dark'; root_.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:light)').matches ? 'light' : 'dark') : t; if (u.accent) root_.dataset.accent = u.accent; if (u.zoom) root_.style.setProperty('--z', u.zoom) } catch { }
const cs = getComputedStyle(root_), BG = cs.getPropertyValue('--bg').trim() || '#050607', PEN = cs.getPropertyValue('--blue2').trim() || '#8fc6ff'; let okShow, okDone;
root.BOOT = { show: new Promise(r => okShow = r), done: new Promise(r => okDone = r) };
const html = document.documentElement, over = () => { html.classList.remove('booting', 'waiting'); b.remove(); okShow(); okDone() };
let off = 0; try { off = (localStorage.getItem('lpw:boot') ?? localStorage.getItem(document.documentElement.dataset.who + ':boot')) === '0' } catch { }
if (still || off) { over(); return }
html.classList.add('booting', 'waiting');
const bl = b.querySelector('.bl0'), sv = b.querySelector('.lg0'), wd = b.querySelector('.bl0 span'), NS = 'http://www.w3.org/2000/svg', el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e };
const L = 'M0 0L17.5 0L17.5 55L52 55L47.98 70L0 70Z', P = 'M59 0H99C114 0 123 9.5 123 23.5S114 47 99 47H76.5V70H59ZM76.5 14.5V32.5H98C103.5 32.5 106 29 106 23.5S103.5 14.5 98 14.5Z';
// the W, with its last arm h units above the other letters. In the logo, h is 20
const ax = y => 199.36 - (y + 20) * 16.57 / 73.02, cx = y => 216.86 - (y + 20) * 24.12 / 90, W = h => `M127 0L144.5 0L155.71 53.02L160.5 15L178 15L182.79 53.02L${ax(-h).toFixed(2)} ${(-h).toFixed(2)}L${cx(-h).toFixed(2)} ${(-h).toFixed(2)}L192.74 70L175.24 70L169.25 35.24L163.26 70L145.76 70Z`;
wd.style.paddingBottom = '.24em'; wd.style.marginBottom = '-.24em'; sv.innerHTML = ''; const G = [L, P, W(0)].map(d => ({ f: el('path', { d, opacity: 0 }, sv), o: el('path', { d, style: 'fill:none', stroke: PEN, 'stroke-width': 1.1, 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, sv) }));
const p = (t, a, z) => Math.max(0, Math.min(1, (t - a) / (z - a))), io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, expo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
let room = 0;
function frame(t) {
  if (!room || t < .1) room = (wd.offsetWidth + parseFloat(getComputedStyle(bl).columnGap || 0)) / 2;
  const up = 20 * expo(p(t, 1.95, 2.95));
  G.forEach((g, i) => { g.o.setAttribute('stroke-dashoffset', 1 - io(p(t, .25 + i * .26, 1.35 + i * .26))); g.o.setAttribute('opacity', 1 - p(t, 1.55 + i * .12, 2.05 + i * .12)); g.f.setAttribute('opacity', io(p(t, 1.15 + i * .2, 1.85 + i * .2))); if (i === 2) { const d = W(up); g.f.setAttribute('d', d); g.o.setAttribute('d', d) } });
  const q = 1 - Math.pow(1 - p(t, 2.5, 3.75), 3.4), e = q * 118; bl.style.transform = `translateX(${(room * (1 - q)).toFixed(2)}px)`; wd.style.maskImage = q >= 1 ? '' : `linear-gradient(90deg,#000 ${(e - 18).toFixed(1)}%,#0000 ${e.toFixed(1)}%)`; wd.style.transform = `translateX(${((1 - q) * -.55).toFixed(3)}em)`; wd.style.visibility = q ? '' : 'hidden'
}
// to its place in the corner
let gone = 0;
async function fly() {
  if (gone) return; gone = 1; frame(9); bl.style.transform = wd.style.transform = ''; wd.style.maskImage = wd.style.paddingBottom = wd.style.marginBottom = ''; okShow(); html.classList.remove('waiting'); const A = [], seen = e => { const r = e?.getBoundingClientRect(); return r && r.width && r.left >= 0 && getComputedStyle(e.closest('.brand')).display !== 'none' && !(e.closest('#left') && document.body.classList.contains('noleft')) ? e : null }, top = ['#left .brand', '#top .brand'].map(s => document.querySelector(s)).find(e => seen(e?.querySelector('svg')));
  for (const [e, q] of [[sv, top?.querySelector('svg')], [wd, top?.querySelector('span')]]) { const f = e.getBoundingClientRect(), z = q?.getBoundingClientRect(), k = { duration: 850, easing: 'cubic-bezier(.65,0,.12,1)', fill: 'forwards' }; e.style.transformOrigin = '0 0'; A.push(z?.width ? e.animate([{ transform: 'none' }, { transform: `translate(${z.left - f.left}px,${z.top - f.top}px) scale(${z.width / f.width},${z.height / f.height})` }], k) : e.animate([{ opacity: 1 }, { opacity: 0 }], k)) }
  A.push(b.animate([{ backgroundColor: BG }, { backgroundColor: BG, offset: .25 }, { backgroundColor: 'transparent' }], { duration: 850, fill: 'forwards' }));
  await Promise.race([Promise.all(A.map(x => x.finished)).catch(() => { }), new Promise(r => setTimeout(r, 1400))]); over()
}
// as soon as Dynamics is written, it leaves for the corner
root.BOOT.frame = frame; let T0 = 0; const tick = n => { if (gone) return; if (!T0) { T0 = n; setTimeout(fly, 8000) } const t = (n - T0) / 1000 * 1.2; if (t >= 3.77) { fly(); return } frame(Math.max(0, t)); requestAnimationFrame(tick) }; frame(0); requestAnimationFrame(tick);
b.addEventListener('click', fly); const key = e => { if (gone) { removeEventListener('keydown', key, true); return } e.preventDefault(); e.stopPropagation(); fly(); removeEventListener('keydown', key, true) }; addEventListener('keydown', key, true)
})(self);
