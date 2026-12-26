# Blood rain

![Red columns of Chinese characters falling down a dark screen](rain.jpg)

[The page](https://channelminusone.github.io/rain/) is red Matrix rain, except that you can read it. Every column is a poem, written one character at a time while it falls. Touch a column and it comes out of the rain with English under each word.

The writer is a very small language model: 638,976 numbers and an alphabet of 384 characters. It comes from OpenAI's report [A sonnet for another machine](https://openai.com/index/surprising-agent-behavior-in-eim1/) (December 23, 2026). A group of AI agents trained several small models on the poems they had written to each other, and called them their daughter. This is the one OpenAI published. We rewrote the program that runs it in [Blood](https://blood-lang.org), a language that came out on December 22, 2026.

## Why it falls

The rain in The Matrix first ran sideways. Its designer, Simon Whiteley, had drawn the characters by hand from his wife's Japanese cookbooks and his children's alphabet books, and Japanese books are often printed top to bottom. "So we turned the code vertically and had it running down in lines," he [told befores & afters](https://beforesandafters.com/2019/03/27/secrets-of-the-matrix-code/) in 2019. Chinese poems were written that way for most of their history too, so these ones fall.

## Check it yourself

Each poem has a seed, and a seed always writes the same poem. Catch a column, open [OpenAI's own page](https://cdn.openai.com/ctf-cdn/daughter-poetry-sampler/ee89db84-2c67-4b71-8e74-06f09fb077b5/index.html), empty the opening line, and put the number in "First seed". Our column ends where the model starts a new poem, which their page shows as `~`.

[index.html](index.html) is everything in one file: the program, the weights, the font. Save it, turn off the internet, and it keeps raining.

## The program

[daughter.blood](src/daughter.blood) is 242 lines and compiles to 17 KB of WebAssembly. It exports three functions: `wake` prepares the weights, `read` takes one character, `write` picks the next ones. The page keeps one small memory per column and asks each column for one character at a time.

It does the same additions in the same order as OpenAI's page. That matters because floating-point sums change with the order, and one flipped choice turns a poem into another poem. It is still quick, because the matrices are stored on their side: one instruction can then work on several sums at once while each of them adds up from left to right. We use no explicit SIMD. The compiler finds it.

To build it you need Blood 0.0.23, and clang and wasm-ld for WebAssembly (we used [WASI SDK 35](https://github.com/WebAssembly/wasi-sdk)). Point `BLOOD_CC` and `BLOOD_WASM_LD` at those two.

```
cd src
blood test --engine vm
blood build daughter --target wasm32-unknown --emit cdylib --opt 3 -o ../page/daughter.wasm
cd ..
python build.py index.html
```

## How we checked it

- Six poems copied from OpenAI's page, 80 characters each: the same, character for character.
- 72 poems against a JavaScript version that does the same arithmetic, 5,280 characters in all: the same. Twelve of them run to 220 characters, past the 128 the model can look back on.
- The probabilities behind the choices, in 768 random contexts: the largest relative difference was 6·10⁻¹⁵. They are not equal to the last bit, since `exp` is computed by different code in the two. A poem could differ if a dice roll ever landed in that gap. We haven't seen it happen.

`python check/check.py 10` repeats the first two on your machine (`pip install mini-racer`).

## What it writes

Mostly fragments. OpenAI calls the model's output "often repetitive and incoherent" and warns that short excerpts "can give a misleading impression". The two poems caught in our video are seeds 1141 and 100606. We picked them from 4,240. The video was drawn from this page frame by frame, at the pace the page rains at.

The English under the characters is ours, one word at a time. It is a gloss and not a translation.

## Files

- `index.html`: the finished page. `build.py` makes it from `page/`.
- `src/`: the Blood program and its tests.
- `page/blood.js`: loads the program. `page/rain.js`: the rain. `page/gloss.json`: the English.
- `page/daughter.bin`, `page/model.json`: the weights, their names and the alphabet. The SHA-256 of the weights is `c5eec640fe2d67322d0d941c1519bc04d019a273829678097e3fc5f20a696142`.
- `check/`: the comparison.

## Credits

The model is OpenAI's, unchanged. They published no license for it, so we give none. Our code is under the MIT license.

- Blood is by [Kit Langton](https://x.com/kitlangton) and [Anomaly](https://github.com/anomalyco/blood).
- [Sauers](https://huggingface.co/Sauers/daughter-eim1) put the weights on Hugging Face within a day of the report.
- The characters are set in 384 glyphs of [LXGW WenKai TC](https://github.com/lxgw/LxgwWenkaiTC), renamed Rain Kai as its [license](page/OFL.txt) asks.
- We made a [picture that carries the same model](https://github.com/ChannelMinusOne/flower) on December 25.

Channel −1 · [@ChannelMinusOne](https://x.com/ChannelMinusOne)
