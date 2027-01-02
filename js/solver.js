/* Bộ giải "kiểu người": mỗi flow giải đúng theo các bước mà bài học dạy,
   trả về [{key, title, why, moves}] để dẫn người học đi từng chặng. */
(function (R) {
  'use strict';
  const { apply, spot, ref, placed, colorOf, move, parse, simplify } = R;
  const AUF = [[], ['U'], ['U2'], ["U'"]];
  const ROT = [[], ['y'], ['y2'], ["y'"]];
  const SIDES = ['F', 'R', 'B', 'L'];
  const SLOTS = ['FR', 'FL', 'BL', 'BR'];
  const where = (s, id) => s.indexOf(id);
  const letter = (pos) => R.facelets[pos].face;
  /** Màu tâm của mặt chữ cái f theo cách cầm hiện tại. */
  const centre = (s, f) => colorOf(s[R.FACES.indexOf(f) * 9 + 4]);

  const ids = {
    cross: ['DF', 'DR', 'DB', 'DL'].flatMap(spot),
    corners1: ['DFR', 'DFL', 'DBL', 'DBR'].flatMap(spot),
    middle: SLOTS.flatMap(spot),
    topEdges: ['UF', 'UR', 'UB', 'UL'].flatMap(spot),
    topCorners: ['UFR', 'UFL', 'UBL', 'UBR'].flatMap(spot),
    topFace: [0, 1, 2, 3, 5, 6, 7, 8],
  };
  ids.f2l = [...ids.cross, ...ids.corners1, ...ids.middle];
  const crossDone = (s) => placed(s, ids.cross);
  const layer1Done = (s) => crossDone(s) && placed(s, ids.corners1);
  const f2lDone = (s) => placed(s, ids.f2l);
  const yellowUp = (s, spots) => spots.every((p) => colorOf(s[p]) === 'U');
  const edgeSpots = [1, 3, 5, 7];
  const ollDone = (s) => f2lDone(s) && yellowUp(s, ids.topFace);
  const upToAuf = (s, test) => AUF.find((u) => test(apply(s, u)));

  // Duyệt theo số lần dùng công thức: (chuẩn bị + công thức) lặp lại đến khi đạt goal.
  function macro(s, preps, algs, goal, depth = 3) {
    let level = [{ s, m: [] }];
    for (let d = 0; d <= depth; d++) {
      let best = null;
      for (const n of level) { const g = goal(n.s); if (g && (!best || n.m.length + g.length < best.length)) best = [...n.m, ...g]; }
      if (best) return best;
      const next = [];
      for (const n of level) for (const p of preps) for (const a of algs) { const m = [...p, ...parse(a)]; next.push({ s: apply(n.s, m), m: [...n.m, ...m] }); }
      level = next;
    }
    throw new Error('Không tìm được lời giải cho bước này');
  }

  // ---- Đưa mặt vàng lên trên ----
  function orient(s) {
    for (const m of [[], ['x'], ['x2'], ["x'"], ['z'], ["z'"]]) if (centre(apply(s, m), 'U') === 'U') return m;
  }

  const FACE_MOVES = [...'URFDLB'].flatMap((f) => [f, f + "'", f + '2']);
  // ---- Chữ thập trắng tối ưu: BFS trên vị trí 4 ô trắng của cạnh ----
  const EDGE_POS = R.facelets.map((_, i) => i).filter((i) => R.facelets[i].pos.filter((v) => v).length === 2);
  const EDGE_IDX = {}; EDGE_POS.forEach((p, i) => (EDGE_IDX[p] = i));
  let edgeTable;
  function crossOptimal(s) {
    edgeTable = edgeTable || FACE_MOVES.map((m) => EDGE_POS.map((p) => EDGE_IDX[move(m).to[p]]));
    const r = ref(s), target = SIDES.map((f) => spot('D' + f)[0]);
    const enc = (a) => ((a[0] * 24 + a[1]) * 24 + a[2]) * 24 + a[3];
    const start = enc(target.map((p) => EDGE_IDX[where(s, r.id[p])])), goal = enc(target.map((p) => EDGE_IDX[p]));
    const from = new Int32Array(331776).fill(-1), via = new Uint8Array(331776), queue = [start];
    from[start] = start;
    for (let q = 0; q < queue.length && from[goal] < 0; q++) {
      const k = queue[q], a = (k / 13824) | 0, b = ((k / 576) | 0) % 24, c = ((k / 24) | 0) % 24, d = k % 24;
      for (let m = 0; m < 18; m++) {
        const t = edgeTable[m], n = ((t[a] * 24 + t[b]) * 24 + t[c]) * 24 + t[d];
        if (from[n] < 0) { from[n] = k; via[n] = m; queue.push(n); }
      }
    }
    const out = [];
    for (let k = goal; k !== start; k = from[k]) out.unshift(FACE_MOVES[via[k]]);
    return out;
  }

  // ---- Chữ thập trắng từng cạnh (cơ bản): đưa thẳng xuống đáy, giữ nguyên các cạnh đã xong, không xoay D ----
  function crossByEdge(s) {
    const out = [], moves = FACE_MOVES.filter((m) => m[0] !== 'D'), whites = SIDES.map((f) => spot('D' + f)[0]), done = (t, p) => t[p] === ref(t).id[p] && t[spotOther(p)] === ref(t).id[spotOther(p)];
    const spotOther = (p) => spot('D' + SIDES[whites.indexOf(p)])[1];
    while (!crossDone(s)) {
      const r = ref(s), kept = whites.filter((p) => done(s, p));
      let best = null;
      for (const w of whites.filter((p) => !kept.includes(p))) {
        // Chỉ cần theo dõi ô trắng của cạnh đang đưa và của các cạnh đã xong
        const goal = [w, ...kept].join(), queue = [{ at: [where(s, r.id[w]), ...kept], m: [] }], seen = new Set([queue[0].at.join()]);
        let found = null;
        for (let q = 0; q < queue.length && !found; q++) {
          const n = queue[q];
          if (best && n.m.length >= best.length) break;
          for (const m of moves) {
            if (n.m.length && n.m[n.m.length - 1][0] === m[0]) continue;
            const to = move(m).to, at = n.at.map((p) => to[p]), k = at.join();
            if (k === goal) { found = [...n.m, m]; break; }
            if (!seen.has(k)) { seen.add(k); queue.push({ at, m: [...n.m, m] }); }
          }
        }
        if (found && (!best || found.length < best.length)) best = found;
      }
      out.push(...best); s = apply(s, best);
    }
    return out;
  }

  // ---- Góc trắng và cạnh giữa (cơ bản) ----
  const bestOf = (list) => list.reduce((a, b) => (!a || R.countMoves(b) < R.countMoves(a) ? b : a), null);
  function firstCorners(s) {
    const out = [], sexy = parse("R U R' U'");
    while (!layer1Done(s)) {
      const options = [];
      for (const y of ROT) {
        const t = apply(s, y), r = ref(t), slot = spot('DFR');
        if (slot.every((p) => t[p] === r.id[p])) continue;
        const pos = where(t, r.id[slot[0]]);
        for (const u of AUF) {
          let v = apply(t, u);
          if (!spot('UFR').includes(where(v, r.id[slot[0]]))) continue;
          const m = [...y, ...u];
          for (let k = 0; k < 6 && !slot.every((p) => v[p] === r.id[p]); k++) { v = apply(v, sexy); m.push(...sexy); }
          options.push(m);
        }
        // Đúng chỗ nhưng xoay sai: làm tay phải ngay tại chỗ.
        if (slot.includes(pos)) {
          let v = t; const m = [...y];
          while (!slot.every((p) => v[p] === r.id[p])) { v = apply(v, sexy); m.push(...sexy); }
          options.push(m);
        }
      }
      let m = bestOf(options);
      if (!m) {
        // Mọi góc còn lại đều kẹt ở tầng dưới, sai ô: lấy một góc ra.
        const y = ROT.find((k) => { const t = apply(s, k), r = ref(t); return !spot('DFR').every((p) => t[p] === r.id[p]); });
        m = [...y, ...sexy];
      }
      out.push(...m); s = apply(s, m);
    }
    return out;
  }
  const EDGE_RIGHT = "U R U' R' y U' L' U L", EDGE_LEFT = "U' L' U L y' U R U' R'"; // Rút và Lui, xoay khối ở giữa thay cho các nước F
  function middleEdges(s) {
    const out = [];
    while (!f2lDone(s)) {
      const options = [];
      for (const y of ROT) for (const u of AUF) for (const a of [EDGE_RIGHT, EDGE_LEFT]) {
        const t = apply(s, [...y, ...u]), [up, side] = spot('UF');
        if (colorOf(t[side]) !== centre(t, 'F') || colorOf(t[up]) !== centre(t, a === EDGE_RIGHT ? 'R' : 'L')) continue;
        options.push([...y, ...u, ...parse(a)]);
      }
      let m = bestOf(options);
      if (!m) {
        const y = ROT.find((k) => { const t = apply(s, k), r = ref(t); return !spot('FR').every((p) => t[p] === r.id[p]); });
        m = [...y, ...parse(EDGE_RIGHT)];
      }
      out.push(...m); s = apply(s, m);
    }
    return out;
  }

  // ---- F2L theo cặp: Dijkstra trên (ô trắng của góc, một ô của cạnh) ----
  const TRIG = { FR: [['R', "R'"], ["F'", 'F']], FL: [["L'", 'L'], ['F', "F'"]], BL: [['L', "L'"], ["B'", 'B']], BR: [["R'", 'R'], ['B', "B'"]] };
  const pathCache = {};
  function pairMacros(open) {
    const key = open.join();
    if (pathCache[key]) return pathCache[key];
    const list = [["U", 1], ["U'", 1], ['U2', 1.2]];
    for (const o of open) for (const [a, b] of TRIG[o]) for (const u of ['U', "U'", 'U2']) list.push([`${a} ${u} ${b}`, /[FB]/.test(a) ? 3.6 : 3]);
    if (open.includes('FR')) list.push(["R' F R F'", 4], ["F R' F' R", 4]);
    if (open.includes('FL')) list.push(["L F' L' F", 4], ["F' L F L'", 4]);
    return (pathCache[key] = list.map(([alg, cost]) => {
      const p = parse(alg), id = apply(R.solved(), p), to = new Uint8Array(54);
      id.forEach((v, i) => (to[v] = i));
      return { p, cost, to };
    }));
  }
  function solvePair(s, slot, open) {
    const r = ref(s), ct = spot('D' + slot)[0], et = spot(slot)[0];
    const start = where(s, r.id[ct]) * 54 + where(s, r.id[et]), goal = ct * 54 + et;
    const macros = pairMacros(open), dist = new Map([[start, 0]]), prev = new Map(), todo = new Set([start]);
    while (todo.size) {
      let k = -1, dk = Infinity;
      for (const c of todo) if (dist.get(c) < dk) { k = c; dk = dist.get(c); }
      if (k === goal) break;
      todo.delete(k);
      for (const m of macros) {
        const n = m.to[(k / 54) | 0] * 54 + m.to[k % 54], d = dk + m.cost;
        if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); prev.set(n, [k, m.p]); todo.add(n); }
      }
    }
    if (!dist.has(goal)) return null;
    const out = [];
    for (let k = goal; k !== start; k = prev.get(k)[0]) out.unshift(...prev.get(k)[1]);
    return simplify(out);
  }
  const slotDone = (s, slot) => { const r = ref(s); return [...spot('D' + slot), ...spot(slot)].every((p) => s[p] === r.id[p]); };
  /** Một cặp F2L kế tiếp. simple: xoay khối đưa ô về trước-phải, chỉ dùng R/F. */
  function nextPair(s, simple) {
    const options = [];
    for (const y of simple ? ROT : [[]]) {
      const t = apply(s, y), open = SLOTS.filter((k) => !slotDone(t, k));
      for (const slot of simple ? ['FR'] : open) {
        if (!open.includes(slot)) continue;
        let m = solvePair(t, slot, simple ? ['FR'] : open);
        if (!m) m = solvePair(t, slot, open);
        if (m) options.push([...y, ...m]);
      }
    }
    return bestOf(options);
  }

  // ---- Tầng trên ----
  const A = {
    line: "F R U R' U' F'", line2: "F R U R' U' R U R' U' F'", hook: "f R U R' U' f'", sune: "R U R' U R U2 R'", antisune: "R U2 R' U' R U' R'",
    corners: "U R U' L' U R' U' L", twist: "R' D' R D",
  };
  const EDGE_OLL = [A.line, A.hook, A.line + ' ' + A.hook];
  const CORNER_OLL = [21, 22, 23, 24, 25, 26, 27].map((n) => R.OLL[n - 1].alg);
  const pll = Object.fromEntries(R.PLL.map((p) => [p.name.split(' ')[0], p.alg]));
  const topCross = (s) => (f2lDone(s) && yellowUp(s, edgeSpots) ? [] : null);
  const edgesMatch = (s) => upToAuf(s, (t) => placed(t, [...ids.f2l, ...ids.topEdges]));
  const cornersHome = (s) => {
    const r = ref(s);
    return f2lDone(s) && placed(s, ids.topEdges) && ['UFR', 'UFL', 'UBL', 'UBR'].every((c) => {
      const sp = spot(c), home = sp.map((p) => r.id[p]);
      return sp.every((p) => home.includes(s[p]));
    }) ? [] : null;
  };
  const placeCorners = (s) => macro(s, ROT, [A.corners], cornersHome);
  function twistCorners(s) {
    const out = [], [up] = spot('UFR'), alg = parse(A.twist);
    for (let i = 0; i < 4; i++) {
      while (colorOf(s[up]) !== 'U') { s = apply(s, [...alg, ...alg]); out.push(...alg, ...alg); }
      const rest = upToAuf(s, R.isSolved);
      if (rest) return [...out, ...rest];
      s = apply(s, 'U'); out.push('U');
    }
    return out;
  }
  const solvedAuf = (s) => upToAuf(s, R.isSolved);
  const cornersPermuted = (s) => upToAuf(s, (t) => ollDone(t) && placed(t, ids.topCorners));
  function lookup(s, table, goal) {
    for (const u of AUF) for (const c of table) {
      const m = [...u, ...parse(c.alg)], g = goal(apply(s, m));
      if (g) return { name: c.name, moves: simplify([...m, ...g]) };
    }
    return null;
  }

  // ---- Roux: hai khối 1×2×3, mỗi khối là một cạnh đáy và hai cặp ----
  const ZC = { 4: 0, 22: 1, 31: 2, 49: 3 };
  const BLOCKS = {
    left: { edge: 'DL', pairs: [['DFL', 'FL'], ['DBL', 'BL']], gens: FACE_MOVES },
    right: { edge: 'DR', pairs: [['DFR', 'FR'], ['DBR', 'BR']], gens: [...'RrUM'].flatMap((f) => [f, f + "'", f + '2']) }, // không đụng khối trái
  };
  const blockIds = (b) => [b.edge, ...b.pairs.flat()].flatMap(spot);
  ids.blockL = blockIds(BLOCKS.left); ids.blockR = blockIds(BLOCKS.right); ids.blocks = [...ids.blockL, ...ids.blockR];
  const homeCentres = (s) => centre(s, 'U') === 'U' && centre(s, 'D') === 'D';
  const key4 = (e, c, d, z) => ((e * 54 + c) * 54 + d) * 4 + ZC[z];
  /** Số nước ít nhất để đưa cạnh đáy và cặp thứ i về đúng chỗ, tính một lần cho mọi thế. */
  function distances(b, i) {
    b.dist = b.dist || [];
    if (b.dist[i]) return b.dist[i];
    const dist = new Uint8Array(54 * 54 * 54 * 4).fill(99), start = [spot(b.edge)[0], ...b.pairs[i].map((n) => spot(n)[0]), 4], maps = b.gens.map((m) => move(m).to);
    let level = [start];
    dist[key4(...start)] = 0;
    for (let d = 1; level.length; d++) {
      const next = [];
      for (const a of level) for (const to of maps) { const n = [to[a[0]], to[a[1]], to[a[2]], to[a[3]]], k = key4(...n); if (dist[k] === 99) { dist[k] = d; next.push(n); } }
      level = next;
    }
    return (b.dist[i] = dist);
  }
  function buildBlock(s, b) {
    const r = ref(s), at = (n) => where(s, r.id[spot(n)[0]]), d = [distances(b, 0), distances(b, 1)], maps = b.gens.map((m) => move(m));
    const start = [at(b.edge), ...b.pairs[0].map(at), ...b.pairs[1].map(at), 4], h = (a, i) => d[i][key4(a[0], a[1 + 2 * i], a[2 + 2 * i], a[5])];
    const go = (a, m) => a.map((p) => m.to[p]);
    let best = null;
    for (const first of [0, 1]) {
      // Ô vuông 1×2×2 trước, rồi cặp còn lại
      let a = start; const m = [];
      while (h(a, first)) { const k = maps.findIndex((x) => h(go(a, x), first) < h(a, first)); m.push(b.gens[k]); a = go(a, maps[k]); }
      const path = [];
      const dig = (x, left, last) => {
        const need = Math.max(h(x, 0), h(x, 1));
        if (!need) return true;
        if (need > left) return false;
        for (let k = 0; k < maps.length; k++) {
          if (last >= 0 && maps[k].axis === maps[last].axis && ((k / 3) | 0) <= ((last / 3) | 0)) continue;
          path.push(b.gens[k]);
          if (dig(go(x, maps[k]), left - 1, k)) return true;
          path.pop();
        }
        return false;
      };
      for (let n = Math.max(h(a, 0), h(a, 1)); !dig(a, n, -1); n++) if (best && m.length + n + 1 >= best.length) break;
      const all = simplify([...m, ...path]);
      if (!Math.max(...[0, 1].map((i) => h(all.reduce((x, t) => go(x, move(t)), start), i))) && (!best || all.length < best.length)) best = all;
    }
    return best;
  }
  /** Khối trái: thử cả bốn màu bên trái, lấy cách ngắn nhất. */
  const firstBlock = (s) => bestOf(ROT.map((y) => [...y, ...buildBlock(apply(s, y), BLOCKS.left)]));
  const secondBlock = (s) => buildBlock(s, BLOCKS.right);
  /* Đổi nhãn các viên để một đích khác cũng được coi là "đã giải". Nhờ vậy mọi bước dùng chung mã:
     đáy vàng (cầm ngược x2), hoặc hai khối lệch nhau một nước R2. back: nhãn giả → viên thật. */
  const relabel = (s, turn) => { const h = ref(s).id, t = apply(h, turn), fwd = [], back = []; h.forEach((id, p) => { fwd[t[p]] = id; back[id] = t[p]; }); return { s: s.map((id) => fwd[id]), back }; };
  /** Khối trái với đáy trắng hoặc vàng: tám lựa chọn. */
  const firstBlock8 = (s) => bestOf([firstBlock(s), ['x2', ...firstBlock(relabel(apply(s, 'x2'), 'x2').s)]]);
  /** Xét theo ô chứ không theo viên, vì Roux được chọn màu bên trái. */
  const filled = (s, spots) => { const r = ref(s); return spots.every((p) => s[p] === r.id[p]); };
  const blocksDone = (s) => homeCentres(s) && filled(s, ids.blocks);
  const SIX = ['UF', 'UR', 'UB', 'UL', 'DF', 'DB'];
  /** Cạnh Roux đã đúng chiều: ô vàng hoặc trắng quay lên hoặc xuống. */
  const edgesOriented = (s) => homeCentres(s) && SIX.every((n) => 'UD'.includes(colorOf(s[spot(n)[0]])));
  const cmllDone = (s) => blocksDone(s) && !!upToAuf(s, (t) => placed(t, ids.topCorners));
  const sidesDone = (s) => blocksDone(s) && edgesOriented(s) && filled(s, [...ids.topCorners, ...spot('UL'), ...spot('UR')]);
  /** Tìm ngắn nhất chỉ bằng M và U. look: phần của thế cần phân biệt. */
  function bfsMU(s, gens, look, goal) {
    const queue = [{ s, m: [] }], seen = new Set([look(s)]);
    for (let q = 0; q < queue.length; q++) {
      const n = queue[q];
      if (goal(n.s)) return n.m;
      for (const g of gens) { if (n.m.length && n.m[n.m.length - 1][0] === g[0]) continue; const t = apply(n.s, [g]), k = look(t); if (!seen.has(k)) { seen.add(k); queue.push({ s: t, m: [...n.m, g] }); } }
    }
    throw new Error('Không tìm được lời giải cho bước này');
  }
  /** Như sidesDone nhưng tâm trắng ở trên cũng được: so với khối chứ không so với tâm. */
  const HOLDS = ROT.flatMap((y) => [apply(R.solved(), y), apply(R.solved(), [...y, 'x2'])]);
  const sidesAny = (s) => 'UD'.includes(colorOf(s[4])) && SIX.every((n) => 'UD'.includes(colorOf(s[spot(n)[0]]))) && HOLDS.some((h) => [...ids.blocks, ...ids.topCorners, ...spot('UL'), ...spot('UR')].every((p) => s[p] === h[p]));
  const MU = ['M', "M'", 'M2', 'U', "U'", 'U2'], up4 = (s) => SIX.map((n) => +'UD'.includes(colorOf(s[spot(n)[0]]))).join('') + s[4];
  const orientEdges = (s) => bfsMU(s, MU, up4, edgesOriented);
  const sideEdges = (s, goal = sidesDone) => { const r = ref(s), u = r.id[spot('UL')[0]], v = r.id[spot('UR')[0]], k = r.id[spot('UFR')[0]]; return bfsMU(s, MU, (t) => [up4(t), where(t, u), where(t, v), where(t, k)].join(), goal); };
  /** EOLR: định hướng 6 cạnh và đưa hai cạnh trái phải về chỗ trong một chuỗi, tâm nào ở trên cũng được. */
  const eolr = (s) => [sidesDone, sidesAny].map((g) => sideEdges(s, g)).map((m) => [m.length + lastEdges(apply(s, m)).length, m]).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  const lastEdges = (s) => bfsMU(s, ['M', "M'", 'M2', 'U2'], (t) => t.join(), R.isSolved);

  // ---- CFOP nâng cao: chọn cách chèn cặp cuối, COLL ----
  /** Nhiều cách đưa cặp cuối vào ô, cách ngắn đứng trước. */
  function pairWays(s, slot, extra = 3) {
    const r = ref(s), ct = spot('D' + slot)[0], et = spot(slot)[0], macros = pairMacros([slot]), k0 = where(s, r.id[ct]) * 54 + where(s, r.id[et]), goal = ct * 54 + et;
    const dist = new Map([[goal, 0]]), todo = new Set([goal]); // mỗi mảnh đều có mảnh ngược cùng giá nên đi từ đích cũng được
    while (todo.size) { let k = -1, dk = Infinity; for (const c of todo) if (dist.get(c) < dk) { k = c; dk = dist.get(c); } todo.delete(k); for (const m of macros) { const n = m.to[(k / 54) | 0] * 54 + m.to[k % 54], d = dk + m.cost; if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); todo.add(n); } } }
    const out = [], max = dist.get(k0) + extra;
    (function walk(k, d, m, turned) {
      if (k === goal) { out.push(simplify(m)); return; }
      for (const x of macros) { const isU = x.p.length === 1; if (isU && turned) continue; const n = x.to[(k / 54) | 0] * 54 + x.to[k % 54]; if (d + x.cost + dist.get(n) <= max + 1e-9) walk(n, d + x.cost, [...m, ...x.p], isU); }
    })(k0, 0, [], false);
    return out.sort((a, b) => a.length - b.length).slice(0, 12);
  }
  const collDone = (s) => upToAuf(s, (t) => ollDone(t) && placed(t, ids.topCorners));
  /** Tầng cuối theo cách ngắn hơn: có chữ thập thì COLL rồi PLL cạnh, không thì OLL rồi PLL. */
  function topLayer(s) {
    const ways = [], run = (list) => { let t = s; const out = []; for (const [key, table, goal, skip] of list) { if (skip(t)) continue; const c = lookup(t, table, goal); if (!c) return; out.push({ key, ...c }); t = apply(t, c.moves); } ways.push(out); };
    const pllStep = ['pll', R.PLL, solvedAuf, solvedAuf];
    run([['oll', R.OLL, (t) => (ollDone(t) ? [] : null), ollDone], pllStep]);
    if (yellowUp(s, edgeSpots)) run([['coll42', R.COLL, (t) => (collDone(t) ? [] : null), (t) => ollDone(t)], pllStep]);
    const len = (w) => w.reduce((n, g) => n + R.countMoves(g.moves), 0);
    return ways.reduce((a, b) => (len(b) <= len(a) ? b : a));
  }
  const topCost = (s) => topLayer(s).reduce((n, g) => n + R.countMoves(g.moves), 0);

  function solve(state, flow) {
    const stages = [];
    let s = state;
    let back = null; // khi đang giải trên nhãn giả
    const step = (key, title, why, moves, n) => {
      moves = simplify(moves, flow === 'lbl' ? 'Uxyz' : undefined);
      if (!moves.length) return;
      s = apply(s, moves);
      stages.push({ key, title, why, moves, n, back });
    };
    if (R.isSolved(s)) return stages;
    step('orient', 'Cầm khối', 'Đưa tâm vàng lên trên, tâm trắng xuống dưới.', orient(s));
    if (flow === 'lbl') {
      step('cross', 'Chữ thập trắng', 'Đưa từng cạnh trắng xuống đáy, mặt bên khớp với tâm. Xong cạnh nào giữ nguyên cạnh đó.', crossByEdge(s));
      step('corners', '4 góc trắng', "Đưa góc lên ngay trên ô của nó rồi lặp R U R' U' đến khi vào đúng.", firstCorners(s));
      step('middle', 'Tầng giữa', 'Tìm cạnh không có màu vàng ở tầng trên, khớp với tâm rồi đẩy sang phải hoặc trái.', middleEdges(s));
      step('ycross', 'Chữ thập vàng - mặt trên', "Mở bằng F, làm R U R' U' một hoặc hai lần, rồi đóng bằng F'. Chỉ có tâm thì làm lần lượt cả hai.", macro(s, AUF, [A.line, A.line2], topCross));
      step('yedges', 'Chữ thập vàng - mặt bên', "Dùng R U R' U R U2 R' để đổi chỗ các cạnh tới khi khớp hết tâm.", macro(s, ROT, [A.sune], edgesMatch));
      step('ycorners', 'Đặt góc vàng', "Cầm góc đã đúng chỗ ở trước bên phải, làm U R U' L' U R' U' L (Đan) 1 hoặc 2 lần. Chưa góc nào đúng thì làm Đan một lần trước. Chưa cần đúng chiều.", placeCorners(s));
      step('twist', 'Xoay góc vàng', "Lặp R' D' R D cho từng góc, chỉ xoay U để đổi góc. Đừng xoay cả khối.", twistCorners(s));
      return stages;
    }
    if (flow === 'rouxf' || flow === 'rouxx') {
      const pro = flow === 'rouxx', view = (turn) => { const v = relabel(s, turn), b = back; s = v.s; back = b ? v.back.map((id) => b[id]) : v.back; };
      if (pro) {
        const m = firstBlock8(s);
        step('rx-fb', 'Khối trái', 'Đáy trắng hay vàng đều được nên có tám khối để chọn, lấy khối ngắn nhất.', m);
        if (m[0] === 'x2') view('x2');
      } else step('rx-fb', 'Khối trái', 'Ghép cạnh đáy với một cặp thành ô vuông, rồi thêm cặp còn lại. Chọn màu bên trái nào cho ngắn nhất.', firstBlock(s));
      const even = secondBlock(s), odd = pro && !blocksDone(s) ? secondBlock(relabel(s, 'R2').s) : null, before = back, skew = !!odd && R.countMoves(odd) + 1 < R.countMoves(even);
      if (skew) view('R2');
      step('rx-sb', 'Khối phải', skew ? 'Khối lệch màu ngắn hơn nên làm khối đó trước. Cuối cùng một nước R2 sẽ khớp hai khối lại.' : 'Làm khối bên phải chỉ bằng R, r, U và M để không đụng khối trái.', skew ? odd : even);
      if (!cmllDone(s)) { const c = lookup(s, R.CMLL, (t) => (cmllDone(t) ? [] : null)); step('rx-cmll', c.name, 'Nhận hình góc vàng rồi so màu mặt bên: một công thức là xong cả 4 góc.', c.moves); }
      if (pro) step('rx-eolr', 'EOLR', 'Vừa lật các cạnh sai vừa đưa hai cạnh trái phải về chỗ, tâm trắng hay vàng ở trên đều được.', eolr(s));
      else {
        step('rx-eo', 'Định hướng cạnh', 'Chỉ dùng M và U, đưa ô vàng và trắng của 6 cạnh còn lại quay lên hoặc xuống.', orientEdges(s));
        step('rx-lr', 'Hai cạnh trái phải', 'Gom hai cạnh bên xuống đáy rồi đưa lên cùng lúc, tầng trên khớp luôn với tâm.', sideEdges(s));
      }
      step('rx-ep', 'Bốn cạnh giữa', 'Chỉ còn M và U2.', lastEdges(s));
      if (skew) { const real = back; s = s.map((id) => real[id]); if (before) { const fwd = []; before.forEach((id, v) => (fwd[id] = v)); s = s.map((id) => fwd[id]); } back = before; step('rx-nm', 'Khớp lại hai khối', 'Mọi thứ đã xong, chỉ còn khối phải lệch nửa vòng.', ['R2']); }
      return stages;
    }
    if (flow === 'roux') {
      step('rx-fb', 'Khối trái', 'Ghép cạnh đáy với một cặp thành ô vuông, rồi thêm cặp còn lại. Chọn màu bên trái nào cho ngắn nhất.', firstBlock(s));
      step('rx-sb', 'Khối phải', 'Làm khối bên phải chỉ bằng R, r, U và M để không đụng khối trái.', secondBlock(s));
      if (!yellowUp(s, [0, 2, 6, 8])) step('rx-co', 'Lật 4 góc', 'Nhìn 4 góc vàng ở mặt trên, kệ các cạnh.', macro(s, AUF, CORNER_OLL, (t) => (blocksDone(t) && yellowUp(t, [0, 2, 6, 8]) ? [] : null), 1));
      step('rx-cp', 'Đổi chỗ 4 góc', 'Có cặp góc cùng màu thì dùng T perm, không có thì dùng Y perm.', macro(s, AUF, [pll.T, pll.Y], (t) => (cmllDone(t) ? [] : null), 1));
      step('rx-eo', 'Định hướng cạnh', 'Chỉ dùng M và U, đưa ô vàng và trắng của 6 cạnh còn lại quay lên hoặc xuống.', orientEdges(s));
      step('rx-lr', 'Hai cạnh trái phải', 'Gom hai cạnh bên xuống đáy rồi đưa lên cùng lúc, tầng trên khớp luôn với tâm.', sideEdges(s));
      step('rx-ep', 'Bốn cạnh giữa', 'Chỉ còn M và U2.', lastEdges(s));
      return stages;
    }
    const full = flow !== 'cfop2', pro = flow === 'cfopx';
    step('cross', 'Chữ thập trắng', 'Giải thẳng ở đáy trong ít nước nhất. Khi ngắm trước hãy cố nhìn hết chuỗi này.', crossOptimal(s));
    for (let n = 1; !f2lDone(s); n++) {
      const open = SLOTS.filter((k) => !slotDone(s, k));
      if (pro && open.length === 1) {
        const m = pairWays(s, open[0]).map((w) => [w.length + topCost(apply(s, w)), w]).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
        step('f2l', 'F2L cặp {n}', 'Cặp cuối: trong các cách chèn, chọn cách để lại tầng vàng dễ nhất.', m, n);
        continue;
      }
      const m = nextPair(s, !full);
      step('f2l', 'F2L cặp {n}', full ? 'Chọn cặp nào ngắn nhất, chèn thẳng vào ô không cần xoay khối.' : 'Xoay khối để ô cần giải nằm ở trước bên phải, ghép góc với cạnh rồi chèn vào.', m, n);
    }
    if (pro) {
      for (const g of topLayer(s)) step(g.key, g.name, { oll: 'Nhìn hình màu vàng, làm một công thức là vàng hết mặt trên.', coll42: 'Đã có chữ thập: một công thức vừa lật vừa đưa góc về đúng chỗ, sau đó chỉ còn 4 cạnh.', pll: 'Nhìn màu ở các mặt bên để nhận ra trường hợp, xong là khối được giải.' }[g.key], g.moves);
    } else if (full) {
      if (!ollDone(s)) { const c = lookup(s, R.OLL, (t) => (ollDone(t) ? [] : null)); step('oll', c.name, 'Nhìn hình màu vàng, làm một công thức là vàng hết mặt trên.', c.moves); }
      if (!solvedAuf(s)) { const c = lookup(s, R.PLL, solvedAuf); step('pll', c.name, 'Nhìn màu ở các mặt bên để nhận ra trường hợp, xong là khối được giải.', c.moves); }
    } else {
      step('eoll', 'OLL cạnh', 'Tạo chữ thập vàng bằng một công thức.', macro(s, AUF, EDGE_OLL, topCross, 1));
      step('coll', 'OLL góc', 'Vàng hết mặt trên, 7 trường hợp.', macro(s, AUF, CORNER_OLL, (t) => (ollDone(t) ? [] : null), 1));
      step('cpll', 'PLL góc', 'Có cặp góc cùng màu thì dùng T perm, không có thì dùng Y perm.', macro(s, AUF, [pll.T, pll.Y], cornersPermuted, 1));
      step('epll', 'PLL cạnh', 'Hoán vị các cạnh còn lại bằng Ua, Ub, H hoặc Z.', macro(s, AUF, [pll.Ua, pll.Ub, pll.H, pll.Z], solvedAuf, 1));
    }
    step('auf', 'Căn tầng trên', 'Xoay tầng trên cho khớp với tâm.', solvedAuf(s) || []);
    return stages;
  }

  /** 41 trường hợp F2L ở ô trước-phải, tự sinh từ bộ giải cặp. */
  function buildF2L() {
    const [c0] = spot('DFR'), [e0] = spot('FR');
    const macros = pairMacros(['FR']), start = { s: R.solved() }, seen = new Map([[c0 * 54 + e0, start.s]]), queue = [start.s];
    while (queue.length) {
      const s = queue.shift();
      for (const m of macros) { const n = apply(s, m.p), k = where(n, c0) * 54 + where(n, e0); if (!seen.has(k)) { seen.set(k, n); queue.push(n); } }
    }
    const used = new Set([c0 * 54 + e0]), out = [];
    for (const [k, s] of seen) {
      if (used.has(k)) continue;
      const orbit = AUF.map((u) => apply(s, u));
      orbit.forEach((t) => used.add(where(t, c0) * 54 + where(t, e0)));
      const alg = bestOf(orbit.map((t) => solvePair(t, 'FR', ['FR'])));
      const v = apply(R.solved(), R.invert(alg)), cUp = R.facelets[where(v, c0)].pos[1] === 1, eUp = R.facelets[where(v, e0)].pos[1] === 1;
      const white = letter(where(v, c0));
      const group = cUp && eUp ? (white === 'U' ? 'Góc trên, trắng ngửa lên' : 'Góc trên, trắng quay ngang') : cUp ? 'Cạnh đã nằm trong ô' : eUp ? 'Góc đã nằm trong ô' : 'Cả hai kẹt trong ô';
      out.push({ alg: alg.join(' '), group });
    }
    const order = ['Góc trên, trắng quay ngang', 'Góc trên, trắng ngửa lên', 'Góc đã nằm trong ô', 'Cạnh đã nằm trong ô', 'Cả hai kẹt trong ô'];
    out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.alg.split(' ').length - b.alg.split(' ').length);
    return out.map((c, i) => ({ id: 'f2l' + (i + 1), name: 'F2L ' + (i + 1), ...c }));
  }
  R.DRILLS = {
    // Mỗi góc trên vặn ngẫu nhiên, góc cuối bù cho tổng chia hết cho 3 thì hai tầng dưới mới về đúng
    twist: { start: () => { let s = R.solved(), sum = 0; for (let i = 0; i < 4; i++) { const n = i < 3 ? (Math.random() * 3) | 0 : (3 - sum % 3) % 3; sum += n; for (let k = 2 * n; k--;) s = apply(s, A.twist); s = apply(s, 'U'); } return s; }, solve: twistCorners },
    // Cụm Đan làm 1 đến 3 lần ở các thế cầm ngẫu nhiên: gặp đủ thế một góc đúng lẫn chưa góc nào đúng
    ycorners: { start: () => { let s = R.solved(); for (let n = 3; n--;) { const y = ROT[(Math.random() * 4) | 0]; s = apply(s, [...y, ...parse(A.corners), ...R.invert(y)]); } return s; }, solve: placeCorners },
    cross: { start: () => apply(R.solved(), R.scramble()), solve: crossOptimal },
    'rx-fb': { start: () => apply(R.solved(), R.scramble()), solve: firstBlock },
    'rx-fb8': { start: () => apply(R.solved(), R.scramble()), solve: firstBlock8 },
    // Xáo mà giữ khối trái và tâm
    'rx-sb': { start: () => apply(R.solved(), Array.from({ length: 14 }, () => ['R', "R'", 'U', "U'", "M' U M", "M U' M'", "r U r'", "r' U' r"][(Math.random() * 8) | 0]).join(' ')), solve: secondBlock },
  };
  Object.assign(R, { solve, filled, blocksDone, cmllDone, edgesOriented, sidesDone, sidesAny, homeCentres, cornersHome: (s) => !!cornersHome(s), F2L: buildF2L(), ids, topAlgs: A, EDGE_RIGHT, EDGE_LEFT, crossOptimal });
})((globalThis.Rubik = globalThis.Rubik || {}));
