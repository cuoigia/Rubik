const test = require('node:test'), assert = require('node:assert');
for (const f of ['i18n', 'cube', 'algs', 'solver', 'chunks', 'lessons', 'hands', 'intent', 'own']) require(`../js/${f}.js`);
const R = globalThis.Rubik, all = require('./strings.js')(R), langs = Object.keys(R.LANGS).filter((l) => l !== 'vi');
for (const l of langs) require(`../js/lang/${l}.js`);
const VI = /[ăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const holes = (s) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join();
// Chữ cái nước xoay trong câu phải giữ nguyên thứ tự: công thức không được dịch sai
const algs = (s) => (s.match(/(?:\b[RLUDFB](?:2|')? ){2,}[RLUDFB](?:2|')?/g) || []).join('|');

test('mười ngôn ngữ, mỗi bản dịch đủ câu, không thừa, đúng chỗ trống và công thức', () => {
  assert.equal(langs.length, 9);
  for (const l of langs) {
    const d = R.DICT[l];
    assert.deepEqual(all.filter((s) => !d[s]), [], l + ' thiếu'); assert.deepEqual(Object.keys(d).filter((s) => !all.includes(s)), [], l + ' thừa');
    for (const s of all) { assert.equal(holes(d[s]), holes(s), `${l}: ${s}`); assert.equal(algs(d[s]), algs(s), `${l}: ${s}`); assert.doesNotMatch(d[s], VI, l); }
  }
});
test('câu mục tiêu và chỉ dẫn ngón ở mọi ca đều dịch hết', () => {
  for (const l of langs) {
    R.useLang(l);
    for (const f of R.FLOWS) for (const s of f.steps) for (const c of s.cases) {
      const it = c.track ? R.trackPiece(R.solved(), c.alg, c.track) : R.intent(R.caseState(c), c.alg, s.id), plan = R.fingerPlan(c.alg);
      const text = [R.trName(c.name), ...(it ? it.segments.flatMap((g) => [g.text, g.done]).concat(it.phases.map((p) => p.label)) : []), ...plan.map((_, i) => R.fingerText(plan, i)), ...R.chunks(R.parse(c.alg)).map((k) => R.trName(k.name || ''))].join(' | ');
      assert.doesNotMatch(text, VI, `${l} ${c.id}: ${text}`); assert.doesNotMatch(text, /[{}]|undefined/, `${l} ${c.id}: ${text}`);
    }
  }
  R.useLang('vi');
});
test('chọn ngôn ngữ theo trình duyệt, số nhiều theo từng tiếng', () => {
  assert.equal(R.pickLang(undefined, ['pt-BR', 'en']), 'pt'); assert.equal(R.pickLang('ja', ['vi']), 'ja'); assert.equal(R.pickLang(undefined, ['de', 'fr-CA']), 'fr'); assert.equal(R.pickLang(undefined, ['de']), 'en');
  R.useLang('en'); assert.equal(R.tr('{n} nước', { n: 1 }), '1 move'); assert.equal(R.tr('{n} nước', { n: 14 }), '14 moves');
  R.useLang('pl'); assert.deepEqual([1, 3, 5, 22].map((n) => R.tr('{n} nước', { n })), ['1 ruch', '3 ruchy', '5 ruchów', '22 ruchy']);
  R.useLang('vi');
});
