// Top Out: pure rules. No DOM, no Math.random, no Date: only S and the tools the kernel passes in.
// A climber projects one granite boulder before the light goes. What the climber will even
// attempt is set by belief (self-efficacy), not by strength alone. Every deciding number lives in
// TUNING so design/knowledge.json can point at it; the sources are listed there.
(() => {
  const TUNING = {
    // Difficulty tiers (agent tasks). The browser plays tier 2.
    tiers: {
      1: { light: 64, skill: 4.4, belief: 3, top: 3, mo: 4, rows: 3 }, // a short warm-up boulder
      2: { light: 50, skill: 3.1, belief: 1.4, top: 5, mo: 5 },
      3: { light: 52, skill: 3.3, belief: 1.2, top: 6, mo: 6 },
    },
    browserTier: 2,
    stretch: 1,            // K2: the climber attempts grades up to belief + 1 and avoids anything above
    beliefCap: 7,
    // K1 mastery: gain = base + slope * (grade - belief), clamped to [0, max]. Easy sends give nothing.
    sendGain: { base: 0.35, slope: 0.4, max: 1.1 },
    // Falls: soft (padded or low) vs hard; early failures and fall streaks hurt more (K1, K3).
    fallLoss: { soft: 0.3, hard: 0.85, streak: 0.5, experience: 0.08 },
    // K2 practice: trying moves near your limit makes you stronger, sent or not.
    practice: { window: 0.6, send: 0.2, fall: 0.15, cap: 5.8 },
    // Odds of sticking a move.
    odds: { base: 0.62, perGrade: 0.15, perTry: 0.1, maxTries: 3, pumpFree: 4, perPump: 0.07, min: 0.04, max: 0.97 },
    pump: { move: 1, hardMove: 1, hardGrade: 5, jugRest: 3, hangRest: 1, max: 9, pumped: 8 },
    rattled: { turns: 2, penalty: 1 },     // K6 arousal read as incapacity
    slump: { streak: 3, gate: 1 },          // K3 learned helplessness after three straight falls
    vicarious: { similar: 1, gain: 0.4, farGain: 0.1, loss: 0.15, moBase: 0.35, moPerTry: 0.2 }, // K4: |Mo's grade - your willing grade|
    injury: { row: 3 },                   // a hard fall from row 3 or higher with no pad below ends the session
    persuasion: { boost: 0.6 },            // K5 fragile, gone at the next fall
  };

  const WORLD = { w: 1600, h: 900, ground: 792 };
  const ROWS = [662, 560, 458, 358, 262];
  const TOP_Y = 168;
  const ZONE_X = [640, 850, 1060];
  const zoneOf = (x) => (x < 745 ? 0 : x < 955 ? 1 : 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round2 = (v) => Math.round(v * 100) / 100;

  // A seeded boulder: five rows of three holds and a top lip (agent tier 1 is a three-row warm-up
  // boulder). Higher rows are harder; rows 2 and 3 each carry one jug where a pumped climber can shake out.
  function boulder(t, tier) {
    const holds = [];
    const bases = [0.5, 1.5, 2.5, 3.4, 4.2];
    const rows = tier.rows || 5;
    for (let r = 0; r < rows; r++) {
      const shift = r % 2 ? 46 : -24;
      // Every row offers an easy hold, a matched one and a hard one, in a seeded order.
      const b = Math.round(bases[r]);
      const trio = [b - 1, b, b + 1].map((g) => clamp(g, 0, r === 0 ? 2 : 5));
      const order = [0, 1, 2];
      for (let i = 2; i > 0; i--) { const j = t.int(0, i); [order[i], order[j]] = [order[j], order[i]]; }
      const grades = order.map((i) => trio[i]);
      const jug = r === 2 || r === 3 ? grades.indexOf(Math.min(...grades)) : -1;
      for (let c = 0; c < 3; c++) {
        const x = ZONE_X[c] + shift + t.int(-12, 12);
        const y = ROWS[r] + t.int(-6, 6);
        let grade = grades[c];
        let type = grade <= 1 ? 'jug' : grade === 2 ? 'edge' : grade === 3 ? 'crimp' : grade === 4 ? 'pinch' : 'sloper';
        if (c === jug) { grade = Math.max(1, grade); type = 'jug'; }
        holds.push({ id: `h${r}${c}`, row: r, col: c, x, y, grade, type, zone: zoneOf(x), tries: 0 });
      }
    }
    // The top lip sits above one of the three pad zones, so where the pad goes is a real choice.
    const tz = t.int(0, 2);
    const tx = ZONE_X[tz] + t.int(-40, 40);
    // The boulder's crown is highest in the middle, so a side top-out sits a little lower.
    const ty = rows === 5 ? TOP_Y + (tz === 1 ? 0 : 40) : ROWS[rows];
    holds.push({ id: 'top', row: rows, col: 1, x: tx, y: ty, grade: tier.top, type: 'lip', zone: zoneOf(tx), tries: 0 });
    return holds;
  }

  const holdAt = (S, id) => S.holds.find((h) => h.id === id);
  const here = (S) => (S.pos === 'ground' ? null : holdAt(S, S.pos));
  const effectiveBelief = (S) => S.belief + S.boost - (S.rattled > 0 ? TUNING.rattled.penalty : 0);
  // K2/K3: the hardest grade the climber is willing to try right now.
  const gate = (S) => (S.slumped ? TUNING.slump.gate : Math.floor(effectiveBelief(S) + 1e-9) + TUNING.stretch);

  function reachable(S) {
    const h = here(S);
    if (!h) return S.holds.filter((x) => x.row === 0);
    return S.holds.filter((x) => {
      if (x.id === h.id) return false;
      if (x.row === h.row + 1) return Math.abs(x.x - h.x) <= (x.id === 'top' ? 290 : 275);
      if (x.row === h.row && x.row > 0) return Math.abs(x.x - h.x) <= 265;
      return false;
    });
  }

  function odds(S, h) {
    const o = TUNING.odds;
    const pumpPen = o.perPump * Math.max(0, S.pump - o.pumpFree);
    return round2(clamp(o.base + o.perGrade * (S.skill - h.grade) + o.perTry * Math.min(o.maxTries, h.tries) - pumpPen, o.min, o.max));
  }

  // Everything the player can see about the moves from here: lit (willing), ghost (able but unwilling).
  function moves(S) {
    const g = gate(S);
    return reachable(S).map((h) => ({ id: h.id, grade: h.grade, odds: odds(S, h), willing: h.grade <= g, row: h.row, zone: h.zone, type: h.type, tries: h.tries, x: h.x, y: h.y }));
  }

  const onGround = (S) => S.pos === 'ground';
  // K4: Mo is a similar model when the grade she projects is within one of the grade you will try.
  const moSimilar = (S) => Math.abs(S.mo.grade - gate(S)) <= TUNING.vicarious.similar;
  // Mo and Vera walk in after your first move; until then the only choices are the first holds.
  const crew = (S) => S.lightMax - S.light >= 1;
  const sendGain = (S, h) => clamp(TUNING.sendGain.base + TUNING.sendGain.slope * (h.grade - S.belief), 0, TUNING.sendGain.max);
  const padded = (S, from, h) => (from ? from.zone : h.zone) === S.pad || h.zone === S.pad;

  function legal(S) {
    const list = [];
    for (const m of moves(S)) if (m.willing) list.push({ id: `reach-${m.id}`, type: 'reach', at: m.id });
    if (onGround(S)) {
      if (crew(S)) {
        for (let z = 0; z < 3; z++) if (z !== S.pad) list.push({ id: `pad-${z}`, type: 'pad', at: `zone-${z}` });
        list.push({ id: 'watch', type: 'watch', at: 'mo' });
        list.push({ id: 'cheer', type: 'cheer', at: 'vera' });
      }
    } else {
      list.push({ id: 'drop', type: 'drop', at: 'climber' });
    }
    list.push({ id: 'rest', type: 'rest', idle: true });
    return list;
  }

  function startState(seed, t, tierId) {
    const tier = TUNING.tiers[tierId];
    return {
      tier: tierId, light: tier.light, lightMax: tier.light,
      holds: boulder(t, tier), pos: 'ground', lastHold: null,
      belief: tier.belief, skill: tier.skill, boost: 0, rattled: 0, slumped: false,
      pump: 0, pad: 1, sends: 0, falls: 0, fallStreak: 0, best: -1,
      mo: { grade: tier.mo, tries: 0, height: 0, sent: 0 },
      vera: { up: false },
      events: [], line: 'line.start', speaker: 'you', lastGain: 0, lastLoss: 0, topped: false, injured: false, ankle: 1,
    };
  }

  // Shared by the browser and the headless runner.
  function reach(S, h, roll) {
    const T = TUNING;
    const from = here(S);
    const p = odds(S, h);
    const edgeBefore = h.grade >= S.belief - 1e-9;
    const near = h.grade >= S.skill - T.practice.window;
    if (roll < p) {
      const gain = sendGain(S, h);
      S.belief = round2(Math.min(T.beliefCap, S.belief + gain));
      if (near) S.skill = round2(Math.min(T.practice.cap, S.skill + T.practice.send));
      S.pump = Math.min(T.pump.max, S.pump + T.pump.move + (h.grade >= T.pump.hardGrade ? T.pump.hardMove : 0));
      S.pos = h.id; S.sends += 1; S.fallStreak = 0;
      const wasSlumped = S.slumped;
      S.slumped = false;
      S.best = Math.max(S.best, h.row);
      S.lastGain = round2(gain); S.lastLoss = 0;
      S.events.push({ kind: 'send', at: h.id, gain: round2(gain), grade: h.grade, edge: edgeBefore, unslumped: wasSlumped });
      if (h.id === 'top') { S.topped = true; S.vera.up = true; S.events.push({ kind: 'topout', at: h.id }); S.line = 'line.topout'; S.speaker = 'vera'; }
      else if (wasSlumped) { S.line = 'line.unslump'; S.speaker = 'vera'; }
      else if (gain >= 0.45) { S.line = 'line.edgeSend'; S.speaker = 'vera'; }
      else if (gain <= 0.01) { S.line = 'line.easySend'; S.speaker = 'vera'; }
      else { S.line = 'line.send'; S.speaker = 'vera'; }
    } else {
      const fromRow = from ? from.row : -1;
      const pad = padded(S, from, h);
      const soft = fromRow <= 1 || pad;
      const L = T.fallLoss;
      const loss = (soft ? L.soft : L.hard) * (1 + L.streak * S.fallStreak) / (1 + L.experience * S.sends);
      S.belief = round2(Math.max(0, S.belief - loss));
      S.boost = 0;
      if (!soft) S.rattled = T.rattled.turns + 1; // decremented once at the end of this turn
      h.tries = Math.min(T.odds.maxTries, h.tries + 1);
      if (near) S.skill = round2(Math.min(T.practice.cap, S.skill + T.practice.fall));
      S.fallStreak += 1; S.falls += 1;
      if (S.fallStreak >= T.slump.streak) S.slumped = true;
      S.lastLoss = round2(loss); S.lastGain = 0;
      // A hard fall from the top rows with nothing below ends the session: a rolled ankle.
      const injured = !pad && fromRow >= T.injury.row;
      S.events.push({ kind: 'fall', at: h.id, from: S.pos, soft, padded: pad, loss: round2(loss), slumped: S.slumped, injured });
      S.pos = 'ground';
      S.pump = Math.max(0, S.pump - 1);
      S.line = injured ? 'line.injured' : S.slumped ? 'line.slump' : soft ? (pad && fromRow > 1 ? 'line.padSaved' : 'line.softFall') : 'line.hardFall';
      S.speaker = S.slumped && !injured ? 'you' : 'vera';
      if (injured) { S.injured = true; S.ankle = 0; }
    }
  }

  function apply(S, a, t) {
    const T = TUNING;
    S.events = [];
    const rattledBefore = S.rattled;
    const arrived = !crew(S);
    // One roll per move: time passes for everyone, whatever you choose.
    const roll = t.rand();
    if (a.type === 'reach') {
      S.lastHold = S.pos;
      reach(S, holdAt(S, a.at), roll);
    } else if (a.type === 'pad') {
      S.pad = Number(a.at.slice(-1));
      S.events.push({ kind: 'pad', zone: S.pad });
      S.line = 'line.pad'; S.speaker = 'vera';
    } else if (a.type === 'watch') {
      const V = T.vicarious;
      const p = clamp(V.moBase + V.moPerTry * S.mo.tries, 0, 0.95);
      const similar = moSimilar(S);
      S.pump = 0; S.rattled = 0;
      if (roll < p) {
        const gain = similar ? V.gain : V.farGain;
        if (!S.slumped) S.belief = round2(Math.min(T.beliefCap, S.belief + gain));
        S.events.push({ kind: 'moSend', grade: S.mo.grade, gain: S.slumped ? 0 : gain, similar });
        S.mo.grade += 1; S.mo.tries = 0; S.mo.sent += 1; S.mo.height = 0;
        S.line = similar ? 'line.moSendSimilar' : 'line.moSendFar'; S.speaker = 'mo';
      } else {
        const loss = similar ? V.loss : 0;
        S.belief = round2(Math.max(0, S.belief - loss));
        S.mo.tries += 1;
        S.events.push({ kind: 'moFall', grade: S.mo.grade, loss, similar });
        S.line = similar ? 'line.moFallSimilar' : 'line.moFallFar'; S.speaker = 'mo';
      }
    } else if (a.type === 'cheer') {
      // K5: words can lend one grade for this climb, if you are not in a slump; saying it twice adds nothing.
      if (S.slumped) { S.events.push({ kind: 'cheer', worked: false }); S.line = 'line.cheerFlat'; S.speaker = 'you'; }
      else if (S.boost > 0) { S.events.push({ kind: 'cheer', worked: false, again: true }); S.line = 'line.cheerAgain'; S.speaker = 'vera'; }
      else {
        const lit = gate({ ...S, boost: T.persuasion.boost }) > gate(S);
        S.boost = T.persuasion.boost; S.events.push({ kind: 'cheer', worked: lit }); S.line = lit ? 'line.cheer' : 'line.cheerNothing'; S.speaker = 'vera';
      }
    } else if (a.type === 'drop') {
      S.events.push({ kind: 'drop', from: S.pos });
      S.lastHold = S.pos;
      S.pos = 'ground';
      S.line = 'line.drop'; S.speaker = 'vera';
    } else {
      const h = here(S);
      if (!h) { S.pump = 0; S.rattled = 0; S.events.push({ kind: 'breathe' }); S.line = S.slumped ? 'line.benchRest' : 'line.breathe'; S.speaker = S.slumped ? 'you' : 'vera'; }
      else if (h.type === 'jug' || h.id === 'top') { S.pump = Math.max(0, S.pump - T.pump.jugRest); S.events.push({ kind: 'shake', at: h.id }); S.line = 'line.shake'; S.speaker = 'vera'; }
      else { S.pump = Math.min(T.pump.max, S.pump + T.pump.hangRest); S.events.push({ kind: 'hang', at: h.id }); S.line = 'line.hang'; S.speaker = 'vera'; }
    }
    if (S.rattled > 0 && rattledBefore === S.rattled) S.rattled -= 1;
    else if (S.rattled > 0 && a.type === 'reach') S.rattled -= 1;
    S.light -= 1;
    if (arrived && crew(S) && !S.injured && !S.topped) S.events.push({ kind: 'arrive' });
    if (!S.topped && !S.injured && S.light <= 0) { S.line = 'line.dark'; S.speaker = 'vera'; }
  }

  function status(S) {
    if (S.topped) return 'won';
    return S.light <= 0 || S.ankle <= 0 ? 'lost' : 'playing';
  }

  // How close a careful climber is to topping out: mostly the belief to try the top grade; height
  // counts only as far as that belief can carry the climber, and spent daylight lowers both.
  function progress(S) {
    if (S.topped) return 1;
    const top = holdAt(S, 'top');
    const h = here(S);
    const ready = Math.min(1, (S.belief + 1) / top.grade);
    // Height is worth most once the top grade is lit; below that it mainly reaches harder holds.
    const height = (h ? (h.row + 1) / 6 : 0) * (gate(S) >= top.grade ? 1 : 0.35);
    const safe = S.pad === top.zone ? 0.04 : 0;
    return clamp(0.6 * ready + 0.3 * height + safe + 0.06 * (S.light / S.lightMax), 0, 0.99);
  }

  // Knowledge tags: ':violate' marks a move that acts out a rule's misconception, ':follow' one that
  // uses the rule. K1 a send that teaches nothing while a growing move is lit; K2 bailing off the
  // wall while a good move is there; K3 waiting on the ground with nothing to recover from, or in a
  // slump; K4 watching Mo when her project is far from your level; K5 a cheer that can light nothing;
  // K6 climbing pumped or rattled, or high above no pad.
  function tags(S, a) {
    const out = [];
    const ms = moves(S).filter((m) => m.willing);
    const h = here(S);
    const exposedTo = (target) => !!h && h.row >= TUNING.injury.row && !padded(S, h, target);
    // A good move: lit, likely, and not a fall onto bare rock from the top rows.
    const good = ms.some((m) => m.odds >= 0.6 && !exposedTo(holdAt(S, m.id)));
    if (a.type === 'reach') {
      const m = ms.find((x) => x.id === a.at);
      const target = holdAt(S, a.at);
      const gain = sendGain(S, target);
      const growing = ms.some((x) => x.id !== 'top' && sendGain(S, holdAt(S, x.id)) > 0.05);
      const shakeOut = target.type === 'jug' && S.pump >= 3;
      if (S.slumped) out.push('K3:follow');
      else if (gain > 0.05) out.push('K1:follow');
      else if (a.at !== 'top' && growing && !shakeOut) out.push('K1:violate');
      if (m.tries > 0 && !S.slumped) out.push('K2:follow');
      if (S.boost > 0 && m.grade > gate({ ...S, boost: 0 })) out.push('K5:follow');
      if (S.rattled > 0 || S.pump >= TUNING.pump.pumped || exposedTo(target)) out.push('K6:violate');
      else if (h && h.row >= 2 && padded(S, h, target)) out.push('K6:follow');
    } else if (a.type === 'drop') {
      if (S.pump < 4 && S.rattled === 0 && good) out.push('K2:violate');
    } else if (a.type === 'watch') {
      if (S.slumped) out.push('K3:violate');
      else out.push(moSimilar(S) ? 'K4:follow' : 'K4:violate');
    } else if (a.type === 'cheer') {
      const lights = !S.slumped && S.boost === 0 && gate({ ...S, boost: TUNING.persuasion.boost }) > gate(S);
      out.push(lights ? 'K5:follow' : 'K5:violate');
      if (S.slumped) out.push('K3:violate');
    } else if (a.type === 'pad') {
      // The top-out is the move you will fall from most: pad it; pulling the pad away from it is K6's error.
      const z = Number(a.at.slice(-1));
      const topZone = holdAt(S, 'top').zone;
      if (z === topZone) out.push('K6:follow');
      else if (S.pad === topZone) out.push('K6:violate');
    } else if (a.type === 'rest') {
      if (!h) out.push(S.slumped || (S.rattled === 0 && S.pump < 3) ? 'K3:violate' : 'K6:follow');
      else if (h.type === 'jug' || h.id === 'top') out.push(S.pump >= 3 ? 'K6:follow' : 'K3:violate');
      else out.push('K6:violate'); // hanging on a small hold is not rest: it pumps you more
    }
    return out;
  }

  // Beats (design/levels.json): the first five moves, the long project, a slump when it happens, last light.
  function phase(S) {
    if (S.light <= 10) return 'last-light';
    if (S.slumped) return 'slump';
    if (S.lightMax - S.light < 6) return 'warm-up';
    return 'project';
  }

  function observe(S) {
    return {
      light: S.light, lightMax: S.lightMax, tier: S.tier,
      position: S.pos, row: here(S) ? here(S).row : -1,
      belief: S.belief, reachGrade: gate(S), boost: S.boost, rattled: S.rattled, slumped: S.slumped,
      pump: S.pump, pad: S.pad, sends: S.sends, falls: S.falls, fallStreak: S.fallStreak,
      topGrade: holdAt(S, 'top').grade, topZone: holdAt(S, 'top').zone,
      moGrade: S.mo.grade, moTries: S.mo.tries,
      holds: S.holds.map((h) => ({ id: h.id, row: h.row, col: h.col, x: h.x, y: h.y, grade: h.grade, type: h.type, zone: h.zone, tries: h.tries })),
      moves: moves(S).map(({ id, grade, odds, willing, row, zone, type, tries }) => ({ id, grade, odds, willing, row, zone, type, tries })),
    };
  }

  const register = (def) => { window.GAME_RULES = def; };
  register({
    TUNING, WORLD, ZONE_X,
    gate, moves, odds, effectiveBelief, here,
    init(seed, t) { return startState(seed, t, TUNING.browserTier); },
    actions: legal,
    apply,
    status,
    progress,
    tags,
    phase,
    env: {
      observe,
      task({ difficulty }) { return { tier: [1, 2, 3][difficulty - 1] || 2 }; },
      setup(S, { spec }) {
        // Rebuild the boulder for the task tier from the episode's own seeded stream.
        let word = (Math.imul(S.seed, 2246822519) ^ spec.tier) >>> 0;
        const rand = () => { word = (Math.imul(word, 1664525) + 1013904223) >>> 0; return word / 4294967296; };
        const tools = { rand, int: (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)), pick: (arr) => arr[Math.floor(rand() * arr.length)] };
        Object.assign(S, startState(S.seed, tools, spec.tier));
      },
      verify(S) {
        const outcome = status(S);
        return { success: outcome === 'won', outcome, score: S.topped ? 100 + S.light : Math.max(0, S.best + 1) * 10,
          metrics: { light: S.light, sends: S.sends, falls: S.falls, belief: S.belief, best: S.best } };
      },
      counterfactual(S) {
        // Hidden: only the random stream that settles future attempts and Mo's tries.
        return [{ ...JSON.parse(JSON.stringify(S)), _rng: (S._rng ^ 0x5bd1e995) >>> 0 }, { ...JSON.parse(JSON.stringify(S)), _rng: (S._rng + 7919) >>> 0 }];
      },
    },
  });
})();
