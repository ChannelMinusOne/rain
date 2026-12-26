// Every column is a stream of its own: its own seed, its own memory, one character at a time.
const HOME = "https://channelminusone.github.io/rain/", $ = id => document.getElementById(id), canvas = $("rain"), ink = canvas.getContext("2d", { alpha: false });
const ROOM = 48, LIFE = 6.5, HEAT = .85, ask = new URLSearchParams(location.search), FILM = ask.has("film"), STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
let engine, gloss, cell, dpr, cols = 0, rows = 0, glyph, born, streams = [], sprites, now = 0, storm = false, turn = 0, dim = 1, spare, seedAt = +ask.get("seed") || (Math.random() * 9e5 | 0) + 1, written = 0, thinking = 0;
const dice = (() => { let s = seedAt; return () => { s = s + 0x6D2B79F5 | 0; let z = Math.imul(s ^ s >>> 15, 1 | s); z ^= z + Math.imul(z ^ z >>> 7, 61 | z); return ((z ^ z >>> 14) >>> 0) / 4294967296; }; })();

function size() {
  const w = innerWidth, h = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cell = w < 620 ? 24 : 30; canvas.width = w * dpr; canvas.height = h * dpr;
  const n = Math.ceil(w / cell), r = Math.ceil(h / cell);
  if (n === cols && r === rows) return;
  cols = n; rows = r; glyph = new Int16Array(cols * rows).fill(-1); born = new Float32Array(cols * rows);
  while (streams.length > cols) streams.pop().s.free();
  while (streams.length < cols) streams.push({ s: engine.start(1, ROOM), wait: dice() * 5 });
  for (const c of streams) if (!(c.wait > 0)) c.wait = dice() * 2;
  paint();
}
function paint() { // each character once in every colour, so a frame is only copying
  const px = cell * dpr, pad = Math.ceil(px * .45), box = Math.ceil(px + 2 * pad), looks = [["#fff1ec", 1], ["#ff4a3a", .55], ["#c3180f", 0], ["#5c0b0a", 0]];
  sprites = looks.map(([colour, glow]) => {
    const c = document.createElement("canvas"); c.width = box * 24; c.height = box * 16; const g = c.getContext("2d");
    g.font = `${px * .92}px "Rain Kai", serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = colour;
    engine.letters.forEach((l, i) => {
      const x = (i % 24 + .5) * box, y = ((i / 24 | 0) + .53) * box; if (l === "\n" || l === " ") return;
      if (glow) { g.shadowColor = "#ff2a1a"; g.shadowBlur = px * .42 * glow; g.fillText(l, x, y); } g.shadowBlur = 0; g.fillText(l, x, y);
    });
    return c;
  });
  sprites.box = box; sprites.pad = pad;
}
function draw(dim) {
  const { box, pad } = sprites, px = cell * dpr;
  ink.globalAlpha = 1; ink.fillStyle = "#070203"; ink.fillRect(0, 0, canvas.width, canvas.height);
  const put = (look, i, x, y, a) => { if (a <= .01) return; ink.globalAlpha = a * dim; ink.drawImage(sprites[look], (i % 24) * box, (i / 24 | 0) * box, box, box, x, y, box, box); };
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const at = c * rows + r, i = glyph[at]; if (i < 0) continue;
    const age = now - born[at], x = c * px - pad, y = r * px - pad;
    if (age > LIFE) { glyph[at] = -1; continue; }
    const s = streams[c], head = s.live && s.row === r + 1;
    if (head) { put(0, i, x, y, 1); continue; }
    const fade = 1 - age / LIFE;
    if (age > LIFE * .35) put(3, i, x, y, Math.min(1, fade * 2.2));
    put(2, i, x, y, Math.min(1, fade * fade * 1.7));
    put(1, i, x, y, Math.max(0, 1 - age / 1.1) * .9);
    put(0, i, x, y, Math.max(0, 1 - age / .22) * .8);
  }
}
function begin(c, seed = seedAt++, top = dice() * rows * .45 | 0) { c.seed = seed; c.s.begin(seed); c.s.read("~"); c.row = c.top = top; c.count = 0; c.pace = 5 + dice() * 7; c.owed = 1; c.live = true; }
function grow(c, col) {
  const l = c.s.write(1, HEAT)[0]; written++; c.count++;
  if (l === "~" || c.count >= ROOM - 2 || c.row >= rows) { c.live = false; c.wait = .3 + dice() * 2.5; return; }
  if (l !== " " && l !== "\n") { glyph[col * rows + c.row] = engine.index.get(l); born[col * rows + c.row] = now; }
  c.row++;
}
function rain(dt, budget = storm ? 11 : 7) {
  now += dt; const t0 = performance.now(); let left = true;
  for (const c of streams) if (c.live) c.owed = Math.min(3, c.owed + dt * c.pace); else c.wait -= storm ? dt * 6 : dt;
  for (let n = 0; n < cols && left; n++) { // a slow machine runs out of time: the next frame goes on from the column after
    const i = turn, c = streams[i]; turn = (turn + 1) % cols; if (!c.live) { if (c.wait > 0) continue; begin(c); }
    while (left && c.live && c.owed >= 1) { c.owed--; grow(c, i); if (performance.now() - t0 > budget) left = false; }
  }
  if (storm) for (let n = 0; performance.now() - t0 < budget; n = (n + 1) % cols) if (streams[(turn + n) % cols].live) grow(streams[(turn + n) % cols], (turn + n) % cols);
  thinking += performance.now() - t0;
}
function frame(dt, budget) { rain(dt, budget); dim += (($("caught").open ? .28 : 1) - dim) * Math.min(1, dt * 7); draw(dim); }

// ---------- catching one ----------
function english(text) { // a word at a time, longest first
  const out = [], chars = Array.from(text);
  for (let i = 0, n; i < chars.length; i += n) {
    for (n = Math.min(5, chars.length - i); n > 1; n--) if (gloss.words[chars.slice(i, i + n).join("")] && !(chars[i + n] === "的" && /[我你]/.test(chars[i + n - 1]))) break; // sing + my, and not sing me + 's
    const w = chars.slice(i, i + n).join(""); out.push([w, (n > 1 ? gloss.words[w] : gloss.chars[w] ?? "").split("|")[0]]);
  }
  return out;
}
function caption(words) { // as many of its sentences as fit in a post, then their English
  const size = s => Array.from(s).reduce((n, c) => n + (c < "\u1100" ? 1 : 2), 0), out = ["", ""]; let zh = "", en = "", first = true;
  for (const [i, [w, e]] of words.entries()) {
    const mark = { "，": ",", "。": ".", "？": "?", "！": "!" }[w]; zh += w === "\n" ? " " : w;
    if (mark) en += mark; else if (e === "'s") en += e; else if (e && e[0] !== "(") { en += (en ? " " : "") + (first ? e[0].toUpperCase() + e.slice(1) : e); first = false; }
    if (mark && mark !== "," || w === "\n" || i === words.length - 1) { if (size(out[0] + zh + out[1] + en) > 225) break; out[0] += zh; out[1] += en ? en + " " : ""; zh = en = ""; first = true; }
  }
  return out.map(s => s.trim()).join("\n\n");
}
function whole(seed) { spare.begin(seed); spare.read("~"); let t = ""; for (let n = 0; n < 100; n++) { const l = spare.write(1, HEAT)[0]; if (l === "~") break; t += l; } return t; }
function show(seed, column) { // the characters fly from their place in the rain to their place in the poem
  const poem = $("poem"), words = english(whole(seed)), flying = [], lines = words.filter(([w]) => /[。？！]/.test(w)).length < 8; let at = 0, word; poem.textContent = "";
  for (const [w, e] of words) {
    const stop = /[。，？！]/.test(w), blank = !w.trim();
    if (blank) { if (w === "\n" && poem.lastChild?.tagName === "SPAN") poem.append(document.createElement("hr")); word = null; at++; continue; }
    if (!stop || !word) { word = document.createElement("span"); word.className = "w"; word.append(document.createElement("span"), document.createElement("small")); word.lastChild.textContent = e; poem.append(word); }
    if (stop) word.classList.add("ends");
    for (const l of w) { const i = document.createElement("i"); i.textContent = l; word.firstChild.append(i); flying.push([i, at++]); }
    if (lines && /[。？！]/.test(w)) { poem.append(document.createElement("hr")); word = null; } // a line for every sentence, unless there are many
  }
  $("caught").className = flying.length > 26 ? "long" : "";
  $("seed").textContent = $("again").textContent = seed; history.replaceState(null, "", "#" + seed);
  $("post").href = "https://x.com/intent/post?text=" + encodeURIComponent(caption(words) + "\n\nCaught in the blood rain:") + "&url=" + encodeURIComponent(HOME + "#" + seed);
  if (!$("caught").open) $("caught").showModal(); if (!column || STILL) return;
  const c = streams[column.i];
  for (const [el, k] of flying) {
    const r = el.getBoundingClientRect(), x = (column.i + .5) * cell - r.left - r.width / 2, y = (c.top + k + .53) * cell - r.top - r.height / 2;
    el.animate([{ transform: `translate(${x}px, ${y}px) scale(${cell * .92 / r.height})`, color: "#ff4a3a", opacity: k < c.count ? 1 : 0 }, { transform: "none", color: "#ffe4dd", opacity: 1 }], { duration: 560 + k * 12, easing: "cubic-bezier(.3, .7, .2, 1)" });
    if (c.top + k < rows) glyph[column.i * rows + c.top + k] = -1;
  }
  for (const m of poem.querySelectorAll("small")) m.animate([{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], 1100);
  c.live = false; c.wait = 1;
}
function letGo() { // and fall
  if (STILL) return $("caught").close();
  const falls = Array.from($("poem").querySelectorAll("i"), el => el.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${innerHeight * .8}px)`, color: "#c3180f", opacity: 0 }], { duration: 620, delay: Math.random() * 260, easing: "cubic-bezier(.5, 0, .9, .5)", fill: "forwards" }));
  for (const m of $("caught").querySelectorAll("small, .small, .buttons")) falls.push(m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" }));
  Promise.all(falls.map(a => a.finished)).then(() => { $("caught").close(); for (const a of falls) a.cancel(); });
}
function nearest(x) { const col = x / cell | 0; return streams.map((c, i) => ({ c, i, d: Math.abs(i - col) })).filter(n => n.c.seed && n.c.count > 3).sort((a, b) => a.d - b.d)[0]; }
function grab(x) { const n = nearest(x); if (n) show(n.c.seed, n); }
canvas.addEventListener("click", e => grab(e.clientX));
canvas.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); grab(Math.random() * innerWidth); } });
$("caught").addEventListener("close", () => history.replaceState(null, "", location.pathname + location.search));
$("caught").addEventListener("click", e => { if (e.target === $("caught")) letGo(); });
$("back").onclick = letGo;
$("copy").onclick = async () => { try { await navigator.clipboard.writeText(location.href); $("copy").textContent = "Copied"; } catch { $("copy").textContent = location.href; } setTimeout(() => $("copy").textContent = "Copy its link", 1600); };
$("storm").onclick = () => { storm = !storm; $("storm").setAttribute("aria-pressed", storm); $("storm").textContent = storm ? "Ease off" : "Pour"; };

// Everything is inside the page: each part is deflated and written out as base64 in a script tag.
const part = async name => new Response(new Blob([Uint8Array.from(atob($(name).textContent.trim()), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
const text = buffer => JSON.parse(new TextDecoder().decode(buffer));
// The first bytes of all the numbers, then the second bytes, and so on: it packs a quarter smaller that way.
const weave = planes => { const p = new Uint8Array(planes), n = p.length / 4, w = new Uint8Array(4 * n); for (let b = 0; b < 4; b++) for (let i = 0; i < n; i++) w[4 * i + b] = p[b * n + i]; return w.buffer; };
(async () => {
  try {
    const [wasm, bin, meta, g] = await Promise.all([part("daughter.wasm"), part("daughter.bin"), part("model.json"), part("gloss.json"), document.fonts.load('30px "Rain Kai"', "花")]).then(p => [p[0], p[1], text(p[2]), text(p[3])]);
    gloss = g; engine = createBlood(await WebAssembly.compile(wasm), weave(bin), meta); engine.index = new Map(engine.letters.map((l, i) => [l, i])); spare = engine.start(1);
    size(); addEventListener("resize", size); if (FILM) return;
    let last = performance.now(), shown = last, count = 0, busy = 0;
    const tick = t => {
      const dt = Math.min(.1, (t - last) / 1000); last = t; frame(dt);
      if (t - shown > 1000) { const s = (t - shown) / 1000; $("meter").textContent = `${written.toLocaleString("en")} characters so far, ${Math.round((written - count) / s).toLocaleString("en")} a second. Writing takes ${Math.round((thinking - busy) / s / 10)}% of one core.`; shown = t; count = written; busy = thinking; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick); if (/^#\d{1,10}$/.test(location.hash)) show(+location.hash.slice(1));
  } catch (e) { $("meter").textContent = "It did not wake up: " + e.message; }
})();
