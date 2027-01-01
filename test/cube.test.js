const test = require('node:test'), assert = require('node:assert');
require('../js/cube.js'); require('../js/algs.js'); require('../js/solver.js'); require('../js/chunks.js'); require('../js/lessons.js');
const R = globalThis.Rubik;
const AUF = [[], ['U'], ['U2'], ["U'"]];
const base = R.solved();
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

test('nước xoay: bậc và quan hệ cơ bản', () => {
  for (const f of 'URFDLBMESurfdlbxyz') {
    assert.deepEqual(R.apply(base, [f, f, f, f]), base);
    assert.deepEqual(R.apply(base, [f, f + "'"]), base);
    assert.deepEqual(R.apply(base, [f, f]), R.apply(base, [f + '2']));
    for (const t of [f, f + "'", f + '2']) { const m = R.move(t); assert.equal(R.tokenOf(m.axis, m.layers, m.turns), t); }
  }
  let s = base; for (let i = 0; i < 6; i++) s = R.apply(s, "R U R' U'");
  assert.deepEqual(s, base);
  let n = 0; s = base; do { s = R.apply(s, 'R U'); n++; } while (s.join() !== base.join());
  assert.equal(n, 105);
  assert.deepEqual(R.apply(base, 'r'), R.apply(base, 'L x'));
  assert.deepEqual(R.apply(base, "R M' L'"), R.apply(base, 'x'));
  // R đưa cạnh trước-phải lên trên-phải
  assert.equal(R.apply(base, 'R')[R.spot('UR')[0]], R.spot('FR')[0]);
});

const keepsF2L = (s) => R.placed(s, R.ids.f2l) && s[4] === 4 && s[22] === 22;
test('57 OLL phủ kín 215 trạng thái định hướng', () => {
  const seen = new Map();
  for (const c of R.OLL) {
    const s = R.apply(base, R.invert(c.alg));
    assert.ok(keepsF2L(s), c.name);
    for (const u of AUF) {
      const k = R.apply(s, u).map((v, p) => (R.facelets[p].pos[1] === 1 ? +(R.colorOf(v) === 'U') : '')).join('');
      assert.ok(!seen.has(k) || seen.get(k) === c.name, c.name + ' trùng ' + seen.get(k));
      seen.set(k, c.name);
    }
  }
  assert.equal(R.OLL.length, 57); assert.equal(seen.size, 215);
});
test('21 PLL phủ kín 284 trạng thái hoán vị', () => {
  const seen = new Map();
  for (const c of R.PLL) {
    assert.ok(keepsF2L(R.apply(base, R.invert(c.alg))), c.name);
    for (const u of AUF) for (const v of AUF) {
      const s = R.apply(base, [...u, ...R.invert(c.alg), ...v]), k = s.join();
      assert.ok(R.ids.topFace.every((p) => R.colorOf(s[p]) === 'U'), c.name);
      assert.ok(!seen.has(k) || seen.get(k) === c.name, c.name + ' trùng ' + seen.get(k));
      seen.set(k, c.name);
    }
  }
  assert.equal(R.PLL.length, 21); assert.equal(seen.size, 284);
});
test('41 F2L: đủ, chỉ đụng tới ô trước-phải', () => {
  assert.equal(R.F2L.length, 41);
  const own = [...R.spot('DFR'), ...R.spot('FR')], others = R.ids.f2l.filter((i) => !own.includes(i));
  for (const c of R.F2L) {
    const s = R.apply(base, R.invert(c.alg));
    assert.ok(R.placed(s, others), c.name); assert.ok(!R.placed(s, own), c.name);
  }
});
test('bộ giải giải được mọi khối xáo và flow khó thì ít nước hơn', () => {
  const avg = {};
  const N = 300;
  for (let i = 0; i < N; i++) {
    let s = R.apply(base, R.scramble(25, rnd));
    if (i % 3 === 0) s = R.apply(s, ['x', "z'", 'M', 'y'].slice(0, 1 + (i % 4)));
    for (const flow of ['lbl', 'cfop2', 'cfop', 'cfopx', 'roux', 'rouxf', 'rouxx']) {
      let t = s, n = 0;
      for (const g of R.solve(s, flow)) { t = R.apply(t, g.moves); n += R.countMoves(g.moves); }
      assert.ok(R.isSolved(t), flow);
      avg[flow] = (avg[flow] || 0) + n / N;
    }
  }
  console.log('số nước trung bình', avg);
  assert.ok(avg.lbl > avg.cfop2 && avg.cfop2 > avg.cfop && avg.cfop > avg.cfopx && avg.roux < avg.cfop2 && avg.rouxf < avg.roux && avg.rouxx < avg.rouxf);
  for (const f of R.FLOWS.slice(1)) assert.ok(Math.abs(f.moves - avg[f.id]) < 2.5, `${f.id}: menu ghi ${f.moves}, đo được ${avg[f.id]}`);
  assert.deepEqual(R.solve(base, 'cfop'), []);
});
test('chữ thập trắng cơ bản: từng cạnh một, không đụng cạnh đã xong, không xoay D', () => {
  let most = 0;
  for (let i = 0; i < 200; i++) {
    const s = R.apply(base, R.scramble(25, rnd)), g = R.solve(s, 'lbl')[0];
    if (g.key !== 'cross') continue;
    most = Math.max(most, g.moves.length);
    assert.ok(g.moves.every((m) => m[0] !== 'D')); assert.ok(R.placed(R.apply(s, g.moves), R.ids.cross));
  }
  console.log('chữ thập dài nhất', most);
});
test('mọi ca trong bài học bắt đầu chưa xong và công thức đưa tới đích', () => {
  const seen = new Set();
  for (const st of new Set(R.FLOWS.flatMap((f) => f.steps))) if (st.id !== 'tri') for (const c of st.cases) { // bước 0 dùng chung cụm giữa các mức
    assert.ok(!seen.has(c.id), 'trùng id ' + c.id); seen.add(c.id);
    if (!st.goal) continue;
    const s = R.caseState(c), goal = R.GOALS[st.goal];
    assert.ok(!goal(s), c.id + ' đã xong sẵn'); assert.ok(goal(R.apply(s, c.alg)), c.id);
  }
});
test('40 COLL phủ kín mọi thế góc khi đã có chữ thập vàng', () => {
  // Ghi chỗ và chiều 4 góc, bỏ qua việc xoay tầng trên trước hay sau công thức
  const C = ['UFR', 'UFL', 'UBL', 'UBR'].map(R.spot).flat(), key = (s) => AUF.flatMap((u) => AUF.map((v) => { const m = R.apply(base, v), t = R.apply(s, u); return C.map((p) => m[t[p]]).join(); })).sort()[0];
  const seen = new Map();
  for (const c of R.COLL) {
    const s = R.apply(base, R.invert(c.alg)), k = key(s);
    assert.ok(keepsF2L(s) && [1, 3, 5, 7].every((p) => R.colorOf(s[p]) === 'U'), c.name); assert.ok(!seen.has(k), c.name + ' trùng ' + seen.get(k)); seen.set(k, c.name);
  }
  const all = new Set([key(base)]), queue = [base];
  while (queue.length) { const s = queue.pop(); for (const c of [...R.COLL, ...R.PLL]) for (const u of AUF) { const t = R.apply(R.apply(s, u), c.alg), k = key(t); if (!all.has(k)) { all.add(k); queue.push(t); } } }
  assert.equal(R.COLL.length, 40); assert.equal(all.size, 43); // 40 và 3 thế góc đã ngửa: xong, đổi hai góc kề, đổi hai góc chéo
});
test('Roux: 9 hình định hướng cạnh là đủ, khối phải không đụng khối trái', () => {
  const E = ['UF', 'UR', 'UB', 'UL', 'DF', 'DB'].map((n) => R.spot(n)[0]), look = (s) => E.map((p) => +!'UD'.includes(R.colorOf(s[p]))).join(''), have = new Set();
  for (const c of R.FLOWS.find((f) => f.id === 'roux').steps.find((s) => s.id === 'rx-eo').cases) {
    const s = R.caseState(c), k = look(s), n = (t) => [...t].filter((x) => x === '1').length;
    assert.equal(c.name, `EO ${n(k.slice(0, 4))}/${n(k.slice(4))}`);
    for (const u of AUF) for (const y of [[], ['y'], ['y2'], ["y'"]]) have.add(look(R.apply(R.apply(s, u), y)).slice(0, 6));
  }
  // y và y' đưa cạnh đáy trước, sau ra hai bên nên chỉ nhận các thế có số cạnh sai chẵn
  for (let i = 1; i < 64; i++) { const k = i.toString(2).padStart(6, '0'); if ([...k].filter((x) => x === '1').length % 2 === 0) assert.ok(have.has(k), k); }
  for (let i = 0; i < 40; i++) { const s = R.DRILLS['rx-sb'].start(); assert.ok(R.filled(s, R.ids.blockL) && R.homeCentres(s)); const m = R.DRILLS['rx-sb'].solve(s); assert.ok(R.blocksDone(R.apply(s, m))); assert.ok(m.every((x) => 'RrUM'.includes(x[0]))); }
});
test('42 CMLL phủ kín mọi thế góc, chỉ giữ hai khối', () => {
  const C = ['UFR', 'UFL', 'UBL', 'UBR'].map(R.spot).flat(), key = (s) => AUF.flatMap((u) => AUF.map((v) => { const m = R.apply(base, v), t = R.apply(s, u); return C.map((p) => m[t[p]]).join(); })).sort()[0];
  const seen = new Set([key(base)]), coll = new Map(R.COLL.map((c) => [c.name.slice(5), key(R.caseState(c))]));
  for (const c of R.CMLL) {
    const s = R.caseState(c), k = key(s), n = c.name.slice(5);
    assert.ok(R.blocksDone(s) && !R.cmllDone(s) && R.cmllDone(R.apply(s, c.alg)), c.name); assert.ok(!seen.has(k), c.name); seen.add(k);
    if (coll.has(n)) assert.equal(k, coll.get(n), c.name + ' phải cùng thế góc với COLL cùng tên');
    if (c.same) assert.equal(c.alg, R.COLL.find((x) => x.name === c.same).alg);
  }
  assert.equal(seen.size, 43);
});
test('Roux nâng cao: đáy vàng, khối lệch và tâm trắng ở trên đều giải xong', () => {
  let flip = 0, skew = 0, white = 0;
  for (let i = 0; i < 40; i++) {
    let s = R.apply(base, R.scramble());
    for (const g of R.solve(s, 'rouxx')) {
      if (g.moves[0] === 'x2' && g.key === 'rx-fb') flip++; if (g.key === 'rx-nm') skew++;
      s = R.apply(s, g.moves); if (g.key === 'rx-eolr' && R.colorOf(s[4]) !== R.colorOf(g.back ? g.back[4] : 4)) white++;
    }
    assert.ok(R.isSolved(s));
  }
  assert.ok(flip && skew && white, [flip, skew, white].join());
});
