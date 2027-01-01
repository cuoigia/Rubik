/* Cụm tay: nhận ra trong công thức dài những cụm người học đã tập, để nhớ vài cụm thay vì cả dãy nước. */
(function (R) {
  'use strict';
  // Tên một âm tiết, gợi đúng động tác. Cặp xuôi/ngược: Vẫy/Rút, Chào/Lui, Búa/Kìm, Cá/Tôm, Đan/Gỡ. Bản hai lớp: Quạt, Cuốc.
  const NAMED = {
    'Vẫy': "R U R' U'", 'Chào': "L' U' L U", 'Búa': "R' F R F'", 'Gõ': "R' F R", 'Cá': "R U R' U R U2 R'",
    'Rút': "U R U' R'", 'Lui': "U' L' U L", 'Kìm': "F R' F' R", 'Tôm': "R U2 R' U' R U' R'",
    'Quạt': "r U R' U'", 'Cuốc': "r' F R F'", 'Múc': "R' D' R D",
    'Đan': "U R U' L' U R' U' L", 'Gỡ': "L' U R U' L U R' U'",
  };
  const list = Object.entries(NAMED).map(([name, alg]) => ({ name, seq: alg.split(' ') }));
  // Nhấc: đưa một ô lên, xoay tầng trên một góc bất kỳ, trả ô về
  for (const [name, up, down] of [['Nhấc', 'R', "R'"], ['Nhún', "R'", 'R'], ['Giơ', "L'", 'L'], ['Hé', "F'", 'F']])
    for (const u of ['U', "U'", 'U2']) list.push({ name, seq: [up, u, down] });

  list.push({ name: 'Gõ', seq: ["R'", "F'", 'R'] });

  const names = [...new Set(list.map((c) => c.name))];
  // Hai cụm dính nhau: nước cuối cụm trước trùng nước đầu cụm sau nên viết gộp thành nước 180° (R' và R' thành R2)
  for (const a of [...list]) for (const b of [...list]) {
    const x = a.seq[a.seq.length - 1];
    if (x === b.seq[0] && !x.includes('2')) list.push({ name: `${a.name} + ${b.name}`, seq: [...a.seq.slice(0, -1), x[0] + '2', ...b.seq.slice(1)], cost: 1.2 });
  }

  for (const c of list) c.parts = c.name.split(' + ');

  /** Chia tokens[from..to) thành [{from, to, name}], name rỗng là nước lẻ. Ưu tiên phủ nhiều nước nhất bằng ít cụm nhất. only: chỉ nhận các cụm trong tập này (cụm đã học); bỏ tên cụm cha ra thì thấy cụm con bên trong. */
  R.chunks = function (tokens, from = 0, to = tokens.length, only) {
    const plain = tokens.map((t) => t.replace("2'", '2')), best = [];
    best[to] = { score: 0 };
    for (let i = to - 1; i >= from; i--) {
      best[i] = { score: best[i + 1].score, next: i + 1, name: '' };
      for (const c of list) {
        const end = i + c.seq.length;
        if ((only && !c.parts.every((n) => only.has(n))) || end > to || !c.seq.every((t, k) => plain[i + k] === t)) continue;
        const score = best[end].score + c.seq.length - (c.cost || 0.6);
        if (score > best[i].score) best[i] = { score, next: end, name: c.name };
      }
    }
    const out = [];
    for (let i = from; i < to; i = best[i].next) {
      const last = out[out.length - 1];
      if (!best[i].name && last && !last.name) last.to = i + 1; else out.push({ from: i, to: best[i].next, name: best[i].name });
    }
    return out;
  };
  R.CHUNK_NAMES = names;
})((globalThis.Rubik = globalThis.Rubik || {}));
