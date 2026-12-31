(function (R) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const panel = $('panel');
  const KEY = 'rubik-trainer-v1';
  const store = { flow: 'basics', step: {}, known: {}, times: [], speed: 4, solveFlow: 'lbl', timerMode: 'virtual' };
  try { Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* bộ nhớ bị chặn: vẫn chạy bình thường */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* như trên */ } };

  // ---------- Trạng thái khối và hàng đợi nước xoay ----------
  let state = R.solved(), mask = null;
  let player = null;   // {tokens, i, pending, start, byHand, covered, onDone}
  let undoStack = [];
  let quiz = null;     // {goal, case, t0}
  let playing = false, mode = 'learn', epoch = 0;
  const queue = [];
  let busy = false, swapping = false, shown = false, playId = 0;

  const view = (() => {
    try {
      const v = R.createView($('cube'), { busy: () => busy || playing, layersFor, onDrag, onHome: () => $('home').click() });
      $('loading').remove();
      return v;
    } catch (e) {
      $('loading').textContent = 'Trình duyệt này không bật được WebGL nên chưa vẽ được khối 3D.';
      return { turn: async () => {}, swap: async () => {}, paint() {}, setAngle() {}, stop() {}, setIntent() {}, lookDown() {}, showHands() {}, setHands() {}, reset() {}, flip() { return false; }, dragging: () => false };
    }
  })();

  const duration = () => 620 - store.speed * 52;
  const expected = () => (player && player.i < player.tokens.length ? R.move(player.tokens[player.i]) : null);
  const mod4 = (n) => ((n % 4) + 4) % 4;
  /** Số phần tư còn phải xoay cho nước hiện tại (đã tính nửa đầu của nước 180°). */
  const remaining = () => { const m = expected(); return m && (player.pending ? player.pending : turnsAt(player.i)); };
  /** Nước 180° xoay chiều nào cũng được: khi hiện tay thì theo chiều thuận tay. */
  const turnsAt = (i) => (handsOn() ? planOf(player)[i].turns : R.move(player.tokens[i]).turns);
  const planOf = (p) => (p.plan = p.plan || R.fingerPlan(p.tokens));

  // ---------- Tay và ngón (chỉ trong Lộ trình) ----------
  const handsOn = () => store.hands && mode === 'learn';
  let grip = R.HOME_GRIP; // thế cầm khi xoay tự do
  function showStep(plan, i, done) {
    view.setHands(plan[i].grip, plan[i], done);
    $('finger').textContent = `${plan[i].token}: ${R.fingerText(plan, i)}`;
  }
  function syncHands() {
    if (!handsOn()) return;
    if (!quiz && player && !player.covered) {
      const plan = planOf(player);
      if (player.i < plan.length) showStep(plan, player.i, player.pending ? player.pending : 0);
      else { view.setHands(plan.length ? plan[plan.length - 1].after : R.HOME_GRIP, null); $('finger').textContent = 'Xong'; }
    } else { view.setHands(grip, null); $('finger').textContent = player && player.covered ? 'Hiện công thức để xem ngón' : ''; }
  }
  /** Khi nước cần làm là xoay đôi hoặc xoay khối, kéo một lớp trong đó là đủ. */
  function layersFor(axis, layers) {
    const m = !quiz && expected();
    return m && m.axis === axis && layers.every((l) => m.layers.includes(l)) ? m.layers : layers;
  }
  function run(job) { queue.push(job); if (!busy) pump(); }
  async function pump() {
    busy = true;
    while (queue.length) await queue.shift()();
    busy = false;
    refreshIntent(); if (player) syncHands();
  }
  async function turn(axis, layers, turns, from, dur) {
    const e = epoch;
    await view.turn(axis, layers, from, (-turns * Math.PI) / 2, dur);
    if (e !== epoch) return false; // khối đã bị thay giữa chừng
    state = R.apply(state, R.tokenOf(axis, layers, turns));
    view.paint(state, mask); refreshIntent();
    return true;
  }
  /** Cho thấy công thức đang nhắm vào viên nào, đích ở đâu. withPath: vẽ thêm đường đi (chỉ khi khối đứng yên). */
  function refreshIntent(withPath = !playing) {
    const it = !quiz && mode !== 'timer' && player && player.intent, text = $('goal');
    text.hidden = !it; view.lookDown(!!it && it.top);
    if (!it) { view.setIntent(null); return; }
    const i = player.i, done = i === player.tokens.length, g = R.segmentAt(it, i);
    text.textContent = done ? g.done : g.text; text.classList.toggle('done', done);
    if (swapping) { view.setIntent(null); return; } // khối cũ đang trượt ra
    const half = player.pending && R.isRotation(player.tokens[i]), to = done || half ? [] : R.intentTargets(it, g, i), slots = [], paths = [];
    to.forEach((unit, k) => {
      const ids = g.units[k], from = ids.map((id) => state.indexOf(id));
      if (unit.every((p, n) => p === from[n])) return;
      slots.push(...unit.filter((p) => !g.ids.includes(state[p]))); // viên đổi chỗ cho nhau: đích đã có khung sẵn
      // Cặp F2L gồm hai viên: góc (3 ô) và cạnh (2 ô)
      if (withPath) for (const n of ids.length === 5 ? [0, 3] : [0]) if (ids.length !== 5 || unit[n] !== from[n]) paths.push([from[n], unit[n]]);
    });
    view.setIntent({ ids: g.ids, slots, paths, bright: it.bright, done });
  }
  function setState(s, m) {
    epoch++; queue.length = 0; playing = false;
    view.stop();
    const jump = shown && s.some((v, i) => v !== state[i]);
    state = s; mask = m || null; undoStack = []; shown = true; grip = R.HOME_GRIP; syncHands();
    if (!jump) { view.paint(state, mask); return; }
    // Thế khối nhảy sang chỗ khác: cho thấy rõ đây là một khối mới.
    const e = epoch;
    swapping = true;
    run(async () => { await view.swap(s, mask); if (e === epoch) { swapping = false; refreshIntent(); } });
  }
  const idle = async () => { while (busy) await new Promise((ok) => setTimeout(ok, 20)); };
  let toastTimer;
  function toast(msg, ms = 2200) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }

  /** Mọi nước xoay của người dùng đi qua đây. angle: góc lớp đang bị kéo tới. */
  function userMove(axis, layers, turns, angle = 0) {
    if (playing) return;
    run(async () => {
      const m = quiz ? null : expected();
      const snap = Math.abs(angle) ? 120 : 170;
      if (!mod4(turns)) return view.turn(axis, layers, angle, 0, 120);
      if (mode === 'timer' && !timerAllows()) { toast('Bấm Xáo khối để bắt đầu lượt mới'); return view.turn(axis, layers, angle, 0, 120); }
      if (m) {
        const left = remaining(), same = m.axis === axis && m.layers.join() === [...layers].sort((a, b) => a - b).join();
        const half = Math.abs(m.turns) === 2 && !player.pending && same && mod4(turns) % 2 === 1;
        if (!half && !(same && mod4(turns) === mod4(left))) {
          if (!angle) await view.turn(axis, layers, 0, -Math.sign(turns) * 0.35, 90);
          await view.turn(axis, layers, angle || -Math.sign(turns) * 0.35, 0, 140);
          toast(player.covered ? 'Chưa đúng, thử lại' : `Nước cần làm: ${player.tokens[player.i]}${same ? ' (sai chiều)' : ''}`);
          return;
        }
        if (!(await turn(axis, layers, turns, angle, snap))) return;
        if (half) { player.pending = mod4(turns) === 1 ? 1 : -1; syncHands(); return; }
        player.byHand++;
        advance();
        return;
      }
      const token = R.tokenOf(axis, layers, turns);
      let step = null;
      if (handsOn() && !(player && player.covered)) {
        const plan = R.fingerPlan([token], grip);
        step = plan[0]; showStep(plan, 0);
        if (Math.abs(turns) === 2 && !angle) turns = step.turns;
      }
      if (!(await turn(axis, layers, turns, angle, snap))) return;
      if (step) { grip = step.after; view.setHands(grip, null); }
      undoStack.push(token);
      afterFree(token);
    });
  }
  function onDrag(axis, layers, turns, angle) {
    if (busy || playing) { view.paint(state, mask); return; }
    // Góc kéo có dấu ngược với số phần tư; nước 180° giữ nguyên hướng kéo.
    userMove(axis, layers, turns, angle || 1e-6);
  }
  function afterFree(token) {
    if (quiz && quiz.goal(state)) {
      const sec = ((performance.now() - quiz.t0) / 1000).toFixed(1).replace('.', ',');
      if (quiz.case) { store.known[quiz.case.id] = 1; save(); }
      const again = quiz.again; quiz = null;
      toast(`Xong trong ${sec} giây, ${R.countMoves(undoStack)} nước`, 4000);
      player = null; quizAgain = again; render(); renderPlayer();
    }
    if (mode === 'timer') timerMove(token);
    if (mode === 'solve' && !player) renderPlayer();
  }

  // ---------- Trình phát công thức ----------
  function load(tokens, start, m, opt = {}) {
    quiz = null; quizAgain = null;
    setState(start, m);
    player = { tokens, i: 0, pending: 0, start, byHand: 0, ...opt, intent: opt.track ? R.trackPiece(start, tokens, opt.track) : opt.key ? R.intent(start, tokens, opt.key) : null };
    renderPlayer(); refreshIntent();
  }
  function advance() {
    player.i++; player.pending = 0; syncHands(); refreshIntent();
    renderPlayer();
    if (player.i === player.tokens.length) {
      playing = false;
      const p = player;
      renderPlayer();
      if (p.onDone) p.onDone(p.byHand === p.tokens.length);
    }
  }
  function stepForward() {
    if ((busy && !swapping) || !expected()) return Promise.resolve();
    return new Promise((ok) => run(async () => {
      const m = expected();
      if (m && (await turn(m.axis, m.layers, remaining(), 0, duration() * (Math.abs(remaining()) === 2 ? 1.35 : 1)))) advance();
      ok();
    }));
  }
  function stepBack() {
    if (busy || !player) return;
    playing = false;
    run(async () => {
      if (player.pending) { // đang dở nửa đầu của nước 180°
        const m = expected(), q = player.pending; player.pending = 0;
        await turn(m.axis, m.layers, -q, 0, 160); syncHands();
      } else if (player.i > 0) {
        const m = R.move(player.tokens[player.i - 1]), q = turnsAt(player.i - 1);
        if (handsOn() && !player.covered) showStep(planOf(player), player.i - 1, q);
        if (await turn(m.axis, m.layers, -q, 0, 200)) { player.i--; player.byHand = Math.min(player.byHand, player.i); syncHands(); refreshIntent(); }
      }
      renderPlayer();
    });
  }
  async function play() {
    if (playing) { playing = false; renderPlayer(); refreshIntent(); return; }
    if (!player || (busy && !swapping)) return;
    if (player.i === player.tokens.length) restart();
    const id = ++playId, fresh = swapping;
    playing = true; renderPlayer();
    const p = player, alive = () => playing && player === p && id === playId;
    await idle();
    if (fresh) await new Promise((ok) => setTimeout(ok, 250)); // kịp nhìn thế ban đầu
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    while (alive() && expected()) {
      // Đầu mỗi chặng dừng lại cho thấy viên nào sắp đi đâu, rồi mới xoay
      if (p.intent && p.intent.segments.some((g) => g.from === p.i)) {
        refreshIntent(true); await wait(1200 - store.speed * 90);
        if (!alive()) break;
        refreshIntent(false);
      }
      await stepForward();
      await new Promise((ok) => setTimeout(ok, duration() * (endsChunk(p, p.i) ? 0.8 : 0.25)));
    }
    if (player === p && id === playId) { playing = false; renderPlayer(); refreshIntent(); }
  }
  function restart() {
    if (!player) return;
    setState(player.start, mask);
    player.i = 0; player.pending = 0; player.byHand = 0;
    renderPlayer(); refreshIntent();
  }
  const chunksOf = (tokens, g) => R.chunks(tokens, g.from, g.to);
  /** Công thức dạng chữ, mỗi cụm đã học được khoanh lại. */
  const algHtml = (tokens) => R.chunks(tokens).map((h) => { const s = esc(tokens.slice(h.from, h.to).join(' ')); return h.name ? `<span class="ch" title="${h.name}">${s}</span>` : s; }).join(' ');
  /** Nước thứ i có kết thúc một cụm không: xem mẫu sẽ ngắt nhịp ở đó. */
  const endsChunk = (p, i) => (p.intent ? p.intent.phases : [{ from: 0, to: p.tokens.length }]).some((g) => i > g.from && i <= g.to && chunksOf(p.tokens, g).some((h) => h.name ? i === h.to || i === h.from : false));
  function renderPlayer() {
    const has = !!player && !quiz && mode !== 'timer';
    $('player').hidden = !has; $('pad').hidden = has || real();
    syncHands();
    $('undo').hidden = has || mode === 'timer';
    if (!has) return;
    const list = $('tokens');
    list.classList.toggle('covered', !!player.covered); list.classList.toggle('repeat', !!player.intent && player.intent.repeat);
    const cell = (t, i) => `<button type="button" data-i="${i}" class="${i < player.i ? 'done' : i === player.i ? 'now' : ''}" ${i === player.i ? 'aria-current="step"' : ''}>${player.covered && i >= player.i ? '?' : t}</button>`;
    // Mỗi cụm là một việc: nhãn cho biết các nước đó để làm gì
    const parts = player.intent ? player.intent.phases : [{ from: 0, to: player.tokens.length, label: '' }];
    list.innerHTML = parts.map((g) => `<li class="${player.i >= g.to ? 'past' : player.i >= g.from ? 'on' : ''}">${g.label ? `<small>${g.label}</small>` : ''}<div>${chunksOf(player.tokens, g).map((h) => { const cells = player.tokens.slice(h.from, h.to).map((t, k) => cell(t, h.from + k)).join(''); return h.name && !player.covered ? `<span class="chunk ${player.i >= h.from && player.i < h.to ? 'on' : ''}"><span>${cells}</span><em>${h.name}</em></span>` : cells; }).join('')}</div></li>`).join('');
    const now = list.querySelector('.now');
    if (now) { const a = now.getBoundingClientRect(), b = list.getBoundingClientRect(); list.scrollLeft += a.left - b.left - b.width / 2 + 20; list.scrollTop += a.top - b.top - 44; }
    $('play').textContent = playing ? 'Dừng' : player.i && player.i < player.tokens.length ? 'Chạy tiếp' : 'Xem mẫu';
    $('prev').disabled = playing || (!player.i && !player.pending); $('next').disabled = playing || player.i === player.tokens.length;
  }
  const caption = (a, b = '') => { $('caption').firstElementChild.textContent = a; $('caption').lastElementChild.textContent = b; };

  // ---------- Lộ trình ----------
  let current = null, hideAlg = false, closed = false, quizAgain = null;
  const flow = () => R.FLOWS.find((f) => f.id === store.flow) || R.FLOWS[0];
  const openStep = () => { const f = flow(), id = store.step[f.id]; return id === '' ? null : f.steps.find((s) => s.id === id) || f.steps[0]; };
  const maskOf = (st, c) => { const m = (c && c.mask) || st.mask; return m ? new Set(m) : null; };
  function openCase(st, c) {
    current = c;
    caption(c.name, c.note || (st.title !== c.name ? st.title : ''));
    load(R.parse(c.alg), R.caseState(c), maskOf(st, c), {
      covered: hideAlg, key: st.id, track: c.track,
      onDone(byHand) {
        if (byHand) { store.known[c.id] = 1; save(); render(); }
        const i = st.cases.indexOf(c), next = st.cases[i + 1];
        toast(byHand ? (next ? `Đúng rồi. Tiếp theo: ${next.name}` : 'Đúng rồi, hết bước này') : 'Giờ thử tự xoay lại xem', 3000);
      },
    });
    markCase();
  }
  function markCase() { panel.querySelectorAll('.case').forEach((el) => el.classList.toggle('on', !!current && el.dataset.id === current.id)); }
  const pick = (a) => a[(Math.random() * a.length) | 0];
  function startQuiz(st) {
    const goal = R.GOALS[st.goal];
    let s, c = null, hint;
    if (st.drill === 'cross') { do s = R.apply(R.solved(), R.scramble()); while (goal(s)); hint = R.crossOptimal(s); }
    else {
      c = pick(st.cases.length > 1 ? st.cases.filter((k) => k !== current) : st.cases);
      do s = R.apply(R.caseState(c), pick([[], ['U'], ['U2'], ["U'"]])); while (goal(s));
    }
    current = null; player = null; quizAgain = null;
    setState(s, maskOf(st));
    quiz = { goal, case: c, t0: performance.now(), hint, start: s, again: st };
    run(async () => { if (quiz) quiz.t0 = performance.now(); });
    caption('Tự nhận ra và giải', st.title);
    render(); renderPlayer();
  }
  function reveal() {
    const q = quiz, st = q.again;
    let tokens;
    if (q.case) {
      const want = (u, a) => R.GOALS[st.goal](R.apply(q.start, [...u, ...a]));
      const alg = R.parse(q.case.alg), u = [[], ['U'], ['U2'], ["U'"]].find((k) => want(k, alg)) || [];
      tokens = [...u, ...alg];
    } else tokens = q.hint;
    caption(q.case ? q.case.name : 'Lời giải ngắn nhất', `${R.countMoves(tokens)} nước`);
    load(tokens, q.start, mask, { key: st.id });
    quizAgain = st; render();
  }
  function renderLearn() {
    const f = flow(), st = openStep(), max = Math.max(...R.FLOWS.map((x) => x.moves));
    const known = (s) => s.cases.filter((c) => store.known[c.id]).length;
    const n = f.steps.length, at = f.steps.indexOf(st);
    let html = '';
    for (const x of R.FLOWS) {
      const on = x === f && !closed;
      html += `<button type="button" class="fhead" data-flow="${x.id}" aria-expanded="${on}"><b>${x.name}</b><span>${x.moves ? `${x.moves} nước, ${x.time}` : x.time}</span>${x.moves ? `<i style="width:${(x.moves / max) * 100}%"></i>` : ''}</button>`;
      if (on) html += `<div class="fbody"><p class="intro">${f.level}. ${f.intro}</p><div class="steps" style="--n:${n};--rows:${at < 0 ? 'none' : `repeat(${at + 1},auto) minmax(0,1fr)`}">%STEPS%</div></div>`;
    }
    let steps = '';
    for (const s of closed ? [] : f.steps) {
      const k = known(s), open = s === st, full = k === s.cases.length, status = full ? 'Đã thuộc' : `${k}/${s.cases.length} đã thuộc`;
      steps += `<button type="button" class="shead ${full ? 'full' : ''}" data-step="${s.id}" aria-expanded="${open}" aria-label="${s.title}, ${status}" title="${s.title}"><b>${f.steps.indexOf(s) + 1}</b><span class="t">${s.title}</span><span class="k">${status}</span></button>`;
      if (open) {
        steps += `<div class="body" data-body="${s.id}"><h3>${s.title}</h3>${s.text.map((t) => `<p>${esc(t)}</p>`).join('')}<div class="bar">`;
        if (quiz) steps += `<button type="button" data-act="reveal" class="main">Xem lời giải</button><button type="button" data-act="quit">Thôi luyện</button>`;
        else {
          if (s.goal && (s.cases.length > 2 || s.drill)) steps += `<button type="button" data-act="quiz" class="main">${quizAgain ? 'Luyện thế khác' : 'Luyện ngẫu nhiên'}</button>`;
          steps += `<button type="button" data-act="hide" aria-pressed="${hideAlg}">${hideAlg ? 'Hiện công thức' : 'Che công thức'}</button>`;
        }
        steps += '</div>';
        let group = null, cards = '';
        for (const c of s.cases) {
          if (c.group && c.group !== group) { group = c.group; cards += `${cards ? '</div>' : ''}<p class="group">${group} (${s.cases.filter((x) => x.group === group).length})</p><div class="cases">`; }
          else if (!cards) cards = '<div class="cases">';
          const m = maskOf(s, c);
          const pic = R.diagram(c.track ? R.solved() : c.from ? R.apply(R.solved(), c.alg) : R.caseState(c), s.diagram, m);
          cards += `<div class="case" data-id="${c.id}"><button type="button" data-case="${c.id}">${pic}<b>${esc(c.name)}</b><small>${esc(c.note || '')}</small>${c.alg !== c.name ? `<code>${algHtml(R.parse(c.alg))}</code>` : ''}</button><button type="button" class="tick" data-tick="${c.id}" aria-pressed="${!!store.known[c.id]}" aria-label="Đánh dấu đã thuộc ${esc(c.name)}"></button></div>`;
        }
        steps += `<div class="${hideAlg || quiz ? 'hidealg' : ''}">${cards}</div></div></div>`;
      }
    }
    // Vẽ lại cùng một bước thì giữ nguyên chỗ đang cuộn.
    const old = panel.querySelector('.body'), keep = old && st && old.dataset.body === st.id ? old.scrollTop : 0;
    panel.innerHTML = html.replace('%STEPS%', () => steps);
    if (keep) panel.querySelector('.body').scrollTop = keep;
    markCase();
  }
  function enterLearn() {
    const st = openStep() || flow().steps[0];
    openCase(st, st.cases[0]);
    render();
  }

  // ---------- Giải khối ----------
  let solve = null; // {scramble, start, plans, at, states}
  function newSolve(tokens) {
    const start = R.apply(R.solved(), tokens);
    solve = { scramble: tokens, start, base: start, custom: false };
    plan(); 
  }
  function plan() {
    solve.plans = {};
    for (const f of ['lbl', 'cfop2', 'cfop']) solve.plans[f] = R.solve(solve.start, f);
    useFlow(store.solveFlow);
  }
  function useFlow(f) {
    store.solveFlow = f; save();
    let s = solve.start;
    solve.states = solve.plans[f].map((g) => { const a = s; s = R.apply(s, g.moves); return a; });
    goStage(0);
  }
  function goStage(n) {
    const plan = solve.plans[store.solveFlow];
    solve.at = n;
    if (n >= plan.length) {
      player = null; quiz = null;
      setState(plan.length ? R.apply(solve.states[plan.length - 1], plan[plan.length - 1].moves) : solve.start);
      caption('Khối đã giải xong', plan.length ? `${total(plan)} nước` : '');
    } else {
      const g = plan[n];
      caption(g.title, g.why);
      load(g.moves, solve.states[n], null, { key: g.key, onDone() { goStage(n + 1); if (n + 1 < plan.length) toast(`Xong ${g.title}. Tiếp: ${plan[n + 1].title}`); else toast('Khối đã giải xong!', 4000); } });
    }
    render(); renderPlayer();
  }
  const total = (p) => p.reduce((a, g) => a + R.countMoves(g.moves), 0);
  function renderSolve() {
    const plan = solve.plans[store.solveFlow], totals = ['lbl', 'cfop2', 'cfop'].map((f) => total(solve.plans[f])), max = Math.max(1, ...totals);
    panel.innerHTML = `<h2>Cùng một khối, ba cách giải</h2><p>Chọn cách giải rồi xoay theo từng chặng. Xoay sai thì lớp tự bật lại.</p>
      <div class="flows">${['lbl', 'cfop2', 'cfop'].map((f, i) => `<button type="button" data-plan="${f}" aria-pressed="${f === store.solveFlow}"><b>${R.FLOWS.find((x) => x.id === f).name}</b><span>${totals[i]} nước</span><span></span><i style="width:${(totals[i] / max) * 100}%"></i></button>`).join('')}</div>
      <div class="bar"><button type="button" data-act="scramble" class="main">Xáo khối mới</button>${player ? '<button type="button" data-act="free">Tự giải tiếp</button>' : '<button type="button" data-act="guide">Dẫn từ thế này</button>'}</div>
      <form class="field" id="own"><input type="text" id="scr-in" aria-label="Chuỗi xáo" placeholder="Dán chuỗi xáo, ví dụ R U2 F' D" autocomplete="off" spellcheck="false" value="${esc(solve.scramble.join(' '))}"><button>Dùng</button></form>
      <p class="soft small">Xáo khối thật theo chuỗi này khi cầm vàng ở trên, xanh lá ở trước, để giải song song với khối 3D.</p>
      <ol class="stages">${plan.map((g, i) => `<li><button type="button" data-stage="${i}" class="${i < solve.at ? 'past' : ''}" ${i === solve.at && player ? 'aria-current="step"' : ''}><div>${esc(g.title)}<span>${R.countMoves(g.moves)} nước</span></div>${i === solve.at && player ? `<p>${esc(g.why)}</p>` : ''}<code>${algHtml(g.moves)}</code></button></li>`).join('')}</ol>`;
  }
  function enterSolve() { if (!solve) newSolve(R.scramble()); else goStage(Math.min(solve.at, solve.plans[store.solveFlow].length)); }

  // ---------- Bấm giờ ----------
  const T = { phase: 'idle', scramble: null, t0: 0, raf: 0, holdAt: 0 };
  const fmt = (ms) => { if (ms === Infinity) return 'DNF'; const c = Math.floor(ms / 10), m = Math.floor(c / 6000), s = (c % 6000) / 100; return (m ? m + ':' + s.toFixed(2).padStart(5, '0') : s.toFixed(2)).replace('.', ','); };
  const value = (r) => (r.p === 'dnf' ? Infinity : r.t + (r.p === 2 ? 2000 : 0));
  const timerAllows = () => store.timerMode === 'virtual' && (T.phase === 'ready' || T.phase === 'run');
  function average(list, n) {
    if (list.length < n) return null;
    const v = list.slice(0, n).map(value).sort((a, b) => a - b).slice(1, -1);
    return v.reduce((a, b) => a + b, 0) / v.length;
  }
  const clock = (ms) => { $('clock').textContent = fmt(ms); };
  function newRound() {
    cancelAnimationFrame(T.raf);
    T.scramble = R.scramble(); T.phase = 'ready';
    player = null; quiz = null; setState(R.apply(R.solved(), T.scramble));
    clock(0); $('clock').classList.remove('ready');
    caption(store.timerMode === 'virtual' ? 'Xoay là chạy giờ' : 'Xáo khối thật theo chuỗi bên cạnh', store.timerMode === 'virtual' ? 'Ngắm bao lâu cũng được, xoay cả khối không tính giờ' : 'Khối 3D cho thấy thế đúng sau khi xáo');
    render(); renderPlayer();
  }
  function startClock() { T.phase = 'run'; T.t0 = performance.now(); (function tick() { if (T.phase !== 'run') return; clock(performance.now() - T.t0); T.raf = requestAnimationFrame(tick); })(); }
  function stopClock() {
    const t = Math.round(performance.now() - T.t0);
    T.phase = 'done'; clock(t);
    const list = store.times.filter((r) => r.mode === store.timerMode), best = Math.min(Infinity, ...list.map(value));
    store.times.unshift({ t, p: 0, mode: store.timerMode, s: T.scramble.join(' '), at: Date.now() }); save();
    caption(t < best && list.length ? 'Kỷ lục mới' : 'Xong', store.timerMode === 'virtual' ? `${R.countMoves(undoStack)} nước` : '');
    render();
  }
  function timerMove(token) {
    if (T.phase === 'ready' && !R.isRotation(token)) startClock();
    if (T.phase === 'run' && R.isSolved(state)) stopClock();
  }
  const real = () => mode === 'timer' && store.timerMode === 'real';
  function holdStart() {
    if (T.phase === 'run') { stopClock(); T.justStopped = true; return; }
    if (T.holdAt || T.justStopped) return;
    if (T.phase === 'done') { newRound(); T.justStopped = true; return; }
    T.holdAt = performance.now();
    T.holdTimer = setTimeout(() => { $('clock').classList.add('ready'); const h = $('hold'); if (h) { h.classList.add('ready'); h.textContent = 'Thả ra để bắt đầu'; } }, 350);
  }
  function holdEnd() {
    T.justStopped = false; clearTimeout(T.holdTimer);
    if (!T.holdAt) return;
    const ok = performance.now() - T.holdAt >= 350; T.holdAt = 0;
    $('clock').classList.remove('ready');
    const h = $('hold'); if (h) { h.classList.remove('ready'); h.textContent = ok ? 'Chạm để dừng' : 'Giữ lâu hơn một chút'; }
    if (ok) startClock();
  }
  function renderTimer() {
    const list = store.times.filter((r) => r.mode === store.timerMode), v = list.map(value).filter((x) => x < Infinity);
    const cell = (x, n) => `<div><b>${x === null || x === undefined ? '–' : fmt(x)}</b>${n}</div>`;
    panel.innerHTML = `<h2>Bấm giờ</h2>
      <div class="seg"><button type="button" data-mode="virtual" aria-pressed="${store.timerMode === 'virtual'}">Khối 3D</button><button type="button" data-mode="real" aria-pressed="${store.timerMode === 'real'}">Khối thật</button></div>
      <p class="scr">${T.scramble.join(' ')}</p>
      ${store.timerMode === 'real' ? `<button type="button" id="hold">${T.phase === 'done' ? 'Chạm để lấy chuỗi mới' : 'Giữ rồi thả để bắt đầu'}</button><p class="soft small">Có thể dùng phím cách thay cho nút. Cầm vàng ở trên, xanh lá ở trước khi xáo.</p>` : ''}
      <div class="bar"><button type="button" data-act="round" class="main">Xáo khối</button></div>
      <div class="nums">${cell(v.length ? Math.min(...v) : null, 'Nhanh nhất')}${cell(average(list, 5), 'TB 5 lượt')}${cell(average(list, 12), 'TB 12 lượt')}${cell(list.length ? value(list[0]) : null, 'Lượt cuối')}</div>
      <p class="soft small">Trung bình bỏ lượt nhanh nhất và chậm nhất, như luật thi đấu.</p>
      ${list.length ? `<ol class="times">${list.slice(0, 100).map((r) => `<li><b title="${esc(r.s)}">${r.p === 'dnf' ? 'DNF' : fmt(value(r)) + (r.p === 2 ? ' (+2)' : '')}</b><button type="button" data-p2="${r.at}" aria-pressed="${r.p === 2}">+2</button><button type="button" data-dnf="${r.at}" aria-pressed="${r.p === 'dnf'}">DNF</button><button type="button" data-del="${r.at}">Xoá</button></li>`).join('')}</ol>` : '<p>Chưa có lượt nào. Lượt đầu tiên sẽ là mốc để so sánh.</p>'}`;
  }

  // ---------- Điều hướng và sự kiện ----------
  function render() { ({ learn: renderLearn, solve: renderSolve, timer: renderTimer })[mode](); }
  function go() {
    const want = location.hash.slice(1);
    mode = ['learn', 'solve', 'timer'].includes(want) ? want : 'learn';
    cancelAnimationFrame(T.raf); T.phase = 'idle'; T.holdAt = 0; quiz = null; player = null; playing = false; quizAgain = null;
    document.querySelectorAll('nav a').forEach((a) => (a.dataset.view === mode ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $('clock').hidden = mode !== 'timer';
    $('handbar').hidden = mode !== 'learn';
    panel.scrollTop = 0; panel.classList.toggle('learn', mode === 'learn');
    ({ learn: enterLearn, solve: enterSolve, timer: newRound })[mode]();
    applyHands();
  }
  addEventListener('hashchange', go);

  /** Đóng/mở menu: tiêu đề trượt tới chỗ mới, phần cũ khép lại, phần mới mở ra. */
  function animateMenu(change) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !panel.animate) return change();
    panel.querySelectorAll('[inert]').forEach((x) => x.remove());
    const heads = () => [...panel.querySelectorAll('.fhead,.shead')], key = (h) => h.dataset.flow || 's' + h.dataset.step;
    const was = new Map(heads().map((h) => [key(h), h.getBoundingClientRect().top]));
    const oldF = panel.querySelector('.fbody'), oldB = panel.querySelector('.body'), flowWas = oldF && store.flow, r = panel.getBoundingClientRect();
    const boxes = new Map([oldF, oldB].filter(Boolean).map((x) => [x, x.getBoundingClientRect()])), scroll = oldB ? oldB.scrollTop : 0;
    change();
    const newF = panel.querySelector('.fbody'), sameFlow = newF && flowWas === store.flow, opt = { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)' };
    for (const h of heads()) { const dy = was.has(key(h)) && was.get(key(h)) - h.getBoundingClientRect().top; if (dy) h.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], opt); }
    const fresh = sameFlow ? panel.querySelector('.body') : newF, ghost = sameFlow ? oldB : oldF;
    if (fresh) fresh.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { clipPath: 'inset(0)', opacity: 1 }], opt);
    if (!ghost) return;
    const b = boxes.get(ghost);
    ghost.inert = true;
    Object.assign(ghost.style, { position: 'absolute', zIndex: 0, margin: 0, left: b.left - r.left + 'px', top: b.top - r.top + 'px', width: b.width + 'px', height: b.height + 'px', flex: 'none' });
    panel.append(ghost); if (oldB) oldB.scrollTop = scroll;
    const drop = () => ghost.remove();
    ghost.animate([{ clipPath: 'inset(0)', opacity: 1 }, { clipPath: 'inset(0 0 100% 0)', opacity: 0 }], opt).onfinish = drop;
    setTimeout(drop, 400);
  }
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('.fhead,.shead')) animateMenu(() => onPanel(b)); else onPanel(b);
  });
  function onPanel(b) {
    const d = b.dataset, st = mode === 'learn' && openStep();
    if (d.flow) {
      const same = !closed && d.flow === store.flow;
      closed = same; quiz = null;
      if (same) render(); else { store.flow = d.flow; save(); enterLearn(); }
      panel.querySelector(`[data-flow="${d.flow}"]`).focus({ preventScroll: true });
    }
    else if (d.step !== undefined) {
      const same = st && st.id === d.step;
      store.step[store.flow] = same ? '' : d.step; save(); quiz = null;
      if (same) render(); else enterLearn();
      const el = panel.querySelector(`[data-step="${d.step}"]`); if (el) el.focus({ preventScroll: true });
    }
    else if (d.case) { const was = quiz; quiz = null; if (was) render(); openCase(st, st.cases.find((c) => c.id === d.case)); }
    else if (d.tick) { if (store.known[d.tick]) delete store.known[d.tick]; else store.known[d.tick] = 1; save(); b.setAttribute('aria-pressed', !!store.known[d.tick]); }
    else if (d.plan) useFlow(d.plan);
    else if (d.stage) goStage(+d.stage);
    else if (d.mode) { store.timerMode = d.mode; save(); newRound(); }
    else if (d.p2 || d.dnf || d.del) {
      const at = +(d.p2 || d.dnf || d.del), r = store.times.find((x) => x.at === at);
      if (d.del) store.times = store.times.filter((x) => x !== r); else { const p = d.p2 ? 2 : 'dnf'; r.p = r.p === p ? 0 : p; }
      save(); render();
    }
    else if (d.act === 'quiz') startQuiz(st);
    else if (d.act === 'reveal') reveal();
    else if (d.act === 'quit') { quiz = null; enterLearn(); }
    else if (d.act === 'hide') { hideAlg = !hideAlg; if (player) { player.covered = hideAlg; renderPlayer(); refreshIntent(); } render(); }
    else if (d.act === 'scramble') newSolve(R.scramble());
    else if (d.act === 'free') { queue.length = 0; playing = false; player = null; undoStack = []; refreshIntent(); caption('Tự giải', 'Bí thì bấm Dẫn từ thế này'); render(); renderPlayer(); }
    else if (d.act === 'guide') { if (busy) return; solve.start = state; plan(); }
    else if (d.act === 'round') newRound();
  }
  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    try { const t = R.parse($('scr-in').value); t.forEach(R.move); newSolve(t); toast('Đã xáo theo chuỗi này'); }
    catch (err) { toast(err.message, 3500); }
  });
  panel.addEventListener('pointerdown', (e) => { if (e.target.id === 'hold') { e.preventDefault(); holdStart(); } });
  addEventListener('pointerup', () => real() && holdEnd());
  addEventListener('pointercancel', () => real() && holdEnd());

  $('tokens').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && +b.dataset.i === player.i) stepForward(); });
  $('play').onclick = play; $('next').onclick = stepForward; $('prev').onclick = stepBack; $('restart').onclick = restart;
  $('undo').onclick = () => { if (busy) return; const t = undoStack.pop(); if (!t) return toast('Chưa có nước nào để lùi'); const m = R.move(t); run(() => turn(m.axis, m.layers, -m.turns, 0, 150)); };
  $('home').onclick = () => { view.reset(); $('flip').setAttribute('aria-pressed', false); };
  $('flip').onclick = () => $('flip').setAttribute('aria-pressed', view.flip());
  const applyHands = () => { view.showHands(!!handsOn()); $('finger').textContent = ''; syncHands(); refreshIntent(); };
  $('hands').checked = !!store.hands;
  $('hands').onchange = (e) => { store.hands = e.target.checked; save(); applyHands(); };
  $('speed').value = store.speed;
  $('speed').oninput = (e) => { store.speed = +e.target.value; save(); };
  const PAD = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'x', 'y'];
  $('pad').innerHTML = [...PAD, ...PAD.map((t) => t + "'")].map((t) => `<button type="button" data-t="${t}">${t}</button>`).join('');
  const press = (t) => { const m = R.move(t); userMove(m.axis, quiz ? m.layers : layersFor(m.axis, m.layers), m.turns); };
  $('pad').onclick = (e) => { const t = e.target.dataset.t; if (t) press(t); };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,select,textarea')) return;
    if (real()) {
      if (T.phase === 'run' && !e.repeat) { e.preventDefault(); holdStart(); return; }
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) holdStart(); }
      return;
    }
    // Dùng e.code để bộ gõ tiếng Việt không làm sai phím.
    const k = /^Key([RLUDFBMESXYZ])$/.exec(e.code);
    if (k && !e.repeat) { const f = 'XYZ'.includes(k[1]) ? k[1].toLowerCase() : k[1]; press(f + (e.shiftKey ? "'" : '')); }
    else if (player && e.code === 'ArrowRight') { e.preventDefault(); if (!playing) stepForward(); }
    else if (player && e.code === 'ArrowLeft') { e.preventDefault(); stepBack(); }
    else if (e.code === 'Backspace' && !$('undo').hidden) $('undo').click();
  });
  addEventListener('keyup', (e) => { if (real()) { if (e.code === 'Space') e.preventDefault(); holdEnd(); } });

  R.app = { get state() { return state; }, get player() { return player; }, get busy() { return busy; }, view };
  go();
})((globalThis.Rubik = globalThis.Rubik || {}));
