const test = require('node:test'), assert = require('node:assert');
for (const f of ['i18n', 'cube', 'algs', 'solver', 'chunks', 'lessons']) require(`../js/${f}.js`);
const R = globalThis.Rubik;
const show = (alg) => { const t = R.parse(alg); return R.chunks(t).map((h) => h.name || t.slice(h.from, h.to).join(' ')); };
const all = R.FLOWS.flatMap((f) => f.steps.flatMap((s) => s.cases.map((c) => ({ f, s, c }))));
test('nhận ra cụm trong các công thức quen thuộc', () => {
  assert.deepEqual(show("F R U R' U' F'"), ['F', 'Vẫy', "F'"]);
  assert.deepEqual(show("R U R' U' R' F R F'"), ['Vẫy', 'Búa']);
  assert.deepEqual(show("R U R' U R U2 R'"), ['Cá']);
  assert.deepEqual(show("r U R' U' r' F R F'"), ['Quạt', 'Vồ']);
  assert.deepEqual(show("R U2 R2 F R F'"), ['Nhấc + Búa']);
  assert.deepEqual(show("R U R' U' R' F R2 U' R' U' R U R' F'"), ['Vẫy', 'Gõ + Nhấc', "U'", 'Nhấc', "F'"]);
  assert.deepEqual(show("U R U' R' U' F' U F"), ['Rụt', "U'", 'Hé']);
});
test('mỗi cụm cha mở ra thành cụm con đứng trước nó trong cùng nhà', () => {
  const open = (c) => { const t = R.parse(c.alg); return R.chunks(t, 0, t.length, c.name).map((h) => h.name || t.slice(h.from, h.to).join(' ')); };
  const cs = R.FLOWS[0].steps.find((s) => s.id === 'triggers').cases, by = Object.fromEntries(cs.map((c) => [c.name, open(c)]));
  assert.deepEqual([by['Vẫy'], by['Rụt'], by['Cá'], by['Tôm']], [['Nhấc', "U'"], ['U', 'Nhấc'], ['Nhấc', 'U', 'Nhấc'], ['Nhấc', "U'", 'Nhấc']]);
  assert.deepEqual([by['Chào'], by['Lui'], by['Búa'], by['Kìm']], [['Nâng', 'U'], ["U'", 'Nâng'], ['Gõ', "F'"], ['F', 'Gõ']]);
  cs.filter((c) => c.group.startsWith('Nhà')).forEach((c, i, a) => { const first = a.find((x) => x.group === c.group); assert.ok(c === first || by[c.name].includes(first.name)); });
});
test('cụm nối liền nhau, đủ mọi nước, và cụm nào cũng được dạy', () => {
  const taught = JSON.stringify(R.FLOWS);
  for (const n of R.CHUNK_NAMES) assert.ok(taught.includes(n), 'chưa dạy ' + n);
  // Cụm dính nhau phải cho đúng kết quả của hai cụm làm liền
  const seqOf = Object.fromEntries(R.FLOWS.flatMap((f) => f.steps).filter((s) => ['triggers', 'wide'].includes(s.id)).flatMap((s) => s.cases).map((c) => [c.name, c.alg]));
  let fused = 0;
  for (const { c } of all) for (const h of R.chunks(R.parse(c.alg))) if (h.name.includes(' + ')) {
    const [a, b] = h.name.split(' + '), part = R.parse(c.alg).slice(h.from, h.to), alts = (n) => (['Nhấc', 'Nhún', 'Nâng', 'Hé'].includes(n) ? ['U', "U'", 'U2'].map((u) => { const t = seqOf[n].split(' '); return [t[0], u, t[2]].join(' '); }) : n === 'Gõ' ? ["R' F R", "R' F' R"] : [n === 'Múc' ? "R' D' R D" : seqOf[n]]);
    fused++; assert.ok(alts(a).some((x) => alts(b).some((y) => R.apply(R.solved(), `${x} ${y}`).join() === R.apply(R.solved(), part).join())), h.name + ' ' + part);
  }
  assert.ok(fused > 5);
  for (const { c } of all) { const t = R.parse(c.alg); let i = 0; for (const h of R.chunks(t)) { assert.equal(h.from, i); assert.ok(h.to > i); i = h.to; } assert.equal(i, t.length); }
  // Tên trong bài phải đúng là cụm mà app nhận ra
  for (const c of R.FLOWS[0].steps.find((s) => s.id === 'triggers').cases.filter((x) => x.group !== 'Ghép cụm thành công thức')) assert.deepEqual(show(c.alg), [c.name]);
});
test('độ phủ của cụm', () => {
  for (const id of ['oll', 'pll', 'f2l41']) {
    let has = 0, cov = 0, n = 0, cs = 0;
    for (const { c } of all.filter((x) => x.s.id === id)) { const t = R.parse(c.alg), h = R.chunks(t).filter((x) => x.name); cs++; if (h.length) has++; n += t.length; cov += h.reduce((a, x) => a + x.to - x.from, 0); }
    console.log(id, `ca có cụm ${has}/${cs}, phủ ${Math.round((100 * cov) / n)}% số nước`); assert.ok(has);
  }
});
test('tên cụm tiếng Việt chỉ một âm tiết và không trùng nhau', () => {
  for (const n of R.CHUNK_NAMES) assert.match(n, /^\p{Lu}\p{Ll}*$/u); // CHUNK_NAMES đã bỏ trùng
  assert.equal(R.CHUNK_NAMES.length, 16);
});
