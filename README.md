# Top Out

A turn-based bouldering game about agency and self-efficacy, based on Andrej Karpathy's
"Agency > Intelligence" post. Your climber only tries holds within their belief. Belief grows
mostly by sending moves at its edge, a little by watching a friend climb, and from a cheer when
you are not already discouraged. Moving the crash pad under your own route turns falls into
safe ones. Daylight is the move budget. Plays in English and Simplified Chinese.

Built with [Game-Anything](https://github.com/HKUDS/Game-Anything) (version 0.1.1).

## Play

The game is static files. From this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/game/index.html (add `?lang=zh-CN` for Chinese, `?seed=N` for
another boulder). See [RUN.md](RUN.md) for the rules in both languages.

## What is here

| Path | What it holds |
| --- | --- |
| `brief.md` | The original request and the tweet it is based on |
| `design/` | Concept, design notes, the knowledge map (what each mechanic teaches) and levels |
| `requirements.json` | The frozen requirement contract, with state checks |
| `ga.json` | Game-Anything manifest: onboarding, staging and animation cases, observation schema |
| `game/` | The playable game: rules (`rules.js`), view (`main.js`), styles, locales, kernel and style pack |
| `agents/` | The rule-aware agent used by the mastery and coverage checks |
| `env-card.md` | The headless RL environment: tasks, tiers and baseline win rates |
| `qa/verification.json` | The last full `ga verify` record |

## Checks

Install Game-Anything into a workspace, put this folder in it as `top-out`, then run:

```bash
npx ga verify top-out
```

The last full run passed 24 suites. `spec` reports 3 of 13 requirements as not yet assessed,
because they need an independent reviewer. `firstlook` and `blind` need a first-time player and
have not been run:

```bash
npx ga session review top-out --host manual
```

```bash
npx ga session blind top-out --host manual
```

`ga trust top-out` approves the local agent in `agents/informed.mjs` by hash; run it again after
changing that file.

## Licenses

Art (tree and grove sprites) and the contact sound are CC0 by Kenney (`game/assets/style-textured-wash/art-cc0.txt`,
`CC0.txt`). The display font is Fraunces under the SIL Open Font License (`OFL.txt`). The kernel
and style pack come from Game-Anything (MIT).
