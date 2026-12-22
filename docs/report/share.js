// Save the current clip as a 1080x548 GIF laid out like tick64-gif-frame-reference:
// header lines, score list, the 3D clip with its chips, the kills list, caption
// and the "Why ... was flagged" row. Everything is drawn from the result data.
import { $, cur, clips, frameAt, clipSpan, show, stop, STEP, TICK } from "../play/player.js";

const SW = 1080, SH = 548, FPS = 15, FPS_LOW = 10, MAX_SPAN = 6, MAX_BYTES = 8 * 1024 * 1024;
const K = {
  bg: "#0B0C0E", ink: "#ECECEC", mute: "#A3A6AD", dim: "#8B8F98", panel: "#121317", hair: "#1F2127",
  edge: "#2A2C33", accent: "#FF6B5A", stage: "#17191E", sel: "#2A1714", row: "#1A1C21", chipLine: "rgba(255,255,255,.08)",
};
const UI = `'Schibsted Grotesk', system-ui, sans-serif`, MONO = `'JetBrains Mono', ui-monospace, monospace`;
const F = (w, s, m = UI) => `${w} ${s}px ${m}`;

function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
  g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
}
function text(g, s, x, y, font, color, align = "left") {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); g.textAlign = "left";
}
function fitText(g, s, x, y, max, size, weight, color) {
  let fs = size; g.font = F(weight, fs);
  while (fs > size - 6 && g.measureText(s).width > max) { fs--; g.font = F(weight, fs); }
  g.fillStyle = color; g.textAlign = "left"; g.fillText(s, x, y);
}
function cut(g, s, max) {
  s = String(s ?? "");
  if (g.measureText(s).width <= max) return s;
  while (s.length > 1 && g.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}
function wrap(g, s, max) {
  const words = String(s ?? "").split(/\s+/), lines = []; let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function crown(g, x, y) { // the flagged crosshair, 15px, centred on (x,y)
  g.save(); g.translate(x, y); g.strokeStyle = K.accent; g.fillStyle = K.accent; g.lineWidth = 1.35; g.lineCap = "round";
  g.beginPath(); g.arc(0, 0, 4.05, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(0, -7.4); g.lineTo(0, -4.4); g.moveTo(0, 4.4); g.lineTo(0, 7.4); g.moveTo(-7.4, 0); g.lineTo(-4.4, 0); g.moveTo(4.4, 0); g.lineTo(7.4, 0); g.stroke();
  g.beginPath(); g.arc(0, 0, .85, 0, 7); g.fill(); g.restore();
}

// Header text: what this GIF is, what the scan found, the match summary.
function lines(st, player) {
  const flags = st.players.filter(p => (p.level || 0) > 0).sort((a, b) => st.scoreOf(b) - st.scoreOf(a));
  const names = flags.map(p => p.name);
  const head = !flags.length ? `tick64 went through this ${st.map} game and flagged no one.`
    : flags.length === 1 ? `tick64 went through this ${st.map} game and flagged 1 player: ${names[0]}.`
      : `tick64 went through this ${st.map} game and flagged ${flags.length} players: ${names.join(", ")}.`;
  const sub = `${st.map} match, ${st.rep.rounds} rounds, ${st.players.length} players checked, ${flags.length} flagged`;
  return { head, sub, flags };
}

function clipLine(it) {
  if (!it || !cur) return "";
  if (!it.kill) return `aimed at ${it.foe} through cover for ${it.secs} seconds.`;
  const shot = it.head ? "headshot" : "body shot", d = Math.round(cur.dist ?? it.dist ?? 0), t = cur.seen;
  return `${it.gun} ${shot} on ${it.foe} from ${d} m. ` + (t > 0 ? `The enemy ${cur.all ? "was visible for over" : "had been visible for"} ${t.toFixed(2)} seconds.` : `The enemy was still behind cover.`);
}

function drawChip(g, x, y, parts, right = false) {
  // parts: [[text, color], ...]
  g.font = F(500, 12);
  const wText = parts.reduce((a, [s]) => a + g.measureText(s).width, 0), h = 21, w = wText + 16;
  const x0 = right ? x - w : x;
  rr(g, x0, y, w, h, 6); g.fillStyle = "rgba(11,12,14,.72)"; g.fill();
  g.strokeStyle = K.chipLine; g.lineWidth = 1; g.stroke();
  let tx = x0 + 8; g.textAlign = "left";
  for (const [s, col] of parts) { g.font = F(500, 12); g.fillStyle = col; g.fillText(s, tx, y + 14.2); tx += g.measureText(s).width; }
  return w;
}

function paint(g, st, it, player) {
  g.fillStyle = K.bg; g.fillRect(0, 0, SW, SH);
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  const { head, sub } = lines(st, player);

  // ---- header (padding 20px 16px 16px + header block 0 4px)
  g.font = F(500, 14, MONO); g.fillStyle = K.ink; g.fillText("tick64", 20, 34);
  const tw = g.measureText("tick64").width;
  text(g, " - cheat forensics - trained on 735 million moments of gameplay", 20 + tw, 34, F(400, 14), K.mute);
  fitText(g, head, 20, 61, SW - 40, 22, 600, K.ink);
  text(g, sub, 20, 82, F(400, 13.5), K.mute);

  // ---- panels row (105 .. 445)
  const rowY = 105, rowH = 340;
  // left: score list
  const lx = 16, lw = 180;
  rr(g, lx, rowY, lw, rowH, 12); g.fillStyle = K.panel; g.fill();
  text(g, "Suspicion score", lx + 12, rowY + 22, F(600, 13), K.ink);
  st.players.forEach((p, i) => {
    const y = rowY + 36 + i * 27, f = (p.level || 0) > 0, on = player && p === player;
    if (on && f) { rr(g, lx + 6, y, lw - 12, 27, 6); g.fillStyle = K.sel; g.fill(); }
    else if (on) { rr(g, lx + 6, y, lw - 12, 27, 6); g.fillStyle = K.row; g.fill(); }
    let tx = lx + 16;
    if (f) { crown(g, tx + 7.5, y + 13.5); tx += 22; }
    text(g, cut(g, p.name, on ? 82 : 96), tx, y + 17.5, F(f ? 600 : 400, 13), f ? "#FFFFFF" : K.mute);
    text(g, String(st.scoreOf(p)), lx + lw - 16, y + 17.5, F(f ? 500 : 400, 13, MONO), f ? K.accent : K.dim, "right");
  });

  // middle: the clip
  const mx = 212, mw = 604;
  rr(g, mx, rowY, mw, rowH, 12); g.fillStyle = K.stage; g.fill();
  try { g.drawImage($("eyes"), mx, rowY, mw, rowH); g.drawImage($("over"), mx, rowY, mw, rowH); } catch { }
  // chips
  if (it) {
    if (it.kill) drawChip(g, mx + 12, rowY + 12, [[`Round ${it.round ?? "?"}, suspicion `, K.ink], [String(it.score), K.accent]]);
    else drawChip(g, mx + 12, rowY + 12, [[`Round ${it.round ?? "?"}, aiming through cover`, K.ink]]);
  }
  const c1 = rowY + 12 + 21 + 5;
  drawChip(g, mx + 12, c1, [["CS2 match, rebuilt in 3D", K.mute]]);
  drawChip(g, mx + mw - 12, rowY + 12, [[`Clip ${cur ? cur.i + 1 : 1} of ${clips.length}`, K.mute]], true);

  // right: kills
  const rx = 832, rw = SW - 16 - rx;
  rr(g, rx, rowY, rw, rowH, 12); g.fillStyle = K.panel; g.fill();
  text(g, "Suspicious kills", rx + 12, rowY + 22, F(600, 13), K.ink);
  text(g, `${st.items.filter(m => m.odd).length} total`, rx + rw - 12, rowY + 22, F(400, 11.5), K.dim, "right");
  const list = st.items.slice(0, 8);
  list.forEach((m, i) => {
    const y = rowY + 36 + i * 38;
    if (cur && m.clip === cur.i) { g.fillStyle = K.row; g.fillRect(rx, y, rw, 38); }
    g.strokeStyle = K.hair; g.lineWidth = 1; g.beginPath(); g.moveTo(rx, y + .5); g.lineTo(rx + rw, y + .5); g.stroke();
    g.font = F(500, 12.5); const rw0 = g.measureText(`R${m.round ?? "?"}`).width;
    text(g, `R${m.round ?? "?"}`, rx + 12, y + 15.5, F(500, 12.5), K.dim);
    text(g, cut(g, "  " + (m.kill ? m.gun : "Aimed through cover"), rw - 34 - rw0), rx + 12 + rw0, y + 15.5, F(600, 12.5), K.ink);
    text(g, m.score == null ? "" : String(m.score), rx + rw - 12, y + 15.5, F(500, 13, MONO), K.accent, "right");
    g.font = F(400, 11.5);
    text(g, cut(g, m.kill ? m.reason : `Crosshair on them for ${m.secs} s`, rw - 44), rx + 12, y + 30, F(400, 11.5), K.mute);
  });

  // ---- caption row + "Why ... was flagged"
  const capY = rowY + rowH + 14;                       // 459
  const whyX = SW - 16, whyW = 380;
  const capMax = (whyX - 24) - 20;
  // caption: "This clip:" bold, then the sentence flows after it and wraps (max 2 lines)
  {
    const lead = "This clip:";
    text(g, lead, 20, capY + 14, F(600, 14), K.ink);
    g.font = F(600, 14); const lw = g.measureText(lead).width;
    g.font = F(400, 14); const sp = g.measureText(" ").width;
    const words = clipLine(it).split(/\s+/).filter(Boolean);
    let cx = 20 + lw + sp, cy = capY + 14, line = 1;
    for (const w of words) {
      const ww = g.measureText(w).width;
      if (cx + ww > 20 + capMax && cx > 20) { line++; if (line > 2) break; cx = 20; cy += 21; }
      if (cx > 20) cx += sp;
      text(g, w, cx, cy, F(400, 14), K.mute);
      cx += ww;
    }
  }

  // why flagged: only for a flagged player
  if (player && (player.level || 0) > 0) {
    const label = `Why ${player.name} was flagged`;
    g.font = F(600, 13); const lw = g.measureText(label).width, wx = whyX - lw;
    text(g, label, whyX, capY + 13, F(600, 13), K.ink, "right");
    // categories, right aligned as a row
    const cat = (st.checks || []).map((n, k) => {
      const v = player.votes ? player.votes[k] : null;
      const val = v == null ? "Skipped" : String(st.checkScore(v));
      g.font = F(400, 13); const w1 = g.measureText(n).width; g.font = F(500, 13, MONO); const w2 = g.measureText(val).width;
      return { n, val, w: w1 + 6 + w2 };
    });
    const total = cat.reduce((a, c) => a + c.w, 0) + 16 * (cat.length - 1);
    let x = whyX - total; const y = capY + 13 + 24;
    for (const c of cat) {
      text(g, c.n, x, y, F(400, 13), K.mute);
      g.font = F(400, 13); const w1 = g.measureText(c.n).width;
      text(g, c.val, x + w1 + 6, y, F(500, 13, MONO), K.accent);
      g.font = F(500, 13, MONO);
      x += c.w + 16;
    }
  }
}

export async function saveGif(st) {
  const btn = st.btn, err = st.err;
  const showErr = t => { if (err) { err.textContent = t; err.hidden = false; } };
  if (!cur || !st.rep || typeof GIF === "undefined") return showErr("Couldn't make the GIF: the encoder or the clip didn't load.");
  if (btn && btn.disabled) return;
  const label = btn ? btn.textContent : "Save GIF";
  const it = st.itemOf();
  const player = it && it.pidx != null ? st.players[it.pidx] : st.who;
  const was3d = $("v3").getAttribute("aria-pressed") === "true";
  if (!was3d) $("v3").click();
  stop();
  if (err) { err.hidden = true; err.textContent = ""; }
  if (btn) btn.disabled = true;
  const setP = t => { if (btn) btn.textContent = t; };
  const ci = cur.i;
  try {
    await Promise.race([
      Promise.all([
        document.fonts?.load(`600 22px "Schibsted Grotesk"`), document.fonts?.load(`400 14px "Schibsted Grotesk"`),
        document.fonts?.load(`500 12px "JetBrains Mono"`), document.fonts?.load(`400 13px "JetBrains Mono"`),
      ].filter(Boolean)),
      new Promise(r => setTimeout(r, 900)),
    ]);
    const clip = cur, dur = Math.max(.25, clipSpan());
    const killSec = Math.min(dur, (clip.last ?? clip.end) * STEP / TICK);
    const span = Math.min(dur, MAX_SPAN);
    const start = dur > MAX_SPAN + .1 ? Math.max(0, Math.min(dur - span, killSec - span * .45)) : 0;
    const canvas = document.createElement("canvas"); canvas.width = SW; canvas.height = SH;
    const g = canvas.getContext("2d", { willReadFrequently: true });

    async function encode(fps) {
      const n = Math.max(8, Math.round(span * fps) + 1);
      const delay = Math.max(60, Math.round(1000 / fps / 10) * 10);     // 15 fps -> 70 ms, 10 fps -> 100 ms
      const workers = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 1));
      const gif = new GIF({ workers, quality: 9, width: SW, height: SH, workerScript: new URL("../play/gif.worker.js", import.meta.url).href, repeat: 0, dither: false });
      for (let i = 0; i < n; i++) {
        const sec = start + span * i / (n - 1);
        frameAt(sec * TICK / STEP);
        await new Promise(r => setTimeout(r, 0));
        paint(g, st, it, player);
        gif.addFrame(g, { copy: true, delay });
        setP(`Making GIF ${Math.round(8 + 37 * (i + 1) / n)}%`);
      }
      return await new Promise((resolve, reject) => {
        gif.on("progress", p => setP(`Making GIF ${Math.round(45 + 55 * p)}%`));
        gif.on("finished", blob => resolve(blob));
        try { gif.render(); } catch (e) { reject(e); }
      });
    }

    let blob = await encode(FPS);
    if (blob.size > MAX_BYTES) blob = await encode(FPS_LOW);
    const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    const name = `tick64-${slug(st.map)}-round${it && it.round != null ? it.round : ""}-${slug(player ? player.name : "player")}.gif`;
    const a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (e) {
    console.error(e);
    showErr("Couldn't make the GIF: " + (e && e.message ? e.message : "something went wrong"));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label || "Save GIF"; }
    if (!was3d) $("v2").click();
    if (cur) show(ci, false);
  }
}
