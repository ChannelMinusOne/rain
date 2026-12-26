// The model itself: 638,976 numbers, two layers, two heads each, plus a pointer that can copy a character it has already seen.
// Same arithmetic and same dice as the sampler on OpenAI's page, so the same seed writes the same poem on both.
function createModel(buffer, meta) {
  const N = 128, V = 384, SPAN = 128, W = {}, letters = Array.from(meta.page), index = new Map(letters.map((c, i) => [c, i]));
  let at = 0;
  for (const [name, [rows, cols]] of meta.weights) { W[name] = new Float32Array(buffer, at, rows * cols); at += rows * cols * 4; }

  const embed = name => { // a vector for each character: its own entry plus the sum of its meanings
    const word = W[name + ".word"], meaning = W[name + ".meaning"], table = W.descriptors, out = new Float64Array(V * N);
    for (let i = 0; i < N; i++) {
      const row = new Float64Array(V);
      for (let j = 0; j < N; j++) { const m = meaning[i * N + j]; for (let w = 0; w < V; w++) row[w] += m * table[j * V + w]; }
      for (let w = 0; w < V; w++) out[w * N + i] = word[i * V + w] + row[w];
    }
    return out;
  };
  const input = embed("input"), output = embed("output");
  const times = (m, x) => { const y = new Float64Array(N); for (let i = 0, p = 0; i < N; i++) { let s = 0; for (let j = 0; j < N; j++) s += m[p++] * x[j]; y[i] = s; } return y; };
  const norm = x => { let s = 0; for (const a of x) s += a * a; s = Math.sqrt(s / N + 1e-6); return x.map(a => a / s); };
  const softmax = x => { let top = -Infinity, sum = 0; for (const a of x) if (a > top) top = a; const y = x.map(a => Math.exp(a - top)); for (const a of y) sum += a; return y.map(a => a / sum); };
  const add = (x, y) => { for (let i = 0; i < N; i++) x[i] += y[i]; };

  // How much the newest character looks back at each earlier one. Half of every key comes from the character before it.
  const look = (name, table, x, mem) => {
    const now = mem.length - 1, q = times(W[name + ".q"], x), k = times(W[name + ".k"], x), carry = k.slice(0, N / 2), pos = W["position." + table];
    if (now) k.set(mem[now - 1][name].carry); else k.fill(0, 0, N / 2);
    mem[now][name] = { k, carry };
    return Float64Array.from(mem, (m, then) => { let s = 0; const key = m[name].k; for (let i = 0; i < N; i++) s += q[i] * key[i]; return s / Math.sqrt(N) + pos[now * SPAN + then]; });
  };
  const step = (word, mem) => {
    const x = input.slice(word * N, word * N + N); mem.push({ word });
    for (const l of ["layers.0", "layers.1"]) {
      const seen = norm(x);
      for (const h of [0, 1]) {
        const name = `${l}.heads.${h}`, weight = softmax(look(name, h, seen, mem)), v = new Float64Array(N);
        mem[mem.length - 1][name].v = times(W[name + ".v"], seen);
        mem.forEach((m, then) => { const mv = m[name].v, a = weight[then]; for (let i = 0; i < N; i++) v[i] += a * mv[i]; });
        add(x, times(W[name + ".o"], v));
      }
      add(x, times(W[l + ".second"], times(W[l + ".first"], norm(x)).map(a => Math.max(0, a))));
    }
    const end = norm(x), both = new Float64Array(V + mem.length);
    for (let w = 0; w < V; w++) { let s = 0; for (let i = 0; i < N; i++) s += output[w * N + i] * end[i]; both[w] = s + W.bias[(mem.length - 1) * V + w]; }
    both.set(look("pointer", 2, end, mem), V);
    const p = softmax(both), out = p.slice(0, V); mem.forEach((m, i) => out[m.word] += p[V + i]);
    return out;
  };
  const dice = seed => () => { seed = seed + 0x6D2B79F5 >>> 0; let z = Math.imul(seed ^ seed >>> 15, 1 | seed); z ^= z + Math.imul(z ^ z >>> 7, 61 | z); return ((z ^ z >>> 14) >>> 0) / 4294967296; };
  const pick = (p, heat, roll) => {
    const l = Float32Array.from(p, Math.log); l[1] = -Infinity; let top = -Infinity, sum = 0; for (const a of l) if (a > top) top = a;
    const y = Float64Array.from(l, a => Math.exp((a - top) / heat)); for (const a of y) sum += a;
    let r = roll() * sum; for (let i = 0; i < V; i++) if ((r -= y[i]) < 0) return i;
    return l.indexOf(top);
  };
  return function* write(start, length, heat, seed) {
    const roll = dice(seed >>> 0); let mem = [], p;
    const read = w => { if (mem.length === SPAN) { const last = mem.slice(SPAN / 2).map(m => m.word); mem = []; for (const o of last) step(o, mem); } p = step(w, mem); };
    for (const c of start) read(index.get(c) ?? 1);
    for (let n = 1; n <= length; n++) { const w = pick(p, heat, roll); yield letters[w]; if (n < length) read(w); }
  };
}
