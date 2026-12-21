// Saves the current clip as a GIF with the whole report around it:
// headline, player scores, the 3D clip, and the moments list.
import { $, cur, clips, frameAt, clipSpan, show, stop, STEP, TICK } from "../play/player.js";

const SW = 1080, SH = 648, PAD = 22, FPS = 8, MAX_FRAMES = 32;
const FAM = "'Atkinson Hyperlegible Next',system-ui,sans-serif";
const C = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const esc = s => String(s ?? "");

function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
  g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
}
function cut(g, s, max) {
  s = esc(s);
  if (g.measureText(s).width <= max) return s;
  while (s.length > 1 && g.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}
function wrap(g, s, max) {
  const words = esc(s).split(/\s+/), lines = [], line = { s: "" };
  for (const w of words.length === 1 && !words[0] ? [] : words) {
    const trial = line.s ? line.s + " " + w : w;
    if (g.measureText(trial).width > max && line.s) { lines.push(line.s); line.s = w; } else line.s = trial;
  }
  if (line.s) lines.push(line.s);
  return lines;
}
function fit(g, text, x, y, max, size, weight, color) {
  let fs = size;
  g.font = `${weight} ${fs}px ${FAM}`;
  while (fs > size - 7 && g.measureText(text).width > max) { fs--; g.font = `${weight} ${fs}px ${FAM}`; }
  g.fillStyle = color; g.fillText(text, x, y); return fs;
}

function headline(rep, mapName, scoreOf) {
  const flag = rep.players.filter(p => p.level).sort((a, b) => scoreOf(b) - scoreOf(a));
  const map = mapName(rep.map);
  let text;
  if (!flag.length) text = `tick64 went through this ${map} game and found nobody suspicious.`;
  else if (flag.length === 1) text = `tick64 went through this ${map} game and flagged 1 player: ${flag[0].name}.`;
  else if (flag.length === 2) text = `tick64 went through this ${map} game and flagged 2 players: ${flag[0].name} and ${flag[1].name}.`;
  else text = `tick64 went through this ${map} game and flagged ${flag.length} players: ${flag.slice(0, 2).map(p => p.name).join(", ")} and more.`;
  return { text, flag, map };
}

function paint(g, rep, who, items, mapName, gunName, scoreOf, momentScore, checks, checkScore) {
  const ink = C("--ink") || "#f2f2f2", mute = C("--mute") || "#9a9a9a", line = C("--line") || "#2c2c2c",
    panel = C("--panel") || "#1b1b1b", red = C("--red2") || "#ff6b78", bg = C("--bg") || "#0c0c0c";
  const { text: title, flag, map } = headline(rep, mapName, scoreOf);
  g.fillStyle = bg; g.fillRect(0, 0, SW, SH);
  g.textBaseline = "alphabetic";
  // header, with the rebuilt-in-3D line under it
  g.font = `700 21px ${FAM}`; g.fillStyle = ink; g.fillText("tick64 - CS2 cheat forensics scanner", PAD, 33);
  const blue = C("--blue") || "#8fbaff";
  g.fillStyle = "rgba(143,186,255,.15)"; g.beginPath(); g.arc(PAD + 5, 53, 8, 0, 7); g.fill();
  g.fillStyle = blue; g.beginPath(); g.arc(PAD + 5, 53, 4, 0, 7); g.fill();
  g.font = `600 13px ${FAM}`; g.fillStyle = blue; g.fillText("Real CS2 match, rebuilt in 3D", PAD + 18, 57);
  fit(g, title, PAD, 89, SW - 2 * PAD, 25, 600, ink);
  const flagLine = `${flag.length} flagged`;
  g.font = `500 13.5px ${FAM}`; g.fillStyle = mute;
  g.fillText(`${map} match, ${rep.rounds} rounds, ${rep.players.length} players checked, ${flagLine}`, PAD, 108);
  g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 121); g.lineTo(SW, 121); g.stroke();

  // columns
  const leftX = PAD, leftW = 154, gap = 16;
  const stageX = leftX + leftW + gap, stageW = 648, stageY = 131, stageH = stageW * 9 / 16;
  const rightX = stageX + stageW + gap, rightW = SW - PAD - rightX;

  // left: scores and the selected player's checks
  g.font = `600 12px ${FAM}`; g.fillStyle = mute; g.fillText("SUSPICION SCORE", leftX, 139);
  const listTop = 150, rowH = Math.min(23, 246 / Math.max(1, rep.players.length));
  rep.players.forEach((p, i) => {
    const y = listTop + i * rowH, on = p === who;
    if (on) { g.fillStyle = "#303030"; rr(g, leftX - 5, y, leftW + 10, rowH, 2); g.fill(); }
    g.font = `${on ? 700 : 500} 13px ${FAM}`; g.fillStyle = ink;
    g.fillText(cut(g, p.name, leftW - 47), leftX + 1, y + rowH * .72);
    g.font = `${on ? 700 : 500} 13px ${FAM}`; g.textAlign = "right"; g.fillStyle = p.level ? red : mute;
    g.fillText(String(scoreOf(p)), leftX + leftW - 1, y + rowH * .72); g.textAlign = "left";
  });
  const checkTop = listTop + rep.players.length * rowH + 19;
  g.font = `700 13px ${FAM}`; g.fillStyle = ink; g.fillText(cut(g, `Why ${who.name}`, leftW), leftX, checkTop);
  checks.forEach(([name, what], i) => {
    const y = checkTop + 20 + i * 19, v = who.votes?.[i];
    g.font = `500 12px ${FAM}`; g.fillStyle = mute; g.fillText(name, leftX, y);
    g.textAlign = "right"; g.fillStyle = v != null && v >= 20 ? red : mute;
    g.fillText(v == null ? "Skipped" : String(checkScore(v)), leftX + leftW, y); g.textAlign = "left";
  });

  // right: the suspicious moments list
  g.font = `600 12px ${FAM}`; g.fillStyle = mute; g.fillText("SUSPICIOUS MOMENTS", rightX, 139);
  const list = (items || []).filter(m => m.clip != null).slice(0, 9);
  const mh = 40, mTop = 150;
  list.forEach((m, i) => {
    const y = mTop + i * mh, on = cur && m.clip === cur.i;
    if (on) {
      g.fillStyle = "#343434"; rr(g, rightX - 5, y, rightW + 5, mh - 3, 2); g.fill();
      g.fillStyle = red; g.fillRect(rightX - 5, y + 3, 2, mh - 9);
    }
    g.font = `${on ? 700 : 600} 11.5px ${FAM}`; g.fillStyle = ink;
    g.fillText(cut(g, `R${m.round ?? "?"}  ${gunName(m.gun) || m.gun || "kill"}`, rightW - 27), rightX, y + 15);
    g.textAlign = "right"; g.fillStyle = m.odd ? red : mute; g.font = `700 11.5px ${FAM}`;
    g.fillText(String(momentScore(m)), rightX + rightW - 3, y + 15); g.textAlign = "left";
    const why = (m.why || []).join(". ") || (m.odd ? "Mouse does not move like a normal player's" : (m.head ? "Headshot" : "Kill"));
    g.font = `500 10.5px ${FAM}`; g.fillStyle = mute;
    g.fillText(cut(g, why, rightW - 4), rightX, y + 30);
    g.strokeStyle = line; g.beginPath(); g.moveTo(rightX - 5, y + mh - 3); g.lineTo(rightX + rightW, y + mh - 3); g.stroke();
  });

  // stage
  try {
    g.drawImage($("eyes"), stageX, stageY, stageW, stageH);
    g.drawImage($("over"), stageX, stageY, stageW, stageH);
  } catch { g.fillStyle = "#181818"; g.fillRect(stageX, stageY, stageW, stageH); }
  const chip = $("see") && !$("see").hidden ? $("see").textContent.trim() : "";
  const count = `Clip ${cur.i + 1} of ${clips.length}`;
  const seeEl = $("see"), chipRed = !!seeEl && seeEl.classList.contains("hid");
  const pill = (txt, x, y, right, red) => {
    g.font = `600 12px ${FAM}`;
    const h = 26, w = g.measureText(txt).width + 7 + 11 + 12, x0 = right ? x - w : x;
    rr(g, x0, y, w, h, 5);
    g.fillStyle = red ? "rgba(201,48,44,.30)" : "rgba(12,12,12,.72)"; g.fill();
    g.strokeStyle = red ? "rgba(255,128,120,.60)" : "rgba(255,255,255,.16)"; g.lineWidth = 1; g.stroke();
    g.fillStyle = red ? red : "#cacaca"; g.beginPath(); g.arc(x0 + 12, y + h / 2, 3, 0, 7); g.fill();
    g.fillStyle = red ? "#ffe4e1" : ink; g.fillText(txt, x0 + 22, y + h / 2 + 4.2);
  };
  if (chip) pill(chip, stageX + 10, stageY + 10, false, chipRed);
  pill(count, stageX + stageW - 10, stageY + 10, true, false);

  // caption
  const cap = $("caption")?.textContent.trim() || "";
  g.font = `500 14px ${FAM}`; g.fillStyle = ink;
  wrap(g, cap, stageW).slice(0, 3).forEach((s, i) => g.fillText(s, stageX, stageY + stageH + 26 + i * 19));

  // footer
  g.strokeStyle = line; g.beginPath(); g.moveTo(0, SH - 30); g.lineTo(SW, SH - 30); g.stroke();
  g.font = `500 11px ${FAM}`; g.fillStyle = mute;
  g.fillText("tick64, CS2 cheat forensics scanner", PAD, SH - 12);
  g.textAlign = "right"; g.fillText("A flag is a lead, not proof.  28errors.github.io/tick64", SW - PAD, SH - 12); g.textAlign = "left";
}

export async function saveGif({ rep, who, items, mapName, gunName, scoreOf, momentScore, checks, checkScore }) {
  const btn = $("gif");
  if (!cur || !rep || !who || typeof GIF === "undefined") return;
  if (btn && btn.disabled) return;
  const label = btn ? btn.textContent : "";
  const was3d = $("v3").getAttribute("aria-pressed") === "true";
  if (!was3d) $("v3").click();
  stop();
  if (btn) { btn.disabled = true; btn.textContent = "Making GIF…"; }
  try {
    await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 300))]);
    const clip = cur, ci = clip.i, dur = Math.max(.25, clipSpan());
    const killSec = Math.min(dur, (clip.last ?? clip.end) * STEP / TICK);
    const start = dur > 5.2 ? Math.max(0, Math.min(dur - 3.6, killSec - 1.8)) : 0;
    const span = Math.min(dur - start, dur > 5.2 ? 4 : dur);
    const n = Math.min(MAX_FRAMES, Math.max(8, Math.round(span * FPS) + 1));
    const delay = Math.max(50, Math.round(span / Math.max(1, n - 1) * 1000));
    const canvas = document.createElement("canvas"); canvas.width = SW; canvas.height = SH;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    const gif = new GIF({ workers: 2, quality: 9, width: SW, height: SH, workerScript: new URL("../play/gif.worker.js", location.href).href, repeat: 0, dither: false });
    for (let i = 0; i < n; i++) {
      const sec = start + span * i / (n - 1);
      frameAt(sec * TICK / STEP);
      await new Promise(r => setTimeout(r, 0));
      paint(g, rep, who, items, mapName, gunName, scoreOf, momentScore, checks, checkScore);
      gif.addFrame(g, { copy: true, delay });
      if (btn) btn.textContent = `Making GIF ${i + 1}/${n}…`;
    }
    const name = `tick64-${mapName(rep.map).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${who.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-clip-${ci + 1}.gif`;
    await new Promise((resolve, reject) => {
      gif.on("progress", p => { if (btn) btn.textContent = `Encoding GIF ${Math.round(p * 100)}%`; });
      gif.on("finished", blob => {
        const a = document.createElement("a"), url = URL.createObjectURL(blob);
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        resolve();
      });
      try { gif.render(); } catch (e) { reject(e); }
    });
  } catch (e) {
    console.error(e);
    try { alert("Couldn't make the GIF: " + e.message); } catch {}
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label || "Save GIF"; }
    if (!was3d) $("v2").click();
    if (cur) show(ci, false);
  }
}
