/* Khối thật của người dùng: đọc 54 màu đã tô thành thế khối, và nói ra chỗ sai nếu khối không thể có thật.
   colors[pos] là tên mặt (U R F D L B) có màu đó, '.' là chưa tô. */
(function (R) {
  'use strict';
  // Góc đọc theo chiều kim đồng hồ bắt đầu từ U/D; cạnh bắt đầu từ U/D rồi F/B. Nhờ vậy tổng độ vặn luôn bất biến.
  const CORNERS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'].map(R.spot);
  const EDGES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'].map(R.spot);
  const odd = (p) => { let n = 0; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (p[j] > p[i]) n++; return n % 2; };
  /** → {state} hoặc {errors: [{type, cells}]}. type: count, piece, twin, twist, flip, swap. */
  R.readColors = function (colors) {
    const over = [...R.FACES].filter((f) => colors.filter((c) => c === f).length !== 9);
    if (over.length) return { errors: over.map((f) => ({ type: 'count', face: f, n: colors.filter((c) => c === f).length, cells: [] })) };
    const state = R.solved(), errors = [];
    const match = (slots) => {
      const perm = [], seen = {}; let turn = 0;
      slots.forEach((cells, at) => {
        const n = cells.length;
        for (let p = 0; p < slots.length; p++) for (let k = 0; k < n; k++) {
          if (!cells.every((c, i) => colors[c] === R.colorOf(slots[p][(i + k) % n]))) continue;
          if (seen[p]) errors.push({ type: 'twin', cells: [...seen[p], ...cells] });
          seen[p] = cells; perm[at] = p; turn += k;
          cells.forEach((c, i) => (state[c] = slots[p][(i + k) % n]));
          return;
        }
        errors.push({ type: 'piece', cells });
      });
      return { perm, turn };
    };
    const c = match(CORNERS), e = match(EDGES);
    if (errors.length) return { errors };
    if (c.turn % 3) errors.push({ type: 'twist', cells: [] });
    if (e.turn % 2) errors.push({ type: 'flip', cells: [] });
    if (odd(c.perm) !== odd(e.perm)) errors.push({ type: 'swap', cells: [] });
    return errors.length ? { errors } : { state };
  };
  /** 54 màu của một thế khối. */
  R.colorsOf = (state) => state.map(R.colorOf);

  // ---------- Nước xoay nói bằng lời ----------
  const PART = {
    R: 'Cột phải', L: 'Cột trái', M: 'Cột giữa', r: 'Hai cột bên phải',
    U: 'Tầng trên', D: 'Tầng đáy',
    F: 'Mặt trước', B: 'Mặt sau', f: 'Hai lớp trước', x: 'Cả khối', y: 'Cả khối', z: 'Cả khối',
  };
  const UP = 'đi lên', DOWN = 'đi xuống', LEFT = 'qua trái', RIGHT = 'qua phải', CW = 'theo chiều kim đồng hồ', CCW = 'ngược chiều kim đồng hồ', BL = 'hàng trên qua trái', BR = 'hàng trên qua phải';
  const WAY = { R: [UP, DOWN], r: [UP, DOWN], x: [UP, DOWN], L: [DOWN, UP], M: [DOWN, UP], U: [LEFT, RIGHT], y: [LEFT, RIGHT], D: [RIGHT, LEFT], F: [CW, CCW], f: [CW, CCW], z: [CW, CCW], B: [BL, BR] };
  const HALF = 'nửa vòng';
  R.MOVE_WORDS = [...Object.values(PART), UP, DOWN, LEFT, RIGHT, CW, CCW, BL, BR, HALF];
  /** Chỉ nói những nước có ở Làm quen, Từng tầng và bài ký hiệu lớp giữa. */
  R.moveWords = (t) => R.tr(PART[t[0]]) + (R.lang() === 'vi' ? ' ' : ': ') + R.tr(t.includes('2') ? HALF : WAY[t[0]][t.endsWith("'") ? 1 : 0]);
})((globalThis.Rubik = globalThis.Rubik || {}));
