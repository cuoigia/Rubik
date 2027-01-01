const test = require('node:test'), assert = require('node:assert');
for (const f of ['i18n', 'cube', 'algs', 'solver', 'chunks', 'lessons']) require(`../js/${f}.js`);
const R = globalThis.Rubik;
const show = (alg) => { const t = R.parse(alg); return R.chunks(t).map((h) => h.name || t.slice(h.from, h.to).join(' ')); };
const TR = R.TRIGGERS, minus = (c) => new Set(R.CHUNK_NAMES.filter((n) => n !== c.name));
const all = R.FLOWS.flatMap((f) => f.steps.flatMap((s) => s.cases.map((c) => ({ f, s, c }))));
test('nhận ra cụm trong các công thức quen thuộc', () => {
  assert.deepEqual(show("F R U R' U' F'"), ['F', 'Vẫy', "F'"]);
  assert.deepEqual(show("R U R' U' R' F R F'"), ['Vẫy', 'Búa']);
  assert.deepEqual(show("R U R' U R U2 R'"), ['Cá']);
  assert.deepEqual(show("r U R' U' r' F R F'"), ['Quạt', 'Cuốc']);
  assert.deepEqual(show("R U2 R2 F R F'"), ['Nhấc + Búa']);
  assert.deepEqual(show("R U R' U' R' F R2 U' R' U' R U R' F'"), ['Vẫy', 'Gõ + Nhấc', "U'", 'Nhấc', "F'"]);
  assert.deepEqual(show("U R U' R' U' F' U F"), ['Rút', "U'", 'Hé']);
});
test('mỗi cụm cha mở ra thành cụm con đứng trước nó trong cùng nhà', () => {
  const open = (c) => { const t = R.parse(c.alg); return R.chunks(t, 0, t.length, minus(c)).map((h) => h.name || t.slice(h.from, h.to).join(' ')); };
  const cs = TR, by = Object.fromEntries(cs.map((c) => [c.name, open(c)]));
  assert.deepEqual([by['Vẫy'], by['Rút'], by['Cá'], by['Tôm']], [['Nhấc', "U'"], ['U', 'Nhấc'], ['Nhấc', 'U', 'Nhấc'], ['Nhấc', "U'", 'Nhấc']]);
  assert.deepEqual([by['Chào'], by['Lui'], by['Búa'], by['Kìm']], [['Giơ', 'U'], ["U'", 'Giơ'], ['Gõ', "F'"], ['F', 'Gõ']]);
  cs.filter((c) => c.group.startsWith('Nhà') && !/^r/.test(c.alg)).forEach((c, i, a) => { const first = a.find((x) => x.group === c.group); assert.ok(c === first || by[c.name].includes(first.name)); });
});
test('cụm nối liền nhau, đủ mọi nước, và cụm nào cũng được dạy', () => {
  for (const f of R.FLOWS) { const line = []; for (let x = f; x; x = R.FLOWS.find((y) => y.id === x.after)) line.push(...x.steps.flatMap((s) => s.teach || [])); assert.equal(new Set(line).size, line.length, f.id + ': mỗi nhánh dạy một cụm đúng một lần'); }
  assert.deepEqual([...new Set(R.FLOWS.flatMap((f) => f.steps).flatMap((s) => s.teach || []))].sort(), [...R.CHUNK_NAMES].sort()); assert.deepEqual(TR.map((c) => c.name).sort(), [...R.CHUNK_NAMES].sort());
  // Cụm dính nhau phải cho đúng kết quả của hai cụm làm liền
  const seqOf = Object.fromEntries(TR.map((c) => [c.name, c.alg]));
  let fused = 0;
  for (const { c } of all) for (const h of R.chunks(R.parse(c.alg))) if (h.name.includes(' + ')) {
    const [a, b] = h.name.split(' + '), part = R.parse(c.alg).slice(h.from, h.to), alts = (n) => (['Nhấc', 'Nhún', 'Giơ', 'Hé'].includes(n) ? ['U', "U'", 'U2'].map((u) => { const t = seqOf[n].split(' '); return [t[0], u, t[2]].join(' '); }) : n === 'Gõ' ? ["R' F R", "R' F' R"] : [n === 'Múc' ? "R' D' R D" : seqOf[n]]);
    fused++; assert.ok(alts(a).some((x) => alts(b).some((y) => R.apply(R.solved(), `${x} ${y}`).join() === R.apply(R.solved(), part).join())), h.name + ' ' + part);
  }
  assert.ok(fused > 5);
  for (const { c } of all) { const t = R.parse(c.alg); let i = 0; for (const h of R.chunks(t)) { assert.equal(h.from, i); assert.ok(h.to > i); i = h.to; } assert.equal(i, t.length); }
  // Tên trong bài phải đúng là cụm mà app nhận ra
  for (const c of TR) assert.deepEqual(show(c.alg), [c.name]);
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
test('cụm được dạy trước khi dùng, cụm con không sau cụm cha, chỉ dạy cụm mà bước đó dùng', () => {
  const names = (alg, only) => { const t = R.parse(alg); return R.chunks(t, 0, t.length, only).flatMap((h) => (h.name ? h.name.split(' + ') : [])); };
  for (const f of R.FLOWS) for (const s of f.steps) {
    const got = R.learned(f.id, s.id), used = new Set(s.cases.flatMap((c) => names(c.alg, got)));
    for (const n of s.teach || []) {
      const c = TR.find((x) => x.name === n), kids = names(c.alg, minus(c)), parents = (s.teach || []).filter((m) => { const d = TR.find((x) => x.name === m); return d !== c && (names(d.alg, minus(d)).includes(n) || d.alg.replace(/r/g, 'R') === c.alg); }); // cha có thể là bản hai lớp: Búa, Cuốc
      for (const k of kids) assert.ok(got.has(k), `${s.id}: ${n} cần ${k}`);
      assert.ok(s.id === 'wide' || used.has(n) || parents.length, `${s.id} dạy ${n} mà không dùng`);
    }
    const k = R.kin(f.id, s), seen = new Set([...k.houses.flatMap((h) => [...h.old, ...h.fresh]), ...k.reuse].map((c) => c.name));
    for (const n of used) assert.ok(seen.has(n), `${s.id} có ${n} mà không hiện trong dải cụm`);
  }
  assert.equal(R.learned('lbl').size, 8);
  assert.ok(!R.learned('lbl', 'ycross').has('Hé'));
});
