// Run with: node test/verify.js   (no dependencies)
const assert = require('assert');
const C = require('../js/cube.js');
const { CASES } = require('../js/algs.js');

// engine sanity
for (const m of ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'r', 'f'])
  assert(C.isSolved(C.apply(C.solved(), [m, m, m, m])), m + ' x4');
const order = moves => { let s = C.solved(), n = 0; do { s = C.apply(s, moves); n++; } while (!C.isSolved(s)); return n; };
assert.equal(order(C.parse("R U R' U'")), 6);
assert.equal(order(C.parse("R U")), 105);

// Yellow stickers per case as drawn in the photo. Top rows are back to front, left to right;
// then the yellow side stickers as <side><column or row>.
// (The photo leaves out Sune's back-left bar, B0; three twisted corners must show three yellows.)
const photo = {
  sune: ['.Y. YYY YY.', 'B0 R0 F2'], antisune: ['YY. YYY .Y.', 'B2 R2 F0'],
  car: ['.Y. YYY .Y.', 'B0 B2 F0 F2'], blinker: ['.Y. YYY .Y.', 'L0 L2 B2 F2'],
  headlights: ['YYY YYY .Y.', 'F0 F2'], chameleon: ['.YY YYY .YY', 'B0 F0'], bowtie: ['.YY YYY YY.', 'L0 F2'],
};
function picture(s) {
  const at = (x, z) => C.faceAt(s, C.slots.findIndex(t => t.face === 'U' && t.pos[0] === x && t.pos[2] === z)) === 'U' ? 'Y' : '.';
  const top = [-1, 0, 1].map(z => [-1, 0, 1].map(x => at(x, z)).join('')).join(' ');
  const side = C.slots.map((t, i) => ({ ...t, i })).filter(t => t.pos[1] === 1 && t.face !== 'U' && C.faceAt(s, t.i) === 'U')
    .map(t => t.face + ((t.face === 'F' || t.face === 'B' ? t.pos[0] : t.pos[2]) + 1)).sort().join(' ');
  return [top, side];
}

let failed = 0;
for (const c of CASES) c.algs.forEach((alg, v) => {
  const start = C.apply(C.solved(), C.inverse(C.parse(alg)));
  const problems = [];
  if (!C.firstTwoLayersIntact(start)) problems.push('breaks the first two layers');
  if (C.goals[c.stage](start)) problems.push('does nothing for its stage');
  const [top, side] = picture(start);
  if (photo[c.id] && (top !== photo[c.id][0] || side !== photo[c.id][1].split(' ').sort().join(' '))) problems.push('does not match the photo');
  // no other case in the stage may solve this position
  for (const o of CASES.filter(o => o.stage === c.stage && o !== c)) for (const a of o.algs) for (let k = 0; k < 4; k++)
    if (C.goals[c.stage](C.apply(start, [...C.auf(k), ...C.parse(a)]))) problems.push('also solved by ' + o.id);
  if (problems.length) failed++;
  console.log((problems.length ? 'FAIL ' : 'ok   ') + c.id + (v ? ' #' + (v + 1) : '') + '  ' + ('eo co'.includes(c.stage) ? top + '  [' + side + ']' : '') + ' ' + problems.join('; '));
  if (process.argv.includes('-v') && 'cp ep'.includes(c.stage)) C.slots.forEach((t, i) => {
    if (t.face === 'U' && start[i] !== i) console.log('       piece at', t.pos.join(), 'belongs at', C.slots[start[i]].pos.join());
  });
});
if (failed) { console.log(failed + ' failed'); process.exit(1); }
console.log('All algorithms verified.');
