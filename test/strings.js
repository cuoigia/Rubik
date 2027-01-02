/* Gom mọi câu gốc tiếng Việt có hiện ra màn hình: bài học, bộ giải, và các chuỗi đi qua tr() hoặc data-tr. */
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const LIT = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
const vi = (s) => /[^\x00-\x7f×°·]/.test(s);
const lits = (src) => [...src.matchAll(LIT)].map((m) => (m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
module.exports = function strings(R) {
  const out = new Set(), add = (s) => s && vi(s) && out.add(s), name = (s) => s && s.split(' + ').forEach(add);
  for (const f of R.FLOWS) {
    [f.name, f.time, f.intro].forEach(add);
    for (const s of f.steps) { add(s.title); s.text.forEach(add); for (const c of s.cases) { add(c.group); name(c.name); add(c.note); if (c.track) c.track.slice(1).forEach(add); } }
  }
  for (const t of R.TABS) (t.levels || []).forEach(add);
  Object.values(R.DONE).forEach(add); R.MOVE_WORDS.forEach(add);
  R.CHUNK_NAMES.forEach((s) => out.add(s)); for (const c of R.TRIGGERS) { add(c.group); add(c.note); }
  read('js/solver.js').split('\n').filter((l) => /step\('/.test(l)).forEach((l) => lits(l).forEach(add));
  // Bảng tên trong hands.js và intent.js được dịch khi ghép câu
  const hands = read('js/hands.js'); lits(hands.slice(hands.indexOf('const NAME'), hands.indexOf('const PAD')).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')).forEach(add);
  const intent = read('js/intent.js'); lits(intent.match(/const COLOR = .*/)[0]).forEach(add);
  for (const f of ['js/app.js', 'js/hands.js', 'js/intent.js']) for (const line of read(f).split('\n')) {
    for (const part of line.split(/\btr\(/).slice(1)) lits(/^(?:'(?:[^'\\]|\\.)*'|"[^"]*"|[^)'"{])*/.exec(part)[0]).forEach(add); // tới dấu ) hoặc { đầu tiên
    if (/data(set)?[.-]tr|what = |const SIDE = /.test(line)) lits(line).forEach(add);
  }
  for (const f of ['js/view3d.js', 'index.html']) for (const m of read(f).matchAll(/(?:data-tr(?:-label)?=|trLabel = )(?:"([^"]*)"|'([^']*)')/g)) add(m[1] || m[2]);
  ['Xong', 'cam', 'sau', 'Sau', ', '].forEach((s) => out.add(s)); // câu không có dấu nên bộ lọc trên bỏ qua
  return [...out];
};
