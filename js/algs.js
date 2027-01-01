/* Bảng công thức. Mọi dòng đều được test/ kiểm chứng: giữ nguyên hai tầng dưới,
   không trùng nhau và phủ kín mọi trường hợp có thể xảy ra. */
(function (R) {
  'use strict';
  R.OLL = [
    "R U2 R2 F R F' U2 R' F R F'", "F R U R' U' F' f R U R' U' f'", "f R U R' U' f' U' F R U R' U' F'",
    "f R U R' U' f' U F R U R' U' F'", "r' U2 R U R' U r", "r U2 R' U' R U' r'", "r U R' U R U2 r'",
    "r' U' R U' R' U2 r", "R U R' U' R' F R2 U R' U' F'", "R U R' U R' F R F' R U2 R'", "r U R' U R' F R F' R U2 r'",
    "F R U R' U' F' U F R U R' U' F'", "F U R U' R2 F' R U R U' R'", "R' F R U R' F' R F U' F'",
    "r' U' r R' U' R U r' U r", "r U r' R U R' U' r U' r'", "R U R' U R' F R F' U2 R' F R F'",
    "r U R' U R U2 r2 U' R U' R' U2 r", "r' R U R U R' U' M' R' F R F'", "r U R' U' M2 U R U' R' U' M'",
    "R U2 R' U' R U R' U' R U' R'", "R U2 R2 U' R2 U' R2 U2 R", "R2 D' R U2 R' D R U2 R", "r U R' U' r' F R F'",
    "F' r U R' U' r' F R", "R U2 R' U' R U' R'", "R U R' U R U2 R'", "r U R' U' r' R U R U' R'",
    "R U R' U' R U' R' F' U' F R U R'", "F R' F R2 U' R' U' R U R' F2", "R' U' F U R U' R' F' R",
    "L U F' U' L' U L F L'", "R U R' U' R' F R F'", "R U R2 U' R' F R U R U' F'", "R U2 R2 F R F' R U2 R'",
    "L' U' L U' L' U L U L F' L' F", "F R' F' R U R U' R'", "R U R' U R U' R' U' R' F R F'", "L F' L' U' L U F U' L'",
    "R' F R U R' U' F' U R", "R U R' U R U2 R' F R U R' U' F'", "R' U' R U' R' U2 R F R U R' U' F'", "F' U' L' U L F",
    "F U R U' R' F'", "F R U R' U' F'", "R' U' R' F R F' U R", "R' U' R' F R F' R' F R F' U R",
    "F R U R' U' R U R' U' F'", "r U' r2 U r2 U r2 U' r", "r' U r2 U' r2 U' r2 U r'", "F U R U' R' U R U' R' F'",
    "R U R' U R U' B U' B' R'", "r' U' R U' R' U R U' R' U2 r", "r U R' U R U' R' U R U2 r'",
    "R' F R U R U' R2 F' R2 U' R' U R U R'", "r U r' U R U' R' U R U' R' r U' r'", "R U R' U' M' U R U' r'",
  ].map((alg, i) => ({ id: 'oll' + (i + 1), name: 'OLL ' + (i + 1), alg }));
  R.PLL = Object.entries({
    Aa: "x R' U R' D2 R U' R' D2 R2 x'", Ab: "x R2 D2 R U R' D2 R U' R x'", E: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
    F: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", Ga: "R2 U R' U R' U' R U' R2 U' D R' U R D'",
    Gb: "R' U' R U D' R2 U R' U R U' R U' R2 D", Gc: "R2 U' R U' R U R' U R2 U D' R U' R' D",
    Gd: "R U R' U' D R2 U' R U' R' U R' U R2 D'", H: "M2 U M2 U2 M2 U M2", Ja: "x R2 F R F' R U2 r' U r U2 x'",
    Jb: "R U R' F' R U R' U' R' F R2 U' R'", Na: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
    Nb: "R' U R U' R' F' U' F R U R' F R' F' R U' R", Ra: "R U' R' U' R U R D R' U' R D' R' U2 R'",
    Rb: "R2 F R U R U' R' F' R U2 R' U2 R", T: "R U R' U' R' F R2 U' R' U' R U R' F'", Ua: "M2 U M U2 M' U M2",
    Ub: "M2 U' M U2 M' U' M2", V: "R U' R U R' D R D' R U' D R2 U R2 D' R2",
    Y: "F R U' R' U' R U R' F' R U R' U' R' F R F'", Z: "M' U M2 U M2 U M' U2 M2",
  }).map(([n, alg]) => ({ id: 'pll' + n, name: n + ' perm', alg }));
  /* COLL: chữ thập vàng đã có, một công thức vừa lật vừa đưa 4 góc về đúng chỗ. Đủ 40 ca. */
  const SETS = { H: 'Chữ H', Pi: 'Pi', U: 'Đèn pha', T: 'Chữ T', L: 'Nơ', S: 'Sune', AS: 'Antisune' };
  R.COLL = Object.entries({
    H: ["R U R' U R U' R' U R U2 R'", "R U R' U R U L' U R' U' L", "F R U R' U' R U R' U' R U R' U' F'", "F R U' R' U R U2 R' U' R U R' U' F'"],
    Pi: ["R U2 R2 U' R2 U' R2 U2 R", "R U' L' U R' U L U L' U L", "R' F2 R U2 R U2 R' F2 U' R U' R'", "F U R U' R' U R U2 R' U' R U R' F'", "R U D' R U R' D R2 U' R' U' R2 U2 R", "R U R' U' R' F R2 U R' U' R U R' U' F'"],
    U: ["R2 D R' U2 R D' R' U2 R'", "R2 D' R U2 R' D R U2 R", "F R U' R' U R U R' U R U' R' F'", "R' U' R U' R' U2 R2 U R' U R U2 R'", "R2 D' R U R' D R U R U' R' U' R", "R' F R U' R' U' R U R' F' R U R' U' R' F R F' R"],
    T: ["r U R' U' r' F R F'", "R' F' r U R U' r' F", "R' U R U2 R' L' U R U' L", "R' U R2 D r' U2 r D' R2 U' R", "F R U R' U' R U' R' U' R U R' F'", "R U2 R' U' R U' R2 U2 R U R' U R"],
    L: ["F' r U R' U' r' F R", "F R' F' r U R U' r'", "R' U2 R' D' R U2 R' D R2", "R U2 R D R' U2 R D' R2", "R' U' R U R' F' R U R' U' R' F R2", "R U R' U R U' R' U R U' R' U R U2 R'"],
    S: ["R U R' U R U2 R'", "R U' L' U R' U' L U", "L' R U R' U' L U2 R U2 R'", "R U R' U R2 D R' U2 R D' R2", "R U R' U R U' R D R' U' R D' R2", "R U R' F' R U R' U R U2 R' F R U' R'"],
    AS: ["R U2 R' U' R U' R'", "L' U R U' L U R'", "F U R' U' R F' U' R' U2 R", "R U2 R' U2 L' U R U' L R'", "R' U' R U' L U' R' U L' U2 R", "R2 D R' U R D' R' U R' U' R U' R'"],
  }).flatMap(([k, algs]) => algs.map((alg, i) => ({ id: 'coll' + k + (i + 1), name: `COLL ${k}${i + 1}`, alg, group: SETS[k] })));
  /* CMLL của Roux: cùng 40 thế góc, cộng 2 thế góc đã ngửa. Không cần giữ các cạnh trên và lớp giữa nên nhiều ca ngắn hơn;
     ca không có trong bảng thì dùng luôn công thức COLL. */
  const SHORT = {
    H4: "R U2 R2 F R F' U2 R' F R F'", Pi4: "R' F R U F U' R U R' U' F'", Pi5: "R' U' R' F R F' R U' R' U2 R", Pi6: "R U2 R' U' R U R' U2 R' F R F'",
    U3: "r U' r' U r' D' r U' r' D r", U4: "R2 F U' F U F2 R2 U' R' F R", U5: "F R U R' U' F'", U6: "F R2 D R' U R D' R2 U' F'",
    T1: "R U R' U' R' F R F'", T3: "r' U r U2 R2 F R F' R", T5: "r' D' r U r' D r U' r U r'", T6: "F R' F R2 U' R' U' R U R' F2",
    L5: "R U2 R2 F R F' R U2 R'", S3: "F R' F' R U2 R U2 R'", S4: "R' F2 r U2 R U' r' F", S6: "R U R' U R' F R F' R U2 R'",
    AS3: "F' r U R' U2 r' F2 R", AS4: "R U2 R' U2 R' F R F'", AS5: "R U2 R' F R' F' R U' R U' R'",
  };
  const perm = (k) => R.PLL.find((p) => p.id === 'pll' + k).alg;
  R.CMLL = [['O1', perm('T')], ['O2', perm('Y')]].map(([k, alg]) => ({ id: 'cmll' + k, name: 'CMLL ' + k, alg, group: 'Góc đã ngửa' }))
    .concat(R.COLL.map((c) => { const k = c.name.slice(5); return { id: 'cmll' + k, name: 'CMLL ' + k, alg: SHORT[k] || c.alg, group: c.group, ...(!SHORT[k] && { same: c.name }) }; }));
})((globalThis.Rubik = globalThis.Rubik || {}));
