(function (R) {
  'use strict';
  const { tr, trName } = R;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const panel = $('panel');
  const KEY = 'rubik-trainer-v1';
  const store = { flow: 'basics', step: {}, known: {}, times: [], speed: 4, solveFlow: 'lbl', timerMode: 'virtual', level: {} };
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
      $('loading').dataset.tr = 'Trình duyệt này không bật được WebGL nên chưa vẽ được khối 3D.';
      return { turn: async () => {}, swap: async () => {}, paint() {}, setAngle() {}, stop() {}, setIntent() {}, lookDown() {}, showHands() {}, setHands() {}, reset() {}, flip() { return false; }, dragging: () => false };
    }
  })();

  const decimal = () => (1.5).toLocaleString(R.lang())[1];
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
      else { view.setHands(plan.length ? plan[plan.length - 1].after : R.HOME_GRIP, null); $('finger').textContent = tr('Xong'); }
    } else { view.setHands(grip, null); $('finger').textContent = player && player.covered ? tr('Hiện công thức để xem ngón') : ''; }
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
    if (painting()) { run(() => view.turn(axis, layers, angle || -Math.sign(turns) * 0.2, 0, 120)); toast(tr('Tô xong đã rồi mới xoay')); return; }
    run(async () => {
      const m = quiz ? null : expected();
      const snap = Math.abs(angle) ? 120 : 170;
      if (!mod4(turns)) return view.turn(axis, layers, angle, 0, 120);
      if (mode === 'timer' && !timerAllows()) { toast(tr('Bấm Xáo khối để bắt đầu lượt mới')); return view.turn(axis, layers, angle, 0, 120); }
      if (m) {
        const left = remaining(), same = m.axis === axis && m.layers.join() === [...layers].sort((a, b) => a - b).join();
        const half = Math.abs(m.turns) === 2 && !player.pending && same && mod4(turns) % 2 === 1;
        if (!half && !(same && mod4(turns) === mod4(left))) {
          if (!angle) await view.turn(axis, layers, 0, -Math.sign(turns) * 0.35, 90);
          await view.turn(axis, layers, angle || -Math.sign(turns) * 0.35, 0, 140);
          toast(player.covered ? tr('Chưa đúng, thử lại') : tr('Nước cần làm: {m}', { m: player.tokens[player.i] }) + (same ? tr(' (sai chiều)') : ''));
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
      const sec = ((performance.now() - quiz.t0) / 1000).toFixed(1).replace('.', decimal());
      if (quiz.case) { store.known[quiz.case.id] = 1; save(); }
      const again = quiz.again; quiz = null;
      toast(tr('Xong trong {s} giây, {n} nước', { s: sec, n: R.countMoves(undoStack) }), 4000);
      player = null; quizAgain = again; render(); renderPlayer();
    }
    if (mode === 'timer') timerMove(token);
    if (mode === 'solve' && !player) renderPlayer();
  }

  // ---------- Trình phát công thức ----------
  function load(tokens, start, m, opt = {}) {
    quiz = null; quizAgain = null;
    setState(start, m);
    player = { tokens, i: 0, pending: 0, start, byHand: 0, ...opt, intent: opt.track ? R.trackPiece(start, tokens, opt.track) : opt.key ? R.intent(start, tokens, opt.key, opt.back) : null };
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
  const chunksOf = (tokens, g) => R.chunks(tokens, g.from, g.to, (player || {}).only);
  /** Công thức dạng chữ, mỗi cụm đã học được khoanh lại. */
  const algHtml = (tokens, only) => R.chunks(tokens, 0, tokens.length, only).map((h) => { const s = esc(tokens.slice(h.from, h.to).join(' ')); return h.name ? `<span class="ch" title="${esc(trName(h.name))}">${s}</span>` : s; }).join(' ');
  /** Công thức trên thẻ ca: cụm đã học viết bằng tên, rê chuột thấy từng nước. */
  const spellHtml = (tokens, only) => R.spell(tokens, only).map((h) => (h.chunk ? `<span class="ch" title="${esc(h.moves)}">${esc(h.text)}${h.times > 1 ? ` ×${h.times}` : ''}</span>` : esc(h.text))).join(' ');
  /** Nước thứ i có kết thúc một cụm không: xem mẫu sẽ ngắt nhịp ở đó. */
  const endsChunk = (p, i) => (p.intent ? p.intent.phases : [{ from: 0, to: p.tokens.length }]).some((g) => i > g.from && i <= g.to && chunksOf(p.tokens, g).some((h) => h.name ? i === h.to || i === h.from : false));
  function renderPlayer() {
    const has = !!player && !quiz && mode !== 'timer';
    $('player').hidden = !has; $('pad').hidden = has || real();
    syncHands();
    $('undo').hidden = has || mode === 'timer';
    if (painting()) { $('pad').hidden = true; $('undo').hidden = true; }
    if (!has) return;
    renderWords();
    const list = $('tokens');
    list.classList.toggle('covered', !!player.covered); list.classList.toggle('repeat', !!player.intent && player.intent.repeat);
    const cell = (t, i) => `<button type="button" data-i="${i}" class="${i < player.i ? 'done' : i === player.i ? 'now' : ''}" ${i === player.i ? 'aria-current="step"' : ''}>${player.covered && i >= player.i ? '?' : t}</button>`;
    // Mỗi cụm là một việc: nhãn cho biết các nước đó để làm gì
    const parts = player.intent ? player.intent.phases : [{ from: 0, to: player.tokens.length, label: '' }];
    list.innerHTML = parts.map((g) => `<li class="${player.i >= g.to ? 'past' : player.i >= g.from ? 'on' : ''}">${g.label ? `<small>${g.label}</small>` : ''}<div>${chunksOf(player.tokens, g).map((h) => { const cells = player.tokens.slice(h.from, h.to).map((t, k) => cell(t, h.from + k)).join(''); return h.name && !player.covered ? `<span class="chunk ${player.i >= h.from && player.i < h.to ? 'on' : ''}"><span>${cells}</span><em>${esc(R.chunkLabel(h))}</em></span>` : cells; }).join('')}</div></li>`).join('');
    const now = list.querySelector('.now');
    if (now) { const a = now.getBoundingClientRect(), b = list.getBoundingClientRect(); list.scrollLeft += a.left - b.left - b.width / 2 + 20; list.scrollTop += a.top - b.top - 44; }
    $('play').textContent = playing ? tr('Dừng') : player.i && player.i < player.tokens.length ? tr('Chạy tiếp') : tr('Xem mẫu');
    $('prev').disabled = playing || (!player.i && !player.pending); $('next').disabled = playing || player.i === player.tokens.length;
  }
  /** Người mới chưa quen chữ cái: nước sắp làm được nói thêm bằng lời. */
  function renderWords() {
    const beginner = mode === 'solve' ? store.solveFlow === 'lbl' : ['basics', 'lbl'].includes(store.flow) || (openStep() || {}).id === 'wide', t = player && !player.covered && player.tokens[player.i], el = $('say');
    el.hidden = !beginner || handsOn();
    el.innerHTML = t ? `<b>${esc(t)}</b> ${esc(R.moveWords(t))}` : '&nbsp;';
  }
  const moves = (n) => tr('{n} nước', { n }), stageTitle = (g) => tr(g.title, { n: g.n });
  const caption = (a, b = '') => { $('caption').firstElementChild.textContent = a; $('caption').lastElementChild.textContent = b; };

  // ---------- Lộ trình ----------
  let current = null, hideAlg = false, closed = false, quizAgain = null;
  /** Mục ở menu đang mở, và flow sẽ mở khi bấm vào một mục: CFOP và Roux nhớ mức đang học. */
  const tabOf = (f) => R.TABS.find((t) => t.flows.includes(f.id)), lastOf = (t) => R.FLOWS.find((f) => f.id === (t.flows.includes(store.flow) ? store.flow : t.flows.includes(store.level[t.flows[0]]) ? store.level[t.flows[0]] : t.flows[0]));
  const noteOf = (c) => (c.note ? tr(c.note) : c.same ? tr('Giống {c}', { c: c.same }) : '');
  const flow = () => R.FLOWS.find((f) => f.id === store.flow) || R.FLOWS[0];
  /** Điện thoại: tiêu đề là hàng tab nên luôn có một mục mở, bấm lại không đóng. */
  const phone = matchMedia('(max-width:680px)'), tabs = () => phone.matches;
  phone.addEventListener('change', () => { if (mode === 'learn') { if (tabs()) closed = false; panel.classList.remove('up'); panel.scrollTop = 0; render(); } });
  const openStep = () => { const f = flow(), id = store.step[f.id]; return id === '' && !tabs() ? null : f.steps.find((s) => s.id === id) || f.steps[0]; };
  const isTrigger = (c) => R.TRIGGERS.includes(c);
  /** Cụm được khoanh ở bước này: chỉ cụm đã học. Xem một cụm cha thì mở nó ra cho thấy cụm con. */
  const onlyFor = (st, c) => { const s = R.learned(flow().id, st.id); if (isTrigger(c)) s.delete(c.name); return s; };
  const maskOf = (st, c) => { if (c && isTrigger(c)) return null; const m = (c && c.mask) || st.mask; return m ? new Set(m) : null; };
  function openCase(st, c) {
    current = c;
    caption(trName(c.name), noteOf(c) || (st.title !== c.name ? tr(st.title) : ''));
    load(R.parse(c.alg), R.caseState(c), maskOf(st, c), {
      covered: hideAlg, key: isTrigger(c) ? '' : c.aim || st.id, track: c.track, only: onlyFor(st, c),
      onDone(byHand) {
        if (byHand) { store.known[c.id] = 1; save(); render(); }
        const list = st.cases, next = list[list.indexOf(c) + 1];
        toast(byHand ? (next ? tr('Đúng rồi. Tiếp theo: {x}', { x: trName(next.name) }) : tr('Đúng rồi, hết bước này')) : tr('Giờ thử tự xoay lại xem'), 3000);
      },
    });
    markCase();
  }
  function markCase() {
    panel.querySelectorAll('.case').forEach((el) => el.classList.toggle('on', !!current && el.dataset.id === current.id));
  }
  const pick = (a) => a[(Math.random() * a.length) | 0];
  function startQuiz(st) {
    const goal = R.GOALS[st.goal];
    let s, c = null, hint;
    if (st.drill) { const D = R.DRILLS[st.drill]; do s = D.start(); while (goal(s)); hint = D.solve(s); }
    else {
      c = pick(st.cases.length > 1 ? st.cases.filter((k) => k !== current) : st.cases);
      do s = R.apply(R.caseState(c), pick([[], ['U'], ['U2'], ["U'"]])); while (goal(s));
    }
    current = null; player = null; quizAgain = null;
    setState(s, maskOf(st));
    quiz = { goal, case: c, t0: performance.now(), hint, start: s, again: st };
    run(async () => { if (quiz) quiz.t0 = performance.now(); });
    caption(tr('Tự nhận ra và giải'), tr(st.title));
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
    caption(q.case ? trName(q.case.name) : st.drill === 'cross' ? tr('Lời giải ngắn nhất') : tr('Một lời giải ngắn'), moves(R.countMoves(tokens)));
    load(tokens, q.start, mask, { key: (q.case && q.case.aim) || st.id, only: R.learned(flow().id, st.id) });
    quizAgain = st; render();
  }
  /** Tên trên hàng tab dài tối đa hai dòng: tên nào dài hơn thì giảm cỡ chữ của riêng tab đó. */
  function fitTabs() {
    const names = mode === 'learn' ? panel.querySelectorAll('.fhead b') : [];
    for (const b of names) b.style.fontSize = '';
    if (tabs()) for (const b of names) for (let s = 12.5; s > 8 && b.offsetHeight > s * 1.2 * 2 + 1;) b.style.fontSize = (s -= 0.5) + 'px';
  }
  /* Điện thoại: cả bảng là một vùng cuộn. Cuộn xuống thì hàng mục và hàng mức trôi đi, hàng bước dính lại trên cùng;
     cuộn lên một chút thì hai hàng kia trượt ra (lớp .up). CSS lo phần dính, ở đây chỉ đo chiều cao và chiều cuộn. */
  let lastY = 0, headH = 0;
  function measureHead() {
    if (mode !== 'learn' || !tabs()) return;
    const h = (s) => { const e = panel.querySelector(s); return e ? e.offsetHeight + 6 : 0; }, lev = 8 + h('.fhead'), step = lev + h('.levels');
    headH = step - 6;
    for (const [k, v] of Object.entries({ lev, step, hide: headH, head: step + h('.shead') })) panel.style.setProperty('--' + k, v + 'px');
  }
  const layoutHead = () => { fitTabs(); measureHead(); };
  function scrollTo(y) { panel.scrollTop = y; lastY = panel.scrollTop; }
  panel.addEventListener('scroll', () => {
    if (mode !== 'learn' || !tabs()) return;
    const y = Math.max(0, Math.min(panel.scrollTop, panel.scrollHeight - panel.clientHeight)); // bỏ phần nảy ở hai đầu của iOS
    if (Math.abs(y - lastY) < 5) return;
    panel.classList.toggle('up', y < lastY); lastY = y;
  }, { passive: true });
  panel.addEventListener('focusin', (e) => { if (e.target.closest('.fhead,.levels')) panel.classList.add('up'); });
  addEventListener('resize', layoutHead);
  document.fonts.ready.then(layoutHead); document.fonts.addEventListener('loadingdone', layoutHead);
  /** Cuối mỗi bước: dấu hiệu đã xong và lối sang bước sau. */
  function fin(f, s) {
    const next = f.steps[f.steps.indexOf(s) + 1];
    return `<div class="fin"><p><b>${tr('Xong bước này khi')}</b>${esc(tr(s.done))}</p>${next ? `<button type="button" data-next="${next.id}">${esc(tr('Bước tiếp: {x}', { x: tr(next.title) }))}</button>` : ''}</div>`;
  }
  function renderLearn() {
    const f = flow(), st = openStep(), max = Math.max(...R.FLOWS.map((x) => x.moves));
    const known = (s) => s.cases.filter((c) => store.known[c.id]).length;
    const n = f.steps.length, at = f.steps.indexOf(st);
    let html = '';
    const level = tabOf(f).levels ? `<div class="levels" role="group" aria-label="${esc(tr(tabOf(f).name))}">${tabOf(f).flows.map((id, i) => `<button type="button" data-flow="${id}" data-level aria-pressed="${id === f.id}">${esc(tr(tabOf(f).levels[i]))}<small>${moves(R.FLOWS.find((x) => x.id === id).moves)}</small></button>`).join('')}</div>` : '';
    for (const t of R.TABS) {
      const x = lastOf(t), on = t === tabOf(f) && !closed;
      html += `<button type="button" class="fhead" data-tab="${t.flows[0]}" aria-expanded="${on}"><b>${esc(tr(t.name || x.name))}</b><span>${x.moves ? `${moves(x.moves)}, ${tr(x.time)}` : tr(x.time)}</span>${x.moves ? `<i style="width:${(x.moves / max) * 100}%"></i>` : ''}</button>`;
      if (on) html += `<div class="fbody"><p class="intro">${esc(tr(f.intro))}</p>${level}<div class="steps" style="--n:${n};--rows:${at < 0 ? 'none' : `repeat(${at + 1},auto) minmax(0,1fr)`}">%STEPS%</div></div>`;
    }
    let steps = '';
    for (const s of closed ? [] : f.steps) {
      const k = known(s), size = s.cases.length, open = s === st, full = k === size, status = full ? tr('Đã thuộc') : tr('{k}/{n} đã thuộc', { k, n: size }), title = esc(tr(s.title));
      steps += `<button type="button" class="shead ${full ? 'full' : ''}" data-step="${s.id}" aria-expanded="${open}" aria-label="${title}, ${status}" title="${title}"><b>${f.steps.indexOf(s) + (f.teach ? 0 : 1)}</b><span class="t">${title}</span><span class="k">${status}</span></button>`;
      if (open) {
        steps += `<div class="body" data-body="${f.id + s.id}"><h3>${title}</h3><p class="meta">${esc(tr(f.name))}: ${f.moves ? `${moves(f.moves)}, ${tr(f.time)}` : tr(f.time)}</p>${s.text.map((t) => `<p>${esc(tr(t))}</p>`).join('')}<div class="bar">`;
        if (quiz) steps += `<button type="button" data-act="reveal" class="main">${tr('Xem lời giải')}</button><button type="button" data-act="quit">${tr('Thôi luyện')}</button>`;
        else {
          if (s.goal && (s.cases.length > 2 || s.drill)) steps += `<button type="button" data-act="quiz" class="main">${quizAgain ? tr('Luyện thế khác') : tr('Luyện ngẫu nhiên')}</button>`;
          steps += `<button type="button" data-act="hide" aria-pressed="${hideAlg}">${hideAlg ? tr('Hiện công thức') : tr('Che công thức')}</button>`;
        }
        steps += '</div>';
        const card = (c) => {
          const m = maskOf(s, c), pic = R.diagram(c.track ? R.solved() : c.from ? R.apply(R.solved(), c.alg) : R.caseState(c), isTrigger(c) ? 'iso' : s.diagram, m, c.look || s.look);
          return `<div class="case" data-id="${c.id}"><button type="button" data-case="${c.id}">${pic}<b>${esc(trName(c.name))}</b><small>${s.fresh && s.fresh.includes(c.name) ? `<i class="new">${tr('Mới')}</i>` : ''}${esc(noteOf(c))}</small>${c.alg !== c.name ? `<code>${(isTrigger(c) ? algHtml : spellHtml)(R.parse(c.brief || c.alg), onlyFor(s, c))}</code>` : ''}</button><button type="button" class="tick" data-tick="${c.id}" aria-pressed="${!!store.known[c.id]}" aria-label="${esc(tr('Đánh dấu đã thuộc {x}', { x: trName(c.name) }))}"></button></div>`;
        };
        let group = null, cards = '';
        for (const c of s.cases) {
          if (c.group && c.group !== group) { group = c.group; cards += `${cards ? '</div>' : ''}<p class="group">${esc(tr(group))} (${s.cases.filter((x) => x.group === group).length})</p><div class="cases">`; }
          else if (!cards) cards = '<div class="cases">';
          cards += card(c);
        }
        steps += `<div class="${hideAlg || quiz ? 'hidealg' : ''}">${cards}</div></div>%FIN%</div>`.replace('%FIN%', () => fin(f, s));
      }
    }
    // Vẽ lại cùng một bước thì giữ nguyên chỗ đang cuộn.
    const old = panel.querySelector('.body'), keep = old && st && old.dataset.body === f.id + st.id, y = tabs() ? panel.scrollTop : old ? old.scrollTop : 0;
    panel.innerHTML = html.replace('%STEPS%', () => steps);
    layoutHead();
    // Sang bước khác khi hàng mục đang ẩn: bài mới bắt đầu ngay dưới hàng bước
    if (tabs()) scrollTo(keep ? y : y >= headH && !panel.classList.contains('up') ? headH : 0);
    else if (keep && !closed) panel.querySelector('.body').scrollTop = y;
    markCase();
  }
  function enterLearn() {
    const st = openStep() || flow().steps[0];
    const list = st.cases; openCase(st, list.includes(current) ? current : list[0]);
    render();
  }

  // ---------- Giải khối ----------
  const SOLVERS = ['lbl', 'cfop2', 'cfop', 'cfopx', 'roux', 'rouxf', 'rouxx'];
  let solve = null; // {scramble, start, plans, at, states}
  function newSolve(tokens) {
    const start = R.apply(R.solved(), tokens);
    solve = { scramble: tokens, start, own: false, edit: false };
    plan();
  }
  function plan() {
    solve.plans = {};
    for (const f of SOLVERS) solve.plans[f] = R.solve(solve.start, f);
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
      caption(tr('Khối đã giải xong'), plan.length ? moves(total(plan)) : '');
    } else {
      const g = plan[n];
      caption(stageTitle(g), tr(g.why));
      load(g.moves, solve.states[n], null, { key: g.key, back: g.back, only: R.learned(store.solveFlow, g.key), onDone() { goStage(n + 1); if (n + 1 < plan.length) toast(tr('Xong {a}. Tiếp: {b}', { a: stageTitle(g), b: stageTitle(plan[n + 1]) })); else toast(tr('Khối đã giải xong'), 4000); } });
    }
    render(); renderPlayer();
  }
  const total = (p) => p.reduce((a, g) => a + R.countMoves(g.moves), 0);
  // ---------- Khối của người dùng ----------
  const painting = () => mode === 'solve' && !!solve && solve.edit;
  const CENTRE = new Set([4, 13, 22, 31, 40, 49]), BLANK = [...'.'.repeat(54)].map((c, i) => (CENTRE.has(i) ? R.colorOf(i) : c));
  let paint = typeof store.own === 'string' && /^[URFDLB.]{54}$/.test(store.own) ? [...store.own].map((c, i) => (CENTRE.has(i) ? R.colorOf(i) : c)) : BLANK.slice();
  let brush = 'U', report = null;
  const SIDE = { U: 'Trên', L: 'Trái', F: 'Trước', R: 'Phải', B: 'Sau', D: 'Đáy' };
  const colorName = (f) => tr(R.COLOR_NAMES[f]);
  /** Khối 3D hiện đúng những ô đã tô, ô chưa tô để xám. */
  const painted = () => paint.map((c) => (c === '.' ? 0 : R.FACES.indexOf(c) * 9 + 4));
  function enterPaint() {
    solve = { ...(solve || {}), own: true, edit: true }; player = null; quiz = null; report = null;
    setState(painted(), CENTRE);
    caption(tr('Khối của bạn'), tr('Khối 3D hiện những ô đã tô'));
    render(); renderPlayer();
  }
  const cellLabel = (i) => `${tr(SIDE[R.colorOf(i)])} ${(i % 9) + 1}: ${paint[i] === '.' ? tr('chưa tô') : colorName(paint[i])}`;
  function paintStatus() {
    const left = paint.filter((c) => c === '.').length;
    if (!report) return `<p>${left ? tr('Còn {n} ô chưa tô.', { n: left }) : tr('Đã tô đủ.')}</p>`;
    const say = (e) => ({
      count: () => tr('Màu {c} đang có {n} ô, đúng ra là 9.', { c: colorName(e.face), n: e.n }),
      piece: () => tr('Viên viền đỏ có bộ màu không tồn tại. Xem lại các ô của viên đó.'),
      twin: () => tr('Hai viên viền đỏ đang giống hệt nhau, nên một viên bị tô nhầm.'),
      twist: () => tr('Có một góc bị vặn tại chỗ, nên xoay thế nào cũng không giải được. Vặn một góc bất kỳ trên khối thật một nấc rồi tô lại góc đó. Vẫn báo lỗi thì vặn thêm một nấc.'),
      flip: () => tr('Có một cạnh bị lắp ngược. Tháo một cạnh ra, lật lại rồi lắp vào.'),
      swap: () => tr('Có hai viên bị lắp đổi chỗ cho nhau. Tháo hai cạnh bất kỳ ra, đổi chỗ rồi lắp vào.'),
    })[e.type]();
    const broken = report.some((e) => ['twist', 'flip', 'swap'].includes(e.type));
    return `<div class="bad">${broken ? `<p><b>${tr('Xem lại màu một lượt trước. Nếu đã tô đúng thì khối bị lắp sai:')}</b></p>` : ''}${[...new Set(report.map(say))].map((x) => `<p>${esc(x)}</p>`).join('')}</div>`;
  }
  function updatePaint() {
    store.own = paint.join(''); save();
    const bad = new Set((report || []).flatMap((e) => e.cells));
    panel.querySelectorAll('[data-cell]').forEach((b) => { const i = +b.dataset.cell; b.dataset.c = paint[i]; b.style.background = paint[i] === '.' ? '' : R.COLORS[paint[i]]; b.setAttribute('aria-label', cellLabel(i)); b.classList.toggle('bad', bad.has(i)); });
    panel.querySelectorAll('[data-brush]').forEach((b) => { const f = b.dataset.brush, n = 9 - paint.filter((c) => c === f).length; b.setAttribute('aria-pressed', f === brush); b.textContent = n; b.setAttribute('aria-label', `${colorName(f)}, ${tr('còn {n} ô', { n })}`); });
    $('own-status').innerHTML = paintStatus();
    run(async () => { if (painting()) { state = painted(); mask = CENTRE; view.paint(state, mask); } });
  }
  function checkPaint() {
    const left = paint.indexOf('.');
    if (left >= 0) { toast(tr('Còn {n} ô chưa tô.', { n: paint.filter((c) => c === '.').length })); panel.querySelector(`[data-cell="${left}"]`).focus(); return; }
    const r = R.readColors(paint);
    if (r.errors) { report = r.errors; updatePaint(); $('own-status').scrollIntoView({ block: 'nearest' }); return; }
    solve = { scramble: [], start: r.state, own: true, edit: false };
    plan(); panel.scrollTop = 0;
  }
  /** Bước mà khối người dùng đang đứng, theo cách giải đang chọn. */
  const here = () => { const g = solve.plans[store.solveFlow].find((x) => x.key !== 'orient'); return g ? stageTitle(g) : ''; };
  const ownTabs = () => `<div class="seg"><button type="button" data-own="0" aria-pressed="${!solve.own}">${tr('Khối xáo sẵn')}</button><button type="button" data-own="1" aria-pressed="${solve.own}">${tr('Khối của bạn')}</button></div>`;
  function renderPaint() {
    const face = (f) => `<div class="face" style="grid-area:${f}">${Array.from({ length: 9 }, (_, k) => { const i = R.FACES.indexOf(f) * 9 + k; return k === 4 ? `<span style="background:${R.COLORS[f]}">${tr(SIDE[f])}</span>` : `<button type="button" data-cell="${i}"></button>`; }).join('')}</div>`;
    panel.innerHTML = `${ownTabs()}<div class="own"><p>${tr('Cầm khối thật với tâm vàng ở trên, xanh lá ở trước, cam bên phải. Chọn màu rồi bấm vào từng ô, bấm lần nữa để xoá.')}</p>
      <div class="brushes" role="group" aria-label="${tr('Màu')}">${[...'UDFBRL'].map((f) => `<button type="button" data-brush="${f}" style="background:${R.COLORS[f]};color:${'UD'.includes(f) ? '#14171f' : '#fff'}"></button>`).join('')}</div>
      <div class="net">${[...'ULFRBD'].map(face).join('')}</div>
      <div id="own-status" role="status"></div>
      <div class="bar"><button type="button" data-act="check" class="main">${tr('Kiểm tra và giải')}</button><button type="button" data-act="wipe">${tr('Tô lại từ đầu')}</button></div>
      <p class="soft small">${tr('Muốn nhìn mặt khác thì nghiêng cả khối, đừng xoay lớp nào. Hàng dưới của mặt trên và hàng trên của mặt đáy là hai hàng sát mặt trước.')}</p></div>`;
    updatePaint();
  }
  function openLesson(g) {
    const l = R.lessonOf(store.solveFlow, g), f = R.FLOWS.find((x) => x.id === l.flow), st = f.steps.find((s) => s.id === l.step), t = tabOf(f);
    store.flow = l.flow; store.step[l.flow] = l.step; if (t.levels) store.level[t.flows[0]] = l.flow; save();
    closed = false; current = st.cases.find((c) => c.id === l.case) || null;
    location.hash = 'learn';
    setTimeout(() => { const el = l.case && panel.querySelector('.case.on'); if (el) el.scrollIntoView({ block: 'center' }); }, 60);
  }
  function renderSolve() {
    if (solve.edit) { renderPaint(); return; }
    const plan = solve.plans[store.solveFlow], totals = SOLVERS.map((f) => total(solve.plans[f])), max = Math.max(1, ...totals);
    const lesson = (g, i) => (i === solve.at && player && R.lessonOf(store.solveFlow, g) ? `<button type="button" class="learnit" data-lesson="${i}">${tr('Xem bài dạy bước này')}</button>` : '');
    panel.innerHTML = `${ownTabs()}<h2 class="here">${solve.own && here() ? esc(tr('Khối của bạn đang ở bước: {x}', { x: here() })) : tr('Cùng một khối, bảy cách giải')}</h2><p>${tr('Chọn cách giải rồi xoay theo từng chặng. Xoay sai thì lớp tự bật lại.')}</p>
      <div class="flows">${SOLVERS.map((f, i) => `<button type="button" data-plan="${f}" aria-pressed="${f === store.solveFlow}"><b>${tr(R.FLOWS.find((x) => x.id === f).name)}</b><span>${moves(totals[i])}</span><span></span><i style="width:${(totals[i] / max) * 100}%"></i></button>`).join('')}</div>
      <div class="bar">${solve.own ? `<button type="button" data-own="1">${tr('Sửa màu')}</button>` : `<button type="button" data-act="scramble" class="main">${tr('Xáo khối mới')}</button>`}${player ? `<button type="button" data-act="free">${tr('Tự giải tiếp')}</button>` : `<button type="button" data-act="guide">${tr('Dẫn từ thế này')}</button>`}</div>
      ${solve.own ? '' : `<form class="field" id="own"><input type="text" id="scr-in" aria-label="${tr('Chuỗi xáo')}" placeholder="${esc(tr('Dán chuỗi xáo, ví dụ {x}', { x: "R U2 F' D" }))}" autocomplete="off" spellcheck="false" value="${esc(solve.scramble.join(' '))}"><button>${tr('Dùng')}</button></form>
      <p class="soft small">${tr('Xáo khối thật theo chuỗi này khi cầm vàng ở trên, xanh lá ở trước, để giải song song với khối 3D.')}</p>`}
      <ol class="stages">${plan.map((g, i) => `<li><button type="button" data-stage="${i}" class="${i < solve.at ? 'past' : ''}" ${i === solve.at && player ? 'aria-current="step"' : ''}><div>${esc(stageTitle(g))}<span>${moves(R.countMoves(g.moves))}</span></div>${i === solve.at && player ? `<p>${esc(tr(g.why))}</p>` : ''}<code>${algHtml(g.moves, R.learned(store.solveFlow, g.key))}</code></button>${lesson(g, i)}</li>`).join('')}</ol>`;
  }
  function enterSolve() { if (solve && solve.edit) enterPaint(); else if (!solve) newSolve(R.scramble()); else goStage(Math.min(solve.at, solve.plans[store.solveFlow].length)); }

  // ---------- Bấm giờ ----------
  const T = { phase: 'idle', scramble: null, t0: 0, raf: 0, holdAt: 0 };
  const fmt = (ms) => { if (ms === Infinity) return 'DNF'; const c = Math.floor(ms / 10), m = Math.floor(c / 6000), s = (c % 6000) / 100; return (m ? m + ':' + s.toFixed(2).padStart(5, '0') : s.toFixed(2)).replace('.', decimal()); };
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
    caption(store.timerMode === 'virtual' ? tr('Xoay là chạy giờ') : tr('Xáo khối thật theo chuỗi bên cạnh'), store.timerMode === 'virtual' ? tr('Ngắm bao lâu cũng được, xoay cả khối không tính giờ') : tr('Khối 3D cho thấy thế đúng sau khi xáo'));
    render(); renderPlayer();
  }
  function startClock() { T.phase = 'run'; T.t0 = performance.now(); (function tick() { if (T.phase !== 'run') return; clock(performance.now() - T.t0); T.raf = requestAnimationFrame(tick); })(); }
  function stopClock() {
    const t = Math.round(performance.now() - T.t0);
    T.phase = 'done'; clock(t);
    const list = store.times.filter((r) => r.mode === store.timerMode), best = Math.min(Infinity, ...list.map(value));
    store.times.unshift({ t, p: 0, mode: store.timerMode, s: T.scramble.join(' '), at: Date.now() }); save();
    caption(t < best && list.length ? tr('Kỷ lục mới') : tr('Xong'), store.timerMode === 'virtual' ? moves(R.countMoves(undoStack)) : '');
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
    T.holdTimer = setTimeout(() => { $('clock').classList.add('ready'); const h = $('hold'); if (h) { h.classList.add('ready'); h.textContent = tr('Thả ra để bắt đầu'); } }, 350);
  }
  function holdEnd() {
    T.justStopped = false; clearTimeout(T.holdTimer);
    if (!T.holdAt) return;
    const ok = performance.now() - T.holdAt >= 350; T.holdAt = 0;
    $('clock').classList.remove('ready');
    const h = $('hold'); if (h) { h.classList.remove('ready'); h.textContent = ok ? tr('Chạm để dừng') : tr('Giữ lâu hơn một chút'); }
    if (ok) startClock();
  }
  function renderTimer() {
    const list = store.times.filter((r) => r.mode === store.timerMode), v = list.map(value).filter((x) => x < Infinity);
    const cell = (x, n) => `<div><b>${x === null || x === undefined ? '–' : fmt(x)}</b>${n}</div>`;
    panel.innerHTML = `<h2>${tr('Bấm giờ')}</h2>
      <div class="seg"><button type="button" data-mode="virtual" aria-pressed="${store.timerMode === 'virtual'}">${tr('Khối 3D')}</button><button type="button" data-mode="real" aria-pressed="${store.timerMode === 'real'}">${tr('Khối thật')}</button></div>
      <p class="scr">${T.scramble.join(' ')}</p>
      ${store.timerMode === 'real' ? `<button type="button" id="hold">${T.phase === 'done' ? tr('Chạm để lấy chuỗi mới') : tr('Giữ rồi thả để bắt đầu')}</button><p class="soft small">${tr('Có thể dùng phím cách thay cho nút. Cầm vàng ở trên, xanh lá ở trước khi xáo.')}</p>` : ''}
      <div class="bar"><button type="button" data-act="round" class="main">${tr('Xáo khối')}</button></div>
      <div class="nums">${cell(v.length ? Math.min(...v) : null, tr('Nhanh nhất'))}${cell(average(list, 5), tr('TB 5 lượt'))}${cell(average(list, 12), tr('TB 12 lượt'))}${cell(list.length ? value(list[0]) : null, tr('Lượt cuối'))}</div>
      <p class="soft small">${tr('Trung bình bỏ lượt nhanh nhất và chậm nhất, như luật thi đấu.')}</p>
      ${list.length ? `<ol class="times">${list.slice(0, 100).map((r) => `<li><b title="${esc(r.s)}">${r.p === 'dnf' ? 'DNF' : fmt(value(r)) + (r.p === 2 ? ' (+2)' : '')}</b><button type="button" data-p2="${r.at}" aria-pressed="${r.p === 2}">+2</button><button type="button" data-dnf="${r.at}" aria-pressed="${r.p === 'dnf'}">DNF</button><button type="button" data-del="${r.at}">${tr('Xoá')}</button></li>`).join('')}</ol>` : `<p>${tr('Chưa có lượt nào. Lượt đầu tiên sẽ là mốc để so sánh.')}</p>`}`;
  }

  // ---------- Điều hướng và sự kiện ----------
  function render() { ({ learn: renderLearn, solve: renderSolve, timer: renderTimer })[mode](); }
  function go() {
    const want = location.hash.slice(1);
    mode = ['learn', 'solve', 'timer'].includes(want) ? want : 'learn';
    cancelAnimationFrame(T.raf); T.phase = 'idle'; T.holdAt = 0; quiz = null; player = null; playing = false; quizAgain = null;
    document.querySelectorAll('nav a').forEach((a) => (a.dataset.view === mode ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    openMenu(false); nameMenu();
    $('clock').hidden = mode !== 'timer';
    $('handbox').hidden = mode !== 'learn';
    panel.scrollTop = 0; lastY = 0; panel.classList.remove('up'); panel.classList.toggle('learn', mode === 'learn');
    ({ learn: enterLearn, solve: enterSolve, timer: newRound })[mode]();
    applyHands();
  }
  addEventListener('hashchange', go);

  /* Điện thoại: ba chế độ nằm trong nút ba gạch; nút ghi luôn tên chế độ đang mở */
  const menuBtn = $('menu');
  function openMenu(on) { menuBtn.setAttribute('aria-expanded', on); document.querySelector('header').classList.toggle('open', on); }
  function nameMenu() {
    const name = document.querySelector('nav [aria-current]').textContent;
    menuBtn.querySelector('span').textContent = name; menuBtn.setAttribute('aria-label', `${tr('Chế độ')}: ${name}`);
  }
  const menuOpen = () => menuBtn.getAttribute('aria-expanded') === 'true';
  menuBtn.onclick = () => { openMenu(!menuOpen()); if (menuOpen()) document.querySelector('nav [aria-current]').focus({ focusVisible: false }); };
  $('nav').addEventListener('click', (e) => { if (e.target.closest('a')) { openMenu(false); menuBtn.focus({ focusVisible: false }); } });
  addEventListener('pointerdown', (e) => { if (menuOpen() && !e.target.closest('#nav,#menu')) openMenu(false); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen()) { e.stopPropagation(); openMenu(false); menuBtn.focus(); } }, true);

  /** Đóng/mở menu: tiêu đề trượt tới chỗ mới, phần cũ khép lại, phần mới mở ra. */
  function animateMenu(change) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !panel.animate) return change();
    if (tabs()) { change(); const b = panel.querySelector('.body'); if (b) b.animate([{ opacity: 0 }, { opacity: 1 }], 190); return; }
    panel.querySelectorAll('[inert]').forEach((x) => x.remove());
    const heads = () => [...panel.querySelectorAll('.fhead,.shead')], key = (h) => h.dataset.tab || 's' + h.dataset.step;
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
    if (!b || (tabs() && b.matches('[aria-expanded=true]'))) return;
    if (b.matches('.fhead,.shead')) animateMenu(() => onPanel(b)); else onPanel(b);
  });
  function onPanel(b) {
    const d = b.dataset, st = mode === 'learn' && openStep();
    if (d.tab || d.flow) {
      const same = !!d.tab && !closed && d.tab === tabOf(flow()).flows[0];
      closed = same; quiz = null;
      if (same) render(); else { store.flow = d.flow || lastOf(R.TABS.find((t) => t.flows[0] === d.tab)).id; if (tabOf(flow()).levels) store.level[tabOf(flow()).flows[0]] = store.flow; save(); enterLearn(); }
      panel.querySelector(d.tab ? `[data-tab="${d.tab}"]` : `[data-flow="${d.flow}"]`).focus({ preventScroll: true });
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
    else if (d.own) { if (d.own === '1') { if (!solve.own || !solve.edit) enterPaint(); } else if (solve.own) newSolve(R.scramble()); }
    else if (d.brush) { brush = d.brush; updatePaint(); }
    else if (d.cell) { const i = +d.cell; paint[i] = paint[i] === brush ? '.' : brush; report = null; updatePaint(); }
    else if (d.act === 'check') checkPaint();
    else if (d.act === 'wipe') { paint = BLANK.slice(); report = null; updatePaint(); }
    else if (d.lesson) openLesson(solve.plans[store.solveFlow][+d.lesson]);
    else if (d.next) panel.querySelector(`[data-step="${d.next}"]`).click();
    else if (d.act === 'quiz') startQuiz(st);
    else if (d.act === 'reveal') reveal();
    else if (d.act === 'quit') { quiz = null; enterLearn(); }
    else if (d.act === 'hide') { hideAlg = !hideAlg; if (player) { player.covered = hideAlg; renderPlayer(); refreshIntent(); } render(); }
    else if (d.act === 'scramble') newSolve(R.scramble());
    else if (d.act === 'free') { queue.length = 0; playing = false; player = null; undoStack = []; refreshIntent(); caption(tr('Tự giải'), tr('Bí thì bấm Dẫn từ thế này')); render(); renderPlayer(); }
    else if (d.act === 'guide') { if (busy) return; solve.start = state; plan(); }
    else if (d.act === 'round') newRound();
  }
  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    try { const t = R.parse($('scr-in').value); t.forEach(R.move); newSolve(t); toast(tr('Đã xáo theo chuỗi này')); }
    catch (err) { toast(tr('Nước xoay không hợp lệ: {m}', { m: err.message.split(': ').pop() }), 3500); }
  });
  panel.addEventListener('pointerdown', (e) => { if (e.target.id === 'hold') { e.preventDefault(); holdStart(); } });
  addEventListener('pointerup', () => real() && holdEnd());
  addEventListener('pointercancel', () => real() && holdEnd());

  $('tokens').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && +b.dataset.i === player.i) stepForward(); });
  $('play').onclick = play; $('next').onclick = stepForward; $('prev').onclick = stepBack; $('restart').onclick = restart;
  $('undo').onclick = () => { if (busy) return; const t = undoStack.pop(); if (!t) return toast(tr('Chưa có nước nào để lùi')); const m = R.move(t); run(() => turn(m.axis, m.layers, -m.turns, 0, 150)); };
  $('home').onclick = () => { view.reset(); $('flip').setAttribute('aria-pressed', false); };
  $('flip').onclick = () => $('flip').setAttribute('aria-pressed', view.flip());
  const applyHands = () => { $('handbar').hidden = !handsOn(); view.showHands(!!handsOn()); $('finger').textContent = ''; syncHands(); renderWords(); refreshIntent(); };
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
  // ---------- Ngôn ngữ ----------
  function applyLang() {
    document.documentElement.lang = R.lang(); document.title = tr('Tập xoay Rubik');
    document.querySelectorAll('[data-tr]').forEach((x) => (x.textContent = tr(x.dataset.tr)));
    document.querySelectorAll('[data-tr-label]').forEach((x) => x.setAttribute('aria-label', tr(x.dataset.trLabel)));
    $('lang').value = R.lang(); $('langbox').dataset.code = R.lang().toUpperCase();
    go();
  }
  $('lang').innerHTML = Object.entries(R.LANGS).map(([k, n]) => `<option value="${k}" lang="${k}">${n}</option>`).join('');
  $('lang').onchange = (e) => R.loadLang(e.target.value).then((l) => { store.lang = l; save(); applyLang(); });
  R.loadLang(R.pickLang(store.lang, navigator.languages)).then(applyLang);
})((globalThis.Rubik = globalThis.Rubik || {}));
