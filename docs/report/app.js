// tick64 site app: the landing page (example match + upload) and the match result page.
// One replay component renders both. Everything shown comes from the analysis
// result JSON (report.json + pX.bin clips + map bin) the backend writes.
import { $, points, open, clear, show, stop, play, toggle, step, stepTick, frameAt, getMap, readClips, keys, init, on, clips, cur, has3d, icon } from "../play/player.js";
import { saveGif } from "./share.js";
import { whyOf } from "./reasons.js";

// ---------- labels that never come from the data
const MAPS = { de_dust2: "Dust 2", cs_office: "Office", de_mirage: "Mirage", de_inferno: "Inferno", de_nuke: "Nuke", de_overpass: "Overpass", de_ancient: "Ancient", de_anubis: "Anubis", de_vertigo: "Vertigo", de_train: "Train" };
const mapName = m => MAPS[m] || String(m || "").replace(/^(de|cs)_/, "").replace(/(^|[\s_-])\w/g, c => c.toUpperCase()).replace(/_/g, " ");
const GUNS = { ak47: "AK-47", m4a1: "M4A4", "m4a1 silencer": "M4A1-S", awp: "AWP", ssg08: "SSG 08", deagle: "Desert Eagle", revolver: "R8 Revolver", "usp silencer": "USP-S", hkp2000: "P2000", glock: "Glock-18", p250: "P250", tec9: "Tec-9",
  fiveseven: "Five-SeveN", elite: "Dual Berettas", cz75a: "CZ75-Auto", famas: "FAMAS", galilar: "Galil AR", aug: "AUG", sg556: "SG 553", g3sg1: "G3SG1", scar20: "SCAR-20", mp9: "MP9", mac10: "MAC-10", mp7: "MP7", mp5sd: "MP5-SD", ump45: "UMP-45", p90: "P90", bizon: "PP-Bizon" };
const CHECKS = ["Aim", "Hidden enemies", "Movement", "Accuracy and timing"];
const MAX_MB = 3072, MAX_BYTES = MAX_MB * 1024 * 1024;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BASE = new URL("./", document.baseURI).href;   // the site root, works under a subpath too
const many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;

// Backend score: how rare this player is among normal players comes from `below`
// (the percentile the backend computed), clamped either side of the 50 line so
// rounding never moves a player across it. level is the backend's flag (0 / 1 / 2).
const scoreOf = p => { const n = points(100 / Math.max(100 - p.below, .01)); return p.level ? Math.max(50, n) : Math.min(49, n); };
const flagged = p => p.flag ?? (p.level || 0) > 0;   // backend flag field

const XH = `<svg class="xh" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#FF6B5A" stroke-width="2.2" stroke-linecap="round" role="img" aria-label="Flagged"><circle cx="12" cy="12" r="6.5"></circle><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5"></path><circle cx="12" cy="12" r="1.4" fill="#FF6B5A" stroke="none"></circle></svg>`;
const IC = { play: `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-play"/></svg>`, prev: `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-prev"/></svg>`, next: `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-next"/></svg>` };

const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></symbol>
<symbol id="i-pause" viewBox="0 0 24 24"><path d="M8.5 6v12M15.5 6v12" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/></symbol>
<symbol id="i-again" viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></symbol>
<symbol id="i-prev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>
<symbol id="i-next" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>
</defs></svg>`;

const REPLAY = `
<div class="sk" id="r_skel" aria-hidden="true">
  <div class="panels">
    <aside class="scores sk-panel"><span class="l s"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span></aside>
    <div class="sk-stagewrap"><div class="sk-stage"><i></i></div><div class="sk-ctl"><i></i><i></i><i></i><i class="f"></i><i></i><i></i><i></i></div></div>
    <aside class="side sk-panel"><span class="l s"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span><span class="r"></span></aside>
  </div>
</div>

<div class="msgbox" id="msgbox" hidden><h2></h2><p></p></div>

<div id="r_body" hidden>
  <div class="panels">
    <aside class="scores" aria-label="Suspicion score, per player">
      <div class="s-head"><span class="t">Suspicion score</span><span class="sub">per player</span></div>
      <ul class="plist" id="players" role="group" aria-label="Players, most suspicious first"></ul>
    </aside>

    <div class="watch" id="watch">
      <div class="stage" id="stage">
        <canvas id="eyes" width="1280" height="720" aria-label="The fight through the player's eyes"></canvas>
        <canvas id="poster" width="1280" height="720" aria-hidden="true" hidden></canvas>
        <canvas id="over" width="1280" height="720" aria-label="The fight, drawn over the view"></canvas>
        <div class="wait" id="wait" hidden></div>
        <div class="tags">
          <span class="tag" id="t_round"></span>
          <span class="tag sub">CS2 match, rebuilt in 3D</span>
        </div>
        <span class="tag clip" id="count" hidden></span>
        <button type="button" class="bigplay" id="bigplay" aria-label="Play clip" hidden>${IC.play}</button>
      </div>
      <div class="controls">
        <button type="button" class="cbtn ico" id="prev" aria-label="Previous clip">${IC.prev}</button>
        <button type="button" class="cbtn ico main" id="play" aria-label="Play">${IC.play}</button>
        <button type="button" class="cbtn ico" id="next" aria-label="Next clip">${IC.next}</button>
        <div class="scrub" id="scrub">
          <span class="track"></span>
          <span class="mark" id="mark"></span>
          <span class="thumb"></span>
          <input id="time" type="range" min="0" max="1" step="any" value="0" aria-label="Time in the clip">
        </div>
        <button type="button" class="cbtn txt" id="speed" aria-label="Playback speed">1x</button>
        <div class="seg" id="vseg" role="group" aria-label="View"><button type="button" id="v3" aria-pressed="true">3D</button><button type="button" id="v2" aria-pressed="false">2D</button></div>
        <button type="button" class="cbtn txt" id="gif" aria-label="Save this clip as a GIF" disabled>Save GIF</button>
      </div>
      <p class="gif-err" id="gif_err" role="alert" hidden></p>
      <div class="flat" id="flat" hidden>
        <div class="legend">
          <span><i class="me"></i>The player and where they aim</span><span><i class="foe"></i>Enemy behind cover</span><span><i class="open"></i>Enemy in the open</span>
          <span><i class="mate"></i>Teammates</span><span><i class="other"></i>Other enemies</span><span><i class="ring"></i>Where their team last saw the enemy</span>
        </div>
        <canvas id="aim" width="1280" height="200" aria-label="Where the player aims and where the enemy is, over time"></canvas>
        <p>Blue is where they aim. Red is where the enemy really is. If blue keeps lining up with red, the player may be following the enemy through the wall.</p>
      </div>
    </div>

    <aside class="side" id="side" aria-label="Suspicious kills">
      <div class="s-head"><span class="k-t" id="k_head"></span><div class="hist" id="hist" aria-hidden="true"></div></div>
      <div class="klist" id="kills"></div>
      <span class="kfade" aria-hidden="true"></span>
    </aside>
  </div>

  <div class="row">
    <p class="cap" id="caption" aria-live="polite"></p>
    <div class="why" id="why"></div>
  </div>
</div>`;

// ---------- state
const page = document.body.dataset.page || "landing";
let rep = null, players = [], who = null, items = [], byClip = new Map(), sel = 0, base = "", tok = 0, loadTok = 0, interacted = false;

function buildReplay() {
  const root = $("replay");
  if (!root) return;
  document.body.insertAdjacentHTML("afterbegin", DEFS);
  root.innerHTML = REPLAY;
}
function touch() { interacted = true; on.skip = false; }
const wait = t => { const el = $("wait"); el.textContent = t; el.hidden = !t; };
function failBox(text) { $("r_skel").hidden = true; $("r_body").hidden = true; const m = $("msgbox"); m.hidden = false; m.querySelector("p").textContent = text; }
function setSkeleton() { $("r_skel").hidden = false; $("r_body").hidden = true; $("msgbox").hidden = true; $("replay").hidden = false; const g = $("gone"); if (g) g.hidden = true; }
function showBody() { $("r_skel").hidden = true; $("msgbox").hidden = true; $("r_body").hidden = false; $("replay").hidden = false; fitSide(); }

let ro = null;
function fitSide() {
  const side = $("side"), watch = $("watch");
  if (!side || !watch) return;
  const wide = matchMedia("(min-width:1101px)").matches;
  side.style.height = wide && !$("r_body").hidden ? watch.getBoundingClientRect().height + "px" : "";
  if (wide && !ro) { ro = new ResizeObserver(fitSide); ro.observe(watch); }
}

// ---------- score list
function markPlayers() {
  [...$("players").querySelectorAll("button")].forEach((b, k) => b.setAttribute("aria-pressed", String(k === sel)));
}
function renderPlayers() {
  $("players").innerHTML = players.map((p, k) => {
    const f = flagged(p);
    return `<li class="${f ? "flag" : ""}"><button type="button" aria-pressed="false" aria-label="${esc(p.name)}, suspicion score ${scoreOf(p)}, ${f ? "flagged" : "not flagged"}">`
      + `<span class="pn">${f ? XH : ""}<span class="pname">${esc(p.name)}</span></span><span class="ps">${scoreOf(p)}</span></button></li>`;
  }).join("");
  [...$("players").children].forEach((li, k) => {
    li.querySelector("button").addEventListener("click", () => {
      touch();
      if (sel === k) showAll(); else selectPlayer(k);
    });
  });
}

// ---------- kills list + row
function itemLabel(it) { return it.kill ? `${it.gun} ${it.head ? "headshot" : "body shot"}` : "Aimed through cover"; }
function markScroll() {
  const ul = $("kills"), side = $("side");
  if (!ul || !side) return;
  const scrolls = ul.scrollHeight > ul.clientHeight + 2;
  side.classList.toggle("scrolls", scrolls);
  side.classList.toggle("at-end", !scrolls || ul.scrollTop + ul.clientHeight >= ul.scrollHeight - 2);
}
function renderKills(headText) {
  $("k_head").textContent = headText;
  const kills = items.filter(i => i.kill), lo = kills.length ? Math.min(...kills.map(i => i.rare)) : 0, hi = kills.length ? Math.max(...kills.map(i => i.rare)) : 1;
  $("hist").innerHTML = items.map(i => i.odd ? `<i class="on" style="height:${12 + Math.round((i.rare - lo) / ((hi - lo) || 1) * 4)}px"></i>` : `<i></i>`).join("");
  const ul = $("kills");
  ul.innerHTML = items.map((it, n) => {
    const inner = `<span class="txt"><span class="l1">Round ${esc(it.round ?? "?")}, ${esc(it.foe)}</span><span class="l2">${esc(itemLabel(it))}</span>${it.reason ? `<span class="l3" title="${esc(it.reason)}">${esc(it.reason)}</span>` : ""}</span>${it.score != null ? `<span class="sc">${it.score}</span>` : ""}`;
    return `<li>${it.clip != null ? `<button type="button" class="k" data-n="${n}" aria-current="false">${inner}</button>` : `<div class="k off">${inner}</div>`}</li>`;
  }).join("");
  ul.scrollTop = 0;
  markScroll();
  ul.querySelectorAll("button.k").forEach(el => {
    const it = items[+el.dataset.n];
    el.addEventListener("click", async () => {
      touch();
      if (it.pi != null && sel === -1) { await selectPlayer(it.pi); show(it.clip, true); return; }
      show(it.clip, true);
    });
  });
}

function drawRow(it) {
  const p = it.pidx != null ? players[it.pidx] : null, me = p || who;
  if (!me) { $("caption").innerHTML = ""; $("why").innerHTML = ""; return; }
  let html = `<span class="strong">${esc(me.name)} scored ${scoreOf(me)}.</span> `;
  if (it.kill && cur) {
    const d = Math.round(cur.dist ?? it.dist ?? 0), t = cur.seen;
    html += `This clip: a ${esc(it.gun)} ${it.head ? "headshot" : "body shot"} from ${d} m`;
    html += t > 0 ? `, ${cur.all ? "over " : ""}${t.toFixed(2)} seconds after the enemy came into view.` : `. The enemy was still behind cover.`;
  } else if (!it.kill) {
    html += `This clip: aimed at ${esc(it.foe)} through cover for ${it.secs} seconds.`;
  }
  $("caption").innerHTML = html;
  const w = $("why");
  if (flagged(me)) {
    w.innerHTML = `<span class="w-t">Why ${esc(me.name)} was flagged</span><div class="w-row">` + CHECKS.map((n, k) => {
      const v = me.votes ? me.votes[k] : null;
      return `<span class="w-i"><span class="w-l">${esc(n)}</span><span class="w-v${v == null ? " off" : ""}">${v == null ? "Skipped" : points(v)}</span></span>`;
    }).join("") + `</div>`;
  } else w.innerHTML = "";
}

on.show = i => {
  if (sel === -1) return;
  const it = byClip.get(i) || items.find(x => x.clip === i);
  if (!it) return;
  if (it.kill) $("t_round").innerHTML = `Round ${esc(it.round ?? "?")}, suspicion <em>${it.score}</em>`;
  else $("t_round").textContent = `Round ${esc(it.round ?? "?")}, aiming through cover`;
  const ul = $("kills"); let curEl = null;
  ul.querySelectorAll(".k").forEach(el => {
    const on = el.dataset.n != null && items[+el.dataset.n] && items[+el.dataset.n].clip === i;
    el.setAttribute("aria-current", String(on));
    if (on) curEl = el;
  });
  if (curEl) {
    const r = curEl.getBoundingClientRect(), u = ul.getBoundingClientRect(), pad = 6;
    if (r.top < u.top + pad) ul.scrollTop -= (u.top + pad - r.top);
    else if (r.bottom > u.bottom - pad) ul.scrollTop += (r.bottom - u.bottom + pad);
  }
  markScroll();
  drawRow(it);
};

// ---------- player / clips
function buildItems(c, p, k) {
  const kills = (p.moments || []).map(m => {
    const cd = m.clip != null ? c[m.clip] : null, seen = cd ? cd.seen : null, r = whyOf(m, seen);
    return { kill: true, clip: m.clip ?? null, round: m.round, foe: m.foe, gun: GUNS[m.gun] || m.gun || "kill", head: !!m.head, rare: m.rare, odd: !!m.odd,
      score: points(m.rare), reason: r ? r.text : (m.odd ? "Mouse movement doesn't look like a person's." : ""), seen, dist: cd ? cd.dist : null, pidx: k, pi: k };
  });
  const walls = (p.walls || []).map(w => ({ kill: false, clip: w.clip ?? null, round: w.round, foe: w.foe, secs: w.secs, gun: "", head: false, rare: 0, odd: false,
    score: null, reason: `Aimed at through cover for ${w.secs} seconds.`, seen: null, pidx: k, pi: k }));
  const all = [...kills, ...walls];
  // every clip -> what it was (for the tags, caption and GIF), then the list the
  // kills panel shows: this player's suspicious kills (odd), plus aimed-through-cover clips when flagged
  const map = new Map();
  for (const it of all) if (it.clip != null && !map.has(it.clip)) map.set(it.clip, it);
  const f = flagged(p);
  const list = all.filter(it => it.kill ? it.odd : f).sort((a, b) => (b.rare || 0) - (a.rare || 0));
  return { list, map };
}

async function selectPlayer(k, { autoplay = false, at = null } = {}) {
  const mine = ++loadTok;
  sel = k; who = players[k];
  markPlayers();
  const p = who;
  items = []; clear(); $("gif").disabled = true; $("gif_err").hidden = true;
  $("kills").innerHTML = ""; $("hist").innerHTML = ""; $("caption").innerHTML = ""; $("why").innerHTML = ""; $("t_round").textContent = "";
  $("k_head").textContent = "";
  if (!p.clips) { $("k_head").textContent = "No suspicious kills"; wait(rep.mesh ? "There's nothing to watch for this player" : "We don't have a 3D model of this map, so there are no clips"); return; }
  wait("Loading the moments");
  try {
    const [c, m] = await Promise.all([readClips(`${base}${p.id}.bin`), getMap(`${base}${rep.map}.bin`)]);
    if (mine !== loadTok) return;
    const b = buildItems(c, p, k);
    items = b.list; byClip = b.map;
    renderKills(items.length ? `${items.length} suspicious kills` : "No suspicious kills");
    open(c, m);
    wait("");
    const first = at ?? (items.find(it => it.clip != null) || {}).clip ?? 0;
    if (p.clips && first != null) { show(first, autoplay); $("gif").disabled = false; }
    else wait("There's nothing to watch for this player");
  } catch (e) {
    console.error(e);
    if (mine === loadTok) wait("The clips didn't load. Reload the page to try again.");
  }
}

// cleared selection: every player's suspicious kills in one list
function showAll() {
  ++loadTok;
  sel = -1; who = null; byClip = new Map(); markPlayers(); clear(); wait("Pick a player to watch their clips.");
  $("gif").disabled = true; $("gif_err").hidden = true; $("t_round").textContent = ""; $("caption").innerHTML = ""; $("why").innerHTML = "";
  items = players.flatMap((p, pi) => (p.moments || []).filter(m => m.odd && m.clip != null).map(m => ({
    kill: true, clip: m.clip, round: m.round, foe: m.foe, gun: GUNS[m.gun] || m.gun || "kill", head: !!m.head, rare: m.rare, odd: true,
    score: points(m.rare), reason: (whyOf(m, null) || {}).text || "Mouse movement doesn't look like a person's.", pidx: pi, pi })));
  items.sort((a, b) => b.rare - a.rare);
  renderKills(items.length ? `${items.length} suspicious kills` : "No suspicious kills");
}

// ---------- loading a report (example or scan)
async function loadReport(folder) {
  const mine = ++tok;
  setSkeleton();
  const url = new URL(folder, BASE).href;
  const r = await fetch(url + "report.json", { cache: "no-store" });
  if (!r.ok) throw new Error("no report");
  const x = await r.json();
  if (mine !== tok) return;
  base = url; rep = x;
  players = [...rep.players].sort((a, b) => scoreOf(b) - scoreOf(a));
  renderPlayers();
  showBody();
  on.loop = true; on.skip = !interacted;
  await selectPlayer(0, { autoplay: !interacted });
}

// ---------- upload box (landing page and fallback on the match page)
let ready = false;
fetch("/api/ready").then(r => r.ok ? r.json() : null).then(j => { ready = !!j?.ready; }).catch(() => { ready = false; });

const STAGE_PCT = { "Waiting for the scan before this one": 10, "Starting": 14, "Reading the recording": 22, "Checking what each team could know": 32, "Finding every fight": 40, "Watching how everyone moves": 54, "Rebuilding the moments in 3D": 80, "Done": 100 };
const stagePct = s => STAGE_PCT[s] ?? (s && /(\d) of/.test(s) ? 60 + 5 * (+s.match(/(\d) of/)[1] - 1) : 60);

function bindUpload(form, onDone) {
  const dz = k => form.querySelector(`[data-state="${k}"]`);
  const input = form.querySelector('input[type="file"]'), errline = form.querySelector(".err-line");
  const fileEl = dz("busy").querySelector(".file"), pctEl = dz("busy").querySelector(".pct"), barEl = dz("busy").querySelector(".bar i");
  const cancelBtn = dz("busy").querySelector(".cancel"), msgEl = dz("err").querySelector(".msg"), againBtn = dz("err").querySelector(".again");
  let xhr = null, timer = 0, depth = 0, live = false;
  const showState = k => { for (const s of ["idle", "busy", "err"]) dz(s).hidden = s !== k; };
  const line = t => { errline.textContent = t || ""; errline.hidden = !t; };
  const busy = (text, pct, name) => { showState("busy"); if (name != null) fileEl.textContent = name; pctEl.textContent = text; barEl.style.width = Math.max(0, Math.min(100, pct)) + "%"; form.setAttribute("aria-busy", "true"); };
  const fail = text => { live = false; showState("err"); msgEl.innerHTML = `<b>That upload didn't go through</b>${esc(text)}`; form.removeAttribute("aria-busy"); };
  const reset = () => { live = false; if (xhr) { try { xhr.abort(); } catch { } xhr = null; } clearTimeout(timer); showState("idle"); line(""); form.removeAttribute("aria-busy"); };

  async function follow(id, name) {
    let lost = 0;
    while (live) {
      let j = null;
      try { const r = await fetch(`/api/scan/${id}`, { cache: "no-store" }); if (!r.ok) throw new Error("gone"); j = await r.json(); lost = 0; } catch { if (++lost > 5) return fail("The scanner stopped answering. Is it still running?"); }
      if (!live) return;
      if (j.state === "done") { live = false; return onDone(id); }
      if (j.error) return fail(j.error);
      if (j.step) busy(j.step, stagePct(j.step), name);
      await new Promise(r => { timer = setTimeout(r, 800); });
    }
  }

  function take(f) {
    if (!f || live) return;
    if (!/\.dem(\.(gz|bz2|zst))?$/i.test(f.name)) return line("That's not a CS2 demo file");
    if (f.size > MAX_BYTES) return line(`That file is over ${MAX_MB} MB`);
    line("");
    if (!ready) return fail("The upload needs the scanner running on this computer. Start it with python scripts/report_server.py, then open http://localhost:8780/ and try again.");
    live = true;
    busy("Uploading 0%", 0, f.name);
    xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/scan");
    xhr.responseType = "json";
    xhr.setRequestHeader("X-Aimbench-File", encodeURIComponent(f.name));
    xhr.upload.onprogress = e => { if (e.lengthComputable && live) busy(`Uploading ${Math.round(e.loaded / e.total * 100)}%`, e.loaded / e.total * 100, f.name); };
    xhr.onload = () => {
      const x = xhr; xhr = null;
      if (!live) return;
      if (x.status !== 200) return fail((x.response && x.response.error) || "The scanner didn't take the file.");
      follow(x.response.id, f.name);
    };
    xhr.onerror = () => { if (live) fail("The scanner stopped answering. Is it still running?"); };
    xhr.onabort = () => { };
    xhr.send(f);
  }

  input.addEventListener("change", () => { take(input.files[0]); input.value = ""; });
  cancelBtn.addEventListener("click", reset);
  againBtn.addEventListener("click", () => { reset(); input.click(); });
  form.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target === form) { e.preventDefault(); input.click(); }
  });
  form.addEventListener("dragenter", e => { e.preventDefault(); depth++; form.classList.add("over"); });
  form.addEventListener("dragover", e => e.preventDefault());
  form.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; form.classList.remove("over"); } });
  form.addEventListener("drop", e => { e.preventDefault(); depth = 0; form.classList.remove("over"); take(e.dataTransfer.files[0]); });
  form.addEventListener("submit", e => e.preventDefault());
  return { reset, take, busy, fail, line };
}

// Landing only: keep a real .dem sample preloaded so a visitor sees what a match
// recording is and can scan it with one click. It runs through the same upload box.
function bindSample(form, up) {
  const box = $("sample"), go = $("sample-go"), sub = $("sample-sub");
  if (!box || !go || !sub) return;
  const url = new URL("report/data/sample-inferno.dem.bz2", BASE).href;
  let blob = null, p = null;
  const load = () => {
    if (p) return p;
    go.disabled = true; go.textContent = "Loading…";
    p = (async () => {
      const r = await fetch(url);
      if (!r.ok) throw new Error("sample missing");
      const total = +(r.headers.get("Content-Length") || 0), chunks = []; let got = 0;
      if (r.body && r.body.getReader) {
        const rd = r.body.getReader();
        for (; ;) {
          const { done, value } = await rd.read(); if (done) break;
          chunks.push(value); got += value.length;
          const mb = (got / 1048576).toFixed(1);
          sub.textContent = total ? `Preloading ${Math.min(100, Math.round(got / total * 100))}% (${mb} MB)` : `Preloading (${mb} MB)`;
        }
        blob = new Blob(chunks, { type: "application/octet-stream" });
      } else { blob = await r.blob(); got = blob.size; }
      sub.textContent = `CS2 match recording, ${(got / 1048576).toFixed(1)} MB`;
      go.disabled = false; go.textContent = "Scan sample";
    })().catch(e => {
      console.error(e); p = null; sub.textContent = "The sample recording didn't load.";
      go.textContent = "Scan sample"; go.disabled = false;
    });
    return p;
  };
  load();
  go.addEventListener("click", async () => {
    if (!blob) { await load(); if (!blob) return; }
    const f = new File([blob], "sample-inferno.dem.bz2", { type: "application/octet-stream" });
    up.take(f);
  });
}

// ---------- routing
function matchId() {
  const m = location.pathname.match(/\/match\/([0-9a-f]{16})\/?$/i);
  if (m) return m[1].toLowerCase();
  const q = new URLSearchParams(location.search);
  const id = q.get("id") || q.get("m") || (location.hash.match(/^#([0-9a-f]{16})$/i) || [])[1];
  return id ? id.toLowerCase() : null;
}
const GONE_TEXT = "Scans are kept for a short while on the computer that ran them. Upload the recording again to get a fresh report.";
function showGone(detail) {
  $("replay").hidden = true;
  const g = $("gone"); g.hidden = false;
  g.querySelector("h1").textContent = "This match isn't available anymore";
  $("gone-detail").textContent = detail || GONE_TEXT;
}

let pollStop = false;
async function loadScan(id) {
  if (!id) return showGone("");
  let j = null;
  try { const r = await fetch(`/api/scan/${id}`, { cache: "no-store" }); if (!r.ok) return showGone(""); j = await r.json(); }
  catch { return showGone("The scanner stopped answering. Is it still running?"); }
  if (j.state === "done") { try { await loadReport(`/scans/${id}/`); } catch (e) { console.error(e); showGone(""); } return; }
  if (j.state === "failed") return showGone(j.error || "");
  if (j.state === "running") { // page reloaded while it was still scanning: show its real stage, then the result
    $("replay").hidden = true; const g = $("gone"); g.hidden = false;
    $("gone").querySelector("h1").textContent = "Still scanning this match";
    $("gone-detail").textContent = j.step || "";
    while (!pollStop) {
      await new Promise(r => setTimeout(r, 900));
      try { const r = await fetch(`/api/scan/${id}`, { cache: "no-store" }); if (!r.ok) return showGone(""); j = await r.json(); } catch { continue; }
      if (j.state === "done") { $("gone").querySelector("h1").textContent = "This match isn't available anymore"; return loadReport(`/scans/${id}/`).catch(() => showGone("")); }
      if (j.error) return showGone(j.error);
      if (j.step) $("gone-detail").textContent = j.step;
    }
    return;
  }
  showGone("");
}

// ---------- start
buildReplay();
init();
if (!has3d) { const seg = $("vseg"); if (seg) seg.hidden = true; }
fitSide();
addEventListener("resize", fitSide);

document.addEventListener("keydown", e => {
  if (!clips.length) return;
  if (keys(e)) { touch(); return; }
  if (e.key === "," || e.key === ".") { e.preventDefault(); touch(); stepTick(e.key === "," ? -1 : 1); }
});
// any pointer on the replay controls counts as stepping in: clips stop advancing on their own
["click", "pointerdown"].forEach(type => $("replay").addEventListener(type, e => {
  if (e.target.closest("button, input")) touch();
}, true));

$("gif").onclick = () => {
  touch();
  if (!cur || !rep) return;
  $("gif_err").hidden = true;
  return saveGif({
    rep, players, who, items, itemOf: () => byClip.get(cur.i) || items.find(x => x.clip === cur.i) || null,
    map: mapName(rep.map), scoreOf, checkScore: points, checks: CHECKS,
    btn: $("gif"), err: $("gif_err"),
  });
};

$("kills").addEventListener("scroll", markScroll, { passive: true });
addEventListener("resize", markScroll);
const landingUpload = $("upload");
if (landingUpload) {
  const up = bindUpload(landingUpload, id => location.assign(new URL("match/" + id, BASE).href));
  bindSample(landingUpload, up);
}
const goneForm = document.getElementById("gone-upload");
if (goneForm) bindUpload(goneForm, id => location.assign(new URL("match/" + id, BASE).href));

const upBtn = $("go-upload");
if (upBtn && landingUpload) upBtn.addEventListener("click", e => {
  e.preventDefault();
  landingUpload.scrollIntoView({ behavior: "smooth", block: "center" });
  const inp = landingUpload.querySelector('input[type="file"]');
  if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 250);
});

(async () => {
  if (page === "match") {
    await loadScan(matchId());
  } else {
    const folder = document.body.dataset.data || "report/data/";
    try { await loadReport(folder); }
    catch (e) { console.error(e); if (++tok) failBox("The example match didn't load. Reload the page to try again."); }
  }
})();
