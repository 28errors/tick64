// The clip viewer both pages use: loading, playing, the 3D view and the 2D map.
// The page sets `on` to hear about things, and calls open() with a player's clips.
export const STEP = 2, TICK = 64, R = Math.PI / 180;
export const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = id => document.getElementById(id);
// Suspicion score from how rare something is among normal players: 1 in 20, where we flag, is 50 and 1 in 400 would be 100.
// It stops at 99, because no score is proof.
export const points = n => Math.max(0, Math.min(99, Math.round(100 * Math.log(n) / Math.log(400))));
export const icon = (b, n) => b.querySelector("use").setAttribute("href", "#i-" + n);
export const on = { show() {}, watched() {}, skip: false, loop: false };  // skip: auto-advance when a clip ends; loop: wrap back to the first clip
export let clips = [], cur = null, has3d = false;
let mesh = null, time = 0, playing = false, speed = 1, flat = false;

// ---------- loading
export async function unzip(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
const maps = {};
export function getMap(url) {
  return maps[url] ||= unzip(url).then(b => {
    const [nv, nt] = new Uint32Array(b, 0, 2), n = nt * 3;
    const q = new Int16Array(b, 8, nv * 3), o = new Uint8Array(b, 8 + nv * 6), v = new Float32Array(nv * 3), t = new Uint32Array(n);
    for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) v[i * 3 + a] = q[a * nv + i] / 2;
    for (let i = 0, s = 0; i < n; i++) t[i] = s = (s + (o[i] | o[n + i] << 8 | o[2 * n + i] << 16 | o[3 * n + i] << 24)) | 0;
    return { v, t, gpu: has3d ? View3D.upload(v, t) : null };
  }).catch(e => { delete maps[url]; throw e; });
}

export const readClips = url => unzip(url).then(b => JSON.parse(new TextDecoder().decode(b)));
export function init() {
  wire();
  has3d = !!window.WebGLRenderingContext && View3D.init($("eyes"));
  if (!has3d) { $("v3").disabled = true; setView(true); }
  // the graphics driver can drop a page's 3D view. What people answered is saved, so a fresh page picks up where they were
  $("eyes").addEventListener("webglcontextlost", e => { e.preventDefault(); stop(); $("wait").textContent = "The 3D view stopped. Starting it again."; $("wait").hidden = false; });
  $("eyes").addEventListener("webglcontextrestored", () => location.reload());
}
export function open(c, m) { clips = c; mesh = m; }
export function clear() { stop(); cur = null; mesh = null; clips = []; }
export function frameAt(t) { if (!cur) return; stop(); time = Math.max(0, Math.min(cur.end, t)); draw(); }
export const clipSpan = () => cur ? cur.end * STEP / TICK : 0;

// ---------- one clip
export function show(i, go) {
  cur = clips[i];
  cur.i = i; cur.end = cur.frames.length - 1; time = 0;
  cur.walk ||= walks(cur); cur.fell ||= falls(cur);
  cur.last = Math.min(cur.mark[1], cur.frames[cur.end][0]);
  $("prev").disabled = i === 0; $("next").disabled = i === clips.length - 1;
  const total = cur.frames[cur.end][0], a = Math.max(0, cur.mark[0] / total), b = Math.min(1, cur.mark[1] / total);
  $("mark").style.left = a * 100 + "%"; $("mark").style.width = (b - a) * 100 + "%";
  $("time").max = cur.end;
  $("count").hidden = false; $("count").textContent = `Clip ${i + 1} of ${clips.length}`;
  on.show(i);
  if (go) play(); else { stop(); $("bigplay").hidden = false; }
  draw();
}
let auto = 0;
function over() { // a clip has ended: go on to the next one while nobody has stepped in
  if (!on.skip) return;
  const more = cur.i + 1 < clips.length;
  if (!more && !on.loop) return;
  auto = setTimeout(() => { if (on.skip && cur) show(more ? cur.i + 1 : 0, true); }, 600);
}
const hold = () => { clearTimeout(auto); };

// ---------- playing
export function play() {
  if (!cur) return;
  if (time >= cur.end) time = 0;
  hold();
  playing = true;
  $("bigplay").hidden = true; icon($("play"), "pause"); $("play").setAttribute("aria-label", "Pause");
  const my = cur, run = ++play.run;
  let last = performance.now();
  const tick = now => {
    if (!playing || cur !== my || run !== play.run) return;
    time = Math.min(cur.end, time + Math.min(.1, Math.max(0, now - last) / 1000) * speed * TICK / STEP);
    last = now;
    draw();
    if (time < cur.end) return requestAnimationFrame(tick);
    stop(); icon($("play"), "again"); $("play").setAttribute("aria-label", "Play again"); over();
  };
  requestAnimationFrame(tick);
}
play.run = 0;
export function stop() { hold(); playing = false; icon($("play"), "play"); $("play").setAttribute("aria-label", "Play"); if (cur) draw(); }
export const toggle = () => playing ? stop() : play();
export const isPlaying = () => playing;
export const stepTick = d => { if (!cur || playing) return; stop(); $("bigplay").hidden = true; frameAt(Math.max(0, Math.min(cur.end, Math.round(time) + d))); };
export const step = d => { const i = cur ? cur.i + d : -1; if (i >= 0 && i < clips.length) show(i, true); };
function setView(to2d) {
  flat = to2d;
  $("v2").setAttribute("aria-pressed", String(flat)); $("v3").setAttribute("aria-pressed", String(!flat));
  $("flat").hidden = !flat; $("eyes").style.visibility = flat ? "hidden" : "visible";
  if (cur) draw();
}

// ---------- one moment, smoothed between two ticks of the recording
const mix = (a, b, k) => a + (b - a) * k, wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
function walks(c) { // which way everyone is moving, and where they are in their step
  const F = c.frames;
  return c.side.map((_, k) => {
    let d = 0;
    return F.map((f, i) => {
      const A = F[Math.max(0, i - 2)], B = F[Math.min(F.length - 1, i + 2)], p = A[1][k], q = B[1][k], o = F[Math.max(0, i - 1)][1][k], s = (B[0] - A[0]) / TICK || 1;
      if (o && f[1][k]) d += Math.min(20, Math.hypot(f[1][k][0] - o[0], f[1][k][1] - o[1]));
      return [p && q ? (q[0] - p[0]) / s / 230 : 0, p && q ? (q[1] - p[1]) / s / 230 : 0, d / 75 * 2 * Math.PI];
    });
  });
}
// the last frame each player is alive in, for those who die in the clip and stay dead
function falls(c) {
  const F = c.frames, n = F.length - 1;
  return c.side.map((_, k) => { let i = n; while (i >= 0 && !F[i][1][k]) i--; return i < n ? i : -1; });
}
function bodies(i) {
  return cur.fell.flatMap((f, k) => {
    if (f < 0 || i <= f) return [];
    const p = cur.frames[f][1][k], by = k === cur.foe && cur.frames[f][1][cur.me];
    return { k, x: p[0], y: p[1], z: p[2], yaw: p[3], pitch: 0, duck: p[5], gun: cur.guns[p[6]] || "", ct: cur.side[k] === 1, move: [0, 0], step: 0, shot: -1, enemy: k === cur.foe,
      fall: (time - f) * STEP / TICK, away: by ? Math.atan2(p[1] - by[1], p[0] - by[0]) : (p[3] + 180) * R };
  });
}
// a frame: [tick, players, eye height, share of the enemy in the clear, degrees off, smoke, last seen at, how long ago, scoped]
// a player: [x, y, z, yaw, pitch, crouch, gun]
function moment() {
  const i = Math.min(cur.end, Math.floor(time)), j = Math.min(cur.end, i + 1), k = time - i, f = cur.frames[i], g = cur.frames[j], t = mix(f[0], g[0], k);
  const who = f[1].map((p, n) => {
    if (!p) return null;
    const q = g[1][n] || p, far = Math.hypot(q[0] - p[0], q[1] - p[1]) > 60 ? 0 : k, w = cur.walk[n][i];
    let shot = -1;
    for (const [a, b] of cur.shots) if (b === n && a <= t) shot = t - a;
    return {
      x: mix(p[0], q[0], far), y: mix(p[1], q[1], far), z: mix(p[2], q[2], far), yaw: p[3] + wrap(q[3] - p[3]) * k, pitch: mix(p[4], q[4], k), duck: mix(p[5], q[5], k),
      gun: cur.guns[p[6]] || "", ct: cur.side[n] === 1, move: [w[0], w[1]], step: mix(w[2], cur.walk[n][j][2], k), shot, enemy: n === cur.foe,
    };
  });
  return { i, t, who, down: bodies(i), me: who[cur.me], foe: who[cur.foe], eye: f[2] == null ? null : mix(f[2], g[2] ?? f[2], k), open: f[3], off: f[4], smoke: f[5], known: f[6], zoom: f[8], sees: f[3] > 0 && !f[5] && f[4] < 50 };
}
function draw() {
  if (!cur || !mesh) return;
  const m = moment();
  $("time").value = time; { const at = time / cur.end * 100 + "%"; $("time").style.setProperty("--at", at); $("time").parentElement.style.setProperty("--at", at); }
  if (!cur.watched && m.t >= cur.last && !document.body.classList.contains("intro")) { cur.watched = true; on.watched(cur.i); }
  if (flat) { snap(); above(m); chart(); } else { eyes(m); snap(); }
}
// While paused, copy the 3D frame onto a plain 2D canvas so the stage still shows
// the frame in browsers/webviews that drop WebGL layers from screenshots or when idle.
function snap() {
  const p = $("poster"); if (!p) return;
  if (flat || playing) { p.hidden = true; return; }
  try { const g = p.getContext("2d"); g.clearRect(0, 0, p.width, p.height); g.drawImage($("eyes"), 0, 0); p.hidden = false; } catch { p.hidden = true; }
}
// the canvas is always 1280 wide, so letters grow when it is shown small
const big = () => Math.min(2, Math.max(1, 760 / ($("over").clientWidth || 1280))), font = () => `700 ${Math.round(24 * big())}px 'Atkinson Hyperlegible Next',system-ui,sans-serif`;
const label = (g, s, x, y, col) => { g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.85)"; g.lineJoin = "round"; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };

// ---------- 3D
function eyes(m) {
  const g = $("over").getContext("2d");
  g.clearRect(0, 0, 1280, 720);
  if (m.me && m.eye != null) cur.cam = [[m.me.x, m.me.y, m.eye], m.me.yaw, m.me.pitch];      // stays put when the player dies
  if (!cur.cam) return;
  const [eye, yaw, pitch] = cur.cam, steps = m.me && m.zoom && CSModels.ZOOM[m.me.gun];
  const fov = steps ? 2 * Math.atan(Math.tan(steps[Math.min(m.zoom, 2) - 1] * R / 2) * .75) / R : 73.74, scoped = !!steps && CSModels.SCOPED.has(m.me.gun);
  const open = m.open > 0 && !m.smoke;
  View3D.draw({
    eye, yaw, pitch, fov, mesh: mesh.gpu, people: [...m.who.filter((p, k) => p && k === cur.foe), ...m.down.filter(b => b.k === cur.foe)].map(p => ({ ...p, seen: open })),  // only the enemy is drawn in 3D, no teammates
    smokes: cur.smokes.filter(s => s[2] <= m.t && m.t <= s[3]).map(s => [s[0], s[1], eye[2] - 64]),
    view: m.me && !scoped ? { gun: m.me.gun, shot: m.me.shot, ct: m.me.ct, go: Math.min(1, Math.hypot(...m.me.move)), step: m.me.step } : null,
  });
  if (!m.me) return;
  if (scoped) {
    g.fillStyle = "#000"; g.beginPath(); g.rect(0, 0, 1280, 720); g.moveTo(985, 360); g.arc(640, 360, 345, 0, 2 * Math.PI); g.fill("evenodd");
    g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.moveTo(295, 360); g.lineTo(985, 360); g.moveTo(640, 15); g.lineTo(640, 705); g.stroke();
  } else for (const [w, s] of [[7, "rgba(0,0,0,.8)"], [3, "#fff"]]) {
    g.strokeStyle = s; g.lineWidth = w; g.beginPath();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(640 + a * 6, 360 + b * 6); g.lineTo(640 + a * 18, 360 + b * 18); }
    g.stroke();
  }
  if (!m.foe) return;
  // a marker over the enemy, or an arrow at the edge when they're off screen
  const e = m.foe, dx = e.x - eye[0], dy = e.y - eye[1], d = Math.hypot(dx, dy), P = -Math.atan2(e.z + 84 - 18 * e.duck - eye[2], d), Q = pitch * R;
  const A = wrap(Math.atan2(dy, dx) / R - yaw) * R, K = 360 / Math.tan(fov * R / 2), z = Math.cos(P) * Math.cos(A) * Math.cos(Q) + Math.sin(P) * Math.sin(Q);
  const x = 640 - K * Math.cos(P) * Math.sin(A) / z, y = 360 - K * (-Math.sin(P) * Math.cos(Q) + Math.cos(P) * Math.cos(A) * Math.sin(Q)) / z;
  const col = open ? "#5df0a2" : "#ff7d96", s = `${(d / 39.37).toFixed(0)} m`;
  const arrow = (x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(big(), big()); g.beginPath(); g.moveTo(-13, -9); g.lineTo(13, -9); g.lineTo(0, 9); g.closePath();
    g.lineWidth = 6; g.lineJoin = "round"; g.strokeStyle = "rgba(0,0,0,.85)"; g.stroke(); g.fillStyle = col; g.fill(); g.restore();
  };
  g.font = font(); g.textAlign = "center";
  if (z > .05 && x > 30 && x < 1250 && y > 70 && y < 700 && !(scoped && Math.hypot(x - 640, y - 360) > 330)) { arrow(x, y - 12, 0); label(g, s, x, y - 14 - 18 * big(), col); }
  else { const left = A > 0; arrow(left ? 16 + 18 * big() : 1264 - 18 * big(), 360, left ? Math.PI / 2 : -Math.PI / 2); g.textAlign = left ? "left" : "right"; label(g, s, left ? 20 + 38 * big() : 1260 - 38 * big(), 360 + 8 * big(), col); }
  g.textAlign = "start";
}

// ---------- 2D: the map cut open at the player's eye height
function cut(z, box, below) {
  const { v, t } = mesh, out = [];
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, za = v[a + 2], zb = v[b + 2], zc = v[c + 2], top = Math.max(za, zb, zc);
    if (top <= z || Math.min(za, zb, zc) >= z || (below && top > below)) continue;
    const p = [];
    for (const [i, j] of [[a, b], [b, c], [c, a]]) {
      const zi = v[i + 2], zj = v[j + 2];
      if ((zi > z) !== (zj > z)) { const k = (z - zi) / (zj - zi); p.push(v[i] + k * (v[j] - v[i]), v[i + 1] + k * (v[j + 1] - v[i + 1])); }
    }
    if (p.length === 4 && Math.max(p[0], p[2]) > box[0] && Math.min(p[0], p[2]) < box[2] && Math.max(p[1], p[3]) > box[1] && Math.min(p[1], p[3]) < box[3]) out.push(p);
  }
  return out;
}
function plan() {
  if (cur.plan) return cur.plan;
  const pts = cur.frames.flatMap(f => [f[1][cur.me], f[1][cur.foe]].filter(Boolean)), X = pts.map(p => p[0]), Y = pts.map(p => p[1]);
  const zs = cur.frames.map(f => f[1][cur.me]).filter(Boolean).map(p => p[2]).sort((a, b) => a - b), z = zs[zs.length >> 1] || 0;
  const lo = a => Math.min(...a), hi = a => Math.max(...a), cx = (lo(X) + hi(X)) / 2, cy = (lo(Y) + hi(Y)) / 2;
  const h = Math.max(hi(Y) - lo(Y) + 500, (hi(X) - lo(X) + 500) * 9 / 16, 900), s = 720 / h, box = [cx - 640 / s, cy - 360 / s, cx + 640 / s, cy + 360 / s];
  const at = (x, y) => [640 + (x - cx) * s, 360 - (y - cy) * s], c = document.createElement("canvas");
  c.width = 1280; c.height = 720;
  const g = c.getContext("2d");
  const lines = (L, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); for (const p of L) { g.moveTo(...at(p[0], p[1])); g.lineTo(...at(p[2], p[3])); } g.stroke(); };
  g.fillStyle = "#141414"; g.fillRect(0, 0, 1280, 720);
  lines(cut(z + 40, box, z + 64), "#5a5a5a", 1.5, [3, 5]);
  lines(cut(z + 64, box), "#d8d8d8", 2, []);
  return cur.plan = { at, s, c };
}
function above(m) {
  const g = $("over").getContext("2d"), { at, s, c } = plan();
  g.drawImage(c, 0, 0); g.font = font(); g.setLineDash([]); g.textAlign = "start";
  for (const q of cur.smokes) if (q[2] <= m.t && m.t <= q[3]) { g.fillStyle = "rgba(190,190,190,.35)"; g.beginPath(); g.arc(...at(q[0], q[1]), 140 * s, 0, 7); g.fill(); }
  if (m.known && m.foe) { g.strokeStyle = "#a3a3a3"; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.arc(...at(...m.known), 17, 0, 7); g.stroke(); g.setLineDash([]); }
  const col = m.sees ? "#4ade93" : "#ff4d5e";
  for (const [k, c2] of [[cur.foe, col], [cur.me, "#7fb0ff"]]) { // where they walked over the last 2 seconds
    let on = false;
    g.strokeStyle = c2; g.globalAlpha = .45; g.lineWidth = 4; g.beginPath();
    for (let i = Math.max(0, m.i - 64); i <= m.i; i++) { const p = cur.frames[i][1][k]; if (p) { if (on) g.lineTo(...at(p[0], p[1])); else g.moveTo(...at(p[0], p[1])); on = true; } }
    g.stroke(); g.globalAlpha = 1;
  }
  const dot = (p, r, c2, look, sq) => {
    const [x, y] = at(p.x, p.y), a = -p.yaw * R;
    g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * look, y + Math.sin(a) * look); g.stroke();
    g.fillStyle = c2; g.beginPath(); if (sq) g.rect(x - r, y - r, 2 * r, 2 * r); else g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "#141414"; g.lineWidth = 3; g.stroke();
    return [x, y];
  };
  m.who.forEach((p, k) => { if (p && k !== cur.me && k !== cur.foe) dot(p, 8, cur.side[k] === cur.side[cur.me] ? "#58749c" : "#8c8f9c", 20); });
  for (const b of m.down) { // a cross where someone died
    const [x, y] = at(b.x, b.y);
    g.strokeStyle = b.k === cur.foe ? "#ff4d5e" : b.k === cur.me ? "#7fb0ff" : "#8c8f9c"; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 10, y - 10); g.lineTo(x + 10, y + 10); g.moveTo(x + 10, y - 10); g.lineTo(x - 10, y + 10); g.stroke();
  }
  if (m.foe) { const [x, y] = dot(m.foe, 11, col, 34, true); label(g, "Enemy", x + 18, y + 8, col); }
  if (m.me) { const far = m.foe ? Math.hypot(m.foe.x - m.me.x, m.foe.y - m.me.y) * 1.2 * s : 400, [x, y] = dot(m.me, 12, "#7fb0ff", Math.max(60, far)); label(g, "Player", x + 18, y + 28, "#a9c9ff"); }
}
function chart() {
  const g = $("aim").getContext("2d"), W = 1280, H = 200;
  g.clearRect(0, 0, W, H);
  if (!cur.lines) {
    let a0 = null;
    cur.lines = cur.frames.map(f => {
      const q = f[1][cur.me], e = f[1][cur.foe];
      if (!q) return null;
      a0 = a0 == null ? q[3] : a0 + wrap(q[3] - a0);
      return { a: a0, e: e ? a0 + wrap(Math.atan2(e[1] - q[1], e[0] - q[0]) / R - a0) : null, open: f[3] > 0 && !f[5] && f[4] < 50 };
    });
  }
  const L = cur.lines, F = cur.frames, inside = L.filter((x, i) => x && x.e != null && F[i][0] >= cur.mark[0] && F[i][0] <= cur.mark[1]).flatMap(x => [x.a, x.e]);
  if (!inside.length) return;
  let lo = Math.min(...inside), hi = Math.max(...inside);
  const pad = Math.max((30 - hi + lo) / 2, (hi - lo) * .25, 4);
  lo -= pad; hi += pad;
  const X = i => i / cur.end * W, Y = a => H - 12 - (a - lo) / (hi - lo) * (H - 24), i0 = F.findIndex(f => f[0] >= cur.mark[0]);
  let i1 = i0;
  while (i1 + 1 < F.length && F[i1 + 1][0] <= cur.mark[1]) i1++;
  g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X(i0), 0, X(i1) - X(i0), H);
  for (const k of ["e", "a"]) for (let i = 1; i < L.length; i++) {
    const p = L[i - 1], q = L[i];
    if (!p || !q || p[k] == null || q[k] == null || Math.abs(q[k] - p[k]) > 60) continue;
    g.strokeStyle = k === "a" ? "#7fb0ff" : q.open ? "#4ade93" : "#ff4d5e"; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(X(i - 1), Y(p[k])); g.lineTo(X(i), Y(q[k])); g.stroke();
  }
  g.fillStyle = "#ffffff"; g.fillRect(X(time) - 1.5, 0, 3, H);
}

// ---------- its buttons
function wire() {      // called by init() so the page can build its DOM first
  $("play").onclick = toggle; $("bigplay").onclick = play; $("over").onclick = toggle;
  $("prev").onclick = () => step(-1); $("next").onclick = () => step(1);
  $("time").oninput = e => { if (!cur) return; stop(); $("bigplay").hidden = true; time = +e.target.value; draw(); };
  $("speed").onclick = () => { speed = speed === 1 ? .5 : speed === .5 ? .25 : 1; $("speed").textContent = { 1: "1x", .5: "0.5x", .25: "0.25x" }[speed]; };
  $("v3").onclick = () => setView(false); $("v2").onclick = () => setView(true);
}
export function keys(e) { // true if the viewer took the key
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  const k = e.key.toLowerCase(), slider = e.target === $("time");
  if (k === " " && !["BUTTON", "A", "INPUT", "SUMMARY"].includes(e.target.tagName)) e.preventDefault(), toggle();
  else if (k === "arrowleft" && !slider) step(-1);
  else if (k === "arrowright" && !slider) step(1);
  else return false;
  return true;
}
