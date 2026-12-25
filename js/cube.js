/* Cube model. Coordinates: x = right, y = up, z = towards you.
   A state is an array: state[slot] = id of the sticker sitting in that slot.
   Sticker ids equal their home slot, so the solved state is [0, 1, 2, ... 53]. */
const Cube = (() => {
  const FACES = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };
  const AXIS = { x: 0, y: 1, z: 2 };

  const slots = [];
  const lookup = new Map();
  const key = (pos, n) => pos.join() + '|' + n.join();
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    for (const [face, n] of Object.entries(FACES)) {
      const pos = [x, y, z];
      if (pos[0] * n[0] + pos[1] * n[1] + pos[2] * n[2] !== 1) continue;
      lookup.set(key(pos, n), slots.length);
      slots.push({ pos, n, face, kind: ['', 'center', 'edge', 'corner'][Math.abs(x) + Math.abs(y) + Math.abs(z)] });
    }
  }

  // letter: [axis, layers on that axis, direction (+1 = right-hand rule)]
  const TURNS = {
    R: ['x', [1], -1], L: ['x', [-1], 1], M: ['x', [0], 1], r: ['x', [0, 1], -1], l: ['x', [-1, 0], 1],
    U: ['y', [1], -1], D: ['y', [-1], 1], u: ['y', [0, 1], -1], d: ['y', [-1, 0], 1],
    F: ['z', [1], -1], B: ['z', [-1], 1], f: ['z', [0, 1], -1], b: ['z', [-1, 0], 1],
  };

  const quarter = ([x, y, z], axis) =>
    axis === 'x' ? [x, -z, y] : axis === 'y' ? [z, y, -x] : [-y, x, z];

  function parseMove(token) {
    const [axis, layers, dir] = TURNS[token[0]];
    const amount = token.includes('2') ? 2 : token.includes("'") ? -1 : 1;
    return { axis, layers, quarters: dir * amount };
  }

  const permCache = {};
  function permutation(token) {
    if (permCache[token]) return permCache[token];
    const { axis, layers, quarters } = parseMove(token);
    const pairs = [];
    slots.forEach((s, from) => {
      if (!layers.includes(s.pos[AXIS[axis]])) return;
      let { pos, n } = s;
      for (let i = 0; i < (quarters + 4) % 4; i++) { pos = quarter(pos, axis); n = quarter(n, axis); }
      // "+ 0" turns -0 into 0 so the lookup keys match
      pairs.push([from, lookup.get(key(pos.map(v => v + 0), n.map(v => v + 0)))]);
    });
    return (permCache[token] = pairs);
  }

  const solved = () => slots.map((_, i) => i);
  const turn = (state, token) => {
    const next = state.slice();
    for (const [from, to] of permutation(token)) next[to] = state[from];
    return next;
  };
  const apply = (state, moves) => moves.reduce(turn, state);

  const parse = alg => alg.match(/[A-Za-z]['2]?/g) || [];
  const inverse = moves => moves.slice().reverse()
    .map(m => m.includes('2') ? m : m.includes("'") ? m[0] : m + "'");
  const auf = k => [[], ['U'], ['U2'], ["U'"]][((k % 4) + 4) % 4];

  // Merge neighbouring turns of the same layer: U U -> U2, R R' -> nothing
  function simplify(moves) {
    const out = [];
    for (const m of moves) {
      const amount = t => t.includes('2') ? 2 : t.includes("'") ? 3 : 1;
      if (out.length && out[out.length - 1][0] === m[0]) {
        const sum = (amount(out.pop()) + amount(m)) % 4;
        if (sum) out.push(m[0] + ['', '', '2', "'"][sum]);
      } else out.push(m);
    }
    return out;
  }

  const faceAt = (state, slot) => slots[state[slot]].face;
  const topSlots = slots.map((s, i) => ({ ...s, i })).filter(s => s.face === 'U');
  const sides = ['F', 'R', 'B', 'L'].map(f =>
    slots.map((s, i) => ({ ...s, i })).filter(s => s.face === f && s.pos[1] === 1));
  const uniform = (state, list) => list.every(s => faceAt(state, s.i) === faceAt(state, list[0].i));

  // What each stage is trying to achieve (PLL goals ignore a final U turn)
  const goals = {
    eo: s => topSlots.every(t => t.kind === 'corner' || faceAt(s, t.i) === 'U'),
    co: s => topSlots.every(t => faceAt(s, t.i) === 'U'),
    cp: s => goals.co(s) && sides.every(side => uniform(s, side.filter(t => t.kind === 'corner'))),
    ep: s => goals.co(s) && sides.every(side => uniform(s, side)),
  };
  const firstTwoLayersIntact = state => slots.every((s, i) => s.pos[1] === 1 && s.kind !== 'center' || faceAt(state, i) === s.face);
  const isSolved = state => slots.every((s, i) => faceAt(state, i) === s.face);

  return { FACES, slots, parseMove, solved, turn, apply, parse, inverse, auf, simplify, faceAt, goals, firstTwoLayersIntact, isSolved };
})();
if (typeof module !== 'undefined') module.exports = Cube;
