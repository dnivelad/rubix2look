/* The algorithms, transcribed from the photo. Brackets are kept: they mark finger-trick groups.
   `added: true` = not in the photo, standard algorithm filled in to complete 2-look OLL.
   Pictures and setups are computed from the algorithms, so changing one here updates everything. */
const STAGES = [
  { id: 'eo', look: 'OLL 1', name: 'Edges', goal: 'Make the yellow cross' },
  { id: 'co', look: 'OLL 2', name: 'Corners', goal: 'Finish the yellow face' },
  { id: 'cp', look: 'PLL 1', name: 'Swap corners', goal: 'Put the corners in place' },
  { id: 'ep', look: 'PLL 2', name: 'Cycle edges', goal: 'Put the edges in place' },
];

const CASES = [
  { id: 'line', tip: "Hold the line left to right.", stage: 'eo', name: 'Line', added: true, algs: ["F (R U R' U') F'"] },
  { id: 'l', tip: "Hold the L so its arms point right and towards you.", stage: 'eo', name: 'L-shape', added: true, algs: ["f (R U R' U') f'"] },
  { id: 'dot', tip: "No yellow edges on top. Any angle works: it is the Line algorithm, then the L-shape one.", stage: 'eo', name: 'Dot', added: true, algs: ["F (R U R' U') F' f (R U R' U') f'"] },

  { id: 'sune', tip: "One yellow corner on top. Hold it front-left; the front-right corner shows yellow facing you.", stage: 'co', name: 'Sune', algs: ["(R U R') U (R U2 R')"] },
  { id: 'antisune', tip: "One yellow corner on top. Hold it back-left; the front-left corner shows yellow facing you.", stage: 'co', name: 'Anti-Sune', algs: ["(R' U' R) U' (R' U2 R)"] },
  { id: 'car', tip: "No yellow corners on top. Yellow pairs face you and face away.", stage: 'co', name: 'Car', aka: 'H', algs: ["F (R U R' U') (R U R' U') (R U R' U') F'"] },
  { id: 'blinker', tip: "No yellow corners on top and only one yellow pair. Hold that pair on the left.", stage: 'co', name: 'Blinker', aka: 'Pi', algs: ["(R U2) (R2 U') (R2 U') (R2 U2 R)", "[f (R U R' U') f'] [F (R U R' U') F']"], labels: ['Faster', 'Two triggers'] },
  { id: 'headlights', tip: "Two yellow corners on top. Hold them at the back so the yellow pair faces you.", stage: 'co', name: 'Headlights', aka: 'U', algs: ["(R2 D) (R' U2) (R D') (R' U2 R')"] },
  { id: 'chameleon', tip: "Two yellow corners on top. Hold them on the right; the other two yellows face you and face away.", stage: 'co', name: 'Chameleon', aka: 'T', algs: ["(r U R' U') (r' F R F')"] },
  { id: 'bowtie', tip: "Two yellow corners diagonally opposite. Hold them back-right and front-left, with yellow facing you at front-right.", stage: 'co', name: 'Bowtie', aka: 'L', algs: ["F' (r U R' U') (r' F R)"] },

  { id: 'adjacent', tip: "One side has two corners of the same colour. Hold that side on the left.", stage: 'cp', name: 'Adjacent swap', aka: 'T perm', algs: ["(R U R' U' R' F) R2 (U' R' U' R U R' F')"] },
  { id: 'diagonal', tip: "No side has two matching corners. Any angle works.", stage: 'cp', name: 'Diagonal swap', aka: 'Y perm', algs: ["(F R U' R' U' R U R' F') (R U R' U' R' F R F')"] },

  { id: 'ua', tip: "One side is finished. Hold it at the back; the other three edges cycle counter-clockwise.", stage: 'ep', name: '3 edges, 1', aka: 'Ua perm', algs: ["R U' R U R U R U' R' U' R2"] },
  { id: 'ub', tip: "One side is finished. Hold it at the back; the other three edges cycle clockwise.", stage: 'ep', name: '3 edges, 2', aka: 'Ub perm', algs: ["R2 U R U R' U' R' U' R' U R'"] },
  { id: 'h', tip: "No side is finished, and every edge swaps with the one opposite. Any angle works.", stage: 'ep', name: '4 edges, 1', aka: 'H perm', algs: ["M2 U' M2 U2 M2 U' M2"] },
  { id: 'z', tip: "No side is finished, and edges swap with their neighbours. Hold it as pictured. M' turns the middle layer upwards.", stage: 'ep', name: '4 edges, 2', aka: 'Z perm', algs: ["M' U' M2 U' M2 U' M' U2 M2"] },
];
if (typeof module !== 'undefined') module.exports = { STAGES, CASES };
