/* Mục đích của một chuỗi nước xoay: viên nào, đi từ đâu, tới đâu, qua những chặng nào.
   Mọi thứ được tính từ thế đầu và thế cuối nên không thể lệch với công thức. */
(function (R) {
  'use strict';
  const { apply, ref, spot, ids, tr } = R;
  const COLOR = R.COLOR_NAMES = { U: 'vàng', D: 'trắng', F: 'xanh lá', B: 'xanh dương', R: 'cam', L: 'đỏ' };
  const piece = (n) => spot(n), list = (s) => s.split(' ').map(piece);
  const CROSS = list('DF DR DB DL'), CORNERS = list('DFR DFL DBL DBR'), MIDDLE = list('FR FL BL BR'), TOP_E = list('UF UR UB UL'), TOP_C = list('UFR UFL UBL UBR');
  const PAIRS = ['FR', 'FL', 'BL', 'BR'].map((s) => [...piece('D' + s), ...piece(s)]);
  // Mỗi bước nhắm vào loại viên nào. place: về đúng ô; face: vàng ngửa lên; top: hoán vị tầng trên
  const AIMS = {
    cross: ['place', CROSS], cross2: ['place', CROSS], cross3: ['place', CROSS],
    corners: ['place', CORNERS], middle: ['place', MIDDLE], f2l: ['place', PAIRS], 'f2l-i': ['place', PAIRS], f2l41: ['place', PAIRS],
    ycross: ['face', TOP_E], eoll: ['face', TOP_E], coll: ['face', [...TOP_E, ...TOP_C]], oll: ['face', [...TOP_E, ...TOP_C]],
    yedges: ['top', TOP_E], ycorners: ['top', TOP_C], twist: ['top', TOP_C], cpll: ['top', TOP_C], epll: ['top', TOP_E], pll: ['top', [...TOP_E, ...TOP_C]], auf: ['auf', []],
  };
  // Roux được chọn màu bên trái nên viên mục tiêu lấy theo ô (by: 'spot'), và chỉ xét khi tâm vàng đang ở trên
  const BLOCK = (x) => [piece('D' + x), ...['F', 'B'].map((y) => [...piece('D' + y + x), ...piece(y + x)])], SIX = list('UF UR UB UL DF DB');
  Object.assign(AIMS, {
    bs: ['place', PAIRS], keep: ['place', PAIRS], coll42: ['top', TOP_C],
    'rx-fb': ['place', BLOCK('L'), true], 'rx-sb': ['place', BLOCK('R'), true], 'rx-co': ['face', TOP_C], 'rx-cp': ['top', TOP_C], 'rx-eo': ['eo', SIX],
    'rx-lr': ['place', list('UL UR'), true], 'rx-ep': ['place', list('UF UB DF DB'), true], 'rx-last': ['place', SIX, true],
    'rx-fb8': ['place', BLOCK('L'), true], 'rx-cmll': ['top', TOP_C], cmll1: ['top', TOP_C], cmll2: ['top', TOP_C], 'rx-eolr': ['eo', SIX], 'rx-nm': ['skew', BLOCK('R'), true],
  });
  const face = (p) => R.facelets[p].face;
  /** Chỗ của ô dán so với các tâm: không đổi khi chỉ xoay cả khối. */
  const rel = (s, id) => ref(s).id[s.indexOf(id)];
  const sameSpot = (a, b, unit) => unit.every((id) => rel(a, id) === rel(b, id));
  let real = null; // nhãn giả → viên thật, khi bộ giải đang giải trên nhãn giả
  const colors = (unit) => unit.map((i) => tr(COLOR[R.colorOf(real ? real[i] : i)])).join('-');
  const colorName = (unit) => tr(unit.length === 3 ? 'góc {c}' : 'cạnh {c}', { c: colors(unit) });
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const slotName = (s, unit) => tr('ô {p}', { p: R.placeName(unit.map((id) => face(s.indexOf(id))).join('')) });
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
    const e = what === 'cạnh';
    if (two === 1) out.push(tr(e ? '2 cạnh đổi chỗ cho nhau' : '2 góc đổi chỗ cho nhau'));
    if (two === 2) out.push(tr(e ? '2 cặp cạnh đổi chỗ' : '2 cặp góc đổi chỗ'));
    c.filter((n) => n > 2).forEach((n) => out.push(tr(e ? '{n} cạnh đổi chỗ theo vòng' : '{n} góc đổi chỗ theo vòng', { n })));
    if (twist === 1) out.push(tr('1 góc xoay tại chỗ')); else if (twist) out.push(tr('{n} góc xoay tại chỗ', { n: twist }));
    return out;
  }

  /** key: mã bước (của bài học hoặc của bộ giải). Trả về null khi chuỗi không có viên mục tiêu. */
  function intent(start, alg, key, back) {
    if (!back) return read(start, alg, key);
    const fwd = []; back.forEach((id, v) => (fwd[id] = v));
    real = back;
    try {
      const it = read(start.map((id) => fwd[id]), alg, key), to = (u) => u.map((id) => back[id]);
      if (it) { it.segments.forEach((g) => { g.units = g.units.map(to); g.ids = to(g.ids); }); it.states = it.states.map(to); it.bright = new Set(to([...it.bright])); }
      return it;
    } finally { real = null; }
  }
  function read(start, alg, key) {
    const tokens = R.parse(alg), aim = AIMS[key];
    if (!aim || !tokens.length) return null;
    const [kind, , bySpot] = aim;
    let units = aim[1];
    const states = [start], n = tokens.length;
    tokens.forEach((t) => states.push(apply(states[states.length - 1], [t])));
    const end = states[n], segments = [];
    if (kind === 'eo') units = units.map((u) => u.map((p) => end[p])); // 6 viên của lớp giữa và hai bên, tuỳ màu khối trái
    if (bySpot) units = units.map((u) => u.map((p) => ref(end).id[p]));
    const seg = (from, to, focus, text, done, extra) => segments.push({ from, to, units: focus, ids: focus.flat(), text, done, target: true, ...extra });
    if (kind === 'face') {
      // Chỉ quan tâm ô vàng có ngửa lên không, không quan tâm nó đứng chỗ nào
      const up = (u) => face(start.indexOf(u[0])) === 'U', focus = units.filter((u) => !up(u));
      const e = focus.filter((u) => u.length === 2).length, k = focus.length - e, what = e && k ? 'Lật {e} cạnh và {k} góc cho ô vàng ngửa lên trên' : e ? 'Lật {e} cạnh cho ô vàng ngửa lên trên' : 'Lật {k} góc cho ô vàng ngửa lên trên';
      if (focus.length) seg(0, n, focus.map((u) => [u[0]]), tr(what, { e, k }), e && !k ? tr('Đã thành chữ thập vàng') : tr('Mặt trên đã vàng hết'), { target: false });
    } else if (kind === 'eo') {
      const wrong = units.filter((u) => !'UD'.includes(face(start.indexOf(u[0]))));
      if (key === 'rx-eolr') {
        const sides = [spot('UL'), spot('UR')].map((u) => u.map((p) => end[p])), flip = wrong.filter((u) => !sides.some((x) => x.includes(u[0]))).map((u) => [u[0]]);
        seg(0, n, [...sides, ...flip], wrong.length ? tr('Lật {n} cạnh, đồng thời đưa hai cạnh trái phải về chỗ', { n: wrong.length }) : tr('Đưa {n} cạnh về đúng ô', { n: 2 }), tr('Hai mặt bên đã hoàn chỉnh'), { target: false });
      } else if (wrong.length) seg(0, n, wrong.map((u) => [u[0]]), tr('Lật {n} cạnh cho ô vàng, trắng quay lên hoặc xuống', { n: wrong.length }), tr('Cả 6 cạnh đã đúng chiều'), { target: false });
    } else if (kind === 'skew') {
      seg(0, n, units, n === 1 ? tr('Xoay R2 để khối phải khớp màu với khối trái') : tr('Làm như bình thường, nước R2 cuối cùng khớp hai khối lại'), tr('Hai khối đã khớp màu'), { target: false });
    } else if (kind === 'top') {
      // Bỏ qua phần chỉ do xoay cả tầng trên
      // Góc của bước cạnh (hoặc cạnh của bước góc) chưa xong thì không lấy làm mốc
      const cornersOnly = key === 'cpll' || key === 'coll42' || key === 'rx-cp' || /cmll/.test(key), mark = key === 'yedges' || cornersOnly ? units : [...TOP_E, ...TOP_C];
      const best = ['', 'U', 'U2', "U'"].map((u) => { const s = apply(start, u); return { u, s, off: mark.filter((x) => !sameSpot(s, end, x)).length, moved: units.filter((x) => !sameSpot(s, end, x)) }; }).reduce((a, b) => (b.off < a.off ? b : a));
      const e = best.moved.filter((u) => u.length === 2), k = best.moved.filter((u) => u.length === 3);
      const parts = [...describe(cycles(best.s, end, k), 'góc'), ...describe(cycles(best.s, end, e), 'cạnh')];
      if (parts.length) seg(0, n, best.moved, cap(parts.join(tr(', '))) + (best.u ? tr(', cả tầng trên xoay theo') : '') + (cornersOnly ? tr('. Cạnh để bước sau') : ''), key === 'twist' ? tr('Các góc đã đúng chiều') : tr('Các viên đã về đúng chỗ'));
    } else if (kind !== 'auf') {
      const steady = bySpot && !tokens.slice(1).some(R.isRotation), up = (s) => ref(s).id[4] === ref(end).id[4];
      const ok = (s, u) => (!steady || up(s)) && sameSpot(s, end, u);
      const done = new Set(units.filter((u) => ok(start, u)));
      let from = 0;
      for (let t = 1; t <= n; t++) {
        if (t < n && ![...done].every((u) => ok(states[t], u))) continue;
        const fresh = units.filter((u) => !done.has(u) && ok(states[t], u));
        if (!fresh.length) continue;
        const u = fresh[0], lead = tokens.slice(from, t).findIndex((x) => !R.isRotation(x)), grip = states[from + Math.max(0, lead)], midway = tokens.slice(from + Math.max(0, lead), t).some(R.isRotation);
        // Xoay khối ngay từ đầu: gọi tên ô sau khi xoay. Xoay khối giữa chừng: gọi tên ô theo thế cầm lúc bắt đầu, vì đó là lúc người học nhìn
        const turned = lead ? tr(' (sau khi xoay khối)') : '', slotOf = (x) => (midway ? tr('ô {p}', { p: R.placeName(x.map((id) => face(ref(grip).pos[rel(states[t], id)])).join('')) }) : slotName(states[t], x));
        let text, fin;
        const mixed = fresh.length > 1 && fresh.some((x) => x.length !== u.length);
        if (mixed) { text = tr(fresh.length > 2 ? 'Đưa cả khối 1×2×3 vào chỗ' : 'Ghép cạnh đáy với {c} thành ô vuông', { c: tr('cặp {c}', { c: colors(fresh.find((x) => x.length === 5).slice(0, 3)) }) }) + turned; fin = tr('Các viên đã về đúng chỗ'); }
        else if (fresh.length > 1 && u.length === 5) { text = tr('Đưa {n} cặp về đúng ô', { n: fresh.length }); fin = tr('Các viên đã về đúng chỗ'); }
        else if (u.length === 5) {
          const c = u.slice(0, 3), g = u.slice(3), slot = slotOf(g);
          text = cap(tr('đưa {x} vào {y}', { x: tr('cặp {c}', { c: colors(c) }), y: slot })) + turned; fin = tr('Cặp đã vào đúng ô');
        } else if (fresh.length > 1) { text = tr(u.length === 3 ? 'Đưa {n} góc về đúng ô' : 'Đưa {n} cạnh về đúng ô', { n: fresh.length }); fin = tr('Các viên đã về đúng chỗ'); }
        else {
          const same = spotKey(states[from], u) === spotKey(states[t], u) && !turned && !midway;
          text = same ? cap(tr('lật {x} ngay tại ô của nó', { x: colorName(u) })) : cap(tr('đưa {x} vào {y}', { x: colorName(u), y: slotOf(u) })) + turned; fin = cap(tr('{x} đã vào đúng ô', { x: colorName(u) }));
        }
        seg(from, t, fresh, text, fin);
        fresh.forEach((x) => done.add(x)); from = t;
      }
      if (segments.length) segments[segments.length - 1].to = n;
    }
    // Viên đã ở đúng ô sẵn, chuỗi chỉ căn lại tầng trên
    if (bySpot && !segments.length && !tokens.every((t) => t[0] === 'U')) seg(0, n, units, tr('Đưa {n} cạnh về đúng ô', { n: units.length }), tr('Các viên đã về đúng chỗ'));
    // Chỉ còn lệch cả tầng trên
    if (!segments.length && tokens.every((t) => t[0] === 'U')) seg(0, n, [...TOP_E, ...TOP_C], tr('Xoay tầng trên cho khớp với tâm'), tr('Tầng trên đã khớp'), { target: false });
    if (!segments.length) return null;
    const bright = new Set([4, 13, 22, 31, 40, 49, ...(kind === 'face' || kind === 'eo' ? units.map((u) => u[0]) : kind === 'top' || kind === 'auf' ? [...TOP_E, ...TOP_C].flat() : [])]);
    return { segments, top: kind === 'top' || kind === 'face' || kind === 'eo', repeat: segments.length > 1, phases: phases(tokens, states, segments), states, tokens, bright };
  }
  const spotKey = (s, u) => u.map((id) => s.indexOf(id)).sort().join();

  /** Chia công thức thành cụm có tên để hiểu, không phải học vẹt. */
  function phases(tokens, states, segments) {
    const out = [], n = tokens.length;
    if (segments.length > 1) {
      segments.forEach((g) => out.push({ from: g.from, to: g.to, label: g.units.length > 1 ? tr('{n} viên', { n: g.units.reduce((a, u) => a + (u.length === 5 ? 2 : 1), 0) }) : g.units[0].length === 5 ? tr('cặp') : colorName(g.units[0]) }));
      return out;
    }
    const g = segments[0];
    if (g.units.length === 1 && g.units[0].length === 5) {
      let i = n; while (i > 0 && joined(states[i - 1], g.units[0])) i--;
      if (i >= n - 1) return [{ from: 0, to: n, label: tr('Đưa góc và cạnh vào cùng lúc') }];
      return [...(i ? [{ from: 0, to: i, label: tr('Ghép góc với cạnh') }] : []), { from: i, to: n, label: tr('Chèn cặp vào ô') }];
    }
    for (let k = 3; k <= n / 2; k++) if (n % k === 0 && tokens.every((t, i) => t === tokens[i % k])) return Array.from({ length: n / k }, (_, i) => ({ from: i * k, to: (i + 1) * k, label: tr('Lần {n}', { n: i + 1 }) }));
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
    return { segments: [{ from: 0, to: tokens.length, units: [ids], ids, text: tr(text), done: tr(done), target: false }], phases: [{ from: 0, to: tokens.length, label: '' }], states, tokens, bright: new Set(R.solved()), top: false, repeat: false };
  }
  Object.assign(R, { intent, trackPiece: track, segmentAt, intentTargets: targets, COLOR_NAMES: COLOR });
})((globalThis.Rubik = globalThis.Rubik || {}));
