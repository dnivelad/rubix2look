/* A 3D cube made of plain <div>s and CSS transforms. Each cubie is a fixed slot:
   a turn rotates a layer's divs, then snaps them back and repaints the stickers. */
class Cube3D {
  constructor(host) {
    this.host = host;
    host.classList.add('scene');
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', 'Cube, yellow on top and green in front. Drag to look around.');
    this.body = host.appendChild(document.createElement('div'));
    this.body.className = 'cube3d';
    this.cubies = [];
    this.stickers = [];
    this.state = Cube.solved();
    this.colour = Cube3D.fullColour;
    const facing = { F: '', B: 'rotateY(180deg)', R: 'rotateY(90deg)', L: 'rotateY(-90deg)', U: 'rotateX(90deg)', D: 'rotateX(-90deg)' };
    const byPos = new Map();
    Cube.slots.forEach((slot, i) => {
      const id = slot.pos.join();
      if (!byPos.has(id)) {
        const el = this.body.appendChild(document.createElement('div'));
        el.className = 'cubie';
        const faces = {};
        for (const f in facing) {
          faces[f] = el.appendChild(document.createElement('i'));
          faces[f].style.transform = facing[f] + ' translateZ(.5em)';
        }
        const [x, y, z] = slot.pos;
        const cubie = { el, faces, pos: slot.pos, base: `translate3d(${x}em,${-y}em,${z}em)` };
        el.style.transform = cubie.base;
        byPos.set(id, cubie);
        this.cubies.push(cubie);
      }
      this.stickers[i] = byPos.get(id).faces[slot.face];
    });
    this.resetView();
    this.enableDrag();
    this.paint();
  }

  resetView() { this.rx = -34; this.ry = -32; this.look(); }
  look() { this.body.style.transform = `rotateX(${this.rx}deg) rotateY(${this.ry}deg)`; }

  enableDrag() {
    let last = null;
    this.host.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; this.host.setPointerCapture(e.pointerId); });
    this.host.addEventListener('pointermove', e => {
      if (!last) return;
      this.ry += (e.clientX - last[0]) * .5;
      this.rx = Math.max(-90, Math.min(90, this.rx - (e.clientY - last[1]) * .5));
      last = [e.clientX, e.clientY];
      this.look();
    });
    for (const type of ['pointerup', 'pointercancel']) this.host.addEventListener(type, () => { last = null; });
    this.host.addEventListener('dblclick', () => this.resetView());
  }

  paint() { this.stickers.forEach((el, slot) => { el.dataset.c = this.colour(this.state[slot]); }); }

  set(state, colour = this.colour) {
    this.finish();
    this.state = state;
    this.colour = colour;
    this.paint();
  }

  // End any running turn immediately
  finish() { if (this.running) this.running(); }

  turn(token, ms = 260) {
    this.finish();
    const { axis, layers, quarters } = Cube.parseMove(token);
    const index = 'xyz'.indexOf(axis);
    const moving = this.cubies.filter(c => layers.includes(c.pos[index]));
    const rotate = { x: 'rotateX', y: 'rotateY', z: 'rotateZ' }[axis];
    const target = quarters * 90 * (axis === 'y' ? 1 : -1); // CSS y points down, which flips x and z turns
    const duration = ms * (Math.abs(quarters) === 2 ? 1.4 : 1);
    return new Promise(resolve => {
      let frame, start;
      this.running = () => {
        cancelAnimationFrame(frame);
        this.running = null;
        for (const c of moving) c.el.style.transform = c.base;
        this.state = Cube.turn(this.state, token);
        this.paint();
        resolve();
      };
      const step = now => {
        start ??= now;
        const t = Math.min(1, (now - start) / duration);
        if (t === 1) return this.running();
        const eased = t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
        for (const c of moving) c.el.style.transform = `${rotate}(${target * eased}deg) ${c.base}`;
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
  }
}

// Colour functions: sticker id -> face letter, or 'x' for "ignore this sticker"
Cube3D.fullColour = id => Cube.slots[id].face;
Cube3D.stageColour = stage => id => {
  const s = Cube.slots[id];
  if (s.pos[1] !== 1 || s.kind === 'center') return s.face;
  const matters = {
    eo: s.face === 'U' && s.kind === 'edge',
    co: s.face === 'U',
    cp: s.face === 'U' || s.kind === 'corner',
    ep: true,
  }[stage];
  return matters ? s.face : 'x';
};

/* Top-down picture of the last layer as an SVG string */
function diagram(state, stage, arrowsToo = true) {
  const colour = Cube3D.stageColour(stage);
  const oll = stage === 'eo' || stage === 'co';
  const size = 20, mid = v => 40 + v * size;
  let svg = '', arrows = '';
  Cube.slots.forEach((s, i) => {
    if (s.pos[1] !== 1) return;
    const c = colour(state[i]), [x, , z] = s.pos;
    if (s.face === 'U') {
      svg += `<rect class="c-${c}" x="${mid(x) - 9.2}" y="${mid(z) - 9.2}" width="18.4" height="18.4" rx="3"/>`;
      const home = Cube.slots[state[i]];
      if (arrowsToo && !oll && state[i] !== i && s.kind === (stage === 'cp' ? 'corner' : 'edge')) arrows += arrow(mid(x), mid(z), mid(home.pos[0]), mid(home.pos[2]));
    } else if (oll ? c === 'U' : c !== 'x') {
      const w = s.n[0] ? 4 : 15, h = s.n[0] ? 15 : 4;
      svg += `<rect class="c-${c}" x="${mid(x) + s.n[0] * 14 - w / 2}" y="${mid(z) + s.n[2] * 14 - h / 2}" width="${w}" height="${h}" rx="1.5"/>`;
    }
  });
  return `<svg class="diagram" viewBox="0 0 80 80" aria-hidden="true">${svg}${arrows}</svg>`;
}

function arrow(x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const at = (along, across) => `${(x1 + ux * along - uy * across).toFixed(1)} ${(y1 + uy * along + ux * across).toFixed(1)}`;
  return `<path class="arrow" d="M${at(5, 0)}L${at(len - 6, 0)}"/><path class="arrow-head" d="M${at(len - 2, 0)}L${at(len - 8, 3.4)}L${at(len - 8, -3.4)}Z"/>`;
}
