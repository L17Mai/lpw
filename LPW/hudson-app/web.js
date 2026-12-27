/* ---- the web. This page cannot open other sites by itself, no page can, so two free services do it: Jina reads a link, Tavily searches. Only the link or the search words go out ---- */
(() => {
'use strict';
const T0 = (ms, s) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); s?.addEventListener('abort', () => c.abort(), { once: true }); return [c.signal, () => clearTimeout(t)] };
const get = async (u, o, ms, s) => { const [signal, end] = T0(ms, s); try { const r = await fetch(u, { ...o, signal }); if (!r.ok) throw Error('answer ' + r.status); return r } finally { end() } };
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } };
const TLD = 'com|fr|net|org|shop|io|be|ai|app|dev|eu|co|tv|info|me|uk|de|lu|es|it|ch|ae|store|news|gov|edu';
// the links in a message, also without https://
function links(t) {
  const out = []; t = String(t);
  for (const m of t.matchAll(/https?:\/\/[^\s<>"']+/gi)) out.push(m[0].replace(/[).,;:!?»\]]+$/, ''));
  for (const m of t.replace(/https?:\/\/\S+/gi, ' ').matchAll(new RegExp(`(?:^|[\\s("'«])((?:[a-z0-9-]+\\.)+(?:${TLD})(?:\\/[^\\s<>"']*)?)(?=$|[\\s)"'».,;:!?])`, 'gi'))) if (!/@/.test(m[0])) out.push('https://' + m[1].replace(/[.,;:!?]+$/, ''));
  return [...new Set(out)].filter((u) => { const h = host(u); return h.includes('.') && !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) }).slice(0, 2);
}
const tube = (u) => /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(u)?.[1] || '';
// a page as plain words: no pictures, no menus of bare links, nothing that could be taken for a command of the app
function plain(t) {
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[\s*\]\([^)]*\)/g, '').replace(/\[([^\][]*)\]\([^)]*\)/g, '$1').replace(/\[\[|\]\]/g, '').replace(/<\/?web[^>]*>/gi, '').replace(/https?:\/\/\S{60,}/g, '');
  const seen = new Set(), L = [];
  for (let l of t.split('\n')) { l = l.replace(/^\s*(?:[-*+]\s+)?(?:\[[ x]\]\s*)?/, (m) => /[-*+]/.test(m) ? '- ' : '').replace(/[ \t]+/g, ' ').trim(); if (!l || /^[-=*_#|\s]+$/.test(l) || (l.length > 3 && seen.has(l))) continue; seen.add(l); L.push(l) }
  return L.join('\n');
}
// a page of YouTube is mostly buttons and other videos: title, channel, date, description, chapters and a few comments are what matters
function video(raw, id) {
  const title = /^Title:\s*(.+)$/m.exec(raw)?.[1]?.replace(/ - YouTube$/, '').trim() || '', p = plain(raw.replace(/^[\s\S]*?Markdown Content:/, ''));
  const L = p.split('\n').filter((l) => !/^(-? ?)?(Back|Skip navigation|Search|Search with your voice|Sign in|Share|Copy link|Info|Shopping|Subscribe|Subscribed|Download|Save|Like|Dislike|Reply|Show less|Read more|Show more|Cancel|Confirm|View all|Transcript|Show transcript|Videos|About|Tap to unmute|Include playlist|Learn more|Sort (comments|by).*|Add a comment.*|Hide replies|\d+ replies|You're signed out|If playback.*|Videos you watch.*|Sign in to confirm.*|This helps protect.*|An error occurred.*|Live( Playlist.*)?|Now playing|Up next)$/i.test(l) && !/\bMix \(50\+\)|Live Playlist \(/.test(l));
  let at = L.findIndex((l) => /\b(subscribers|abonnés)\b/i.test(l)); if (at < 0) at = 0;
  return `Video on YouTube: ${title}\n${L.slice(Math.max(0, at - 1)).join('\n')}`;
}
async function read(u, s) {
  const id = tube(u); if (id) u = 'https://www.youtube.com/watch?v=' + id;
  let raw = '', title = '';
  try { raw = await (await get('https://r.jina.ai/' + u, {}, 25000, s)).text(); title = /^Title:\s*(.+)$/m.exec(raw)?.[1] || '' }
  catch (e) { if (s?.aborted) throw e; const r = await (await get('https://api.tavily.com/extract', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tavily-Access-Mode': 'keyless' }, body: JSON.stringify({ urls: [u] }) }, 25000, s)).json(); raw = r.results?.[0]?.raw_content || '' }
  const t = id ? video(raw, id) : plain(raw.replace(/^[\s\S]*?Markdown Content:/, '')); if (t.length < 40) throw Error('nothing to read there');
  return { url: u, title: (title || host(u)).replace(/ - YouTube$/, '').trim().slice(0, 140), text: t, video: !!id };
}
async function find(q, s) {
  try {
    const r = await (await get('https://api.tavily.com/search', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tavily-Access-Mode': 'keyless' }, body: JSON.stringify({ query: q, max_results: 5 }) }, 20000, s)).json();
    const R = (r.results || []).filter((x) => /^https?:/.test(x.url)).map((x) => ({ url: x.url, title: String(x.title || host(x.url)).slice(0, 140), text: plain(String(x.content || '')).slice(0, 1500) })); if (R.length) return R;
  } catch (e) { if (s?.aborted) throw e; console.warn('search', e?.message) }
  // when the free searches of this hour are used up, Wikipedia still answers
  const g = /[àâçéèêëîïôûùœ]|\b(le|la|les|est|une|des|qui|que|quel|quelle|pour|avec|combien)\b/i.test(q) ? 'fr' : 'en', w = await (await get(`https://${g}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&prop=extracts&exintro=1&explaintext=1&exlimit=3&gsrsearch=${encodeURIComponent(q)}`, {}, 12000, s)).json();
  return Object.values(w.query?.pages || {}).sort((a, b) => a.index - b.index).map((x) => ({ url: `https://${g}.wikipedia.org/?curid=${x.pageid}`, title: x.title + ' (Wikipedia)', text: String(x.extract || '').slice(0, 1500) })).filter((x) => x.text);
}
const ASKED = /\b(cherche|recherche|trouve[- ]moi|regarde sur (internet|le web|google)|v[ée]rifie sur|sur (internet|le web|google)|google|search|look ?up|look (it |this |that )?up|find out|on the (web|internet)|browse)\b/i;
const FACTS = /\b(actualit[ée]s?|news|m[ée]t[ée]o|weather|prix|price|co[uû]te|cost|combien co|dernier|derni[èe]re|latest|newest|recent|r[ée]cent|score|r[ée]sultat|match|sortie?|release|horaires?|ouvert|open(ing)? hours|adresse|20[2-9]\d|qui est|who is|c'est qui|quand (est|sort|a)|when (is|does|did)|where is|meilleure?s?|best|avis sur|reviews?)\b/i;
const query = (t, before) => { let q = t.replace(/https?:\/\/\S+/g, ' ').replace(/^\s*(hey |ok |salut |bonjour )?(hudson|nora)?[\s,]*/i, '').replace(/^(est-ce que )?(tu peux|peux-tu|can you|could you|please|stp)\s+/i, '').replace(/^(me |moi |m')?(cherche|chercher|recherche|rechercher|trouve|trouver|regarde|regarder|v[ée]rifie|search|look up|google|find out)[- ]?(moi|me|for)?\s*/i, '').replace(/\b(sur (internet|le web|google)|on the (web|internet)|s'il te pla[iî]t|stp|please)\b/gi, ' ').replace(/\s+/g, ' ').trim(); if (q.split(' ').length < 3 && before) q = (before.replace(/\s+/g, ' ').slice(0, 120) + ' ' + q).trim(); return q.slice(0, 300) };
// what a message needs from the web, before it goes to the brain. step: said on the screen while it happens
async function fetch_(say, before, on, step, s) {
  const U = links(say), asks = ASKED.test(say); if (!U.length && !(asks || on && FACTS.test(say))) return null;
  if (navigator.onLine === false) return { text: '<web>\nThe phone has no internet right now, so nothing could be looked up. Say so.\n</web>', src: [] };
  const src = [], P = []; let left = 9000;
  for (const u of U) { step(`Opened ${host(u)}`); try { const r = await read(u, s), t = r.text.slice(0, U.length > 1 ? 4500 : 9000); left -= t.length; src.push({ url: r.url, title: r.title }); P.push(`Page: ${r.title}\nAddress: ${r.url}\n${r.video ? 'You only have the page of this video: title, channel, description, chapters and comments. You did not see or hear the video itself, and you say so.\n' : ''}${t}`) } catch (e) { if (s?.aborted) throw e; P.push(`Address: ${u}\nThis page could not be opened (${String(e?.message || e).slice(0, 80)}). Some sites, like Instagram, do not let anyone read them without signing in. Say that you could not open it. Do not guess what is on it.`) } }
  if (!U.length) { const w = query(say, before); step('Searched the web'); let R = []; try { R = await find(w, s) } catch (e) { if (s?.aborted) throw e } if (!R.length) P.push(`The search for “${w}” gave nothing. Say so.`); for (const r of R) { const t = r.text.slice(0, Math.max(0, Math.min(1500, left))); if (!t) break; left -= t.length; src.push({ url: r.url, title: r.title }); P.push(`Result: ${r.title} (${host(r.url)})\n${t}`) } }
  return { text: `<web>\n${P.join('\n\n')}\n</web>`, src };
}
self.WEB = { links, tube, plain, video, read, find, query, fetch: fetch_, needs: (t, on) => links(t).length > 0 || ASKED.test(t) || on && FACTS.test(t) };
})();
