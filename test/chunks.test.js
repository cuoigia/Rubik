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
  assert.deepEqual(show("r U R' U' r' F R F'"), ['Quạt', 'Rìu']);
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
  for (const f of R.FLOWS) { const line = []; for (let x = f; x; x = R.FLOWS.find((y) => y.id === x.after)) line.push(...(x.teach || [])); assert.equal(new Set(line).size, line.length, f.id + ': mỗi nhánh ghi một cụm là mới đúng một lần'); }
  assert.deepEqual([...new Set(R.FLOWS.flatMap((f) => f.teach || []))].sort(), [...R.CHUNK_NAMES].sort()); assert.deepEqual(TR.map((c) => c.name).sort(), [...R.CHUNK_NAMES].sort());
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
  assert.equal(R.CHUNK_NAMES.length, 17);
});
test('bước 0 dạy đủ cụm của mức, không bước nào khác dạy cụm', () => {
  const names = (alg, only) => { const t = R.parse(alg); return R.chunks(t, 0, t.length, only).flatMap((h) => (h.name ? h.name.split(' + ') : [])); };
  for (const f of R.FLOWS) {
    const [zero, ...rest] = f.steps;
    if (f.id === 'basics') { assert.ok(f.steps.every((s) => s.id !== 'tri')); continue; }
    assert.equal(zero.id, 'tri'); const got = zero.cases.map((c) => c.name), all = R.learned(f.id);
    for (const s of rest) for (const c of s.cases) { assert.ok(!TR.includes(c)); for (const n of names(c.alg, R.learned(f.id, s.id))) assert.ok(got.includes(n), `${f.id} ${c.id} dùng ${n}`); }
    const used = new Set(rest.flatMap((s) => s.cases.flatMap((c) => names(c.alg, R.learned(f.id, s.id)))));
    for (const c of zero.cases) {
      assert.ok(all.has(c.name));
      const kids = names(c.alg, minus(c)).filter((n) => all.has(n));
      for (const k of kids) assert.ok(got.includes(k) && got.indexOf(k) < got.indexOf(c.name), `${f.id}: ${k} phải đứng trước ${c.name}`);
      assert.ok(used.has(c.name) || zero.cases.some((d) => d !== c && names(d.alg, minus(d)).includes(c.name)), `${f.id} dạy ${c.name} mà không dùng`);
    }
    for (const n of f.teach) assert.ok(got.includes(n));
  }
  assert.equal(R.FLOWS.find((f) => f.id === 'lbl').steps[0].cases.length, 8);
  // Tầng giữa chỉ ghép hai cụm đã học, không có nước F
  for (const [id, want] of [['m-right', ['Rút', 'y', 'Lui']], ['m-left', ['Lui', "y'", 'Rút']]]) {
    const a = R.parse(R.FLOWS.find((f) => f.id === 'lbl').steps.find((s) => s.id === 'middle').cases.find((c) => c.id === id).alg);
    assert.deepEqual(R.chunks(a, 0, a.length, R.learned('lbl', 'middle')).map((h) => h.name || a.slice(h.from, h.to).join(' ')), want);
  }
});
test('đặt góc vàng: cầm góc đúng ở trước bên phải và làm Đan thì xong sau nhiều nhất 3 lần', () => {
  const D = R.DRILLS.ycorners, seen = {}, weave = "U R U' L' U R' U' L", spots = ['UFR', 'UFL', 'UBL', 'UBR'];
  // Góc ở ô n đúng chỗ khi ba màu của nó trùng ba tâm quanh ô đó
  const centre = (f) => R.facelets.findIndex((x) => x.face === f && x.pos.filter((v) => v).length === 1), face = (s, f) => R.colorOf(s[centre(f)]);
  const home = (s, n) => { const has = R.spot(n).map((k) => R.colorOf(s[k])); return [...n].every((f) => has.includes(face(s, f))); };
  for (let i = 0; i < 400; i++) {
    let s = D.start(), n = 0; const first = s;
    if (R.cornersHome(s)) continue;
    while (!R.cornersHome(s)) {
      assert.ok(++n <= 3, 'quá 3 lần');
      if (spots.some((k) => home(s, k))) while (!home(s, 'UFR')) s = R.apply(s, 'y'); // như lời bài học
      s = R.apply(s, weave);
    }
    seen[n] = 1;
    const m = D.solve(first); assert.ok(R.cornersHome(R.apply(first, m)));
    assert.equal(R.lessonOf('lbl', { key: 'ycorners', moves: m }).case, spots.some((k) => home(first, k)) ? 'g-one' : 'g-none');
  }
  assert.deepEqual(Object.keys(seen), ['1', '2', '3']);
});
test('thẻ ca viết bằng tên cụm: đọc ngược lại đúng từng nước, cụm lặp gộp lại, không có nước triệt tiêu nhau', () => {
  const lbl = R.learned('lbl', 'ycross'), say = (a, only) => R.spell(R.parse(a), only).map((h) => h.text + (h.times > 1 ? ' ×' + h.times : '')).join(' ');
  assert.equal(say("F R U R' U' R U R' U' F'", lbl), "F Vẫy ×2 F'");
  assert.equal(say("R U' R' U R U R'"), "Nhấc(U') U Nhấc"); assert.equal(say("F' U F"), 'Hé(U)'); assert.equal(say("R' F R2 U' R'"), "Gõ + Nhấc(U')");
  const mean = {}; // cùng tên thì luôn cùng dãy nước
  for (const f of R.FLOWS) for (const s of f.steps) for (const c of s.cases) {
    const a = R.parse(c.alg), sp = R.spell(a, R.learned(f.id, s.id));
    assert.deepEqual(sp.flatMap((h) => Array(h.times).fill(h.moves)).join(' '), a.join(' '), c.id);
    for (const h of sp) if (h.chunk) { const k = h.moves.replace(/2'/g, '2'); assert.equal(mean[h.text] = mean[h.text] || k, k, h.text); }
    assert.equal(R.simplify(c.alg).length, a.length, `${f.id} ${c.id}: ${c.alg}`);
  }
});
test('mẹo xoay góc vàng: ô vàng ở mặt phải thì Múc 2 lần, ở mặt trước thì 4 lần', () => {
  const at = (s) => 'UFR'[R.spot('UFR').findIndex((i) => R.colorOf(s[i]) === 'U')], scoop = "R' D' R D ";
  for (const [n, face] of [[2, 'R'], [4, 'F']]) {
    const s = R.apply(R.solved(), R.invert(scoop.repeat(n).trim()));
    assert.equal(at(s), face); assert.equal(at(R.apply(s, scoop.repeat(n).trim())), 'U');
  }
});
test('xoay góc vàng: thế luyện nào cũng giải được, thẻ gợi ý theo ô vàng của góc đầu tiên', () => {
  const D = R.DRILLS.twist, got = {};
  for (let i = 0; i < 200; i++) {
    const s = D.start(); if (R.GOALS.solved(s)) continue;
    const m = D.solve(s); assert.ok(R.GOALS.solved(R.apply(s, m)));
    const u = m.slice(0, m.findIndex((t) => t[0] !== 'U')), t = R.apply(s, u), id = R.lessonOf('lbl', { key: 'twist', moves: m }).case;
    assert.equal(R.colorOf(t[R.spot('UFR')[id === 'x-right' ? 2 : 1]]), 'U'); got[id] = 1;
  }
  assert.equal(Object.keys(got).length, 2);
});
