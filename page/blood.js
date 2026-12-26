// Loads daughter.wasm, the model written in Blood. `wasm` is a compiled WebAssembly.Module, `buffer` the weights.
// Has the same write() and weigh() as model.js. write() yields one character at a time.
function createBlood(wasm, buffer, meta) {
  const W = 638976, T = 2 * 128 * 384, V = 384, e = new WebAssembly.Instance(wasm, {}).exports;
  if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const letters = Array.from(meta.page), index = new Map(letters.map((c, i) => [c, i]));
  const take = bytes => { const p = e.blood_alloc(bytes, 16) >>> 0; if (!p) throw Error("Not enough memory."); return p; };
  const w = take(4 * W), t = take(8 * T);
  new Float32Array(e.memory.buffer, w, W).set(new Float32Array(buffer, 0, W));
  e.daughter_wake(w, W, t, T);

  // One poem in progress. `room` is how many characters it can look back on; 128 is all the model was built for.
  const start = (seed, room = 128) => {
    const size = 1152 * room + 704, mem = take(8 * size), words = take(4 * (room + 2)), out = take(4 * room);
    const page = () => new Uint32Array(e.memory.buffer, words, room + 2);
    const s = {
      begin(seed) { new Float64Array(e.memory.buffer, mem, size).fill(0); page().fill(0); page()[1] = seed >>> 0; },
      read(c) { e.daughter_read(w, W, t, T, mem, size, words, room + 2, index.get(c) ?? 1); },
      write(n, heat) { // at most `room` at a time
        e.daughter_write(w, W, t, T, mem, size, words, room + 2, heat, out, n);
        return Array.from(new Uint32Array(e.memory.buffer, out, n), i => letters[i]);
      },
      next() { return new Float64Array(e.memory.buffer, mem + 8 * (size - V), V).slice(); },
      free() { e.blood_free(mem, 8 * size); e.blood_free(words, 4 * (room + 2)); e.blood_free(out, 4 * room); },
    };
    s.begin(seed); return s;
  };
  function* write(opening, length, heat, seed) {
    const s = start(seed);
    try {
      for (const c of opening) s.read(c);
      for (let n = 0; n < length; n++) yield s.write(1, heat)[0];
    } finally { s.free(); } // also when nobody wants the rest
  }
  // How likely this text is after that opening, as a logarithm.
  function weigh(opening, text) {
    const s = start(0), all = Array.from(text); let sum = 0;
    for (const c of opening) s.read(c);
    all.forEach((c, i) => { sum += Math.log(s.next()[index.get(c) ?? 1]); if (i < all.length - 1) s.read(c); });
    s.free(); return sum;
  }
  return { start, write, weigh, knows: c => index.has(c), letters };
}
