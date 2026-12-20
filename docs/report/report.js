import { $, on, points, clips, cur, init, open, clear, show, stop, getMap, readClips, keys } from "../play/player.js";
import { saveGif } from "./share.js";

const MAPS = { de_dust2: "Dust 2", cs_office: "Office", cs_italy: "Italy" }, mapName = m => MAPS[m] || m.replace(/^\w+?_/, "").replace(/^./, c => c.toUpperCase());
const GUNS = { ak47: "AK-47", m4a1: "M4A4", "m4a1 silencer": "M4A1-S", awp: "AWP", ssg08: "SSG 08", deagle: "Desert Eagle", revolver: "R8 Revolver", "usp silencer": "USP-S", hkp2000: "P2000", glock: "Glock-18", p250: "P250", tec9: "Tec-9",
  fiveseven: "Five-SeveN", elite: "Dual Berettas", cz75a: "CZ75-Auto", famas: "FAMAS", galilar: "Galil AR", aug: "AUG", sg556: "SG 553", g3sg1: "G3SG1", scar20: "SCAR-20", mp9: "MP9", mac10: "MAC-10", mp7: "MP7", mp5sd: "MP5-SD", ump45: "UMP-45", p90: "P90", bizon: "PP-Bizon" };
const LEVEL = ["Looks normal", "Flagged as suspicious", "Flagged as suspicious"];
const CHECKS = [["Aim", "How the mouse moves in fights"], ["Hidden enemies", "Aiming at enemies behind walls"], ["Movement", "How they move and react all match"], ["Accuracy and timing", "How fast and how clean every fight is"]];
// names come out of the recording, so they can hold anything
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;

// 50 is where we flag, so rounding never puts anyone on the wrong side of it
const total = p => { const n = points(100 / Math.max(100 - p.below, .01)); return p.level ? Math.max(50, n) : Math.min(49, n); };
let base = "data/", rep = null, who = null, items = [], token = 0;

// ---------- showing a report
async function load(folder, scroll) {
  const mine = ++token, r = await fetch(folder + "report.json");
  if (!r.ok) throw new Error("no report");
  const x = await r.json();
  if (mine !== token) return;
  base = folder; rep = x;
  const bad = rep.players.filter(p => p.level), known = rep.players.find(p => p.known);
  $("r_tag").textContent = `${known ? "Example: " : ""}${mapName(rep.map)}, ${many(rep.rounds, "round")}, ${many(rep.players.length, "player")} checked`;
  $("r_head").innerHTML = !bad.length ? "Nobody stands out" : bad.length === 1 ? `<b>${esc(bad[0].name)}</b> was flagged as suspicious` : `${many(bad.length, "player")} were flagged as suspicious`;
  $("r_text").textContent = known ? "" : bad.length ? "Watch their moments below before you decide. A flag isn't proof." : "Everyone's aim, movement and stats are in the range of normal players. You can still watch their strangest moments.";
  $("r_text").hidden = !!known;
  $("players").innerHTML = rep.players.map(p => `<button aria-pressed="false"><span>${esc(p.name)}</span><b class="l${p.level}">${total(p)}</b></button>`).join("");
  [...$("players").children].forEach((b, k) => { b.setAttribute("aria-label", `${rep.players[k].name}, suspicion score ${total(rep.players[k])} out of 100, ${LEVEL[rep.players[k].level]}`); b.onclick = () => player(k, true); });
  $("fine").textContent = (known ? "" : "The checker learned from Valve matchmaking, so treat FACEIT and pro matches with more care.") + (rep.heard ? "" : " This recording has no sounds in it, so two of the four checks were skipped.");
  $("result").hidden = false;
  await player(0);
  if (scroll) $("result").scrollIntoView({ behavior: "smooth" });
}

async function player(k, go) {
  const p = who = rep.players[k], mine = ++token;
  [...$("players").children].forEach((b, q) => b.setAttribute("aria-pressed", String(q === k)));
  $("why").innerHTML = `<h3>Why ${esc(p.name)} ${p.level ? "was flagged" : "looks fine"}</h3>`
    + CHECKS.map(([n, what], i) => { const v = p.votes[i]; return `<p class="${v >= 20 ? "bad" : ""}" title="${what}"><span>${n}</span><b>${v == null ? "Skipped" : points(v)}</b></p>`; }).join("") + "<small>Score out of 100. 50 and up gets flagged.</small>";
  // clips first, rarest at the top, then the kills with nothing to watch
  items = [...p.moments.map(m => ({ ...m, kill: true })), ...p.walls].sort((a, b) => (a.clip ?? 1e3) - (b.clip ?? 1e3) || a.round - b.round);
  const odd = p.moments.filter(m => m.odd).length;
  $("k_head").textContent = p.level && odd ? many(odd, "suspicious kill") : p.clips ? "Their strangest moments" : "Their kills";
  $("rounds").innerHTML = Array.from({ length: rep.rounds }, (_, r) => `<span>${p.moments.filter(m => m.round === r + 1).map(m => `<i class="${m.odd ? "odd" : ""}"></i>`).join("")}</span>`).join("");
  $("kills").innerHTML = items.map(m => {
    const t = m.clip == null ? "div" : "button";
    const text = m.kill ? `${m.round ? `Round ${m.round}: ` : ""}${esc(m.foe)}, ${GUNS[m.gun] || esc(m.gun)}${m.head ? ", headshot" : ""}` : `Round ${m.round}: aimed at ${esc(m.foe)} through cover`;
    const why = m.kill ? m.why.join(". ") || (m.odd ? "Their mouse doesn't move like a normal player's" : "") : `Crosshair on them for ${m.secs} seconds`;
    return `<${t} class="${m.odd ? "odd" : ""}"><span>${text}</span>${m.kill ? `<em>${points(m.rare)}</em>` : ""}${why ? `<small>${why}</small>` : ""}</${t}>`;
  }).join("");
  [...$("kills").children].forEach((b, i) => { if (items[i].clip != null) b.onclick = () => show(items[i].clip, true); });
  clear();
  $("gif").hidden = true;
  const wait = t => { $("wait").textContent = t; $("wait").hidden = !t; };
  $("bigplay").hidden = $("see").hidden = $("count").hidden = true; $("caption").textContent = " ";
  if (!p.clips) return wait(rep.mesh ? "There's nothing to watch for this player" : "We don't have a 3D model of this map, so there are no clips");
  wait("Loading the moments");
  try {
    const [c, m] = await Promise.all([readClips(`${base}${p.id}.bin`), getMap(`${base}${rep.map}.bin`)]);
    if (mine !== token) return;
    open(c, m); wait(""); show(0, go); $("gif").hidden = false;
  } catch (e) { console.error(e); if (mine === token) wait("The clips didn't load. Reload the page to try again."); }
}

on.skip = true;
on.show = i => {
  const k = items.findIndex(m => m.clip === i), m = items[k], b = $("kills").children[k];
  [...$("kills").children].forEach((x, q) => x.setAttribute("aria-current", String(q === k)));
  const box = $("kills"), top = b.offsetTop - box.offsetTop;
  if (top < box.scrollTop || top + b.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - 8;
  $("see").hidden = false; $("see").className = "chip " + (m.odd || !m.kill ? "hid" : "plainc");
  $("see").textContent = `Round ${m.round ?? "?"}${m.odd ? `, suspicion ${points(m.rare)}/100` : m.kill ? "" : ", aiming through cover"}`;
  const t = cur.seen;
  $("caption").textContent = !m.kill ? `Aimed at a hidden enemy ${cur.dist} m away for ${m.secs} seconds.`
    : `${m.head ? "Headshot" : "Kill"} on ${m.foe} with the ${GUNS[m.gun] || m.gun} from ${cur.dist} m. ${t <= 0 ? "The enemy was still behind cover." : `The enemy had been visible for ${cur.all ? "over " : ""}${t.toFixed(2)} seconds.`}`;
};

// ---------- scanning a match
let ready = false, busy = false;
const part = { "Waiting for the scan before this one": 22, Starting: 24, "Reading the recording": 26, "Checking what each team could know": 34, "Finding every fight": 42, "Watching how everyone moves": 54, "Rebuilding the moments in 3D": 88, Done: 100 };
const progress = s => part[s] ?? 60 + 5 * (+(s.match(/(\d) of/)?.[1] || 1) - 1);
function state(text, pct, name) {
  busy = !!text;
  $("drop").classList.toggle("busy", busy); $("d_idle").hidden = busy; $("d_busy").hidden = !busy;
  if (busy) { $("d_step").textContent = text; $("d_bar").style.width = pct + "%"; if (name) $("d_name").textContent = name; }
}
function sorry(text) { state(""); $("sorry").textContent = text; $("sorry").hidden = !text; }
async function scan(file) {
  if (!file || busy) return;
  if (!ready) return sorry("The upload needs the checker running on this computer. Start it with python scripts/report_server.py, then open http://localhost:8780/report/ and try again.");
  if (!/\.dem(\.(gz|bz2|zst))?$/i.test(file.name)) return sorry("That isn't a match recording. It should end in .dem, .dem.gz, .dem.bz2 or .dem.zst.");
  sorry(""); state("Copying the file", 2, file.name);
  try {
    const id = await new Promise((yes, no) => { // fetch can't report how far an upload is
      const x = new XMLHttpRequest();
      x.open("POST", "/api/scan"); x.responseType = "json"; x.setRequestHeader("X-Aimbench-File", encodeURIComponent(file.name));
      x.upload.onprogress = e => state("Copying the file", 2 + e.loaded / e.total * 20);
      x.onload = () => x.status === 200 ? yes(x.response.id) : no(new Error(x.response?.error || "The scanner didn't take the file."));
      x.onerror = () => no(new Error("The scanner stopped answering. Is it still running?"));
      x.send(file);
    });
    await follow(id, file.name);
  } catch (e) { sorry(e.message); }
}
async function follow(id, name) {
  for (let lost = 0; ;) {
    let j = null;
    try { j = await (await fetch(`/api/scan/${id}`)).json(); lost = 0; } catch { if (++lost > 5) throw new Error("The scanner stopped answering. Is it still running?"); }
    if (j?.state === "done") break;
    if (j?.error) throw new Error(j.error);
    if (j) state(j.step, progress(j.step), name);
    await new Promise(r => setTimeout(r, 800));
  }
  await load(`/scans/${id}/`, true);
  state(""); history.replaceState(null, "", "#" + id);
}
$("file").onchange = e => { scan(e.target.files[0]); e.target.value = ""; };
$("gif").onclick = () => saveGif({ rep, who, items, mapName, gunName: g => GUNS[g] || g || "kill", scoreOf: total, momentScore: m => points(m.rare), checks: CHECKS, checkScore: points });
let depth = 0;
addEventListener("dragenter", e => { e.preventDefault(); depth++; if (ready) document.body.classList.add("over"); });
addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; document.body.classList.remove("over"); } });
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); depth = 0; document.body.classList.remove("over"); scan(e.dataTransfer.files[0]); });
document.addEventListener("keydown", e => { if (clips.length) keys(e); });

init();
if (!["localhost", "127.0.0.1"].includes(location.hostname)) fetch("https://tick64-votes.tick64-votes.workers.dev/view", { method: "POST", body: '{"page":"scan"}', keepalive: true }).catch(() => {});      // counts a view
(async () => {
  const old = /^#[0-9a-f]{16}$/.test(location.hash) && location.hash.slice(1);
  fetch("/api/ready").then(r => r.ok ? r.json() : null).then(r => {      // only the scanner on our own computer answers this
    ready = !!r?.ready;
    if (ready) $("what").textContent = "Upload a CS2 demo. Every player gets a suspicion score, and you can watch the clips that look wrong.";
  }).catch(() => { ready = false; });
  if (old) try { return await load(`/scans/${old}/`); } catch { history.replaceState(null, "", location.pathname); }
  load("data/").catch(e => { console.error(e); sorry("The example didn't load. Check your connection and reload the page."); });
})();
