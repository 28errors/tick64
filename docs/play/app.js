import { $, icon, on, clips, cur, CALM, points, init, open, clear, show, play, stop, getMap, readClips, keys } from "./player.js";

// Where votes are saved (server/worker.js). Empty means nowhere: people can copy their votes instead.
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const VOTES = LOCAL ? "http://localhost:8787" : "https://tick64-votes.tick64-votes.workers.dev";
const REVIEW = "review" in document.body.dataset;      // docs/review_rest: free order, labels after each answer, an export
const STORE = REVIEW ? "aimbench-rest-v1" : "aimbench-play-v2";

const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } })();
const S = { votes: saved.votes || {}, order: saved.order || [], parts: saved.parts || [], at: saved.at || 0, notes: saved.notes || {}, seen: saved.seen || {},
  me: saved.me || crypto.randomUUID?.() || String(Math.random()).slice(2), sent: saved.sent || {}, crowd: saved.crowd || {}, name: saved.name };      // name: undefined until they were asked
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* private window: answers last until it closes */ } };

let run = "", players = [], token = 0;

const files = {}, mapOf = id => getMap(`data/${info(id).map}.bin`);
const getClips = id => files[id] ||= readClips(`data/${id}.bin`).catch(e => { delete files[id]; throw e; });

// ---------- players
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const info = id => players.find(p => p.id === id);
const inBatch = b => players.filter(p => p.batch === b).map(p => p.id), batch = () => info(S.order[S.at])?.batch;
const isExtra = id => info(id).truth !== "unknown";      // the labeled players, a batch of their own after the others
const votedIn = b => inBatch(b).filter(i => S.votes[i]).length;
const skip = () => { while (S.votes[S.order[S.at]]) S.at++; };         // to the next player without a vote
// Random for everyone, but with the groups spread out evenly, so even a few votes cover all of them.
function mixed(ids) {
  const g = {}, at = {};
  for (const i of shuffle(ids)) (g[info(i).truth] ||= []).push(i);
  for (const a of Object.values(g)) a.forEach((i, k) => { at[i] = (k + Math.random()) / a.length; });
  return ids.sort((a, b) => at[a] - at[b]);
}

async function start() {
  init();
  try { ({ run, players } = await (await fetch("data/players.json")).json()); }
  catch { return fail("The players didn't load. Check your connection and reload the page."); }
  const ids = new Set(players.map(p => p.id));
  const all = [...new Set(players.map(p => p.batch))], extra = players.find(p => p.truth !== "unknown")?.batch;
  if (S.order.length !== players.length || !S.order.every(i => ids.has(i)) || (!REVIEW && S.parts.length !== all.length)) {
    // everyone starts with a random batch and gets their own order in it, so every player ends up with votes
    S.parts = REVIEW ? [] : shuffle(all).sort((a, b) => (a === extra) - (b === extra));
    S.order = REVIEW ? [...ids] : S.parts.flatMap(b => mixed(inBatch(b)));
    S.at = 0;
    save();
  }
  if (REVIEW) return reviewStart();
  viewed("home");
  const home = location.hash === "#home";
  if (home || !Object.keys(S.votes).length) welcome(); else here(false), askName();
  skip();
  if (S.at >= S.order.length || (!home && count() && !votedIn(batch()))) finish(); else load();      // between two batches: ask first
  send();
}
function fail(text) { $("wait").textContent = text; $("wait").hidden = false; }

const SUB = $("sub").textContent;
async function load(go = false, again = false) { // go: start playing right away, again: the last try failed
  const id = S.order[S.at], mine = ++token;
  clear();
  page("game");
  if (!again) $("wait").textContent = "Loading the match";
  $("wait").hidden = false; $("bigplay").hidden = true; $("see").hidden = true; $("count").hidden = true;
  $("after").hidden = true; $("clips").innerHTML = ""; $("caption").textContent = "\u00a0";
  bar(); $("name").textContent = REVIEW ? "" : info(id).name;
  if (!REVIEW) $("sub").textContent = isExtra(id) ? "These players already have a label. Some are cheaters, some are clean. You'll see which after you vote." : SUB;
  try {
    const [c, m] = await Promise.all([getClips(id), mapOf(id)]);
    if (mine !== token) return;
    open(c, m); $("wait").hidden = true; $("see").hidden = REVIEW || isExtra(id);      // would give the answer away
    tabs();
    show(0, go || (document.body.classList.contains("intro") && !CALM));
    if (REVIEW) reviewed(); else if (S.votes[id]) thanks();
  } catch (e) {
    console.error(e);
    if (mine !== token) return;
    fail("This match didn't load. Your answers are saved. Trying again.");
    setTimeout(() => { if (mine === token) load(go, true); }, 3000);
    return;
  }
  const after = S.order.slice(S.at + 1).find(i => !S.votes[i]);
  if (after && info(after).batch === batch()) { getClips(after).catch(() => {}); mapOf(after).catch(() => {}); }
}
function bar() {
  const n = REVIEW ? players.length : inBatch(batch()).length, done = REVIEW ? count() : votedIn(batch());
  $("progress").innerHTML = `<i><b style="width:${Math.max(2, done / n * 100)}%"></b></i><span>${done} of ${n}</span>`;
  $("progress").setAttribute("aria-label", `${done} of ${n} players in this batch judged`);
  $("stop").hidden = REVIEW || !count();
}
on.show = i => {
  [...$("clips").children].forEach((b, k) => b.setAttribute("aria-current", String(k === i)));
  $("caption").textContent = caption(cur);
};
on.watched = i => tick(i);
function caption(c) {
  if (c.kind === "wall") return `Aimed at a hidden enemy ${c.dist} m away for ${c.secs} seconds. Last seen by their team ${c.age < 1.5 ? "a second" : Math.round(c.age) + " seconds"} earlier.`;
  const through = [c.thru && "a wall", c.smoke && "smoke"].filter(Boolean).join(" and ");
  return `${c.head ? "Headshot" : "Kill"} with the ${c.gun.startsWith("knife") ? "knife" : c.gun} from ${c.dist} m${through ? " through " + through : ""}. `
    + (c.seen <= 0 ? "The enemy was still behind cover." : `The enemy had been visible for ${c.all ? "over " : ""}${c.seen.toFixed(2)} seconds.`);
}

// ---------- the clips of this player
function tabs() {
  $("clips").innerHTML = clips.map((c, k) => `<button data-k="${k}"><i>${k + 1}</i><span>Clip ${k + 1}<small>${c.kind === "wall" ? "Wall aim" : c.thru ? "Wallbang" : c.smoke ? "Through smoke" : (c.gun.startsWith("knife") ? "Knife" : c.gun) + " kill"}</small></span></button>`).join("");
  [...$("clips").children].forEach((b, k) => { b.onclick = () => show(k, true); });
  clips.forEach((c, k) => { if (c.watched) tick(k); });
}
function tick(k) { const b = $("clips").children[k]; b.className = "seen"; b.querySelector("i").innerHTML = '<svg><use href="#i-arrow"/></svg>'; b.setAttribute("aria-label", `Clip ${k + 1}, watched`); }
// ---------- which page is showing
function page(name) { for (const p of ["game", "end"]) $(p).hidden = p !== name; if (name !== "game") window.scrollTo(0, 0); }
function welcome() { document.body.classList.add("intro"); $("intro").hidden = false; here(true); }
function here(home) { for (const [id, on] of [["n_home", home], ["n_vote", !home]]) on ? $(id).setAttribute("aria-current", "page") : $(id).removeAttribute("aria-current"); }
// Once per browser. The server cleans the name again, this is only so people see what gets saved.
const tidy = s => s.normalize("NFKC").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").replace(/^[ .-]+/, "").slice(0, 24).trim();
function askName(then = () => {}) {
  if (REVIEW || S.name !== undefined) return then();
  $("who").onclose = () => { S.name = tidy($("w_name").value); save(); then(); };
  $("who").showModal(); $("w_name").focus();
}

// ---------- answers
const YOU = { x: "You voted <b>cheating</b> on", c: "You voted <b>clean</b> on", u: "You <b>couldn't tell</b> with" }, WORD = { x: "Cheating", c: "Clean", u: "Couldn't tell" };
// what we know about the player, in the popup after a vote
const KNOWN = {
  unknown: "",
  cheater: "This player is a <b class=\"r\">labeled cheater</b>.",
  clean: "This player is <b class=\"g\">labeled clean</b>, so either the checker or the person who labeled them is wrong.",
  control: "This player is <b class=\"g\">labeled clean</b>.",
};
const SIGN = ["aim", "aiming at hidden enemies", "movement and reactions", "accuracy and timing"];
const sure = id => ["cheater", "control"].includes(info(id).truth);      // a clean label on someone we flagged may be wrong
const isRight = id => S.votes[id] === (info(id).truth === "cheater" ? "x" : "c");
const strongest = id => { const o = info(id).odds; return o.indexOf(Math.max(...o.map(v => v || 0))); };
const count = () => S.order.filter(i => S.votes[i]).length;

function vote(v) {
  const id = S.order[S.at];
  if (!cur || (S.votes[id] && !REVIEW)) return;
  S.votes[id] = v; S.seen[id] = clips.filter(c => c.watched).length; save();
  if (REVIEW) return reviewed();
  bar(); thanks(); send();
}
// Saves every vote that isn't saved yet. Only the server's answer says how others voted, so nobody sees it before voting.
let busy = null;
// Counts a view: the page's name, nothing else.
const viewed = page => { if (VOTES && !REVIEW) fetch(VOTES + "/view", { method: "POST", body: JSON.stringify({ page }), keepalive: true }).catch(() => {}); };
const unsent = () => S.order.filter(i => S.votes[i] && S.sent[i] !== S.votes[i]);
function send() {
  if (!VOTES || REVIEW) return Promise.resolve(false);
  return busy ||= (async () => {
    try {
      for (let todo; (todo = unsent()).length;) for (const id of todo) {
        const v = S.votes[id], r = await fetch(VOTES + "/vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voter: S.me, name: S.name || "", game: info(id).name, vote: v, clips: S.seen[id] || 0 }), signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error(`votes ${r.status}`);
        S.crowd[id] = await r.json(); S.sent[id] = v; save();
        if (!$("pop").hidden && S.order[S.at] === id) crowd(id);
      }
      return true;
    } catch (e) { console.warn("Votes not saved yet, trying again later.", e.message); return false; }
  })().finally(() => { busy = null; });
}
const share = n => Math.round(n.x / (n.x + n.c + n.u) * 100);
function crowd(id) {
  const n = S.crowd[id], el = $("t_crowd");
  el.hidden = !n;
  if (!n) return;
  const pct = share(n);
  el.innerHTML = `<span><b>${pct}%</b> of people voted cheating</span><i><b style="width:${pct}%"></b></i>`;
}
let popTimer = 0;
function countdown(ms) { const b = $("go"); b.style.setProperty("--ms", ms + "ms"); b.classList.remove("run"); void b.offsetWidth; b.classList.add("run"); clearTimeout(popTimer); popTimer = setTimeout(next, ms); }
function thanks() {
  stop();
  const id = S.order[S.at], v = S.votes[id], t = info(id).truth, n = points(100 / Math.max(info(id).top, .01));
  $("t_stamp").className = "stamp " + v; icon($("t_stamp"), { x: "aim", c: "check", u: "ask" }[v]);
  $("t_you").innerHTML = `${YOU[v]} ${info(id).name}`;
  $("t_model").innerHTML = t === "control" ? "The checker didn't flag them." : `${t === "unknown" ? "Status <b>unknown</b>, but the" : "The"} checker flagged them as <b class="a">suspicious</b>.`;
  $("t_known").innerHTML = KNOWN[t];
  $("t_odds").innerHTML = `<span>Suspicion score <b>${n}</b>/100</span><i><b style="width:${n}%"></b></i><small>${t === "control" ? "" : `Strongest sign: ${SIGN[strongest(id)]}. `}Most normal players score under 25.</small>`;
  crowd(id);
  $("go_text").textContent = votedIn(batch()) >= inBatch(batch()).length ? "Finish this batch" : "Next player";
  $("pop").hidden = false; $("go").focus({ preventScroll: true });
  countdown(6000);
}
function next() { clearTimeout(popTimer); $("pop").hidden = true; const b = batch(); skip(); save(); if (batch() !== b) finish(); else load(true); }
function done() { clearTimeout(popTimer); $("pop").hidden = true; skip(); save(); finish(); }

function finish() {
  stop(); token++;
  const ids = S.order.filter(i => S.votes[i]), n = ids.length, x = ids.filter(i => S.votes[i] === "x").length, known = ids.filter(i => sure(i) && S.votes[i] !== "u"), left = players.length - n;
  page("end"); $("progress").innerHTML = "";
  const b = batch(), fresh = left && !votedIn(b), todo = left && inBatch(b).length - votedIn(b);      // fresh: a batch they haven't started
  const other = S.order.filter(i => !S.votes[i] && left && isExtra(i) !== isExtra(S.order[S.at]));        // the kind of players they aren't on now
  const main = players.filter(p => p.truth === "unknown").length, toExtra = fresh && isExtra(S.order[S.at]);
  $("e_head").textContent = !left ? `You judged all ${n}. Thank you!` : toExtra && n === main ? `You judged all ${n}. Thank you!` : fresh ? "Batch done. Thank you!" : `You judged ${n === 1 ? "1 player" : n + " players"}. Thank you!`;
  $("e_text").textContent = `You called ${x} of ${n} cheating.${known.length ? ` You were right on ${known.filter(isRight).length} of the ${known.length} we're sure about.` : ""}`;
  const list = () => { $("e_list").innerHTML = ids.map(i => {
    const v = S.votes[i], n = S.crowd[i];
    return `<li><svg class="${v}" aria-hidden="true"><use href="#i-${{ x: "aim", c: "check", u: "ask" }[v]}"/></svg><b>${info(i).name}</b><span>${WORD[v]}</span><span>${n ? `${share(n)}% of people voted cheating` : ""}</span></li>`;
  }).join(""); };
  const state = () => {
    const wait = !VOTES || unsent().length;
    $("send").hidden = !wait; $("send").textContent = VOTES ? "Try again" : "Copy my votes";
    $("e_note").textContent = !VOTES ? "Copy your votes and paste them to whoever sent you here, so they count." : wait ? "Some votes couldn't be saved yet. They're safe on this device." : S.name ? `Your votes are saved as ${S.name}.` : "Your votes are saved without a name.";
  };
  list(); $("send").hidden = true; $("e_note").textContent = VOTES ? "Saving your votes" : "";
  if (VOTES) send().then(() => { list(); state(); }); else state();
  $("more").hidden = !left; $("more").textContent = left && isExtra(S.order[S.at]) ? `Do ${todo} more who already have a label` : fresh ? `Do another batch (${todo} players)` : `Keep voting (${todo} left in this batch)`;
  $("other").hidden = !other.length; $("other").textContent = other.length && (isExtra(other[0]) ? `Do ${other.length} players who already have a label` : `Back to the unlabeled players (${other.length} left)`);
  $("other").onclick = () => { S.order = [...ids, ...other, ...S.order.filter(i => !S.votes[i] && !other.includes(i))]; S.at = ids.length; save(); load(true); };
}

// ---------- the private page
const LABEL = { cheater: "Labelled a cheater. We flagged them.", clean: "Labelled clean. We flagged them, so it's a false flag if the label is right.", control: "Labelled clean. We didn't flag them." };
const FULL = { x: "cheat", c: "clean", u: "unsure" };
function reviewStart() {
  document.title = "The other players | tick64"; $("cases").hidden = false; $("review").hidden = false; $("progress").style.visibility = "hidden";
  document.querySelector(".pitch h1").textContent = "Are the labels right?";
  // bring over anything already answered on review page 4
  try { const old = JSON.parse(localStorage.getItem("mistakes4-aimbench-review-v1")) || {}; for (const p of players) if (!S.votes[p.id] && old[p.id]) S.votes[p.id] = { cheat: "x", clean: "c", unsure: "u" }[old[p.id]]; } catch { /* nothing to bring over */ }
  $("cases").innerHTML = S.order.map((_, k) => `<button aria-label="Player ${k + 1}">${k + 1}</button>`).join("");
  [...$("cases").children].forEach((b, k) => { b.onclick = () => { S.at = k; save(); load(); }; });
  const open = S.order.findIndex(i => !S.votes[i]); S.at = Math.max(0, open); save(); load();
}
function reviewed() {
  const id = S.order[S.at], v = S.votes[id];
  $("sub").textContent = `Player ${S.at + 1} of ${players.length}. ${count()} answered. The label shows after you answer.`;
  [...$("cases").children].forEach((b, k) => { b.className = S.votes[S.order[k]] || ""; b.setAttribute("aria-current", String(k === S.at)); });
  document.querySelectorAll(".vote button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  $("r_truth").textContent = v ? LABEL[info(id).truth] : ""; $("note").value = S.notes[id] || "";
}
$("note").oninput = e => { S.notes[S.order[S.at]] = e.target.value; save(); };
$("r_next").onclick = () => { const n = S.order.length, k = Array.from({ length: n }, (_, d) => (S.at + 1 + d) % n).find(k => !S.votes[S.order[k]]); S.at = k ?? (S.at + 1) % n; save(); load(); };
$("export").onclick = () => {
  const ids = S.order.filter(i => S.votes[i] || S.notes[i]), a = document.createElement("a");
  const out = { run, verdicts: Object.fromEntries(ids.filter(i => S.votes[i]).map(i => [i, FULL[S.votes[i]]])), players: ids.map(i => ({ id: i, label: info(i).truth, verdict: FULL[S.votes[i]] || "", note: S.notes[i] || "", rarity: Object.fromEntries(["aim", "wallhack", "behaviour", "stats"].map((n, k) => [n, info(i).odds[k]])) })) };
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" })); a.download = "review4_verdicts.json"; a.click();
};
$("send").onclick = async () => {
  if (VOTES) return finish();
  const text = "tick64-answers " + S.order.filter(i => S.votes[i]).map(i => i + S.votes[i] + (S.seen[i] ?? "")).join(" ");      // f004x3: cheating, after 3 clips
  try { await navigator.clipboard.writeText(text); $("e_note").textContent = "Copied. Paste it to whoever sent you here."; }
  catch { $("e_note").textContent = "Copy this line: " + text; }
};
$("more").onclick = () => load(true);
$("stop").onclick = done; $("go_stop").onclick = done;

// ---------- buttons and keys
document.querySelectorAll(".vote button").forEach(b => { b.onclick = () => vote(b.dataset.v); });
$("go").onclick = next;
$("pop").onmouseenter = () => { clearTimeout(popTimer); $("go").classList.remove("run"); };
$("pop").onmouseleave = () => { if (!$("pop").hidden) countdown(2500); };
$("begin").onclick = () => askName(() => {
  viewed("start");
  document.body.classList.remove("intro"); $("intro").hidden = true; here(false); history.replaceState(null, "", location.pathname);
  if (cur && !$("game").hidden) show(0, true);
});
$("home").onclick = $("n_home").onclick = e => {
  if (REVIEW) return;
  e.preventDefault(); $("pop").hidden = true; clearTimeout(popTimer);
  if ($("game").hidden) { location.hash = "home"; return location.reload(); }
  if (S.votes[S.order[S.at]]) { skip(); if (S.at < S.order.length) load(); }      // they left from the popup after a vote
  welcome(); if (cur && !CALM) show(0, true);
};
$("n_vote").onclick = e => { if (!$("intro").hidden) { e.preventDefault(); $("begin").click(); } };
document.addEventListener("keydown", e => {
  if ($("game").hidden || $("who").open || !$("intro").hidden || !$("pop").hidden || e.target === $("note") || keys(e)) return;
  const k = e.key.toLowerCase();
  const v = { x: "x", c: "c", v: "u" }[k];
  if (v && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) vote(v);
});
start();
