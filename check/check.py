"""Writes the same seeds with the Blood program and with JavaScript, and compares them character by character.
Also compares with six poems copied from OpenAI's page.

pip install mini-racer
python check.py [POEMS] [LENGTH] [FIRST_SEED]
"""
import base64
import json
import os
import sys

from py_mini_racer import MiniRacer

here = os.path.dirname(os.path.abspath(__file__))
page = os.path.join(here, "..", "page")
poems, length, first = [int(a) for a in sys.argv[1:4]] + [10, 80, 1][len(sys.argv[1:4]):]


def read(folder, name):
    with open(os.path.join(folder, name), "rb") as f:
        return f.read()


v8 = MiniRacer()
v8.eval(read(here, "model.js").decode() + read(page, "blood.js").decode() + """
const bytes = s => { // V8 on its own has no atob
  const digit = {}; [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"].forEach((c, i) => digit[c] = i);
  const out = new Uint8Array(s.length / 4 * 3 - (s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0));
  for (let i = 0, p = 0; i < s.length; i += 4) {
    const v = digit[s[i]] << 18 | digit[s[i + 1]] << 12 | (digit[s[i + 2]] || 0) << 6 | (digit[s[i + 3]] || 0);
    out[p++] = v >> 16; out[p++] = v >> 8 & 255; out[p++] = v & 255;
  }
  return out;
};""")
b64 = lambda name: json.dumps(base64.b64encode(read(page, name)).decode())
v8.eval("const weights = bytes(%s).buffer, meta = %s;" % (b64("daughter.bin"), read(page, "model.json").decode()))
v8.eval("const js = createModel(weights, meta), blood = createBlood(new WebAssembly.Module(bytes(%s)), weights, meta).write;" % b64("daughter.wasm"))
write = lambda which, seed, n: v8.eval("[...%s('~', %d, .85, %d)].join('')" % (which, n, seed))

same = 0
for line in read(here, "openai-page.txt").decode().split("\n"):
    if line:
        seed, poem = line.split(" ", 1)
        same += write("blood", int(seed), len(poem)) == poem
print("OpenAI's page: %d of 6 poems are the same" % same, flush=True)

same = 0
for seed in range(first, first + poems):
    a, b = write("js", seed, length), write("blood", seed, length)
    same += a == b
    if a != b:
        print("seed %d differs\n  %r\n  %r" % (seed, a, b), flush=True)
print("JavaScript: %d of %d poems are the same, %d characters each" % (same, poems, length), flush=True)
os._exit(0)  # mini-racer can hang on the way out
