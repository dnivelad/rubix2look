const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const stageOf = c => STAGES.find(s => s.id === c.stage);
const seconds = ms => (ms / 1000).toFixed(2);

/* ---------- Saved progress ---------- */
const STORE = 'rubix2look.v1';
const blankSave = () => ({ cases: {}, variant: {}, stages: STAGES.map(s => s.id), speed: 1, pictures: false, bestSolve: null });
let save = blankSave();
try { save = { ...save, ...JSON.parse(localStorage.getItem(STORE)) }; } catch { /* start fresh */ }
const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(save)); } catch { /* private mode */ } };
const record = id => (save.cases[id] ??= { level: 0, times: [], reps: 0, best: null });

function practised(c, success, ms) {
  const r = record(c.id);
  r.level = Math.max(0, Math.min(5, r.level + (success ? 1 : -1)));
  if (ms) {
    r.reps++;
    r.best = r.best ? Math.min(r.best, ms) : ms;
    r.times = [...r.times, ms].slice(-20);
  }
  persist();
}

/* ---------- Case geometry, all derived from the algorithm ---------- */
const caseCache = {};
function info(c, v = save.variant[c.id] || 0) {
  return (caseCache[c.id + v] ??= (() => {
    const moves = Cube.parse(c.algs[v]);
    // PLL algorithms can leave the top layer a turn away from solved; find that last turn
    let last = [];
    if (c.stage === 'cp' || c.stage === 'ep') {
      const cornersHome = s => Cube.slots.every((t, i) => t.pos[1] !== 1 || t.kind !== 'corner' || s[i] === i);
      for (let k = 0; k < 4; k++) if (cornersHome(Cube.apply(Cube.solved(), [...moves, ...Cube.auf(k)]))) last = Cube.auf(k);
    }
    const setup = Cube.inverse([...moves, ...last]);
    return { alg: c.algs[v], moves, last, setup, start: Cube.apply(Cube.solved(), setup) };
  })());
}

/* Split an algorithm into bracket groups; "R U R' U'" style triggers get highlighted */
const groupsOf = alg => (alg.match(/\([^)]*\)|[A-Za-z]['2]?/g) || []).reduce((out, part) => {
  if (part[0] === '(') out.push({ moves: Cube.parse(part), bracket: true });
  else if (out.length && !out[out.length - 1].bracket) out[out.length - 1].moves.push(part);
  else out.push({ moves: [part] });
  return out;
}, []);

function algHTML(alg, { big = false, tag = 'span', text = m => m } = {}) {
  let i = 0;
  return groupsOf(alg).map(g => {
    const trigger = /^[Rr] U R' U'$/.test(g.moves.join(' '));
    const inner = g.moves.map((m, n) => {
      const open = g.bracket && !big && n === 0 ? '(' : '', close = g.bracket && !big && n === g.moves.length - 1 ? ')' : '';
      return `<${tag} class="move">${open}${text(m, i++)}${close}</${tag}>`;
    }).join(' ');
    return `<span class="group${trigger ? ' trigger' : ''}">${inner}</span>`;
  }).join(' ');
}
const markMoves = (el, now) => el.querySelectorAll('.move').forEach((m, i) => {
  m.classList.toggle('done', i < now);
  m.classList.toggle('now', i === now);
});

/* ---------- Learn ---------- */
function renderLearn() {
  $('case-list').innerHTML = STAGES.map(s => `
    <div class="stage-title"><h2>${s.look}: ${s.name}</h2><p>${s.goal}</p></div>
    <div class="cases">${CASES.filter(c => c.stage === s.id).map(c => {
      const k = info(c), level = save.cases[c.id]?.level || 0;
      return `<button class="case" data-case="${c.id}">${diagram(k.start, c.stage)}<span>
        <b>${c.name}</b> <small>${[c.aka, c.added && 'not in your photo'].filter(Boolean).join(' · ')}</small>
        <span class="alg">${algHTML(k.alg)}</span>
        <span class="level" role="img" aria-label="Level ${level} of 5">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= level ? 'on' : ''}"></i>`).join('')}</span>
      </span></button>`;
    }).join('')}</div>`).join('');
}
$('case-list').onclick = e => {
  const button = e.target.closest('[data-case]');
  if (button) player.open(CASES.find(c => c.id === button.dataset.case));
};
$('reset').onclick = () => {
  if (!confirm('Erase all levels, times and settings?')) return;
  save = blankSave();
  persist();
  renderLearn();
};

const player = (() => {
  const cube = new Cube3D($('player-cube')), dialog = $('player');
  const icons = { play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M8 6v12M16 6v12"/></svg>' };
  let c, k, moves, at, playing = false, run = 0;

  const show = () => {
    markMoves($('player-alg'), at);
    $('player-prev').disabled = $('player-start').disabled = at === 0;
    $('player-next').disabled = at === moves.length;
    $('player-play').innerHTML = icons[playing ? 'pause' : 'play'];
    $('player-play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    $('player-speed').textContent = save.speed + '×';
  };
  const stop = () => { playing = false; run++; };
  const jump = i => { stop(); at = i; cube.set(Cube.apply(k.start, moves.slice(0, at))); show(); };
  const forward = () => { const done = cube.turn(moves[at++], 380 / save.speed); show(); return done; };

  async function play() {
    if (playing) { stop(); return show(); }
    if (at === moves.length) jump(0);
    playing = true;
    const mine = ++run;
    show();
    while (at < moves.length) {
      await forward();
      await wait(110 / save.speed);
      if (mine !== run) return;
    }
    playing = false;
    show();
  }

  function load() {
    k = info(c);
    moves = [...k.moves, ...k.last];
    $('player-picture').innerHTML = diagram(k.start, c.stage);
    $('player-alg').innerHTML = algHTML(k.alg, { big: true, tag: 'button' })
      + (k.last.length ? `<span class="group"><button class="move">${k.last[0]}</button></span>` : '');
    $('player-note').textContent = k.last.length ? `The last ${k.last[0]} only lines the top layer up.` : '';
    $('player-note').hidden = !k.last.length;
    $('player-variants').hidden = c.algs.length < 2;
    $('player-variants').innerHTML = c.algs.map((_, v) => `<button data-v="${v}" aria-pressed="${v === (save.variant[c.id] || 0)}">${c.labels?.[v]}</button>`).join('');
    cube.set(k.start, Cube3D.stageColour(c.stage));
    jump(0);
  }

  $('player-alg').onclick = e => {
    const b = e.target.closest('.move');
    if (b) jump([...$('player-alg').querySelectorAll('.move')].indexOf(b) + 1);
  };
  $('player-variants').onclick = e => {
    if (!e.target.dataset.v) return;
    save.variant[c.id] = +e.target.dataset.v;
    persist();
    load();
  };
  const next = () => { if (at < moves.length) { stop(); forward(); } };
  const prev = () => {
    if (!at) return;
    stop();
    cube.finish();
    cube.turn(Cube.inverse([moves[--at]])[0], 200);
    show();
  };
  $('player-play').onclick = play;
  $('player-next').onclick = next;
  $('player-prev').onclick = prev;
  $('player-start').onclick = () => jump(0);
  $('player-speed').onclick = () => { save.speed = { 0.5: 1, 1: 2, 2: 0.5 }[save.speed] || 1; persist(); show(); };
  $('player-close').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog && e.clientY < dialog.getBoundingClientRect().top) dialog.close(); };
  dialog.onclose = () => { stop(); renderLearn(); };
  dialog.onkeydown = e => {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') prev();
  };

  return {
    open(which) {
      c = which;
      const r = save.cases[c.id], recent = r?.times.slice(-5) || [];
      $('player-stage').textContent = stageOf(c).look + ': ' + stageOf(c).name;
      $('player-name').textContent = c.name + (c.aka ? ` (${c.aka})` : '');
      $('player-tip').textContent = c.tip;
      $('player-stats').textContent = recent.length
        ? `Drill: best ${seconds(r.best)} s, last ${recent.length} average ${seconds(recent.reduce((a, b) => a + b) / recent.length)} s, ${r.reps} timed`
        : 'No drill times yet.';
      cube.resetView();
      load();
      dialog.showModal();
      $('player-play').focus();
    },
  };
})();

/* ---------- Choosing what to practise ---------- */
function nextCase(previous) {
  let pool = CASES.filter(c => save.stages.includes(c.stage));
  if (pool.length > 1) pool = pool.filter(c => c !== previous);
  // Low levels come up more often
  const weight = c => (6 - (save.cases[c.id]?.level || 0)) ** 1.5;
  let r = Math.random() * pool.reduce((sum, c) => sum + weight(c), 0);
  return pool.find(c => (r -= weight(c)) < 0) || pool[0];
}
function renderChips(view) {
  view.querySelector('.chips').innerHTML = STAGES.map(s =>
    `<button data-stage="${s.id}" aria-pressed="${save.stages.includes(s.id)}">${s.look}</button>`).join('');
}
for (const [id, restart] of [['recall', () => recall.next()], ['drill', () => drill.next()]]) {
  $(id).querySelector('.chips').onclick = e => {
    const s = e.target.dataset.stage;
    if (!s) return;
    const on = save.stages.includes(s);
    if (on && save.stages.length === 1) return; // keep at least one
    save.stages = on ? save.stages.filter(x => x !== s) : [...save.stages, s];
    persist();
    renderChips($(id));
    restart();
  };
}

/* ---------- Recall: tap the algorithm from memory ---------- */
const recall = (() => {
  const cube = new Cube3D($('recall-cube'));
  let c, k, at, missed, slipped;
  $('keypad').innerHTML = ['', "'", '2'].flatMap(suffix => [...'RrUFfMD'].map(f => `<button data-move="${f + suffix}">${f + suffix}</button>`)).join('');

  function show() {
    $('recall-alg').innerHTML = algHTML(k.alg, { big: true, text: (m, i) => i < at ? m : '·' });
    $('recall-alg').querySelectorAll('.move').forEach((m, i) => {
      m.classList.toggle('missed', missed.has(i) && i < at);
      m.classList.toggle('blank', i >= at);
      m.classList.toggle('now', i === at);
    });
    const done = at === k.moves.length;
    $('recall-hint').disabled = done;
    $('recall-next').textContent = done ? 'Next' : 'Skip';
    $('recall-next').classList.toggle('primary', done);
    $('keypad').querySelectorAll('button').forEach(b => { b.disabled = done; });
  }
  const say = (text, cls = '') => { $('recall-status').textContent = text; $('recall-status').className = cls; };

  function advance() {
    cube.turn(k.moves[at++], 200);
    slipped = false;
    show();
    if (at < k.moves.length) return say('');
    if (k.last.length) cube.turn(k.last[0], 200);
    practised(c, !missed.size);
    if (missed.size) say(`Done, with ${missed.size} to work on`, 'bad');
    else { say('Clean!', 'good'); confetti(40); }
  }

  $('keypad').onclick = e => {
    const move = e.target.dataset.move;
    if (!move || at === k.moves.length) return;
    if (move === k.moves[at]) return advance();
    missed.add(at);
    say(slipped ? `It is ${k.moves[at]}` : `Not ${move}. Try again`, 'bad');
    slipped = true;
    shake($('recall-alg'));
  };
  $('recall-hint').onclick = () => { missed.add(at); advance(); };

  function next() {
    c = nextCase(c);
    k = info(c);
    at = 0;
    missed = new Set();
    slipped = false;
    cube.resetView();
    cube.set(k.start, Cube3D.stageColour(c.stage));
    $('recall-name').textContent = c.name + (c.aka ? ` (${c.aka})` : '');
    say(`${stageOf(c).look}, ${k.moves.length} moves`);
    show();
  }
  $('recall-next').onclick = next;
  return { next, enter() { renderChips($('recall')); if (!c || !save.stages.includes(c.stage) || k !== info(c)) next(); } };
})();

function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth; // restart the animation
  el.classList.add('shake');
}

/* ---------- Drill: timed, on a real cube ---------- */
const drill = (() => {
  const cube = new Cube3D($('drill-cube')), pad = $('pad');
  let c, k, mode = 'idle', started, elapsed, peeked;

  const setMode = m => {
    mode = m;
    pad.classList.toggle('armed', m === 'armed');
    pad.classList.toggle('running', m === 'running');
    $('pad-help').textContent = { idle: 'Hold, then let go to start', armed: 'Let go to start', running: 'Tap to stop', done: 'How did it go?' }[m];
    if (m === 'done') $('drill-actions').innerHTML = '<button data-do="bad">Struggled</button><button data-do="good" class="primary">Nailed it</button>';
    if (m === 'idle') $('drill-actions').innerHTML = '<button data-do="peek">Show algorithm</button><button data-do="skip">Skip</button>';
    $('drill-actions').querySelectorAll('button').forEach(b => { b.disabled = m === 'running' || m === 'armed'; });
  };
  const answer = () => { $('drill-answer').innerHTML = `<b>${c.name}</b><div class="alg">${algHTML(k.alg)}</div>`; };
  const tick = () => {
    if (mode !== 'running') return;
    $('clock').textContent = seconds(performance.now() - started);
    requestAnimationFrame(tick);
  };

  function press() {
    if (mode === 'idle') setMode('armed');
    else if (mode === 'running') {
      elapsed = performance.now() - started;
      $('clock').textContent = seconds(elapsed);
      setMode('done');
      answer();
    }
  }
  function release() {
    if (mode !== 'armed') return;
    started = performance.now();
    setMode('running');
    tick();
  }
  const cancel = () => { if (mode === 'armed') setMode('idle'); };

  pad.addEventListener('pointerdown', e => { if (e.button === 0) { pad.setPointerCapture(e.pointerId); press(); } });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', cancel);
  pad.addEventListener('contextmenu', e => e.preventDefault());
  // Space works anywhere on the page, unless another control has focus
  const isTimerKey = e => e.code === 'Space' && !$('drill').hidden && (e.target === pad || !e.target.closest('button, a'));
  addEventListener('keydown', e => { if (isTimerKey(e)) { e.preventDefault(); if (!e.repeat) press(); } });
  addEventListener('keyup', e => { if (isTimerKey(e)) { e.preventDefault(); release(); } });
  addEventListener('blur', cancel);

  $('drill-actions').onclick = e => {
    const what = e.target.dataset.do;
    if (what === 'peek') { peeked = true; answer(); e.target.disabled = true; }
    if (what === 'skip') next();
    if (what === 'good' || what === 'bad') {
      if (peeked && what === 'good') { // a peeked rep keeps its time but does not raise the level
        const level = record(c.id).level;
        practised(c, true, elapsed);
        record(c.id).level = level;
        persist();
      } else practised(c, what === 'good', elapsed);
      next();
      pad.focus({ preventScroll: true });
    }
  };

  function next() {
    c = nextCase(c);
    k = info(c);
    peeked = false;
    const setup = Cube.simplify([...k.setup, ...Cube.auf(Math.floor(Math.random() * 4))]);
    const state = Cube.apply(Cube.solved(), setup);
    $('drill-setup').innerHTML = setup.map(m => `<span>${m}</span>`).join('');
    cube.resetView();
    cube.set(state, Cube3D.fullColour);
    $('drill-picture').innerHTML = diagram(state, c.stage, false);
    $('drill-answer').innerHTML = '';
    $('clock').textContent = '0.00';
    setMode('idle');
  }
  return {
    next,
    enter() { renderChips($('drill')); if (!c || !save.stages.includes(c.stage) || k !== info(c)) next(); },
    leave() { if (mode === 'running' || mode === 'armed') { $('clock').textContent = '0.00'; setMode('idle'); } },
  };
})();

/* ---------- Solve: recognise all four steps on a random last layer ---------- */
const solve = (() => {
  const cube = new Cube3D($('solve-cube'));
  let step, thinking, since, mistakes, busy, run = 0;
  const say = (text, cls = '') => { $('solve-status').textContent = text; $('solve-status').className = cls; };

  // The turn of the top layer that makes this case's algorithm work, or null
  function fit(c) {
    for (let k = 0; k < 4; k++) {
      const moves = [...Cube.auf(k), ...info(c).moves];
      if (Cube.goals[c.stage](Cube.apply(cube.state, moves))) return Cube.auf(k);
    }
    return null;
  }

  function show() {
    $('steps').innerHTML = STAGES.map((s, i) =>
      `<li class="${i < step ? 'done' : ''}" ${i === step ? 'aria-current="step"' : ''}>${s.look}<br>${s.name}</li>`).join('');
    $('solve-pictures').setAttribute('aria-pressed', save.pictures);
    $('solve-pictures').textContent = save.pictures ? 'Hide pictures' : 'Show pictures';
    const s = STAGES[step];
    $('solve-title').textContent = s ? `Which case is it?` : 'Solved!';
    $('choices').innerHTML = s ? CASES.filter(c => c.stage === s.id).map(c =>
      `<button data-case="${c.id}">${save.pictures ? diagram(info(c).start, c.stage) : ''}${c.name}</button>`).join('') : '';
    $('solve-new').classList.toggle('primary', !s);
  }

  // Move past steps that are already done, then ask or finish
  function ask() {
    const from = step;
    while (step < 4 && Cube.goals[STAGES[step].id](cube.state)) step++;
    show();
    if (step === 4) return finish();
    $('solve-picture').innerHTML = diagram(cube.state, 'ep', false);
    say(step > from ? `Lucky skip! ${STAGES[step].goal}` : STAGES[step].goal);
    since = performance.now();
    busy = false;
  }

  async function finish() {
    const mine = run;
    busy = true;
    for (let k = 1; k < 4; k++) if (Cube.isSolved(Cube.apply(cube.state, Cube.auf(k)))) await cube.turn(Cube.auf(k)[0], 200);
    if (mine !== run) return;
    const clean = !mistakes, best = clean && thinking > 0 && (!save.bestSolve || thinking < save.bestSolve);
    if (best) { save.bestSolve = thinking; persist(); }
    say(`${seconds(thinking)} s spent recognising, ${mistakes || 'no'} mistake${mistakes === 1 ? '' : 's'}.`
      + (best ? ' New best!' : save.bestSolve ? ` Best clean: ${seconds(save.bestSolve)} s.` : ''), clean ? 'good' : '');
    $('solve-alg').innerHTML = '';
    confetti(140);
  }

  $('choices').onclick = async e => {
    const button = e.target.closest('[data-case]');
    if (!button || busy) return;
    const c = CASES.find(x => x.id === button.dataset.case), turn = fit(c);
    if (!turn) {
      mistakes++;
      button.classList.add('wrong');
      button.disabled = true;
      shake(button);
      return say(`Not ${c.name}. Look again`, 'bad');
    }
    busy = true;
    thinking += performance.now() - since;
    $('solve-picture').innerHTML = '';
    const mine = run;
    $('choices').querySelectorAll('button').forEach(b => { b.disabled = true; });
    button.classList.add('primary');
    $('solve-title').textContent = c.name;
    say(turn.length ? `Turn ${turn[0]} first, then:` : 'Already lined up:', 'good');
    const k = info(c);
    $('solve-alg').innerHTML = algHTML(k.alg, { big: true });
    for (const m of turn) { await cube.turn(m, 240); await wait(150); if (mine !== run) return; }
    for (let i = 0; i < k.moves.length; i++) {
      markMoves($('solve-alg'), i);
      await cube.turn(k.moves[i], 190);
      if (mine !== run) return;
    }
    await wait(250);
    if (mine !== run) return;
    $('solve-alg').innerHTML = '';
    step++;
    ask();
  };
  $('solve-pictures').onclick = () => {
    save.pictures = !save.pictures;
    persist();
    if (!busy) show(); else $('solve-pictures').textContent = save.pictures ? 'Hide pictures' : 'Show pictures';
  };

  function next() {
    run++;
    let state = Cube.solved();
    // A dozen random algorithms mix the last layer and leave the rest alone
    do for (let i = 0; i < 12; i++) state = Cube.apply(state, [...info(pickOne(CASES)).moves, ...Cube.auf(Math.floor(Math.random() * 4))]);
    while (Cube.goals.ep(state));
    step = 0; thinking = 0; mistakes = 0;
    $('solve-alg').innerHTML = '';
    cube.resetView();
    cube.set(state, Cube3D.fullColour);
    ask();
  }
  $('solve-new').onclick = next;
  let left = 0;
  return {
    enter() { if (step === undefined) next(); else if (!busy) since = since < left ? since + performance.now() - left : performance.now(); }, // do not count time away
    leave() { left = performance.now(); },
  };
})();

/* ---------- Confetti in sticker colours ---------- */
function confetti(count) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = $('confetti'), g = canvas.getContext('2d'), scale = Math.min(devicePixelRatio, 2);
  const w = canvas.width = innerWidth * scale, h = canvas.height = innerHeight * scale;
  const colours = ['#ffd60a', '#ffffff', '#12a150', '#1767e0', '#ff7a00', '#d6202a'];
  const bits = Array.from({ length: count }, () => ({
    x: w / 2, y: h * .35, vx: (Math.random() - .5) * w * .03, vy: -Math.random() * h * .02 - h * .004,
    a: Math.random() * 6, va: (Math.random() - .5) * .3, s: (6 + Math.random() * 7) * scale, c: pickOne(colours),
  }));
  const id = confetti.id = (confetti.id || 0) + 1, start = performance.now();
  (function frame(now) {
    if (id !== confetti.id) return;
    g.clearRect(0, 0, w, h);
    if (!count || now - start > 2600) return;
    for (const b of bits) {
      b.x += b.vx; b.y += b.vy; b.vy += h * .0006; b.vx *= .985; b.a += b.va;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c;
      g.fillRect(-b.s / 2, -b.s / 2, b.s, b.s); g.restore();
    }
    requestAnimationFrame(frame);
  })(start);
}

/* ---------- Tabs ---------- */
const views = { learn: { enter: renderLearn }, recall, drill, solve };
let current;
function route() {
  const wanted = location.hash.slice(2), id = views[wanted] ? wanted : 'learn'; // "#/drill"
  if (id === current) return;
  views[current]?.leave?.();
  current = id;
  confetti(0);
  if ($('player').open) $('player').close();
  for (const v in views) $(v).hidden = v !== id;
  document.querySelectorAll('#tabs a').forEach(a => a.hash === '#/' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  views[id].enter();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
