// H.U.D.S.O.N. and N.O.R.A., by LPW Dynamics. The small server that answers the app: it takes the chat, asks Gemma 4 on Cloudflare, and sends the words back as they come.
// It keeps no message. It counts, for each day, how much of the free allowance is used, and it keeps for 90 days the answers that someone chose to report.
// Secrets of this Worker, all optional: GROQ_KEY (more answers), TAVILY_KEY (more searches), MISTRAL_KEY
const SITES = ['https://l17mai.github.io'];
const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const DAY = 10000, IN = 9091 / 1e6, OUT = 27273 / 1e6;   // free neurons a day, and what one token read or written costs (Cloudflare, December 2026)
// more free answers once Cloudflare has given its share. Each one is used only if its key was put in the settings of this Worker, as a secret: GROQ_KEY, MISTRAL_KEY
const ONE = 25, MORE = [
  { key: 'GROQ_KEY', name: 'Groq', url: 'https://api.groq.com/openai/v1/chat/completions', a: 100, models: [['openai/gpt-oss-120b', 'gpt-oss, an open model made by OpenAI'], ['qwen/qwen3.8-27b', 'Qwen, an open model made by Alibaba'], ['openai/gpt-oss-20b', 'gpt-oss, an open model made by OpenAI']] },
  { key: 'MISTRAL_KEY', name: 'Mistral', url: 'https://api.mistral.ai/v1/chat/completions', a: 1000, models: [['mistral-small-latest', 'a model made by Mistral AI, in France']] }
];
const has = (env) => MORE.filter((p) => env[p.key]), cap = (env) => DAY + ONE * has(env).reduce((n, p) => n + p.a * p.models.length, 0);
async function more(env, messages, deep) {
  for (const p of has(env)) for (const [model, made] of p.models) {
    const M = messages.map((m) => m.role === 'system' ? { ...m, content: m.content.replaceAll('Gemma 4, an open model made by Google', made) } : m);
    const r = await fetch(p.url, { method: 'POST', headers: { authorization: 'Bearer ' + env[p.key], 'content-type': 'application/json' }, body: JSON.stringify({ model, messages: M, stream: true, temperature: 0.7, max_tokens: deep ? 4000 : 1400, ...(/gpt-oss/.test(model) ? { reasoning_effort: deep ? 'high' : 'low' } : /qwen/.test(model) ? { reasoning_format: 'hidden' } : {}) }) }).catch(() => null);
    if (r?.ok && r.body) return r.body; console.warn(p.name, model, r?.status); await r?.body?.cancel().catch(() => {});
  }
  return null;
}
const day = () => new Date().toISOString().slice(0, 10);
const reset = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.toISOString() };
const view = (r, env) => { const n = r?.n || 0, m = r?.m || 0, all = cap(env), one = m > 4 ? Math.min(60, Math.max(12, n / m)) : ONE; return { pct: Math.min(100, Math.round(n / all * 100)), left: Math.max(0, Math.round((all - n) / one)), reset: reset(), also: has(env).map((p) => p.name) } };
async function count(env, n, m, full) {
  if (!env.DB) return null;
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS days (d TEXT PRIMARY KEY, n REAL NOT NULL, m INTEGER NOT NULL)').run();
    if (!n && !m && !full) return view(await env.DB.prepare('SELECT n, m FROM days WHERE d = ?').bind(day()).first(), env);
    return view(await env.DB.prepare('INSERT INTO days (d, n, m) VALUES (?1, ?2, ?3) ON CONFLICT(d) DO UPDATE SET n = ' + (full ? 'MAX(n, ?2)' : 'n + ?2') + ', m = m + ?3 RETURNING n, m').bind(day(), full || n, m).first(), env);
  } catch (e) { console.warn('count', e?.message); return null }
}
export default {
  async fetch(req, env, ctx) {
    const from = req.headers.get('origin') || '', known = SITES.includes(from);
    const head = { 'access-control-allow-origin': known ? from : SITES[0], 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
    const say = (t, status) => new Response(t, { status, headers: head });
    if (req.method === 'OPTIONS') return say(null, 204);
    if (req.method === 'GET') return new URL(req.url).pathname === '/use' ? new Response(JSON.stringify(await count(env, 0, 0)), { headers: { ...head, 'content-type': 'application/json', 'cache-control': 'no-store' } }) : say('LPW Dynamics is online.', 200);
    if (!known || req.method !== 'POST') return say('no', 403);
    let b; try { b = await req.json() } catch { return say('bad', 400) }
    const path = new URL(req.url).pathname;
    // a search on the web, by Tavily: with the key TAVILY_KEY first if there is one, else (or when its share is used up) the free access without a key. Only the search words go out
    if (path === '/find') {
      const q = String(b?.q || '').slice(0, 300).trim(); if (!q) return say('bad', 400);
      let r = null; for (const how of [env.TAVILY_KEY && { authorization: 'Bearer ' + env.TAVILY_KEY }, { 'x-tavily-access-mode': 'keyless' }]) {
        if (!how) continue; r = await fetch('https://api.tavily.com/search', { method: 'POST', headers: { 'content-type': 'application/json', ...how }, body: JSON.stringify({ query: q, max_results: 6 }) }).catch(() => null);
        if (r?.ok) break; console.warn('search', how.authorization ? 'with the key' : 'without a key', r?.status);
      }
      if (!r?.ok) return say('search ' + (r?.status || 'failed'), 502);
      const j = await r.json(); return new Response(JSON.stringify({ results: (j.results || []).slice(0, 6).map((x) => ({ url: x.url, title: x.title, content: String(x.content || '').slice(0, 1500) })) }), { headers: { ...head, 'content-type': 'application/json' } });
    }
    // an answer that someone reports: the answer, the reason and a note, never a name. To read them: Cloudflare, D1, lpw-usage, table reports
    if (path === '/report') {
      const f = (v, n) => String(v ?? '').slice(0, n).trim(), why = f(b?.why, 40), text = f(b?.text, 6000); if (!why || !text || !env.DB) return say('bad', 400);
      try {
        await env.DB.prepare('CREATE TABLE IF NOT EXISTS reports (at TEXT NOT NULL, app TEXT, why TEXT, note TEXT, answer TEXT)').run();
        await env.DB.prepare('DELETE FROM reports WHERE at < ?').bind(new Date(Date.now() - 90 * 864e5).toISOString()).run();
        if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE at >= ?').bind(day()).first())?.n >= 200) return say('too many today', 429);
        await env.DB.prepare('INSERT INTO reports (at, app, why, note, answer) VALUES (?, ?, ?, ?, ?)').bind(new Date().toISOString(), f(b?.app, 20), why, f(b?.note, 1000), text).run(); return say('kept', 200);
      } catch (e) { console.warn('report', e?.message); return say('not kept', 502) }
    }
    const messages = (Array.isArray(b?.messages) ? b.messages : []).slice(-40).map((m) => ({ role: ['system', 'assistant'].includes(m?.role) ? m.role : 'user', content: String(m?.content ?? '').slice(0, 16000) }));
    const size = messages.reduce((a, m) => a + m.content.length, 0);
    if (!messages.length || size > 60000) return say('too long', 413);
    let out, other = false; try { out = await env.AI.run(MODEL, { messages, stream: true, temperature: 0.7, max_completion_tokens: b.deep ? 4000 : 1400, chat_template_kwargs: { enable_thinking: !!b.deep } }) }
    catch (e) {
      const t = String(e?.message || e), full = /neuron|allocation|4006/i.test(t); if (full) await count(env, 0, 0, DAY);
      out = await more(env, messages, !!b.deep); other = !!out;
      if (!out) { if (full) await count(env, 0, 0, cap(env)); return say(t.slice(0, 200), full ? 429 : 502) }
    }
    // the words go through as they are; on the way they are counted
    const rd = out.getReader(), dec = new TextDecoder(), enc = new TextEncoder(); let buf = '', wrote = 0, real = null, done = false;
    const read = (t) => { buf += t; const L = buf.split('\n'); buf = L.pop(); for (const l of L) { if (!l.startsWith('data:')) continue; try { const j = JSON.parse(l.slice(5)), d = j.choices?.[0]?.delta; wrote += (d?.content || d?.reasoning_content || d?.reasoning || j.response || '').length; if (j.usage?.completion_tokens) real = j.usage } catch {} } };
    const end = () => { if (done) return null; done = true; return count(env, other ? ONE : real?.neurons ? real.neurons : real ? real.prompt_tokens * IN + real.completion_tokens * OUT : size / 3.7 * IN + wrote / 3.7 * OUT, 1) };
    return new Response(new ReadableStream({
      async pull(c) {
        try { const { value, done: over } = await rd.read(); if (!over) { read(dec.decode(value, { stream: true })); return c.enqueue(value) } const u = await end(); if (u) c.enqueue(enc.encode(`\n\ndata: ${JSON.stringify({ lpw: u })}\n\n`)); c.close() }
        catch (e) { ctx?.waitUntil?.(end() || Promise.resolve()); c.error(e) }
      },
      cancel(r) { ctx?.waitUntil?.(end() || Promise.resolve()); return rd.cancel(r).catch(() => {}) }
    }), { headers: { ...head, 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
  }
};
