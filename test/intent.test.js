const test = require('node:test'), assert = require('node:assert');
for (const f of ['i18n', 'cube', 'algs', 'solver', 'chunks', 'lessons', 'hands', 'intent']) require(`../js/${f}.js`);
const R = globalThis.Rubik;
const of = (id) => { for (const f of R.FLOWS) for (const s of f.steps) { const c = s.cases.find((x) => x.id === id); if (c) return R.intent(R.caseState(c), c.alg, c.aim || s.id); } };
function check(it, tokens, name) {
  assert.ok(it, name + ' thiếu mục tiêu');
  assert.equal(it.segments[0].from, 0); assert.equal(it.segments[it.segments.length - 1].to, tokens.length, name);
  assert.equal(it.phases[0].from, 0); it.phases.forEach((p, i) => i && assert.equal(p.from, it.phases[i - 1].to)); assert.equal(it.phases[it.phases.length - 1].to, tokens.length);
  for (const g of it.segments) {
    assert.ok(g.ids.length && g.text, name);
    // Hết chặng thì viên mục tiêu phải thật sự nằm ở ô đích
    const s = it.states[g.to], t = R.intentTargets(it, g, g.to);
    if (g.target) g.units.forEach((u, i) => u.forEach((id, j) => assert.equal(s[t[i][j]], id, name)));
    else if (/đồng thời|^Đưa 2 cạnh về đúng ô$|R2/.test(g.text)) { const spots = (/R2/.test(g.text) ? ['DR', 'DFR', 'DBR', 'FR', 'BR'] : ['UL', 'UR']).flatMap(R.spot); g.units.slice(0, /R2/.test(g.text) ? 5 : 2).flat().forEach((id) => assert.ok(spots.includes(s.indexOf(id)), name)); }
    else if (!/^Xoay tầng trên/.test(g.text)) g.ids.forEach((id) => assert.ok((/vàng, trắng/.test(g.text) ? 'UD' : 'U').includes(R.facelets[s.indexOf(id)].face), name));
  }
}
test('mọi ca sau phần Làm quen đều có mục tiêu đúng', () => {
  for (const f of R.FLOWS.slice(1)) for (const s of f.steps) if (!['wide', 'tri'].includes(s.id)) for (const c of s.cases) check(R.intent(R.caseState(c), c.alg, c.aim || s.id), R.parse(c.alg), c.id);
});
test('mọi chặng giải khối đều có mục tiêu đúng', () => {
  let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 25; i++) for (const flow of ['lbl', 'cfop2', 'cfop', 'cfopx', 'roux', 'rouxf', 'rouxx']) {
    let s = R.apply(R.solved(), R.scramble(25, rnd));
    for (const g of R.solve(s, flow)) { if (g.key !== 'orient') check(R.intent(s, g.moves, g.key, g.back), g.moves, flow + ' ' + g.title); s = R.apply(s, g.moves); }
  }
});
test('lời mô tả đúng với các ca quen thuộc', () => {
  assert.match(of('pllT').segments[0].text, /^2 góc đổi chỗ cho nhau, 2 cạnh đổi chỗ cho nhau$/);
  assert.match(of('pllUa').segments[0].text, /^3 cạnh đổi chỗ theo vòng$/);
  assert.match(of('2l-pllUa').segments[0].text, /^3 cạnh đổi chỗ theo vòng$/);
  // Xoay cả khối thì ô đích xoay theo: Aa bắt đầu bằng x nên tầng trên chuyển ra mặt sau
  const aa = of('pllAa'), on = (i) => new Set(R.intentTargets(aa, aa.segments[0], i).map((t) => R.facelets[t[0]].face));
  assert.deepEqual([[...on(0)], [...on(1)]], [['U'], ['B']]);
  assert.match(of('pllH').segments[0].text, /^2 cặp cạnh đổi chỗ$/);
  assert.match(of('x-right').segments[0].text, /^2 góc xoay tại chỗ$/);
  assert.match(of('m-right').segments[0].text, /^Đưa cạnh xanh lá-cam vào ô trước-phải$/);
  assert.match(of('m-left').segments[0].text, /^Đưa cạnh xanh lá-đỏ vào ô trước-trái$/);
  assert.deepEqual(of('i-1').phases.map((p) => p.label), ['Chèn cặp vào ô']);
  assert.deepEqual(of('i-5').phases.map((p) => p.label), ['Ghép góc với cạnh', 'Chèn cặp vào ô']);
  assert.equal(of('c-all').segments.length, 4);
  for (const id of ['c-one', 'c-mid', 'c-flip']) assert.match(of(id).segments[0].text, /^Đưa cạnh trắng-\S.* vào ô /);
  // Ca lật: cạnh nằm ngay trên ô của nó, mặt trắng quay ra trước
  assert.equal(of('c-flip').states[0].indexOf(R.spot('DF')[0]), R.spot('UF')[1]);
  assert.deepEqual(of('k-up').phases.map((p) => p.label), ['Lần 1', 'Lần 2', 'Lần 3']);
});
test('bài làm quen: viên theo dõi luôn ở chỗ của đúng loại viên', () => {
  for (const c of R.FLOWS[0].steps[0].cases) {
    const it = R.trackPiece(R.caseState(c), c.alg, c.track), ids = it.segments[0].ids, kind = (p) => R.facelets[p].pos.filter((v) => v).length, spots = it.states.map((s) => ids.map((id) => s.indexOf(id)).sort().join());
    assert.equal(ids.length, kind(ids[0]), c.id); ids.forEach((id) => assert.ok(c.mask.includes(id)));
    it.states.forEach((s) => ids.forEach((id) => assert.equal(kind(s.indexOf(id)), ids.length)));
    // Tâm đứng yên; viên cạnh và viên góc phải di chuyển ở cả ba nước để có cái mà nhìn
    for (let i = 1; i < spots.length; i++) assert.equal(spots[i] !== spots[i - 1], ids.length > 1, c.id);
  }
});
