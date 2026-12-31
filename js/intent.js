/* Mục đích của một chuỗi nước xoay: viên nào, đi từ đâu, tới đâu, qua những chặng nào.
   Mọi thứ được tính từ thế đầu và thế cuối nên không thể lệch với công thức. */
(function (R) {
  'use strict';
  const { apply, ref, spot, ids } = R;
  const COLOR = { U: 'vàng', D: 'trắng', F: 'xanh lá', B: 'xanh dương', R: 'cam', L: 'đỏ' };
  const piece = (n) => spot(n), list = (s) => s.split(' ').map(piece);
  const CROSS = list('DF DR DB DL'), CORNERS = list('DFR DFL DBL DBR'), MIDDLE = list('FR FL BL BR'), TOP_E = list('UF UR UB UL'), TOP_C = list('UFR UFL UBL UBR');
  const PAIRS = ['FR', 'FL', 'BL', 'BR'].map((s) => [...piece('D' + s), ...piece(s)]);
  // Mỗi bước nhắm vào loại viên nào. place: về đúng ô; daisy: trắng ngửa lên; face: vàng ngửa lên; top: hoán vị tầng trên
  const AIMS = {
    daisy: ['daisy', CROSS], cross: ['place', CROSS], cross2: ['place', CROSS], cross3: ['place', CROSS],
    corners: ['place', CORNERS], middle: ['place', MIDDLE], f2l: ['place', PAIRS], 'f2l-i': ['place', PAIRS], f2l41: ['place', PAIRS],
    ycross: ['face', TOP_E], eoll: ['face', TOP_E], coll: ['face', [...TOP_E, ...TOP_C]], oll: ['face', [...TOP_E, ...TOP_C]],
    yedges: ['top', TOP_E], ycorners: ['top', TOP_C], twist: ['top', TOP_C], cpll: ['top', TOP_C], epll: ['top', TOP_E], pll: ['top', [...TOP_E, ...TOP_C]], auf: ['auf', []],
  };
  const face = (p) => R.facelets[p].face;
  /** Chỗ của ô dán so với các tâm: không đổi khi chỉ xoay cả khối. */
  const rel = (s, id) => ref(s).id[s.indexOf(id)];
  const sameSpot = (a, b, unit) => unit.every((id) => rel(a, id) === rel(b, id));
  const colorName = (unit) => `${unit.length === 3 ? 'góc' : 'cạnh'} ${unit.map((i) => COLOR[R.colorOf(i)]).join('-')}`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const slotName = (s, unit) => R.pieceName(unit.map((id) => face(s.indexOf(id))).join('')).replace(/^\S+/, 'ô');
  /** Góc và cạnh đã dính thành cặp đúng màu (ở bất kỳ đâu trên khối). */
  const TURNS24 = (() => { const seen = new Map(), q = [R.solved()]; while (q.length) { const s = q.pop(), k = s.join(); if (seen.has(k)) continue; seen.set(k, s); q.push(apply(s, 'x'), apply(s, 'y')); } return [...seen.values()]; })();
  const joined = (s, unit) => TURNS24.some((t) => unit.every((id) => s.indexOf(id) === t.indexOf(id)));

  /** Đếm vòng hoán vị giữa hai thế, chỉ xét chỗ đứng của viên. */
  function cycles(a, b, units) {
    const at = (s, u) => u.map((id) => rel(s, id)).sort().join(), byStart = new Map(units.map((u) => [at(a, u), u])), seen = new Set(), out = [];
    let twist = 0;
    for (const u of units) {
      if (seen.has(u)) continue;
      let n = 0;
      for (let v = u; v && !seen.has(v); v = byStart.get(at(b, v))) { seen.add(v); n++; }
      if (n > 1) out.push(n); else if (!sameSpot(a, b, u)) twist++;
    }
    return { cycles: out, twist };
  }
  function describe({ cycles: c, twist }, what) {
    const out = [], two = c.filter((n) => n === 2).length;
    if (two === 1) out.push(`2 ${what} đổi chỗ cho nhau`);
    if (two === 2) out.push(`2 cặp ${what} đổi chỗ`);
    c.filter((n) => n > 2).forEach((n) => out.push(`${n} ${what} đổi chỗ theo vòng`));
    if (twist) out.push(`${twist} ${what} xoay tại chỗ`);
    return out;
  }

  /** key: mã bước (của bài học hoặc của bộ giải). Trả về null khi chuỗi không có viên mục tiêu. */
  function intent(start, alg, key) {
    const tokens = R.parse(alg), aim = AIMS[key];
    if (!aim || !tokens.length) return null;
    const [kind, units] = aim, states = [start], n = tokens.length;
    tokens.forEach((t) => states.push(apply(states[states.length - 1], [t])));
    const end = states[n], segments = [];
    const seg = (from, to, focus, text, done, extra) => segments.push({ from, to, units: focus, ids: focus.flat(), text, done, target: true, ...extra });
    if (kind === 'face') {
      // Chỉ quan tâm ô vàng có ngửa lên không, không quan tâm nó đứng chỗ nào
      const up = (u) => face(start.indexOf(u[0])) === 'U', focus = units.filter((u) => !up(u));
      const e = focus.filter((u) => u.length === 2).length, k = focus.length - e, what = [e && `${e} cạnh`, k && `${k} góc`].filter(Boolean).join(' và ');
      if (focus.length) seg(0, n, focus.map((u) => [u[0]]), `Lật ${what} cho ô vàng ngửa lên trên`, e && !k ? 'Đã thành chữ thập vàng' : 'Mặt trên đã vàng hết', { target: false });
    } else if (kind === 'top') {
      // Bỏ qua phần chỉ do xoay cả tầng trên
      // Góc của bước cạnh (hoặc cạnh của bước góc) chưa xong thì không lấy làm mốc
      const mark = key === 'yedges' || key === 'cpll' ? units : [...TOP_E, ...TOP_C];
      const best = ['', 'U', 'U2', "U'"].map((u) => { const s = apply(start, u); return { u, s, off: mark.filter((x) => !sameSpot(s, end, x)).length, moved: units.filter((x) => !sameSpot(s, end, x)) }; }).reduce((a, b) => (b.off < a.off ? b : a));
      const e = best.moved.filter((u) => u.length === 2), k = best.moved.filter((u) => u.length === 3);
      const parts = [...describe(cycles(best.s, end, k), 'góc'), ...describe(cycles(best.s, end, e), 'cạnh')];
      if (parts.length) seg(0, n, best.moved, cap(parts.join(', ')) + (best.u ? ', cả tầng trên xoay theo' : '') + (key === 'cpll' ? '. Cạnh để bước sau' : ''), key === 'twist' ? 'Các góc đã đúng chiều' : 'Các viên đã về đúng chỗ');
    } else if (kind !== 'auf') {
      const ok = kind === 'daisy' ? (s, u) => face(s.indexOf(u[0])) === 'U' : (s, u) => sameSpot(s, end, u);
      const done = new Set(units.filter((u) => ok(start, u)));
      let from = 0;
      for (let t = 1; t <= n; t++) {
        if (t < n && ![...done].every((u) => ok(states[t], u))) continue;
        const fresh = units.filter((u) => !done.has(u) && ok(states[t], u));
        if (!fresh.length) continue;
        const u = fresh[0], turned = tokens.slice(from, t).some(R.isRotation) ? ' (sau khi xoay khối)' : '';
        let text, fin;
        if (u.length === 5) {
          const c = u.slice(0, 3), g = u.slice(3), slot = slotName(states[t], g);
          text = `Đưa ${colorName(c).replace('góc', 'cặp')} vào ${slot}${turned}`; fin = 'Cặp đã vào đúng ô';
        } else if (fresh.length > 1) { text = `Đưa ${fresh.length} ${u.length === 3 ? 'góc' : 'cạnh'} trắng về đúng ô`; fin = 'Các viên đã về đúng ô'; }
        else {
          const same = spotKey(states[from], u) === spotKey(states[t], u) && !turned;
          text = same ? `Lật ${colorName(u)} ngay tại ô của nó` : `Đưa ${colorName(u)} vào ${slotName(states[t], u)}${kind === 'daisy' ? ', trắng ngửa lên' : ''}${turned}`; fin = `${cap(colorName(u))} đã vào đúng ô`;
        }
        seg(from, t, fresh, text, fin);
        fresh.forEach((x) => done.add(x)); from = t;
      }
      if (segments.length) segments[segments.length - 1].to = n;
    }
    // Chỉ còn lệch cả tầng trên
    if (!segments.length && tokens.every((t) => t[0] === 'U')) seg(0, n, [...TOP_E, ...TOP_C], 'Xoay tầng trên cho khớp với tâm', 'Tầng trên đã khớp', { target: false });
    if (!segments.length) return null;
    const bright = new Set([4, 13, 22, 31, 40, 49, ...(kind === 'face' ? units.map((u) => u[0]) : kind === 'top' || kind === 'auf' ? [...TOP_E, ...TOP_C].flat() : [])]);
    return { segments, top: kind === 'top' || kind === 'face', repeat: segments.length > 1, phases: phases(tokens, states, segments), states, tokens, bright };
  }
  const spotKey = (s, u) => u.map((id) => s.indexOf(id)).sort().join();

  /** Chia công thức thành cụm có tên để hiểu, không phải học vẹt. */
  function phases(tokens, states, segments) {
    const out = [], n = tokens.length;
    if (segments.length > 1) {
      segments.forEach((g) => out.push({ from: g.from, to: g.to, label: g.units.length > 1 ? `${g.units.length} viên` : g.units[0].length === 5 ? 'cặp' : colorName(g.units[0]) }));
      return out;
    }
    const g = segments[0];
    if (g.units.length === 1 && g.units[0].length === 5) {
      let i = n; while (i > 0 && joined(states[i - 1], g.units[0])) i--;
      if (i >= n - 1) return [{ from: 0, to: n, label: 'Đưa góc và cạnh vào cùng lúc' }];
      return [...(i ? [{ from: 0, to: i, label: 'Ghép góc với cạnh' }] : []), { from: i, to: n, label: 'Chèn cặp vào ô' }];
    }
    for (let k = 3; k <= n / 2; k++) if (n % k === 0 && tokens.every((t, i) => t === tokens[i % k])) return Array.from({ length: n / k }, (_, i) => ({ from: i * k, to: (i + 1) * k, label: `Lần ${i + 1}` }));
    return [{ from: 0, to: n, label: '' }];
  }
  /** Chặng đang làm khi đã xoay xong i nước. */
  const segmentAt = (it, i) => it.segments.find((g) => i < g.to) || it.segments[it.segments.length - 1];
  const quarter = {};
  /** Ô đích trong không gian khi đã xoay xong i nước: chỉ các nước xoay cả khối còn lại mới dời ô đích. */
  function targets(it, g, i) {
    if (!g.target) return [];
    const goal = it.states[g.to], turns = it.tokens.slice(i, g.to).filter(R.isRotation).reverse().map((t) => (quarter[t] = quarter[t] || apply(R.facelets.map((_, k) => k), [t])));
    return g.units.map((u) => u.map((id) => turns.reduce((p, from) => from[p], goal.indexOf(id))));
  }
  /** Chỉ theo dõi một viên, không có đích (bài làm quen). */
  function track(start, alg, [name, text, done]) {
    const tokens = R.parse(alg), ids = name.length === 1 ? [R.FACES.indexOf(name) * 9 + 4] : spot(name), states = [start];
    tokens.forEach((t) => states.push(apply(states[states.length - 1], [t])));
    return { segments: [{ from: 0, to: tokens.length, units: [ids], ids, text, done, target: false }], phases: [{ from: 0, to: tokens.length, label: '' }], states, tokens, bright: new Set(R.solved()), top: false, repeat: false };
  }
  Object.assign(R, { intent, trackPiece: track, segmentAt, intentTargets: targets, COLOR_NAMES: COLOR });
})((globalThis.Rubik = globalThis.Rubik || {}));
