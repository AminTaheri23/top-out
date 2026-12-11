// Rule-aware baseline. Phase one builds belief with sends at its edge (K1) over a padded landing
// (K6), shaking out on jugs when pumped (K6) and retrying moves it has learned (K2). Once a cheer
// would make the top worth trying (K5), it pads the top, takes the cheer and climbs the surest line
// to the lip. A slump is answered with the easiest send on offer (K3), never with waiting. High on
// the wall it never risks a fall with no pad below, which would roll an ankle and end the day (K6).
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function act({ observation: o, legal }) {
  const ids = new Set(legal.map((a) => (typeof a === 'string' ? a : a.id)));
  const willing = o.moves.filter((m) => m.willing && ids.has(`reach-${m.id}`));
  const hold = (id) => o.holds.find((h) => h.id === id);
  const top = hold('top');
  const gain = (m) => clamp(0.35 + 0.4 * (m.grade - o.belief), 0, 1.1);
  const nearTop = (h) => h.row === 4 && Math.abs(h.x - top.x) <= 290;
  const cheerReach = Math.floor(o.belief + (o.boost || 0.6) - (o.rattled > 0 ? 1 : 0) + 1e-9) + 1;
  const goForTop = cheerReach >= o.topGrade && o.belief >= o.topGrade - 1.6;

  if (o.slumped) {
    const easiest = willing.sort((a, b) => b.odds - a.odds)[0];
    return easiest ? `reach-${easiest.id}` : 'rest';
  }

  if (o.position === 'ground') {
    const similarMo = Math.abs(o.moGrade - o.belief) <= 1.5;
    if (o.rattled > 0) return similarMo && ids.has('watch') ? 'watch' : 'rest';
    let zone = o.topZone;
    if (!goForTop) {
      const counts = [0, 0, 0];
      for (const h of o.holds) if (h.row >= 2 && h.id !== 'top' && h.grade >= Math.floor(o.belief) && h.grade <= o.reachGrade + 1) counts[h.zone] += 1 + h.row * 0.3;
      zone = counts.indexOf(Math.max(...counts));
    }
    if (o.pad !== zone && ids.has(`pad-${zone}`)) return `pad-${zone}`;
    if (goForTop && ids.has('cheer') && o.boost === 0 && o.reachGrade < o.topGrade) return 'cheer';
    if (!goForTop && ids.has('watch') && Math.abs(o.moGrade - o.belief) <= 1.5 && o.moTries >= 2 && o.light > 14) return 'watch';
  } else {
    const spot = hold(o.position);
    const topMove = willing.find((m) => m.id === 'top');
    if (topMove) {
      if (spot.type === 'jug' && o.pump > 2 && o.light > 3) return 'rest';
      const exposedTop = spot.zone !== o.pad && topMove.zone !== o.pad;
      if (topMove.odds >= (exposedTop ? 0.75 : 0.28) || o.light <= 4) return 'reach-top';
    }
    if (spot.type === 'jug' && o.pump >= 4 && o.light > 3) return 'rest';
  }

  let best = null;
  let bestScore = -Infinity;
  for (const m of willing) {
    const h = hold(m.id);
    const up = m.row > o.row ? 1 : 0;
    const spotZone = o.position === 'ground' ? -1 : hold(o.position).zone;
    const padded = m.zone === o.pad || spotZone === o.pad;
    const injury = o.row >= 3 && !padded;
    const loss = injury ? 8 : (padded || o.row <= 1 ? 0.3 : 0.85) * (1 + 0.5 * o.fallStreak) + 0.08 * Math.max(0, o.row + 1);
    let score;
    if (goForTop) score = m.odds * (0.6 * up + (nearTop(h) ? 0.8 : 0) + (m.type === 'jug' ? 0.15 : 0)) - (1 - m.odds) * loss;
    else score = m.odds * (1.6 * gain(m) + 0.25 * up + (m.type === 'jug' && o.pump >= 3 ? 0.2 : 0)) - (1 - m.odds) * loss * 0.7;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return o.position === 'ground' ? 'rest' : ids.has('drop') ? 'drop' : 'rest';
  if (o.position !== 'ground' && ids.has('drop') && (bestScore < -0.5 || (bestScore < -0.1 && o.pump >= 6))) return 'drop';
  return `reach-${best.id}`;
}
