/* ---- the web. This page cannot open other sites by itself, no page can, so free services do it: Jina reads a link, Open-Meteo gives the weather, Google News the titles, Wikipedia and the server of LPW Dynamics the rest (a search by Tavily). Only the link or the search words go out ---- */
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
/* the weather: Open-Meteo, free, without a key. The days are those of the person, not of the town */
const SKY = (c) => c === 0 ? 'clear sky' : c <= 2 ? 'mostly sunny' : c === 3 ? 'cloudy' : c <= 48 ? 'fog' : c <= 57 ? 'drizzle' : c <= 67 ? 'rain' : c <= 77 ? 'snow' : c <= 82 ? 'showers' : c <= 86 ? 'snow showers' : 'thunderstorm';
const SUN = /\b(m[ée]t[ée]o|weather|forecast|quel temps|temps qu['’]il f|temp[ée]rature|(va|vas|il) (pleuvoir|pleut|neiger|neige)|will it (rain|snow)|raining)\b/i;
const WHEN = "demain|apr[èe]s[- ]demain|aujourd['’]hui|ce (?:soir|matin|week[- ]?end|midi)|cette (?:semaine|nuit)|cet apr[èe]s-midi|la semaine|maintenant|en ce moment|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|tomorrow|today|tonight|now|right now|this|next|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|pour|for the|dans|s['’]il|stp|please|et |and ";
function place(q) {
  q = q.replace(/[?!.;:,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const m = new RegExp(`(?:^|\\s)(?:(?:à|a|au|aux|en|in|at|for|sur|de)\\s+|d['’])(?!la m|quel|temp)(\\p{L}[\\p{L}'’ -]*?)(?=\\s+(?:${WHEN})|\\s*$)`, 'iu');
  const cut = q.replace(/^.*?(?:m[ée]t[ée]o|weather|temps qu['’]il f\S+|quel temps|temp[ée]ratures?|pleu\S*|neig\S*|pluie|rain\S*|froid|chaud)/iu, ' '), x = m.exec(cut) || m.exec(q);
  const p = (x ? x[1] : cut).replace(new RegExp(`(^|\\s)(?:${WHEN}|il|fait|fera|sera|will|be|is|it|the|le|la|les|prévisions?|forecast|of|du|à|a)(?=\\s|$)`, 'giu'), ' ').replace(/\s+/g, ' ').trim();
  return p.length > 1 && p.length < 50 ? p : '';
}
// a whole country is not one place: its main towns stand for it
const TOWNS = { FR: 'Paris 48.85 2.35|Lille 50.63 3.06|Strasbourg 48.58 7.75|Lyon 45.76 4.84|Bordeaux 44.84 -0.58|Marseille 43.30 5.37', LU: 'Luxembourg 49.61 6.13|Clervaux 50.05 6.03', BE: 'Brussels 50.85 4.35|Antwerp 51.22 4.40|Liège 50.63 5.57', CH: 'Geneva 46.20 6.15|Zurich 47.37 8.54|Lugano 46.00 8.95', DE: 'Berlin 52.52 13.40|Hamburg 53.55 9.99|Cologne 50.94 6.96|Munich 48.14 11.58', ES: 'Madrid 40.42 -3.70|Barcelona 41.39 2.17|Seville 37.39 -5.98|Bilbao 43.26 -2.93', IT: 'Milan 45.46 9.19|Rome 41.89 12.48|Naples 40.85 14.27|Palermo 38.12 13.36', PT: 'Lisbon 38.72 -9.14|Porto 41.15 -8.61|Faro 37.02 -7.93', GB: 'London 51.51 -0.13|Manchester 53.48 -2.24|Edinburgh 55.95 -3.19', IE: 'Dublin 53.35 -6.26|Cork 51.90 -8.47', NL: 'Amsterdam 52.37 4.90|Rotterdam 51.92 4.48', GR: 'Athens 37.98 23.73|Thessaloniki 40.64 22.94|Heraklion 35.34 25.13', TR: 'Istanbul 41.01 28.98|Ankara 39.93 32.86|Antalya 36.90 30.70', MA: 'Casablanca 33.57 -7.59|Marrakesh 31.63 -7.98|Tangier 35.76 -5.83', TN: 'Tunis 36.81 10.18|Sfax 34.74 10.76', DZ: 'Algiers 36.75 3.06|Oran 35.70 -0.63', EG: 'Cairo 30.04 31.24|Alexandria 31.20 29.92|Hurghada 27.26 33.81', AE: 'Abu Dhabi 24.45 54.38|Dubai 25.20 55.27|Fujairah 25.13 56.33', SA: 'Riyadh 24.71 46.68|Jeddah 21.49 39.19', QA: 'Doha 25.29 51.53', TH: 'Bangkok 13.75 100.50|Chiang Mai 18.79 98.98|Phuket 7.88 98.39', VN: 'Hanoi 21.03 105.85|Da Nang 16.05 108.22|Ho Chi Minh City 10.82 106.63', JP: 'Tokyo 35.68 139.69|Osaka 34.69 135.50|Sapporo 43.06 141.35', CN: 'Beijing 39.90 116.41|Shanghai 31.23 121.47|Guangzhou 23.13 113.26', IN: 'Delhi 28.65 77.23|Mumbai 19.08 72.88|Bangalore 12.97 77.59', ID: 'Jakarta -6.21 106.85|Denpasar -8.65 115.22', US: 'New York 40.71 -74.01|Miami 25.77 -80.19|Chicago 41.85 -87.65|Denver 39.74 -104.98|Los Angeles 34.05 -118.24', CA: 'Montreal 45.51 -73.59|Toronto 43.70 -79.42|Vancouver 49.25 -123.12', MX: 'Mexico City 19.43 -99.13|Cancún 21.17 -86.85', BR: 'São Paulo -23.55 -46.64|Rio de Janeiro -22.91 -43.18|Brasília -15.78 -47.93', AU: 'Sydney -33.87 151.21|Melbourne -37.81 144.96|Brisbane -27.47 153.03|Perth -31.95 115.86', ZA: 'Cape Town -33.93 18.42|Johannesburg -26.20 28.04' };
const day_ = (D, i) => `${Math.round(D.temperature_2m_min[i])} to ${Math.round(D.temperature_2m_max[i])} °C, ${SKY(D.weather_code[i])}, rain ${D.precipitation_probability_max[i] ?? 0} %`;
async function weather(q, s) {
  const p = place(q); if (!p) return { text: 'The person did not say for which town. Ask which one.' };
  const g = (await (await get(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=${encodeURIComponent(p)}`, {}, 12000, s)).json()).results?.[0]; if (!g) return null;
  const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
  const name = (d) => `${d === iso(0) ? 'Today, ' : d === iso(1) ? 'Tomorrow, ' : ''}${new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  if (/^PCL/.test(g.feature_code || '') && TOWNS[g.country_code]) {
    const C = TOWNS[g.country_code].split('|').map((x) => /^(.+) (\S+) (\S+)$/.exec(x).slice(1));
    let W = await (await get(`https://api.open-meteo.com/v1/forecast?latitude=${C.map((c) => c[1])}&longitude=${C.map((c) => c[2])}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=5`, {}, 12000, s)).json(); W = [].concat(W);
    return { url: 'https://open-meteo.com/', title: `Weather in ${g.name}, main towns`, text: W[0].daily.time.map((d) => `${name(d)}:\n` + W.map((w, k) => { const i = w.daily.time.indexOf(d); return i < 0 ? '' : `- ${C[k][0]}: ${day_(w.daily, i)}` }).filter(Boolean).join('\n')).join('\n') };
  }
  const w = await (await get(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=7`, {}, 12000, s)).json(), D = w.daily;
  return { url: 'https://open-meteo.com/', title: `Weather in ${g.name}${g.country ? ', ' + g.country : ''}`, text: `Now: ${Math.round(w.current.temperature_2m)} °C, ${SKY(w.current.weather_code)}, wind ${Math.round(w.current.wind_speed_10m)} km/h.\n` + D.time.map((d, i) => `${name(d)}: ${day_(D, i)}`).join('\n') };
}
const FR = (q) => /[àâçéèêëîïôûùœ]|\b(le|la|les|est|une|des|qui|que|quel|quelle|pour|avec|combien|actus?)\b/i.test(q) ? 'fr' : 'en';
const flat_ = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = (q) => [...new Set(flat_(q).match(/[a-z0-9]{3,}/g) || [])].filter((w) => !/^(les|des|une|est|que|qui|quoi|quel|quelle|quels|quelles|sont|ont|suis|fait|faire|cest|sais|peux|veux|cherche|about|are|any|pour|avec|sur|dans|the|and|for|what|who|how|when|where|combien|prix|actualites?|news|actus?|dernieres?|latest|aujourdhui|today|demain|dit|moi|son|ses|ces|pas|plus)$/.test(w));
// the titles of the day: the public news feed of Google, read by Jina
async function news(q, s) {
  const fr = FR(q) === 'fr', w = words(q).join(' '), u = `https://news.google.com/rss${w ? '/search' : ''}?hl=${fr ? 'fr' : 'en'}&gl=${fr ? 'FR' : 'US'}&ceid=${fr ? 'FR:fr' : 'US:en'}${w ? '&q=' + encodeURIComponent(w) : ''}`, raw = await (await get('https://r.jina.ai/' + u, {}, 20000, s)).text(), out = [];
  for (const b of raw.split(/^### /m).slice(1)) { const t = /^\[(.+?)\]\((https?:[^)]+)\)/.exec(b), d = /\w{3}, (\d{1,2} \w{3} \d{4})/.exec(b); if (t) out.push({ t: t[1], d: d ? new Date(d[1]) : null, s: d?.[1] || '' }) }
  const L = out.sort((a, b) => (b.d || 0) - (a.d || 0)).slice(0, 10); return L.length ? { url: 'https://news.google.com/' + (w ? 'search?q=' + encodeURIComponent(w) : ''), title: 'Google News' + (w ? ': ' + w : ''), text: 'Titles only, the articles themselves were not read:\n' + L.map((x) => `- ${x.t} (${x.s})`).join('\n') } : null;
}
// a search on YouTube: its page of results, read by Jina. Chapters and pictures are left out
async function videos(q, s) {
  const raw = await (await get('https://r.jina.ai/https://www.youtube.com/results?search_query=' + encodeURIComponent(q), {}, 25000, s)).text(), out = new Map(), P = raw.split(/^### /m);
  for (let i = 1; i < P.length && out.size < 8; i++) {
    const m = /^\[(.+?)\]\((https:\/\/www\.youtube\.com\/(?:watch\?v=|shorts\/)([\w-]{11})[^\s)]*) "/.exec(P[i]); if (!m || out.has(m[3])) continue;
    const b = P[i].slice(m[0].length), short = m[2].includes('/shorts/'), by = /^\[([^\]]+)\]\(https:\/\/www\.youtube\.com\/(?:@|channel\/)/m.exec(b)?.[1] || '', ago_ = /([\d.,]+[KMB]?)(?: views ·)? ((?:Streamed )?\d+\s?(?:min|mo|[hdwy])\w* ago)/.exec(b), long = /(\d{1,2}(?::\d{2}){1,2}) \1 Now playing\]\([^)]*\)\s*$/.exec(P[i - 1])?.[1] || '', about = /^\[([^\]]{20,400})\]\(https:\/\/www\.youtube\.com\/results/m.exec(b)?.[1] || '';
    out.set(m[3], { url: short ? 'https://www.youtube.com/shorts/' + m[3] : 'https://www.youtube.com/watch?v=' + m[3], title: plain(m[1]).slice(0, 140), text: [by && 'channel ' + by, short ? 'short video' : long && 'length ' + long, ago_ && `${ago_[1]} views, ${ago_[2]}`, about && plain(about)].filter(Boolean).join('; ') });
  }
  return [...out.values()];
}
async function find(q, s) {
  const safe = async (f) => { try { return await f() } catch (e) { if (s?.aborted) throw e; console.warn('search', e?.message); return null } };
  if (SUN.test(q)) { const w = await safe(() => weather(q, s)); if (w) return [w] }
  const isNews = /\b(actualit[ée]s?|actus?|news|quoi de neuf|headlines|infos? du jour)\b/i.test(q); if (isNews) { const n = await safe(() => news(q, s)); if (n) return [n] }
  // a real search, by the server of LPW Dynamics
  if (self.CLOUD_) { const r = await safe(async () => (await (await get(self.CLOUD_.replace(/\/+$/, '') + '/find', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q }) }, 15000, s)).json())); const R = (r?.results || []).filter((x) => /^https?:/.test(x.url)).map((x) => ({ url: x.url, title: String(x.title || host(x.url)).slice(0, 140), text: plain(String(x.content || '')).slice(0, 1500) })); if (R.length) return R }
  // without it: Wikipedia and the titles of the news, and only what really speaks of the question
  const W = words(q), near = (t) => { t = flat_(t); return W.filter((w) => t.includes(w)).length >= Math.ceil(W.length / 2) }, g = FR(q);
  const wk = await safe(async () => (await (await get(`https://${g}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&prop=extracts&exintro=1&explaintext=1&exlimit=3&gsrsearch=${encodeURIComponent(W.join(' ') || q)}`, {}, 12000, s)).json()));
  const out = Object.values(wk?.query?.pages || {}).sort((a, b) => a.index - b.index).map((x) => ({ url: `https://${g}.wikipedia.org/?curid=${x.pageid}`, title: x.title + ' (Wikipedia)', text: String(x.extract || '').slice(0, 1500) })).filter((x) => x.text && near(x.title + ' ' + x.text));
  if (!isNews) { const n = await safe(() => news(q, s)); if (n) out.push(n) }
  return out;
}
const TUBE = /\b(youtube|youtubeurs?|youtubers?)\b/i;
const ASKED = /\b(sur youtube|on youtube|cherche|recherche|trouve[- ]moi|regarde sur (internet|le web|google)|v[ée]rifie sur|sur (internet|le web|google)|google|search|look ?up|look (it |this |that )?up|find out|on the (web|internet)|browse)\b/i;
const FACTS = /\b(actualit[ée]s?|news|m[ée]t[ée]o|weather|prix|price|co[uû]te|cost|combien co|(va|il) pleuvoir|will it (rain|snow)|quel temps|quoi de neuf|actus?|dernier|derni[èe]re|latest|newest|recent|r[ée]cent|score|r[ée]sultat|match|sortie?|release|horaires?|ouvert|open(ing)? hours|adresse|20[2-9]\d|qui est|who is|c'est qui|quand (est|sort|a)|when (is|does|did)|where is|meilleure?s?|best|avis sur|reviews?)\b/i;
const query = (t, before) => { let q = t.replace(/https?:\/\/\S+/g, ' ').replace(/^\s*(hey |ok |salut |bonjour )?(hudson|nora)?[\s,]*/i, '').replace(/^(est-ce que )?(tu peux|peux-tu|can you|could you|please|stp)\s+/i, '').replace(/^(me |moi |m')?(cherche|chercher|recherche|rechercher|trouve|trouver|regarde|regarder|v[ée]rifie|search|look up|google|find out)[- ]?(moi|me|for)?\s*/i, '').replace(/\b(sur (internet|le web|google|youtube)|on (the (web|internet)|youtube)|s'il te pla[iî]t|stp|please)\b/gi, ' ').replace(/\s+/g, ' ').trim(); if (q.split(' ').length < 3 && before) q = (before.replace(/\s+/g, ' ').slice(0, 120) + ' ' + q).trim(); return q.slice(0, 300) };
// what a message needs from the web, before it goes to the brain. step: said on the screen while it happens
async function fetch_(say, before, on, step, s) {
  const U = links(say), asks = ASKED.test(say); if (!U.length && !(asks || on && FACTS.test(say))) return null;
  if (navigator.onLine === false) return { text: '<web>\nThe phone has no internet right now, so nothing could be looked up. Say so.\n</web>', src: [] };
  const src = [], P = []; let left = 9000;
  for (const u of U) { step(`Opened ${host(u)}`); try { const r = await read(u, s), t = r.text.slice(0, U.length > 1 ? 4500 : 9000); left -= t.length; src.push({ url: r.url, title: r.title }); P.push(`Page: ${r.title}\nAddress: ${r.url}\n${r.video ? 'You only have the page of this video: title, channel, description, chapters and comments. You did not see or hear the video itself, and you say so.\n' : ''}${t}`) } catch (e) { if (s?.aborted) throw e; P.push(`Address: ${u}\nThis page could not be opened (${String(e?.message || e).slice(0, 80)}). Some sites, like Instagram, do not let anyone read them without signing in. Say that you could not open it. Do not guess what is on it.`) } }
  if (!U.length) { const w = query(say, before), t = await look(TUBE.test(say) ? 'youtube' : 'search', w, step, s, null, left); P.push(t.text); src.push(...t.src) }
  return { text: `<web>\n${P.join('\n\n')}\n</web>`, src };
}
/* what he looks up by himself while he answers: search, youtube, news, weather or open. seen: all that was said and found so far. An address that was never seen is not opened, so that a page can not send him somewhere with what he knows */
async function look(kind, what, step, s, seen, room = 6000) {
  what = String(what).trim(); const none = (t) => ({ text: t, src: [] }), safe = async (f) => { try { return await f() } catch (e) { if (s?.aborted) throw e; console.warn('look', kind, e?.message); return null } };
  if (navigator.onLine === false) return none('The phone has no internet right now, so nothing could be looked up. Say so.');
  if (kind === 'open') {
    const u = /^https?:\/\//i.test(what) ? what : 'https://' + what, L = links(u)[0]; if (!L) return none('This address cannot be opened.');
    const p = new URL(L), known = !seen || seen.includes(L) || seen.includes(L.replace(/\/$/, '')) || tube(L) && seen.includes(tube(L)) || (p.pathname === '/' && !p.search && !p.hash) || /(^|\.)wikipedia\.org$/.test(p.hostname) && !p.search;
    if (known) {
      step(`Opened ${host(L)}`); const r = await safe(() => read(L, s));
      return r ? { text: `Page: ${r.title}\nAddress: ${r.url}\n${r.video ? 'You only have the page of this video: title, channel, description, chapters and comments. You did not see or hear the video itself, and you say so.\n' : ''}${r.text.slice(0, room)}`, src: [{ url: r.url, title: r.title }] } : none(`Address: ${L}\nThis page could not be opened. Do not guess what is on it.`);
    }
    let way = p.pathname; try { way = decodeURIComponent(way) } catch {}
    kind = 'search'; what = (host(L) + ' ' + way.replace(/[/_+.-]+/g, ' ')).trim().slice(0, 120);
  }
  if (kind === 'youtube') {
    step('Searched YouTube'); const R = await safe(() => videos(what, s));
    if (R?.length) return { text: `Videos found on YouTube for “${what}”. You only have this list: never say or suggest that you watched them. It is enough to recommend some, so do not open them one by one. Give the links of the ones you name:\n` + R.map((r) => `- ${r.title}\n  ${r.url}\n  ${r.text}`).join('\n').slice(0, room), src: R.slice(0, 5).map(({ url, title }) => ({ url, title })) };
    what += ' youtube'; kind = 'search';
  }
  step(kind === 'news' ? 'Read the news' : kind === 'weather' ? 'Checked the weather' : 'Searched the web');
  let R = kind === 'news' ? [await safe(() => news(what, s))] : kind === 'weather' ? [await safe(() => weather('météo à ' + what, s))] : null; R = (R || []).filter(Boolean); if (!R.length) R = await safe(() => find(kind === 'weather' ? 'météo à ' + what : what, s)) || [];
  if (!R.length) return none(`The search for “${what}” gave nothing. Say so.`);
  const P = [], src = []; let left = room; for (const r of R) { const t = r.text.slice(0, Math.max(0, Math.min(2600, left))); if (!t) break; left -= t.length; if (r.url) src.push({ url: r.url, title: r.title }); P.push(r.url ? `Result: ${r.title}\nAddress: ${r.url}\n${t}` : t) }
  return { text: P.join('\n\n'), src };
}
self.WEB = { look, videos, place, weather, news, links, tube, plain, video, read, find, query, fetch: fetch_, needs: (t, on) => links(t).length > 0 || ASKED.test(t) || on && FACTS.test(t) };
})();
