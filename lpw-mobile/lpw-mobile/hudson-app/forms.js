// The two persons of Master Terminal V5.1, drawn on the graphics card.
// Hudson: an instrument. Nine rings on one axis, and every mark on them is a real figure (visits, margins, launch tasks, notes, e-mails).
//         He turns to face you when he listens, his rings come apart when he thinks or speaks, and his voice opens the middle.
// Nora:   one single line that never stops, wound into a shell. Her voice moves it, and her thoughts run along it.
(function (root) {
'use strict';
const TAU = Math.PI * 2, rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20261226), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// ---- a small toolbox: programs, buffers, glow
function Stage(cv, cap) {
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const HF = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) } for (let i = 0; i < 4; i++)gl.bindAttribLocation(p, i, 'abcd'[i]); gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = gl.getUniformLocation(p, a.name) } return { p, u } };
  const buf = (data, sizes) => { const v = gl.createVertexArray(), b = gl.createBuffer(), st = sizes.reduce((x, y) => x + y, 0); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); const o = { v, n: 0, set(d) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d instanceof Float32Array ? d : new Float32Array(d), gl.STATIC_DRAW); o.n = d.length / st } }; o.set(data); let off = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, st * 4, off * 4); off += s }); gl.bindVertexArray(null); return o };
  const tri = buf([-1, -1, 3, -1, -1, 3], [2]), QV = 'in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
  const BL = prog(QV, 'in vec2 v;uniform sampler2D s;uniform vec2 d;out vec4 o;void main(){vec3 c=texture(s,v).rgb*.227;c+=(texture(s,v+d*1.385).rgb+texture(s,v-d*1.385).rgb)*.316;c+=(texture(s,v+d*3.231).rgb+texture(s,v-d*3.231).rgb)*.0703;o=vec4(c,1.);}');
  const CO = prog(QV, 'in vec2 v;uniform sampler2D s,x,y;uniform float g,m;out vec4 o;void main(){vec3 c=texture(s,v).rgb+texture(x,v).rgb*.75*g+texture(y,v).rgb*1.05*g;c=1.-exp(-c*1.18);c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.12);c=max(c,0.);if(m>.5)c*=smoothstep(.5,.34,length(v-.5));o=vec4(c,max(c.r,max(c.g,c.b)));}');
  let T = null; const mk = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); HF ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h } };
  const S = { gl, prog, buf, tri, W: 0, H: 0, Q: 1, glow: 1,
    size() { const r = { width: cv.offsetWidth, height: cv.offsetHeight }; if (r.width < 4 || r.height < 4) return false; let q = Math.min(S.cap || cap || 1.75, root.devicePixelRatio || 1); q = Math.min(q, Math.sqrt(2.3e6 / (r.width * r.height))); const w = Math.max(2, r.width * q | 0), h = Math.max(2, r.height * q | 0); S.W = r.width; S.H = r.height; S.Q = q; if (T && cv.width === w && cv.height === h) return true; cv.width = w; cv.height = h; if (T) for (const x of T) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f) } const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2), c = Math.max(2, w >> 4), d = Math.max(2, h >> 4); T = [mk(w, h), mk(a, b), mk(a, b), mk(c, d), mk(c, d)]; return true },
    begin() { gl.bindFramebuffer(gl.FRAMEBUFFER, T[0].f); gl.viewport(0, 0, T[0].w, T[0].h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE) },
    end() { gl.disable(gl.BLEND); gl.bindVertexArray(tri.v); const blur = (s, d, x, y) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.useProgram(BL.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform1i(BL.u.s, 0); gl.uniform2f(BL.u.d, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3) };
      blur(T[0], T[1], 1.6 / T[0].w, 1.6 / T[0].h); blur(T[1], T[2], 1 / T[1].w, 0); blur(T[2], T[1], 0, 1 / T[1].h); blur(T[1], T[3], 1.6 / T[1].w, 1.6 / T[1].h); for (const k of [.8, 1, 1.15]) { blur(T[3], T[4], 0, k / T[3].h); blur(T[4], T[3], k / T[3].w, 0) }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(CO.p);[T[0], T[1], T[3]].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t) }); gl.uniform1i(CO.u.s, 0); gl.uniform1i(CO.u.x, 1); gl.uniform1i(CO.u.y, 2); gl.uniform1f(CO.u.g, S.glow); gl.uniform1f(CO.u.m, S.round ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null) },
    draw(p, b, m, U) { gl.useProgram(p.p); for (const k in U) { const l = p.u[k], x = U[k]; if (l == null) continue; typeof x === 'number' ? gl.uniform1f(l, x) : x.length === 2 ? gl.uniform2fv(l, x) : x.length === 3 ? gl.uniform3fv(l, x) : x.length === 4 ? gl.uniform4fv(l, x) : gl.uniform1fv(l, x) } gl.bindVertexArray(b.v); gl.drawArrays(m, 0, b.n) } };
  return S;
}


const VIEW = `uniform vec4 uV;uniform vec2 uR,uA;uniform float uT,uL,uHear,uThink,uPx,uB[16];
float band(float x){x=clamp(x,0.,.999)*15.;int i=int(x);return mix(uB[i],uB[min(15,i+1)],fract(x));}
vec3 rot(vec3 p){float c=cos(uR.y),s=sin(uR.y);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);c=cos(uR.x);s=sin(uR.x);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}
vec4 proj(vec3 p){float d=4.6/(4.6-p.z);return vec4(uV.xy+p.xy*d*uV.zw,d,p.z);}`;

// ---- Hudson
const RG = 11, ICE = [.80, .92, 1], BLU = [.10, .44, 1], LIT = [.36, .72, 1], AMB = [1, .50, .06], RED = [1, .22, .15], DIM = [.30, .42, .52];
// how far each ring stands along the axis, from the front (the voice) to the back (the dial)
const DEEP = [.62, .50, .40, .27, .12, -.04, -.19, -.34, -.50, 0, .74], SPIN = [.10, -.05, .16, 0, .022, -.035, .028, -.018, 0, 0, 0];
// how far, and how fast, each ring goes up or down while he speaks: the voice in the middle a little, the big rings a lot, the dial hardly
const LIFT = [.05, .09, .13, .20, .24, .22, .24, .20, .07], PACE = [1.9, 2.3, 1.7, 2.1, 1.55, 2.4, 1.8, 2.2, 1.3];
function Instrument(S, o) {
  const { gl } = S;
  // lines: two ends in polar coordinates. r0 t0 r1 t1 | ring of each end, ring that turns it, width | colour, light | voice band, group of figures
  const LP = S.prog(`in vec4 a;in vec4 b;in vec4 c;in vec2 d;${VIEW}uniform float uZ[${RG}],uS[${RG}],uG[8];out vec4 k;out float e;
vec3 at(float r,float t,float g){int i=int(b.z+.5);float q=t+uS[i];return rot(vec3(cos(q)*r,sin(q)*r,uZ[int(g+.5)]));}
void main(){int v=gl_VertexID%6;float u=(v==2||v==3||v==5)?1.:0.,s=(v==1||v==4||v==5)?1.:-1.;float bn=d.x<0.?0.:band(d.x);
vec4 p=proj(at(a.x,a.y,b.x)),q=proj(at(a.z+bn*.115,a.w,b.y));vec2 t=normalize((q.xy-p.xy)*uA+1e-6),n=vec2(-t.y,t.x);vec4 m=mix(p,q,u);float w=max(b.w*uPx*mix(.8,1.15,smoothstep(-.6,.9,m.w)),1.05);
float g=uG[int(d.y+.5)];k=vec4(c.rgb,c.a*min(1.,b.w*uPx*1.2)*mix(.42,1.12,smoothstep(-1.,.8,m.w))*(.86+g*1.5+uL*.22)*(1.+bn*1.6));e=s*(w+1.)/w;gl_Position=vec4(m.xy+n*s*(w+1.)*.5/uA*2.,0.,1.);}`,
    'in vec4 k;in float e;out vec4 o;void main(){o=vec4(k.rgb*k.a*smoothstep(1.,.45,abs(e)),1.);}');
  // plates: pieces of ring, solid. r t ring turner | colour light | voice band, group
  const FP = S.prog(`in vec4 a;in vec4 b;in vec2 c;${VIEW}uniform float uZ[${RG}],uS[${RG}],uG[8];out vec3 k;void main(){float q=a.y+uS[int(a.w+.5)],bn=c.x<0.?0.:band(c.x);vec4 p=proj(rot(vec3(cos(q)*(a.x+bn*.10),sin(q)*(a.x+bn*.10),uZ[int(a.z+.5)])));float g=uG[int(c.y+.5)];k=b.rgb*b.a*mix(.45,1.1,smoothstep(-1.,.8,p.w))*(.85+g*1.3+uL*.2+bn);gl_Position=vec4(p.xy,0.,1.);}`,
    'in vec3 k;out vec4 o;void main(){o=vec4(k,1.);}');
  // the light in the middle
  const GP = S.prog(`in vec2 a;${VIEW}uniform float uZ[${RG}];out vec2 q;void main(){q=a;vec4 p=proj(rot(vec3(0.,0.,uZ[10])));gl_Position=vec4(p.xy+a*uV.zw*.62,0.,1.);}`,
    'in vec2 q;out vec4 o;uniform float uL,uHear,uThink,uT;void main(){float r=length(q);float c=exp(-r*r*150.)*(1.1+uL*1.6+uHear*.5)+exp(-r*r*26.)*(.10+uL*.42+uThink*.16+uHear*.16)+exp(-r*r*5.)*(.022+uL*.07);o=vec4(mix(vec3(.12,.46,1.),vec3(.86,.95,1.),exp(-r*r*90.))*c,1.);}'), quad = S.buf([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], [2]);
  let lines = [], fills = [];
  const ln = (g, r0, t0, r1, t1, w = 1, c = ICE, l = .5, band = -1, grp = 0, g2 = g, turn = g) => lines.push(r0, t0, r1, t1, g, g2, turn, w, ...c, l, band, grp);
  const arc = (g, r, t0, t1, w, c, l, grp = 0, n) => { n = n || Math.max(2, Math.ceil(Math.abs(t1 - t0) / TAU * 150)); for (let i = 0; i < n; i++) ln(g, r, t0 + (t1 - t0) * i / n, r, t0 + (t1 - t0) * (i + 1) / n, w, c, l, -1, grp) };
  const ring = (g, r, w, c, l, grp) => arc(g, r, 0, TAU, w, c, l, grp);
  const pie = (g, r0, r1, t0, t1, c, l, band = -1, grp = 0) => { const n = Math.max(1, Math.ceil(Math.abs(t1 - t0) / TAU * 130)); for (let i = 0; i < n; i++) { const a = t0 + (t1 - t0) * i / n, b = t0 + (t1 - t0) * (i + 1) / n; for (const [r, t] of [[r0, a], [r1, a], [r1, b], [r0, a], [r1, b], [r0, b]]) fills.push(r, t, g, g, ...c, l, r === r1 ? band : -1, grp) } };
  let L_ = null, F_ = null;
  function build(D) {
    lines = []; fills = []; const top = Math.PI / 2, cw = i => top - i * TAU;
    // 0: the opening. 48 blades, two for each band of the voice
    for (let i = 0; i < 48; i++) { const t = i / 48 * TAU, m = i % 24, b = (m < 12 ? m : 23 - m) / 11.01; ln(0, .115, t, .185, t + .13, 1.5, i % 4 ? LIT : ICE, i % 4 ? .55 : .95, b); ln(0, .185, t + .13, .215, t + .13, 1, BLU, .8, b) } ring(0, .105, 1.6, ICE, .75); ring(0, .225, .8, LIT, .35);
    for (let i = 0; i < 6; i++) pie(0, .235, .250, i / 6 * TAU + .10, (i + 1) / 6 * TAU - .10, BLU, .75); ring(10, .062, 1, ICE, .6); ring(10, .082, .7, LIT, .35);
    // 1: the goals of the day
    const g = D.goals || [0, 0, 0, 0, 0, 0]; g.forEach((v, i) => pie(1, .300, .326, cw(i / g.length + .012), cw((i + 1) / g.length - .012), v ? ICE : BLU, v ? .85 : .16, -1, 2)); ring(1, .291, .8, LIT, .4); ring(1, .336, .8, LIT, .4); for (let i = 0; i < 72; i++) if (i % 6) ln(1, .342, i / 72 * TAU, .350, i / 72 * TAU, .8, ICE, .3);
    // 2: the last e-mails, unread ones in amber
    const m = D.mails || []; for (let i = 0; i < 6; i++) { const a = cw(i / 6 + .02), b = cw(i / 6 + .085), u = m[i]; pie(2, .372, .392, a, b, u === 1 ? AMB : LIT, u == null ? .06 : u ? .95 : .35, -1, 4) } arc(2, .382, 0, TAU, .7, ICE, .22); for (let i = 0; i < 6; i++) arc(2, .400, cw(i / 6 + .11), cw(i / 6 + .16), 2.2, ICE, .55);
    // 3: the 24 hours, midnight on top: a bar for each, and the hour it is now
    const h = D.hours || [], hm = Math.max(1, ...h); ring(3, .435, .9, ICE, .42, 6); for (let i = 0; i < 24; i++) { const v = (h[i] || 0) / hm; pie(3, .442, .446 + .078 * v, cw((i + .12) / 24), cw((i + .88) / 24), v > .6 ? ICE : LIT, .20 + .55 * v, -1, 6); ln(3, .435, cw(i / 24), .425, cw(i / 24), i % 6 ? .8 : 1.6, ICE, i % 6 ? .4 : .9, -1, 6) } ring(3, .530, .7, LIT, .22, 6);
    // 4: visits, one bar a day, the last 30
    const d = D.days || [], dm = Math.max(1, ...d), n = Math.max(30, d.length); ring(4, .570, 1.1, ICE, .5, 6); for (let i = 0; i < n; i++) { const v = Math.sqrt((d[i] || 0) / dm), w = i >= n - 7; pie(4, .578, .582 + .100 * v, cw((i + .2) / n), cw((i + .8) / n), w ? ICE : BLU, w ? .75 : .30 + .5 * v, -1, 6); ln(4, .686, cw((i + .5) / n), .694, cw((i + .5) / n), .9, ICE, .32, -1, 6) } arc(4, .702, .3, 2.0, 1.8, LIT, .7, 6); arc(4, .702, 3.5, 5.1, 1.8, LIT, .7, 6);
    // 5: margins, one mark for each product: red loses money, amber keeps too little
    const p = D.margins || [], pn = Math.max(48, p.length); for (let i = 0; i < pn; i++) { const v = p[i], c = v == null ? DIM : v < 0 ? RED : v < .2 ? AMB : LIT; ln(5, .735, cw(i / pn), .742 + .045 * Math.min(1, v == null ? .1 : .25 + Math.abs(v) * 1.3), cw(i / pn), 2.1, c, v == null ? .2 : v < .2 ? .85 : .5, -1, 1) } ring(5, .728, .8, ICE, .34, 1); ring(5, .796, .7, LIT, .2, 1);
    // 6: the launch, one block for each task, in the colour of its state
    const t = D.tasks || [], tn = t.length || 60; for (let i = 0; i < tn; i++) { const c = t[i] ? hex(t[i][0]) : DIM, l = t[i] ? t[i][1] : .2; pie(6, .824, .852, cw((i + .14) / tn), cw((i + .86) / tn), c, l, -1, 5) } ring(6, .816, .7, ICE, .25, 5); ring(6, .860, .7, ICE, .25, 5);
    // 7: the notes, one ray for each, as long as the note
    const q = D.notes || [], qn = q.length || 30, qm = Math.max(1, ...q); for (let i = 0; i < qn; i++) { const v = Math.sqrt((q[i] || 1) / qm), a = cw((i + .5) / qn), w = Math.min(.36 / qn, .008); for (const s of [-1, 0, 1]) ln(7, .890, a + s * w * TAU, .894 + .058 * v * (s ? .72 : 1), a + s * w * TAU, 1.1, s ? LIT : ICE, s ? .45 : .8, -1, 3) } ring(7, .882, 1, ICE, .42, 3);
    // 8: the dial
    for (let i = 0; i < 360; i++) { const a = i / 360 * TAU, big = i % 30 === 0, mid = i % 5 === 0; ln(8, .985, a, .985 + (big ? .045 : mid ? .024 : .012), a, big ? 2 : .9, ICE, big ? .95 : mid ? .5 : .28) } ring(8, .985, .9, ICE, .42); ring(8, 1.062, .8, LIT, .30); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pie(8, 1.050, 1.062, a - .05, a + .05, LIT, .45) } for (const [a, b] of [[.35, .95], [2.2, 2.55], [3.6, 4.35], [5.3, 5.6]]) pie(8, 1.076, 1.092, a, b, BLU, .85); arc(8, 1.110, .2, 2.75, .8, ICE, .3); arc(8, 1.110, 3.4, 5.9, .8, ICE, .3);
    // 9: the time, as a hand on the dial. It does not turn with the rings
    { const N = D.now ?? .5, a = cw(N); lines.push(.966, a, 1.13, a, 8, 8, 9, 2.4, ...AMB, 1.1, -1, 0); lines.push(.43, a, .54, a, 3, 3, 9, 2.4, ...AMB, 1.1, -1, 0) }
    // the frame that holds the rings: six rods along the axis
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26; for (const [x, y, r0, r1] of [[1, 3, .345, .435], [3, 4, .535, .570], [4, 5, .705, .728], [5, 6, .797, .816], [6, 7, .861, .882], [7, 8, .957, .985]]) lines.push(r0, a, r1, a, x, y, 9, 1, ...LIT, .42, -1, 0) }
    // faint glass between the rings
    pie(8, .985, 1.062, 0, TAU, BLU, .045); pie(4, .570, .700, 0, TAU, BLU, .035); pie(6, .816, .860, 0, TAU, BLU, .05); pie(3, .435, .530, 0, TAU, BLU, .05); pie(0, .10, .235, 0, TAU, BLU, .06);
    put()
  }
  const vao = gl.createVertexArray(), vb = gl.createBuffer();
  function put() {
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.STATIC_DRAW); [4, 4, 4, 2].reduce((f, s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 56, f); gl.vertexAttribDivisor(i, 1); return f + s * 4 }, 0); gl.bindVertexArray(null); L_ = lines.length / 14;
    if (F_) F_.set(fills); else F_ = S.buf(fills, [4, 4, 2]); // attributes a, b, c
  }
  const FP2 = FP, PIS = new Float32Array(RG); let ex = 0, face = 0, tk = 0; const Z = new Float32Array(RG), Q = new Float32Array(RG), G = new Float32Array(8), act = new Float32Array(6), an = LAND.map(() => [0, 0, 0]);
  build({});
  return { anchors: an, act, ext: 1.16, set: build, paint(q, V, px, R) {
    const dt = q.dt || .016, th = q.think || 0, ear = q.hear || 0, open = Math.min(1, .34 + th * .55 + q.lv * .62); ex += (open * (1 - ear * .8) - ex) * Math.min(1, dt * 2.6); face += (ear - face) * Math.min(1, dt * 3.4);
    const tw = Math.max(0, Math.min(1, (q.lv - .1) / .3)) * (1 - ear) * (1 - Math.min(1, th * 2)); tk += (tw - tk) * Math.min(1, dt * (tw > tk ? 7 : 2.4));
    for (let i = 0; i < 9; i++) { const to = LIFT[i] * (Math.sin(q.t * PACE[i] + i * 2.75) * .72 + (i % 2 ? 1 : -1) * (q.b[2 + i] || 0) * .55) * tk; PIS[i] += (to - PIS[i]) * Math.min(1, dt * 9) }
    for (let i = 0; i < RG; i++) { Z[i] = DEEP[i] * (.16 + ex * 1.05) + (i < 3 ? q.lv * .05 : 0) + PIS[i]; Q[i] += dt * SPIN[i] * (1 + th * 9 + q.lv * 1.6) } act.forEach((v, i) => { G[i + 1] = v }); G[2] = act[1]; G[1] = act[0]; G[3] = act[2]; G[4] = act[3]; G[5] = act[4]; G[6] = act[5];
    const yaw = (.50 + R[0]) * (1 - face * .88), pit = (-.34 + R[1]) * (1 - face * .88), m_ = .36 * (.16 + ex * 1.05); V = [V[0] + Math.sin(yaw) * Math.cos(pit) * m_ * V[2], V[1] - Math.sin(pit) * m_ * V[3], V[2], V[3]]; const U = { uV: V, uR: [yaw, pit], uA: [S.W * S.Q / 2, S.H * S.Q / 2], uT: q.t, uL: q.lv, uHear: ear, uThink: th, uB: q.b, uPx: px, uZ: Z, uS: Q, uG: G };
    S.draw(GP, quad, gl.TRIANGLES, U); S.draw(FP2, F_, gl.TRIANGLES, U);
    gl.useProgram(LP.p); for (const k in U) { const l = LP.u[k], x = U[k]; if (l == null) continue; typeof x === 'number' ? gl.uniform1f(l, x) : x.length === 2 ? gl.uniform2fv(l, x) : x.length === 4 ? gl.uniform4fv(l, x) : gl.uniform1fv(l, x) } gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, L_); gl.bindVertexArray(null);
    // where each subject sits on the picture, for its label
    LAND.forEach(([g, r, t], i) => { let x = Math.cos(t) * r, y = Math.sin(t) * r, z = Z[g], c = Math.cos(pit), s = Math.sin(pit);[y, z] = [y * c - z * s, y * s + z * c]; c = Math.cos(yaw); s = Math.sin(yaw);[x, z] = [x * c + z * s, z * c - x * s]; const d = 4.6 / (4.6 - z); an[i][0] = (V[0] + x * d * V[2] + 1) / 2 * S.W; an[i][1] = (1 - V[1] - y * d * V[3]) / 2 * S.H; an[i][2] = V[2] * S.W / 2 })
  } }
}
// ring, radius and angle from which the line of each label leaves: Money, Your day, Black Box, E-mails, Launch, Shop
const LAND = [[5, .77, 2.50], [1, .313, .75], [7, .93, .16], [2, .385, -.62], [6, .838, 3.75], [4, .66, 3.14]];

// ---- Nora
function Thread(S, o) {
  const { gl } = S, few = o.few ? .6 : 1, WN = Math.round(149 * few), ST = o.few ? 96 : 128, N = WN * ST, vao = gl.createVertexArray(), vb = gl.createBuffer(), d = new Float32Array(N); for (let i = 0; i < N; i++) d[i] = i;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 4, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  const NO = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const P = S.prog(`in float a;${NO}${VIEW}const float WN=${WN}.,ST=${ST}.,uK=58.;out vec4 k;out float e;
vec3 at(float i){float o=i/ST,t=o*6.2831853,az=o*uK*6.2831853/WN;vec3 u=vec3(cos(az),0.,sin(az));float lo=.5+.5*cos(t),b=band(abs(fract(az/6.2831853+.25)*2.-1.));
float sp=az+uT*.05;float R=.70+.012*sin(3.*az+uT*.13),q=.275+(.052*sin(5.*az+2.*t+uT*.23)+.030*sin(3.*az-3.*t-uT*.17)+.018*sin(8.*az+t-uT*.31))*(.15+.85*lo);
q+=uL*.05*sin(t*3.+az*2.-uT*5.)+b*.15*(.5+.5*sin(az*11.-t*2.-uT*4.))*(.3+.7*lo)-uHear*.05*(1.+.5*sin(uT*3.+az*3.));q+=uThink*.035*sin(az*10.+uT*4.);
u=vec3(cos(sp),0.,sin(sp));return u*(R+q*cos(t))+vec3(0.,q*sin(t)*1.05+.045*sin(az*2.-uT*.21),0.);}
void main(){int v=gl_VertexID%6;float u=(v==2||v==3||v==5)?1.:0.,s=(v==1||v==4||v==5)?1.:-1.;vec3 A=at(a),B=at(a+1.);vec4 p=proj(rot(A)),q=proj(rot(B)),m=mix(p,q,u);vec2 t=normalize((q.xy-p.xy)*uA+1e-6),n=vec2(-t.y,t.x);
float f=(a+u)/(WN*ST),run=0.;for(int j=0;j<3;j++){float h=fract(uT*(.030+.05*uThink+.02*uL)+float(j)/3.);float x=h-f;x-=floor(x);run+=exp(-x*WN*5.)*(1.-step(.5,x));}
float near=smoothstep(-.95,.95,m.w),w=max(uPx*(.55+.60*near+run*1.5),.85);vec3 L=mix(A,B,u);float lr=length(L.xz);
vec3 c=mix(vec3(.86,.27,.08),vec3(1.,.58,.26),smoothstep(.36,.66,lr));c=mix(c,vec3(1.,.91,.79),smoothstep(.62,.96,lr+L.y*.25));
float al=(.05+.36*near*near+.10*pow(1.-abs(m.w),3.))*(.85+uL*.75+uHear*.25+uThink*.12)+run*(.55+uThink*.5+uL*.4)*(.10+.90*near);k=vec4(mix(c,vec3(1.,.94,.88),min(1.,run)),al);e=s*(w+1.)/w;gl_Position=vec4(m.xy+n*s*(w+1.)/uA,0.,1.);}`,
    'in vec4 k;in float e;out vec4 o;void main(){o=vec4(k.rgb*k.a*smoothstep(1.,.35,abs(e)),1.);}');
  const G = S.prog(`in vec2 a;uniform vec4 uV;out vec2 q;void main(){q=a*1.8;gl_Position=vec4(uV.xy+q*uV.zw,0.,1.);}`, 'in vec2 q;out vec4 o;uniform float uL,uHear;void main(){float r=length(q);o=vec4(vec3(1.,.50,.22)*(exp(-r*r*2.6)*(.022+uL*.06+uHear*.03))+vec3(1.,.76,.48)*exp(-r*r*20.)*(.012+uL*.13+uHear*.05),1.);}'), quad = S.buf([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], [2]);
  return { ext: 1.18, paint(q, V, px, R) { const U = { uV: V, uR: [R[0] * .7 + Math.sin(q.t * .09) * .12, .98 + R[1] * .8 + Math.sin(q.t * .13) * .10], uA: [S.W * S.Q / 2, S.H * S.Q / 2], uT: q.t, uL: q.lv, uHear: q.hear || 0, uThink: q.think || 0, uB: q.b, uPx: px }; S.draw(G, quad, gl.TRIANGLES, U);
    gl.useProgram(P.p); for (const k in U) { const l = P.u[k], x = U[k]; if (l == null) continue; typeof x === 'number' ? gl.uniform1f(l, x) : x.length === 2 ? gl.uniform2fv(l, x) : x.length === 4 ? gl.uniform4fv(l, x) : gl.uniform1fv(l, x) } gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, N - 1); gl.bindVertexArray(null) } }
}

root.Orb = function (cv, o = {}) {
  const S = Stage(cv, o.few ? 2.4 : 2); if (!S) return null; const M = o.green ? Thread(S, o) : Instrument(S, o); S.glow = o.green ? .62 : .5;
  const s = { cv, green: o.green, vis: false, W: 0, H: 0, M, yaw: 0, pit: 0, ty: 0, tp: 0, anchors: M.anchors, act: M.act, set: d => { M.set?.(d); if (o.still) s.fit() }, paint(q) {
    if (!s.W || S.gl.isContextLost()) return; s.yaw += (s.ty - s.yaw) * .06; s.pit += (s.tp - s.pit) * .06; const c = o.center ? o.center(s.W, s.H) : [.5, .5, 1], R = c.R || Math.min(s.W * (c[3] || 1), s.H) / 2 / M.ext * (c[2] || 1), V = [c[0] * 2 - 1, 1 - c[1] * 2, R / s.W * 2, R / s.H * 2]; s.at = [c[0] * s.W, c[1] * s.H, R * (o.green ? 1.02 : 1.08)];
    { const n = performance.now(), d = n - (s.t0 || n); s.t0 = n; if (d > 42 && d < 400) { if (++s.slow > 45 && S.Q > 1.2) { s.slow = 0; S.cap = Math.max(1.2, S.Q - .4); S.size() } } else s.slow = Math.max(0, (s.slow || 0) - 1) }
    S.begin(); M.paint(q, V, Math.max(.8, Math.min(2, R / 300)) * S.Q, [s.yaw + Math.sin(q.t * .11) * .10, s.pit + Math.sin(q.t * .083) * .06]); S.end() } };
  const rest = { t: 5, lv: .12, b: new Float32Array(16) }; s.fit = () => { if (S.size()) { s.W = S.W; s.H = S.H; s.paint(rest) } };
  s.ro = new ResizeObserver(s.fit); s.ro.observe(cv); s.io = new IntersectionObserver(x => { s.vis = x[0].isIntersecting }); s.io.observe(cv);
  // he turns towards the mouse only while it is on him, never from the empty space around
  const face = e => { const r = cv.getBoundingClientRect(), [x, y, R] = s.at || [0, 0, 0], a = (e.clientX - r.left - x) / (R || 1), b = (e.clientY - r.top - y) / (R || 1), d = Math.hypot(a, b); if (!R || d >= 1) { s.on = false; s.ty = s.tp = 0; return } const k = Math.min(1, (1 - d) * 5); s.on = true; s.ty = a * .30 * k; s.tp = b * .24 * k };
  cv.addEventListener('pointermove', face); cv.addEventListener('pointerleave', () => { s.on = false; s.ty = s.tp = 0 }); return s
};
root.LOBES = ['#ffb020', '#eaf4fb', '#5fb0ff', '#ffb020', '#5fb0ff', '#eaf4fb'];
})(self);
