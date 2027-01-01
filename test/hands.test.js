const test = require('node:test'), assert = require('node:assert');
for (const f of ['i18n', 'cube', 'algs', 'solver', 'chunks', 'lessons', 'hands']) require(`../js/${f}.js`);
const R = globalThis.Rubik;
const regrips = (p) => p.slice(1).reduce((n, s) => n + s.regrip.length, 0);

test('cụm quen thuộc không phải đổi thế cầm', () => {
  for (const a of ["R U R' U'", "R U R' U R U2 R'", "R' F R F'", "L' U' L U", 'M2 U M U2 M\' U M2']) assert.equal(regrips(R.fingerPlan(a)), 0, a);
  const p = R.fingerPlan("R U R' U'");
  assert.equal(p[0].grip.R, -1); // bắt đầu với ngón cái phải ở đáy
  assert.deepEqual(p.map((s) => [s.act.hand, (s.act.fingers || ['wrist'])[0]]), [['R', 'wrist'], ['R', 'index'], ['R', 'wrist'], ['L', 'index']]);
});
test('mọi công thức có kế hoạch tay liền mạch, đúng nước xoay', () => {
  const algs = [...R.OLL, ...R.PLL, ...R.F2L, ...R.FLOWS.flatMap((f) => f.steps.flatMap((s) => s.cases))].map((c) => c.alg);
  for (const f of 'URFDLBMESurfdlbxyz') algs.push(f, f + "'", f + '2');
  for (const a of algs) {
    const p = R.fingerPlan(a), t = R.parse(a);
    assert.equal(p.length, t.length, a);
    p.forEach((s, i) => {
      const m = R.move(t[i]);
      assert.equal((s.turns - m.turns) % 4, 0, a);
      for (const h of ['R', 'L']) assert.ok(Math.abs(s.after[h]) <= 1);
      if (s.act.type === 'finger') {
        assert.equal(s.grip[s.act.hand], 0, a);
        // điểm chạm phải nằm trên lớp đang xoay
        assert.ok(m.layers.includes(Math.max(-1, Math.min(1, Math.round(s.act.at[m.axis])))), a + ' ' + t[i]);
      }
      if (i) for (const h of ['R', 'L']) assert.equal(s.regrip.includes(h), s.grip[h] !== p[i - 1].after[h]);
      assert.ok(R.fingerText(p, i));
    });
  }
});
test('điểm chạm chuẩn: ô nằm trên lớp xoay và bị kéo/đẩy đúng hướng', () => {
  const want = { U: 'R index UBR B', "U'": 'L index UBL B', D: 'L ring DBL B', "D'": 'R ring DBR B', F: 'R index UFR U', "F'": 'L index UFL U', B: 'L index UBL U', "B'": 'R index UBR U', "M'": 'L ring DB B', M: 'R index UB U' };
  for (const [t, w] of Object.entries(want)) { const a = R.fingerPlan(t)[0].act; assert.equal([a.hand, a.fingers[0], a.piece, a.face].join(' '), w, t); }
  // Hướng ngón đẩy = hướng ô thật sự di chuyển
  const DIR = { 'sang phải': [0, 1], 'sang trái': [0, -1], 'xuống': [1, -1], 'ra sau': [2, -1], 'về phía mình': [2, 1] };
  for (const [key, list] of Object.entries(R.TRICKS)) for (const k of list) {
    const m = R.move(key[0] + (key[1] === '+' ? '' : "'")), i = R.spot(k.piece)[k.piece.indexOf(k.face)], f = R.facelets[i], a = [0, 0, 0];
    assert.notEqual(m.to[i], i, key + ' ô không thuộc lớp xoay');
    a[m.axis] = -m.turns; // vận tốc = trục × vị trí
    const p = f.pos.map((v, j) => v + f.normal[j] * 0.5), v = [a[1] * p[2] - a[2] * p[1], a[2] * p[0] - a[0] * p[2], a[0] * p[1] - a[1] * p[0]];
    const hits = Object.entries(DIR).filter(([n]) => k.how.includes(n));
    assert.ok(hits.length, k.how);
    for (const [n, [ax, s]] of hits) assert.ok(v[ax] * s > 0, `${key} ${k.piece} ${n}`);
  }
});
test('U và M liền nhau dùng hai tay khác nhau', () => {
  for (const a of ["M2 U M2 U2 M2 U M2", "M2 U M U2 M' U M2"]) { const p = R.fingerPlan(a); for (let i = 1; i < p.length; i++) assert.notEqual(p[i].act.hand, p[i - 1].act.hand, a); }
});
