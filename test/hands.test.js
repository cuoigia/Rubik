const test = require('node:test'), assert = require('node:assert');
for (const f of ['cube', 'algs', 'solver', 'lessons', 'hands']) require(`../js/${f}.js`);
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
