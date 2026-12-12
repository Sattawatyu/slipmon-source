// 2.5D "live" rig for one sprite (Live2D-like, without hand-made rigging):
// the picture is drawn on a 24x24 WebGL mesh and parts of the mesh are bent in the vertex shader:
// ears flap, floppy ears / wings beat, the tail wags, the body breathes, the head turns toward
// the finger, and a tap gives a springy wobble. Falls back to the plain <img> without WebGL.

// Where each species' parts are, in sprite coordinates (0..1, y down). Soft masks, so rough is fine.
export const RIGS = {
  puffu:   { ear: "side", e0: 0.12, e1: 0.55, tail: [0.80, 0.78, 0.15], piv: [0.68, 0.86] },
  mochiri: { ear: "side", e0: 0.16, e1: 0.78, tail: [0.84, 0.86, 0.10], piv: [0.74, 0.90] },
  leafin:  { ear: "top",  e0: 0.34, tail: [0.82, 0.70, 0.19], piv: [0.66, 0.86] },
  embee:   { ear: "top",  e0: 0.24, tail: [0.86, 0.74, 0.16], piv: [0.70, 0.86] },
  gemmy:   { ear: "top",  e0: 0.28, tail: [0.86, 0.82, 0.11], piv: [0.74, 0.88] },
  nocto:   { ear: "top",  e0: 0.26, tail: [0.50, 0.95, 0.01], piv: [0.50, 0.95] },
};

const VS = `
attribute vec2 a;
uniform float t, flap, wag, breath, jig, sq, wing, side, e0, e1, pad, tilt, walk, wph, wside, air;
uniform vec2 look, piv;
uniform vec3 tail;
varying vec2 uv;
vec2 rot(vec2 r, float a) { float c = cos(a), s = sin(a); return vec2(r.x * c - r.y * s, r.x * s + r.y * c); }
void main() {
  vec2 p = a; float cx = p.x - 0.5, ax = abs(cx), sx = cx < 0.0 ? -1.0 : 1.0;
  vec2 d = vec2(0.0);
  // upright ears: the part above e0 rotates around the head, mirrored left/right
  float topW = (1.0 - side) * smoothstep(e0 + 0.03, e0 - 0.20, p.y);
  float ang = (sin(t * 3.1) * 0.09 + sin(t * 9.0 + 1.0) * 0.015) * flap + sin(t * 16.0) * 0.07 * jig + air * 0.22;
  vec2 hc = vec2(0.5, e0 + 0.16);
  d += rot(p - hc, ang * sx * topW) - (p - hc);
  // floppy side ears hang between e0 and e1 and swing outwards
  float sideW = side * smoothstep(0.17, 0.40, ax) * smoothstep(e0 - 0.04, e0 + 0.10, p.y) * smoothstep(e1 + 0.06, e1 - 0.12, p.y);
  float s2 = sin(t * 2.6 + 0.6) * 0.045 * flap + sin(t * 14.0) * 0.05 * jig;
  d.x += sx * s2 * sideW * (ax - 0.15) * 3.2;
  d.y -= abs(s2) * sideW * 0.25;
  d.x += sx * air * 0.05 * sideW; d.y -= air * 0.06 * sideW;
  // wings (evolved forms) on the outer sides
  float wW = wing * smoothstep(0.27, 0.47, ax) * smoothstep(0.26, 0.42, p.y) * smoothstep(0.86, 0.66, p.y);
  float ws = sin(t * 4.6) * 0.07 * (1.0 + 1.6 * jig);
  d.y -= ws * wW * (ax - 0.25) * 4.5;
  d.x += sx * abs(ws) * wW * 0.18;
  // tail wag around its root
  vec2 tq = p - tail.xy;
  float tw = exp(-dot(tq, tq) / (tail.z * tail.z));
  float ta = (sin(t * 5.5) * 0.22 * wag + sin(t * 18.0) * 0.25 * jig - air * 0.35) * tw;
  d += rot(p - piv, ta) - (p - piv);
  // breathing + tap squash, anchored at the feet
  float b = breath * sin(t * 2.3) * 0.016 + sq;
  d.y += (p.y - 0.97) * (-b);
  d.x += cx * b * 0.7;
  // head tilt (curious pet): the head rolls around the neck, the body stays
  float hw = smoothstep(0.80, 0.42, p.y);
  vec2 nk = vec2(0.5, 0.70);
  d += (rot(p - nk, tilt * hw) - (p - nk));
  // walking: legs swing in turn (front/back legs from the side, left/right legs from the front), the body bobs
  float legW = smoothstep(0.70, 0.88, p.y) * walk;
  float split = 1.0 - 2.0 * smoothstep(-0.07, 0.07, cx);            // +1 on one half, -1 on the other, soft seam
  float st = sin(wph) * split, lift = max(0.0, st);
  d.y -= air * 0.06 * smoothstep(0.72, 0.92, p.y);                // legs tuck in the air
  d.x += wside * st * 0.055 * legW * (p.y - 0.70) * 3.4;          // side: legs swing forward / back
  d.y -= lift * 0.045 * legW * (1.0 - wside * 0.5);                 // the leg in the air lifts
  d.y -= abs(sin(wph)) * 0.022 * walk * (1.0 - legW);               // body goes up on every step
  d.x += (1.0 - wside) * sin(wph) * 0.014 * walk * (1.0 - legW);    // front / back: little side-to-side sway
  // 2.5D look: the head moves more than the feet
  float h = pow(1.0 - p.y, 1.6);
  d += look * 0.045 * h;
  d.x += look.x * 0.012 * (1.0 - ax * 2.0) * h;     // fake turn: middle slides a bit more than the edges
  vec2 o = p + d;
  vec2 c = (o * (1.0 - 2.0 * pad) + pad) * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  uv = a;
}`;
const FS = `
precision mediump float;
uniform sampler2D tex; uniform float flash, blink, hasEyes, expr, ft, blush;
uniform vec4 eA, eB;
uniform vec3 lA, lB;
uniform vec2 gaze;
varying vec2 uv;
// expressions: 0 normal, 1 happy ^^, 2 sad, 3 angry, 4 dizzy, 5 heart eyes, 6 star eyes, 7 wink, 8 surprised, 9 sleepy
float band(float d, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(d)); }
vec4 eye(vec4 c, vec4 e, vec3 lidc, float outer, float second) {
  vec2 q = (uv - e.xy) / (e.zw * 1.12);
  float rr = dot(q, q);
  vec2 qc = (uv - e.xy) / (e.zw * 1.45);
  float rc = dot(qc, qc);
  bool hides = (expr > 0.5 && expr < 1.5) || (expr > 3.5 && expr < 6.5) || (expr > 6.5 && expr < 7.5 && second > 0.5);
  if (rr > 1.0 && !(hides && rc < 1.0)) return c;
  float soft = 1.0 - smoothstep(0.62, 1.0, rr);
  float wide = 1.0 - smoothstep(0.55, 1.0, rc);
  vec4 lid = vec4(lidc * c.a * (1.0 - 0.04 * (q.y + 1.0)), c.a);
  vec3 ink = vec3(0.20, 0.12, 0.16) * c.a;
  float m = expr;
  if (m > 6.5 && m < 7.5) m = second > 0.5 ? 1.0 : 0.0;          // wink: one eye happy
  if ((m > 0.5 && m < 1.5)) {                                      // happy ^^
    c = mix(c, lid, wide);
    c.rgb = mix(c.rgb, ink, band(q.y - (0.30 - 0.80 * (1.0 - q.x * q.x)), 0.30) * smoothstep(1.05, 0.75, abs(q.x)));
    return c;
  }
  if (m > 3.5 && m < 4.5) {                                        // dizzy spirals
    c = mix(c, lid, wide);
    float a = atan(q.y, q.x), r = sqrt(rr);
    float sp = fract(a / 6.2832 + r * 2.4 - ft * 0.9);
    c.rgb = mix(c.rgb, ink, band(sp - 0.5, 0.26) * smoothstep(0.95, 0.75, r) * soft);
    return c;
  }
  if (m > 4.5 && m < 6.5) {                                        // heart / star eyes
    c = mix(c, lid, wide);
    vec2 h = q * 1.35; float inside;
    if (m < 5.5) { h.y = -h.y + 0.3; inside = step(pow(dot(h, h) - 1.0, 3.0) - h.x * h.x * h.y * h.y * h.y, 0.0); }
    else { float a = atan(q.y, q.x) + 1.5708, r = length(q); inside = step(r, 0.42 + 0.36 * pow(0.5 + 0.5 * cos(5.0 * a), 2.0)); }
    vec3 col = m < 5.5 ? vec3(1.0, 0.33, 0.55) : vec3(1.0, 0.82, 0.18);
    float pulse = 0.92 + 0.08 * sin(ft * 9.0);
    c.rgb = mix(c.rgb, col * c.a * pulse, inside);
    c.rgb = mix(c.rgb, vec3(c.a), inside * (1.0 - smoothstep(0.0, 0.18, length(q - vec2(-0.25, -0.25)))));
    return c;
  }
  if (m > 7.5 && m < 8.5) {                                        // surprised: small pupils, extra shine
    c.rgb = mix(c.rgb, vec3(c.a), 1.0 - smoothstep(0.10, 0.20, length(q - vec2(-0.22, -0.28))));
    c.rgb = mix(c.rgb, vec3(c.a), 1.0 - smoothstep(0.04, 0.11, length(q - vec2(0.25, 0.2))));
    return c;
  }
  // normal / sad / angry / sleepy: pupils follow the gaze, the lid comes down for blinks
  vec2 sh = gaze * e.zw * 0.22 * (1.0 - rr);
  vec4 iris = texture2D(tex, uv - sh);
  float bl = max(blink, m > 8.5 ? 0.55 : 0.0);
  c = mix(c, iris, step(rr, 0.92) * (1.0 - bl));
  float slant = m > 1.5 && m < 2.5 ? 0.55 * q.x * outer : m > 2.5 && m < 3.5 ? -0.6 * q.x * outer : 0.0;
  float base = m > 1.5 && m < 3.5 ? -0.25 : -1.15;
  float edge = mix(base, 0.30, bl) - 0.30 * (1.0 - q.x * q.x) * bl + slant;
  if (bl < 0.02 && slant == 0.0) return c;
  float cover = max(step(q.y, edge), smoothstep(0.80, 0.95, bl));
  c = mix(c, lid, cover * soft);
  float line = band(q.y - edge, 0.16) * max(smoothstep(0.25, 0.6, bl), step(0.01, abs(slant))) * (1.0 - smoothstep(0.75, 1.0, q.x * q.x));
  c.rgb = mix(c.rgb, ink, line * soft);
  return c;
}
// blush under each eye; tears from the outer corner when sad
vec4 cheeks(vec4 c, vec4 e, float outer) {
  vec2 b = (uv - vec2(e.x + outer * e.z * 0.35, e.y + e.w * 1.7)) / vec2(e.z * 1.05, e.w * 0.5);
  c.rgb = mix(c.rgb, vec3(1.0, 0.45, 0.55) * c.a, blush * 0.5 * c.a * (1.0 - smoothstep(0.3, 1.0, dot(b, b))));
  if (expr > 1.5 && expr < 2.5) {
    float k = fract(ft * 0.5);
    vec2 tq = (uv - vec2(e.x + outer * e.z * 0.85, e.y + e.w * (0.6 + k * 2.2))) / vec2(e.z * 0.22, e.w * 0.32);
    float drop = (1.0 - smoothstep(0.6, 1.0, dot(tq, tq))) * (1.0 - k) * c.a;
    c.rgb = mix(c.rgb, vec3(0.45, 0.75, 1.0) * c.a, drop * 0.85);
  }
  return c;
}
void main() {
  vec4 c = texture2D(tex, uv);
  if (hasEyes > 0.5) {
    float oA = eA.x < eB.x ? -1.0 : 1.0;
    c = eye(c, eA, lA, oA, 0.0); c = eye(c, eB, lB, -oA, 1.0);
    c = cheeks(c, eA, oA); c = cheeks(c, eB, -oA);
  }
  gl_FragColor = vec4(mix(c.rgb, vec3(c.a), flash), c.a);
}`;

const EXPR = { normal: 0, happy: 1, sad: 2, angry: 3, dizzy: 4, heart: 5, star: 6, wink: 7, surprised: 8, sleepy: 9 };
const N = 24, PAD = 0.09;
let EYES = null;
const eyesReady = fetch(new URL("../assets/mon/eyes.json", import.meta.url)).then((r) => r.json()).then((j) => (EYES = j)).catch(() => (EYES = {}));
let mesh = null;
function buildMesh() {
  const v = [], idx = [];
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) v.push(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * (N + 1) + x; idx.push(i, i + 1, i + N + 1, i + 1, i + N + 2, i + N + 1);
  }
  return { v: new Float32Array(v), i: new Uint16Array(idx) };
}

const active = new Set();
let raf = 0;
function tick(now) {
  raf = 0;
  if (document.hidden || !active.size) return;
  for (const r of active) r.draw(now / 1000);
  raf = requestAnimationFrame(tick);
}
const kick = () => { if (!raf && active.size) raf = requestAnimationFrame(tick); };
document.addEventListener("visibilitychange", kick);

let pointer = null;
addEventListener("pointermove", (e) => { pointer = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { passive: true });

/**
 * Turn the <img> inside `body` into a live mesh. opts: { art, stage }.
 * Returns { poke(strength), stop() } or null if WebGL isn't available.
 */
// One WebGL context for every monster (browsers allow only ~16, older ones go blank): each rig draws
// into the shared canvas and copies the result to its own 2D canvas.
let G = null;
function shared() {
  if (G) return G.ok ? G : null;
  G = { ok: false };
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return null;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  mesh ||= buildMesh();
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.v, gl.STATIC_DRAW);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ["t", "flap", "wag", "breath", "jig", "sq", "wing", "side", "e0", "e1", "pad", "look", "piv", "tail", "flash", "tilt", "blink", "hasEyes", "eA", "eB", "gaze", "lA", "lB", "walk", "wph", "wside", "air", "expr", "ft", "blush"]) U[n] = gl.getUniformLocation(pr, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); for (const r of [...active]) r.stop(); G = null; });
  Object.assign(G, { ok: true, cv, gl, pr, U });
  return G;
}

/**
 * Turn the <img> inside `body` into a live mesh. opts: { art, stage, form }.
 * Returns { poke(strength), view(v, src), frame(img), walk(on, side), stop() } or null without WebGL.
 */
export function makeRig(body, { art, stage = 1, form = "" } = {}) {
  const img = body.querySelector("img");
  if (!img || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const S = shared();
  if (!S) return null;
  const { gl, U } = S;
  const cv = document.createElement("canvas");
  cv.className = "rig"; cv.setAttribute("aria-hidden", "true");
  const ctx = cv.getContext("2d");
  const R = RIGS[art] || RIGS.gemmy;
  let eyes = null, eyesOn = true, flapK = 1, wagK = 1;
  const loadEyes = () => { eyes = EYES && EYES[`${art}_${form}`]; };
  if (EYES) loadEyes(); else eyesReady.then(loadEyes);

  const tex = gl.createTexture();
  let ready = false;
  const setTex = (im) => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const upload = () => { setTex(img); ready = true; body.classList.add("rigged"); };
  if (img.complete && img.naturalWidth) upload(); else img.addEventListener("load", upload, { once: true });
  body.appendChild(cv);

  const seed = Math.random() * 100;
  let pokeAt = -10, pokeK = 0, look = [0, 0], lookT = [0, 0], nextIdle = 0, lastT = 0;
  let nextBlink = 1 + Math.random() * 3, blinkAt = -10, dbl = false, tilt = 0, tiltT = 0, nextTilt = 2 + Math.random() * 4, squintTill = -1;
  let walkOn = false, walkSide = 1, walkK = 0, wph = 0, airAt = -10, airDur = 1, airPeak = 0.4, airK = 0, exprM = 0, exprTill = 0, blushK = 0, blushTill = 0;
  const mon = body.closest(".mon");
  const rig = {
    draw(t) {
      if (!ready) return;
      if (!cv.isConnected) { rig.stop(); return; }       // its screen was replaced: free it
      const w = Math.min(512, Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)));
      if (!w) return;
      if (cv.width !== w) { cv.width = cv.height = w; }
      // look target: the finger if it moved in the last 3 s, otherwise idle glances
      const now = performance.now();
      if (pointer && now - pointer.at < 3000) {
        const r = cv.getBoundingClientRect();
        lookT = [clamp((pointer.x - (r.left + r.width / 2)) / (r.width * 1.2)), clamp((pointer.y - (r.top + r.height * 0.4)) / (r.height * 1.6))];
      } else if (t > nextIdle) {
        lookT = Math.random() < 0.35 ? [0, 0] : [(Math.random() * 2 - 1) * 0.8, (Math.random() * 2 - 1) * 0.3];
        nextIdle = t + 1.5 + Math.random() * 3;
      }
      const dt = Math.min(0.05, t - lastT || 0.016); lastT = t;
      const k = 1 - Math.exp(-dt * 6);
      if (walkOn) lookT = [0, 0];
      look = [look[0] + (lookT[0] - look[0]) * k, look[1] + (lookT[1] - look[1]) * k];
      walkK += ((walkOn ? 1 : 0) - walkK) * (1 - Math.exp(-dt * 10));
      wph += dt * Math.PI * 2 * 2.1 * (0.3 + 0.7 * walkK);        // about 4 steps a second
      if (!walkOn && walkK < 0.02) wph = 0;
      const e = t - pokeAt, jig = e < 3 ? Math.exp(-e * 2.6) * pokeK : 0;
      // blinking: quick close/open every few seconds, sometimes twice; shut while asleep, happy squint after a tap
      if (t > nextBlink) { blinkAt = t; dbl = Math.random() < 0.25; nextBlink = t + 2.2 + Math.random() * 4.2; }
      const bt = t - blinkAt, one = (x) => (x < 0 || x > 0.2 ? 0 : x < 0.07 ? x / 0.07 : 1 - (x - 0.07) / 0.13);
      let bl = Math.max(one(bt), dbl ? one(bt - 0.26) : 0);
      const asleep = mon?.classList.contains("mood-sleep");
      if (asleep) bl = 1;
      if (performance.now() / 1000 < squintTill) bl = Math.max(bl, 0.97);
      if (t > nextTilt) { tiltT = Math.random() < 0.4 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.08); nextTilt = t + 2.5 + Math.random() * 4; }
      tilt += ((asleep ? 0.10 : walkOn ? 0 : tiltT + look[0] * 0.04) - tilt) * (1 - Math.exp(-dt * 3.2));
      const curTilt = tilt + Math.sin(e * 12) * 0.08 * jig;
      // this rig's settings into the shared program
      gl.viewport(0, 0, w, w);
      gl.uniform1f(U.side, R.ear === "side" ? 1 : 0); gl.uniform1f(U.e0, R.e0); gl.uniform1f(U.e1, R.e1 || 0.6);
      gl.uniform3f(U.tail, ...R.tail); gl.uniform2f(U.piv, ...R.piv);
      gl.uniform1f(U.wing, stage > 1 ? 1 : 0); gl.uniform1f(U.pad, PAD);
      gl.uniform1f(U.flap, flapK); gl.uniform1f(U.wag, wagK); gl.uniform1f(U.breath, 1);
      const he = eyesOn && eyes;
      gl.uniform1f(U.hasEyes, he ? 1 : 0);
      if (he) {
        const l = (x) => (x.slice(4, 7).length === 3 ? x.slice(4, 7) : [0.95, 0.9, 0.9]);
        gl.uniform4f(U.eA, ...eyes[0].slice(0, 4)); gl.uniform4f(U.eB, ...eyes[1].slice(0, 4)); gl.uniform3f(U.lA, ...l(eyes[0])); gl.uniform3f(U.lB, ...l(eyes[1]));
      }
      // in the air (jump / spin): rises to the top of the jump, then falls; a springy wobble when it lands
      const au = (t - airAt) / airDur;
      const airV = au < 0 || au > 1 ? 0 : (au < airPeak ? Math.sin((au / airPeak) * Math.PI / 2) : Math.cos(((au - airPeak) / (1 - airPeak)) * Math.PI / 2)) * airK;
      if (au > 1 && airK) { airK = 0; pokeAt = t; pokeK = 0.6; }
      gl.uniform1f(U.air, airV);
      const sad = mon?.classList.contains("mood-sad");
      const em = t < exprTill ? exprM : asleep ? 0 : sad ? 2 : 0;
      blushK += ((t < blushTill ? 1 : 0) - blushK) * (1 - Math.exp(-dt * 6));
      gl.uniform1f(U.expr, em); gl.uniform1f(U.ft, t); gl.uniform1f(U.blush, blushK);
      gl.uniform1f(U.walk, walkK); gl.uniform1f(U.wph, wph); gl.uniform1f(U.wside, walkSide);
      gl.uniform1f(U.blink, bl);
      gl.uniform1f(U.tilt, curTilt);
      gl.uniform2f(U.gaze, look[0], look[1] * 0.7);
      gl.uniform1f(U.t, t + seed);
      gl.uniform1f(U.jig, jig);
      gl.uniform1f(U.sq, Math.sin(e * 17) * 0.09 * jig);
      gl.uniform1f(U.flash, 0);
      gl.uniform2f(U.look, look[0], look[1]);
      body.style.setProperty("--lx", look[0].toFixed(3)); body.style.setProperty("--ly", look[1].toFixed(3)); body.style.setProperty("--sq", (Math.sin(e * 17) * 0.09 * jig).toFixed(3)); body.style.setProperty("--tilt", curTilt.toFixed(4));
      body.style.setProperty("--wy", (-Math.abs(Math.sin(wph)) * 0.022 * walkK).toFixed(4)); body.style.setProperty("--wx", ((1 - walkSide) * Math.sin(wph) * 0.014 * walkK).toFixed(4));
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, mesh.i.length, gl.UNSIGNED_SHORT, 0);
      ctx.clearRect(0, 0, w, w);
      ctx.drawImage(S.cv, 0, S.cv.height - w, w, w, 0, 0, w, w);
    },
    /** Use another picture (back / side view). Eyes blink only on the front picture; ears and tail move less from the side. */
    view(v, src) {
      const im = new Image();
      im.onload = () => rig.frame(im);
      im.src = src;
      eyesOn = v === "front";
      flapK = v === "side" ? 0.3 : 1; wagK = v === "side" ? 0.5 : 1;
    },
    /** Swap texture directly from an already-loaded Image (e.g. stride walk frames). */
    frame(im) { if (ready && im?.complete && im.naturalWidth && G?.ok) setTex(im); },
    /** Walking legs on/off; side = true when seen from the side. */
    walk(on, side = true) { walkOn = on; walkSide = side ? 1 : 0; },
    /** Show a face for ms: happy, sad, angry, dizzy, heart, star, wink, surprised, sleepy. blush adds pink cheeks. */
    expr(name, ms = 1200, blush = false) { const now = performance.now() / 1000; exprM = EXPR[name] ?? 0; exprTill = now + ms / 1000; if (blush) blushTill = now + ms / 1000; },
    /** Secondary motion for a jump-like move lasting dur seconds, highest at peak (0..1). */
    air(dur = 0.9, peak = 0.4, k = 1) { airAt = performance.now() / 1000; airDur = dur; airPeak = peak; airK = k; },
    poke(strength = 1) { pokeAt = performance.now() / 1000; pokeK = strength; if (strength >= 0.8) squintTill = pokeAt + 0.7; },
    stop() { if (!active.delete(rig)) return; cv.remove(); body.classList.remove("rigged"); if (G?.ok) gl.deleteTexture(tex); },
  };
  active.add(rig); kick();
  return rig;
}
const clamp = (v) => Math.max(-1, Math.min(1, v));

/** Rig every .mon.live inside root that isn't rigged yet (cut-scenes, sheets). Returns a stop-all function. */
export function rigAll(root) {
  const rigs = [];
  root.querySelectorAll(".mon.live .mon-body:not(.rigged)").forEach((b) => {
    const m = b.closest(".mon");
    const r = makeRig(b, { art: m.dataset.art, stage: +m.dataset.stage, form: m.dataset.form || "" });
    if (r) { rigs.push(r); m.addEventListener("click", () => r.poke(1)); }
  });
  return () => rigs.forEach((r) => r.stop());
}
