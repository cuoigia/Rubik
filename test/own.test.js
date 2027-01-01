const test = require('node:test'), assert = require('node:assert');
for (const f of ['i18n', 'cube', 'algs', 'solver', 'chunks', 'lessons', 'hands', 'intent', 'own']) require(`../js/${f}.js`);
const R = globalThis.Rubik, FLOWS = ['lbl', 'cfop2', 'cfop', 'cfopx', 'roux', 'rouxf', 'rouxx'];
const types = (c) => R.readColors(c).errors.map((e) => e.type);
const put = (c, from, to) => { const old = from.map((i) => c[i]); to.forEach((p, i) => (c[p] = old[i])); return c; };

test('tô lại đúng màu thì ra đúng thế khối', () => {
  for (let i = 0; i < 200; i++) { const s = R.apply(R.solved(), R.scramble()); assert.deepEqual(R.readColors(R.colorsOf(s)).state, s); }
});
test('khối không thể có thật: nói đúng lỗi', () => {
  for (let i = 0; i < 50; i++) {
    const c = () => R.colorsOf(s), s = R.apply(R.solved(), R.scramble()), [a, b, d] = R.spot('URF'), [e, f] = R.spot('UF'), [g, h] = R.spot('UR');
    assert.deepEqual(types(put(c(), [a, b, d], [b, d, a])), ['twist']);
    assert.deepEqual(types(put(c(), [a, b, d], [d, a, b])), ['twist']);
    assert.deepEqual(types(put(c(), [e, f], [f, e])), ['flip']);
    assert.deepEqual(types(put(c(), [e, f, g, h], [g, h, e, f])), ['swap']);
    assert.ok(types(put(c(), [a, b], [b, a])).includes('piece'), 'góc soi gương không tồn tại');
  }
  const c = R.colorsOf(R.solved()); c[0] = 'D'; assert.deepEqual(types(c), ['count', 'count']);
});
test('mỗi chặng giải dẫn tới một bài có thật, ca tìm được nằm trong lời giải', () => {
  for (let i = 0; i < 12; i++) { const s = R.apply(R.solved(), R.scramble()); for (const f of FLOWS) for (const g of R.solve(s, f)) {
    if (['orient', 'auf'].includes(g.key)) continue;
    const l = R.lessonOf(f, g); assert.ok(l, f + g.key);
    const st = R.FLOWS.find((x) => x.id === l.flow).steps.find((x) => x.id === l.step); assert.ok(st);
    if (['oll', 'pll', 'coll42', 'rx-cmll', 'eoll', 'coll'].includes(g.key)) assert.ok(l.case, f + g.key + g.moves);
    if (l.case) assert.ok(st.cases.some((c) => c.id === l.case));
  } }
});
test('bước nào cũng có dấu hiệu đã xong; nước nào người mới gặp cũng nói được bằng lời', () => {
  for (const f of R.FLOWS) for (const s of f.steps) assert.ok(s.done, s.id);
  const t = new Set(R.FLOWS.flatMap((f) => f.steps.filter((s) => ['basics', 'lbl'].includes(f.id) || s.id === 'wide').flatMap((s) => s.cases.flatMap((c) => R.parse(c.alg)))));
  for (let i = 0; i < 40; i++) R.solve(R.apply(R.solved(), R.scramble()), 'lbl').forEach((g) => g.moves.forEach((m) => t.add(m)));
  for (const m of t) assert.doesNotMatch(R.moveWords(m), /undefined/, m);
  assert.equal(R.moveWords('U'), 'Tầng trên qua trái'); assert.equal(R.moveWords("L'"), 'Cột trái đi lên'); assert.equal(R.moveWords("D"), 'Tầng đáy qua phải');
});
test('lời mô tả khớp với chiều xoay thật', () => {
  const dir = { R: ['F', 'U'], L: ['F', 'D'], M: ['F', 'D'], r: ['F', 'U'], x: ['F', 'U'], U: ['F', 'L'], y: ['F', 'L'], D: ['F', 'R'] }, say = { U: 'đi lên', D: 'đi xuống', L: 'qua trái', R: 'qua phải' };
  for (const [m, [from, to]] of Object.entries(dir)) { const i = { R: 23, r: 23, x: 22, y: 22, L: 21, M: 22, U: 19, D: 25 }[m]; assert.equal(R.facelets[i].face, from); assert.equal(R.facelets[R.move(m).to[i]].face, to, m); assert.ok(R.moveWords(m).endsWith(say[to]), m); }
  assert.equal(R.facelets[R.move('B').to[1]].face, 'L'); assert.ok(R.moveWords('B').endsWith('hàng trên qua trái'));
});
