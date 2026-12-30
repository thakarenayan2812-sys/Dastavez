// The evidence rules of engine/rules.py, word for word, for the "Try it" panel of the guide.
// tests/test_v8.py runs both for every choice the panel offers and compares them.
const POINTS = { verified: 1, partial: 0.5, conflict: 0, missing: 0 };

export function satelliteFlood(pixels, wet) {
  if (pixels < 25) return 'unsure'; // field too small to judge
  if (wet >= 0.5) return 'supports';
  if (wet <= 0.1) return 'against';
  return 'unsure';
}

export function satelliteCrop(pixels, clear, before, after) {
  if (before === null || after === null) return 'unsure';
  if (pixels < 25 || clear < 0.8 || before < 0.4) return 'unsure';
  const fall = before - after;
  if (fall >= 0.25) return 'supports';
  if (fall < 0.1) return 'against';
  return 'unsure';
}

export function floodOrDamage(satellite, yes, no) {
  if (no > 0 || satellite === 'against') return 'conflict';
  if (satellite === 'supports' && yes >= 2) return 'verified';
  if (satellite === 'supports' || yes >= 1) return 'partial';
  return 'missing';
}

export function rightField(metres) {
  if (metres === null) return 'missing';
  return metres <= 30 ? 'verified' : metres <= 200 ? 'partial' : 'conflict';
}

export function whoGrew(claimant, other, paper) {
  if (other > 0) return 'conflict';
  if (claimant >= 2 && paper) return 'verified';
  if (claimant >= 1 || paper) return 'partial';
  return 'missing';
}

export const overall = (q) => ['conflict', 'missing', 'partial'].find((s) => q.includes(s)) ?? 'verified';

/** Sets the reading order only. It is never an approval score. */
export const strength = (q) => Math.floor((q.reduce((n, s) => n + POINTS[s], 0) / 4) * 100 + 0.5);

export function evaluate(c) {
  const q = [
    floodOrDamage(satelliteFlood(c.pixels, c.wet), c.flood_yes, c.flood_no),
    floodOrDamage(satelliteCrop(c.pixels, c.clear, c.before, c.after), c.damage_yes, c.damage_no),
    rightField(c.photo_metres),
    whoGrew(c.names_claimant, c.names_other, c.paper),
  ];
  return { questions: q, overall: overall(q), strength: strength(q) };
}

/* What the panel offers. Each choice changes the facts of one example claim. */
export const CHOICES = {
  // before the satellite has passed, radar speaks neither for nor against, like a reading in the middle
  radar: { none: { wet: 0.3 }, most: { wet: 0.8 }, some: { wet: 0.3 }, dry: { wet: 0.05 } },
  crop: {
    none: { before: null, after: null },
    big: { before: 0.7, after: 0.25 },
    middle: { before: 0.7, after: 0.52 },
    small: { before: 0.7, after: 0.66 },
  },
  photo: { none: null, inside: 0, near: 120, far: 450 },
  person: ['none', 'yes', 'unsure', 'no', 'other'],
};

/** `s` holds the choices of the visitor: radar, crop, photo, people (three), paper, tiny. */
export function facts(s) {
  const n = (...k) => s.people.filter((x) => k.includes(x)).length;
  return {
    pixels: s.tiny ? 12 : 63,
    clear: 1,
    ...CHOICES.radar[s.radar],
    ...CHOICES.crop[s.crop],
    flood_yes: n('yes', 'other'),
    flood_no: n('no'),
    damage_yes: n('yes', 'other'),
    damage_no: n('no'),
    photo_metres: CHOICES.photo[s.photo],
    names_claimant: n('yes'),
    names_other: n('other'),
    paper: s.paper,
  };
}
