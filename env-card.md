# Top Out / 登顶 — environment card

Pace self-efficacy against a deadline on an unseen boulder: choose sends at the edge of belief,
pad the landing under hard moves, rest when pumped or rattled, break a slump with an easy send,
and commit to the top once willing — before the light runs out.

| Setting | Value |
|---|---|
| Tasks | One seeded boulder per episode (15 holds in five rows + a top lip; tier 1 is a three-row warm-up boulder). |
| 1 · Easy | Three rows, 64 moves of light, strength 4.4, belief 3.0, top V3. |
| 2 · Standard (browser) | 50 moves of light, strength 3.1, belief 1.4, top V5. |
| 3 · Hard | 52 moves of light, strength 3.3, belief 1.2, top V6. |
| Train | 100000–199999 |
| Held out | 400000–499999 |
| Showcase | 600000–699999 |
| Observation | Light, position and row, belief, willing grade, boost, rattled, slump, pump, pad zone, sends/falls/streak, top grade and zone, Mo's grade and tries, every hold (id, row, col, x, y, grade, type, zone, tries) and the moves from here with odds and willingness. Nothing about future rolls. |
| Actions | `reach-<hold>` (willing moves only), `pad-0..2` and `watch`/`cheer` on the ground, `drop` on the wall, `rest` (idle). |
| Verifier | Won when the climber stands on the top hold; lost when the light reaches 0 or a hard fall from row 3 or higher with no pad below rolls the ankle. Score: 100 + light left on a win, else 10 × (best row + 1). |

```sh
npx ga verify top-out --only env,determinism
npx ga arena top-out --split heldout --difficulty 2 --n 128 --policies random,informed
```

## Held-out baseline (headless simulator, this build)

Simulated with the shipped rules on held-out seeds 400000–400399 (400 per tier), using
`agents/informed.mjs` and uniform legal-random play:

| Tier | Random | Rule-aware | Rule-aware, rolled ankle |
|---|---|---|---|
| 1 | 62% | 98% | 0% |
| 2 | 0% | 65% | 2% |
| 3 | 0% | 41% | 3% |

These numbers come from the session's own simulator; rerun `ga arena` for the harness record.
