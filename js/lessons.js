/* Nội dung các flow. Mỗi ca (case) có alg; thế khối ban đầu = after + nghịch đảo của alg,
   hoặc khối đã giải nếu from: 'solved'. */
(function (R) {
  'use strict';
  const { ids, topAlgs: A } = R;
  const centres = [4, 13, 22, 31, 40, 49];
  const all = R.solved();
  const kind = (n) => all.filter((i) => R.facelets[i].pos.filter((v) => v).length === n);
  const mask = {
    centres, edges: kind(2), corners: kind(3),
    cross: [...centres, ...ids.cross], layer1: [...centres, ...ids.cross, ...ids.corners1],
    f2l: [...centres, ...ids.f2l], oll: [...centres, ...ids.f2l, ...ids.topFace],
    blockL: [...centres, ...ids.blockL], blocks: [...centres, ...ids.blocks], cmll: [...centres, ...ids.blocks, ...ids.topCorners], coll: [...centres, ...ids.f2l, ...ids.topFace, ...ids.topCorners],
    ycross: [...centres, ...ids.f2l, 1, 3, 5, 7], yedges: [...centres, ...ids.f2l, ...ids.topEdges, ...ids.topFace.filter((i) => i % 2)],
  };
  const c = (id, name, alg, note, extra) => ({ id, name, alg, note, ...extra });
  const demo = (id, alg, note) => c(id, alg, alg, note, { from: 'solved' });
  const k = (group, id, name, alg, note) => c(id, name, alg, note, { from: 'solved', group });
  const g = (group, id, name, alg, note) => c(id, name, alg, note, { group });
  const lr = (id, name, alg) => c(id, name, alg, undefined, { group: 'Hai cạnh trái phải', aim: 'rx-lr' }); // aim: mục tiêu riêng của ca
  const rep = (alg, n) => Array(n).fill(alg).join(' ');
  const oll = (n, name) => ({ ...R.OLL[n - 1], id: '2l-oll' + n, name });
  const pll = (k, name, note) => ({ ...R.PLL.find((p) => p.id === 'pll' + k), id: '2l-pll' + k, ...(name && { name }), note });

  // CMLL: ghi rõ ca nào đã học ở bản cơ bản
  const known = [21, 22, 23, 24, 25, 26, 27].map((n) => R.OLL[n - 1].alg).concat(['T', 'Y'].map((n) => R.PLL.find((p) => p.id === 'pll' + n).alg));
  const CMLL = R.CMLL.map((x) => (known.includes(x.alg) ? { ...x, note: 'Đã học ở bản cơ bản' } : x));
  // 9 hình định hướng cạnh của Roux: số cạnh sai ở trên, ở đáy
  const EO = [
    [1, 1, "M U' M U' M' U' M'"], [3, 1, "M U' M'", 'Hình mũi tên'], [2, 0, "M' U' M' U2 M' U' M'", 'Hai cạnh sai kề nhau'], [2, 0, "M U M' U' M U' M'", 'Hai cạnh sai đối nhau'],
    [0, 2, "M U M U' M' U' M'"], [4, 0, "M' U2 M' U2 M' U' M'"], [2, 2, "M2 U' M' U' M'", 'Hai cạnh sai kề nhau'], [2, 2, "M U2 M U2 M' U' M'", 'Hai cạnh sai đối nhau'], [4, 2, "M' U' M' U2 M' U' M U' M' U' M'", 'Cả 6 cạnh đều sai'],
  ];

  // Nhóm 57 OLL theo hình của các cạnh vàng.
  const SHAPES = { X: 'Đã có chữ thập', line: 'Đường thẳng', L: 'Chữ L', dot: 'Chỉ có tâm' };
  const ollGroup = (o) => {
    const s = R.apply(R.solved(), R.invert(o.alg)), e = [1, 3, 5, 7].filter((p) => R.colorOf(s[p]) === 'U');
    return SHAPES[e.length === 4 ? 'X' : !e.length ? 'dot' : e[0] + e[1] === 8 ? 'line' : 'L'];
  };
  const order = Object.values(SHAPES);
  const ollAll = R.OLL.map((o) => ({ ...o, group: ollGroup(o) })).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  const PLL_GROUP = { H: 'Chỉ đổi cạnh', Z: 'Chỉ đổi cạnh', Ua: 'Chỉ đổi cạnh', Ub: 'Chỉ đổi cạnh', Aa: 'Chỉ đổi góc', Ab: 'Chỉ đổi góc', E: 'Chỉ đổi góc', Y: 'Đổi hai góc chéo', V: 'Đổi hai góc chéo', Na: 'Đổi hai góc chéo', Nb: 'Đổi hai góc chéo' };
  const pllOrder = ['Chỉ đổi cạnh', 'Chỉ đổi góc', 'Đổi hai góc kề', 'Đổi hai góc chéo'];
  const pllAll = R.PLL.map((p) => ({ ...p, group: PLL_GROUP[p.name.split(' ')[0]] || 'Đổi hai góc kề' })).sort((a, b) => pllOrder.indexOf(a.group) - pllOrder.indexOf(b.group));

  /* Cụm tay, xếp theo nhà, mỗi nhà đi từ cụm con tới cụm cha: cha = con + một hai nước.
     Mỗi mức khai cụm mới trong teach; bước 0 của mức dạy mọi cụm mà mức đó dùng. */
  R.TRIGGERS = [
    k('Nhà Nhấc, tay phải', 't-lift', 'Nhấc', "R U R'", 'Nhấc ô lên, xoay tầng trên, trả ô về. U có thể là U\' hoặc U2'),
    k('Nhà Nhấc, tay phải', 't-sexy', 'Vẫy', "R U R' U'", 'Nhấc, rồi phẩy ngón trỏ trái (U\'). Dùng nhiều nhất. Quốc tế: Sexy move'),
    k('Nhà Nhấc, tay phải', 't-sexy-r', 'Rút', "U R U' R'", 'Vẫy làm ngược: phẩy U trước, rồi Nhấc với U\''),
    k('Nhà Nhấc, tay phải', 'w-sexy', 'Quạt', "r U R' U'", 'Vẫy to hơn: mở đầu bằng hai lớp'),
    k('Nhà Nhấc, tay phải', 't-sune', 'Cá', "R U R' U R U2 R'", 'Nhấc, U, rồi Nhấc với U2. Mặt vàng có hình con cá. Quốc tế: Sune'),
    k('Nhà Nhấc, tay phải', 't-sune-r', 'Tôm', "R U2 R' U' R U' R'", 'Cá làm ngược, như tôm bơi lùi: Nhấc với U2, U\', rồi Nhấc với U\'. Quốc tế: Antisune'),
    k('Nhà Giơ, tay trái', 't-lift-l', 'Giơ', "L' U' L", 'Nhấc bằng tay trái'),
    k('Nhà Giơ, tay trái', 't-left', 'Chào', "L' U' L U", 'Giơ, rồi phẩy ngón trỏ phải (U). Là Vẫy bằng tay trái'),
    k('Nhà Giơ, tay trái', 't-left-r', 'Lui', "U' L' U L", 'Phẩy U\' trước, rồi Giơ với U. Là Rút bằng tay trái'),
    k('Nhà Gõ, mặt trước', 't-sledge-h', 'Gõ', "R' F R", 'Hạ mặt phải, xoay mặt trước, đưa mặt phải lên. F có thể là F\''),
    k('Nhà Gõ, mặt trước', 't-sledge', 'Búa', "R' F R F'", 'Gõ, rồi trả mặt trước về (F\'). Hay đi ngay sau Vẫy. Quốc tế: Sledgehammer'),
    k('Nhà Gõ, mặt trước', 'w-sledge', 'Rìu', "r' F R F'", 'Bổ xuống như Búa nhưng to hơn: mở đầu bằng hai lớp'),
    k('Nhà Gõ, mặt trước', 't-sledge-r', 'Kìm', "F R' F' R", 'Búa làm ngược: F trước, rồi Gõ với F\''),
    k('Nhấc ở ô khác', 't-lift-b', 'Nhún', "R' U' R", 'Tay phải nhún xuống rồi lên, cho ô phía sau bên phải'),
    k('Nhấc ở ô khác', 't-lift-f', 'Hé', "F' U' F", 'Hé mặt trước ra rồi khép lại, cùng ô với Nhấc'),
    k('Nhà Múc, tầng đáy', 't-scoop', 'Múc', "R' D' R D", 'Múc góc từ đáy lên rồi trả về. Cứ lặp lại thì góc xoay tại chỗ'),
    k('Hai tay thay phiên', 't-weave', 'Xe', A.corners, "Như lắp bánh xe: bánh phải tới, bánh trái tới, bánh phải lui, bánh trái lui. Xen giữa là U rồi U' luân phiên. Quốc tế: Niklas"),
  ];
  /** Bài ký hiệu dùng chung cho hai nhánh CFOP và Roux. */
  const WIDE = {
    id: 'wide', title: 'Lớp giữa, xoay đôi, xoay khối', diagram: 'iso',
    text: ['M là lớp giữa đi cùng chiều L. Chữ thường (r, f) là xoay hai lớp cùng lúc. x, y, z là xoay cả khối theo chiều R, U, F.', 'Từ đây các công thức bắt đầu dùng những ký hiệu này, nhiều nhất ở tầng vàng. Nước y đã học ở phần Làm quen.'],
    cases: [demo('w-M', 'M', 'Lớp giữa đi xuống'), demo('w-Mp', "M'", 'Lớp giữa đi lên'), demo('w-r', 'r', 'Hai lớp bên phải'), demo('w-f', 'f', 'Hai lớp phía trước'), demo('w-x', 'x', 'Xoay cả khối như R')],
  };
  R.FLOWS = [
    {
      id: 'basics', name: 'Làm quen', moves: 0, time: 'khoảng 10 phút học',
      intro: 'Biết khối hoạt động ra sao và đọc được công thức. Mọi flow sau đều dùng các ký hiệu này.',
      steps: [
        {
          id: 'parts', title: 'Tâm, cạnh, góc', diagram: 'iso', mask: mask.centres,
          text: ['Khối được ghép từ ba loại viên. Viên tâm nằm giữa mặt, có 1 màu. Viên góc nằm ở đỉnh khối, có 3 màu. Viên cạnh nằm giữa hai viên góc, có 2 màu. Các bài sau gọi tắt là tâm, góc, cạnh: đó luôn là tên viên, không phải đường viền giữa hai mặt.', 'Sáu viên tâm không bao giờ đổi chỗ so với nhau. Tâm màu gì thì mặt đó phải là màu ấy: trắng đối vàng, xanh lá đối xanh dương, đỏ đối cam.', 'Viên cạnh luôn ở chỗ của viên cạnh, viên góc luôn ở chỗ của viên góc. Vì thế ta đưa từng viên về đúng nhà, không giải từng ô màu.'],
          cases: [
            c('p-centre', '6 viên tâm', 'R U F', 'Mỗi viên 1 màu, nằm giữa mặt. Xoay thế nào cũng đứng yên.', { from: 'solved', mask: mask.centres, track: ['F', 'Theo dõi viên tâm xanh lá', 'Viên tâm vẫn ở nguyên chỗ cũ'] }),
            c('p-edge', '12 viên cạnh', 'R U F', 'Mỗi viên 2 màu, nằm giữa hai viên góc. Chỉ đổi chỗ với viên cạnh khác.', { from: 'solved', mask: mask.edges, track: ['FR', 'Theo dõi viên cạnh xanh lá-cam', 'Viên cạnh vẫn nằm ở một chỗ của viên cạnh'] }),
            c('p-corner', '8 viên góc', 'R U F', 'Mỗi viên 3 màu, nằm ở đỉnh khối. Chỉ đổi chỗ với viên góc khác.', { from: 'solved', mask: mask.corners, track: ['UFR', 'Theo dõi viên góc vàng-xanh lá-cam', 'Viên góc vẫn nằm ở một chỗ của viên góc'] }),
          ],
        },
        {
          id: 'faces', title: 'Ký hiệu cơ bản', diagram: 'iso',
          text: ['Chữ cái là tên mặt: R phải, L trái, U trên, D dưới, F trước, B sau. Chỉ có chữ cái nghĩa là xoay 90° theo chiều kim đồng hồ khi nhìn thẳng vào mặt đó.', 'Thêm dấu phẩy là xoay ngược chiều (R\'), thêm số 2 là xoay 180° (R2).', 'Chữ thường y là xoay cả khối theo chiều U để đổi mặt trước, các viên không đổi chỗ so với nhau.'],
          cases: [
            demo('n-R', 'R', 'Mặt phải đi lên'), demo('n-Rp', "R'", 'Mặt phải đi xuống'), demo('n-U', 'U', 'Tầng trên sang trái'), demo('n-Up', "U'", 'Tầng trên sang phải'),
            demo('n-F', 'F', 'Mặt trước xoay phải'), demo('n-Fp', "F'", 'Mặt trước xoay trái'), demo('n-L', 'L', 'Mặt trái đi xuống'), demo('n-Lp', "L'", 'Mặt trái đi lên'),
            demo('n-D', 'D', 'Tầng dưới sang phải'), demo('n-B', 'B', 'Mặt sau, nhìn từ phía sau'), demo('n-R2', 'R2', 'Mặt phải nửa vòng'), demo('n-U2', 'U2', 'Tầng trên nửa vòng'), demo('w-y', 'y', 'Xoay cả khối như U'),
          ],
        },
      ],
    },
    {
      id: 'lbl', teach: ['Nhấc', 'Vẫy', 'Rút', 'Cá', 'Giơ', 'Lui', 'Múc', 'Xe'], name: 'Từng tầng', moves: 148, time: '1,5 đến 3 phút',
      intro: 'Giải từ tầng trắng lên tầng vàng. Ít thứ phải nhớ, đổi lại phải xoay nhiều.',
      steps: [
        {
          id: 'cross', title: 'Chữ thập trắng', diagram: 'iso', mask: mask.cross, goal: 'cross',
          text: ['Cầm tâm vàng ở trên, tâm trắng ở đáy. Đưa từng cạnh trắng xuống đáy sao cho mặt trắng úp xuống và màu còn lại khớp với tâm ở mặt bên. Đủ 4 cạnh là có chữ thập trắng.', 'Cạnh ở tầng trên, trắng ngửa lên: xoay U cho màu mặt bên khớp tâm rồi hạ xuống. Cạnh ở tầng giữa: nếu màu còn lại khớp với tâm bên cạnh thì một nước là xuống đáy, chưa khớp thì đưa lên tầng trên trước. Cạnh đã ở đáy nhưng sai chỗ hoặc bị lật: xoay mặt đó 180° để đưa lên tầng trên rồi làm lại.'],
          cases: [c('c-one', 'Đã khớp tâm', 'F2', 'Hạ thẳng xuống'), c('c-turn', 'Lệch một mặt', 'U F2', 'Xoay U cho khớp rồi hạ'), c('c-mid', 'Ở tầng giữa', "R'", 'Một nước là xuống đáy'), c('c-flip', 'Trắng quay ngang', "U' R' F R", 'Đi vòng qua tầng giữa để lật lại'), c('c-all', 'Cả bốn cạnh', 'F2 R2 B2 L2', 'Lần lượt từng mặt')],
        },
        {
          id: 'corners', title: '4 góc trắng', diagram: 'iso', mask: mask.layer1, goal: 'layer1',
          text: ['Tìm góc có màu trắng ở tầng trên, xoay U để nó nằm ngay trên ô cần vào (hai màu còn lại trùng hai tâm bên cạnh). Cầm sao cho ô đó ở trước bên phải.', "Lặp R U R' U' đến khi góc vào đúng. Nếu góc trắng kẹt sai chỗ ở đáy, làm cụm này một lần để lấy nó ra."],
          cases: [c('k-right', 'Trắng quay sang phải', "R U R' U'", 'Lặp 1 lần'), c('k-up', 'Trắng ngửa lên', rep("R U R' U'", 3), 'Lặp 3 lần'), c('k-front', 'Trắng quay ra trước', rep("R U R' U'", 5), 'Lặp 5 lần')],
        },
        {
          id: 'middle', title: 'Tầng giữa', diagram: 'iso', mask: mask.f2l, goal: 'f2l',
          text: ['Tìm cạnh ở tầng trên không có màu vàng. Xoay U cho màu mặt bên của nó khớp với tâm phía trước.', 'Nhìn màu ở mặt trên của cạnh: trùng tâm bên phải thì đẩy sang phải, trùng tâm bên trái thì đẩy sang trái. Cạnh nằm sai trong tầng giữa thì dùng một trong hai công thức để lấy ra.'],
          cases: [{ ...c('m-right', 'Đẩy sang phải', R.EDGE_RIGHT, 'Rút, xoay cả khối qua trái, rồi Lui'), after: ['y'] }, { ...c('m-left', 'Đẩy sang trái', R.EDGE_LEFT, 'Lui, xoay cả khối qua phải, rồi Rút'), after: ["y'"] }],
        },
        {
          id: 'ycross', look: 'edges', title: 'Chữ thập vàng - mặt trên', diagram: 'top', mask: mask.ycross, goal: 'ycross',
          text: ["Chỉ nhìn 4 cạnh vàng ở mặt trên, kệ các góc. Cả ba hình đều mở bằng F và đóng bằng F', chỉ khác số lần làm Vẫy ở giữa. Chỉ có tâm thì làm lần lượt cả hai hình kia.", 'Cầm chữ L ở góc sau bên trái, đường thẳng nằm ngang.'],
          cases: [c('y-line', 'Đường ngang', A.line, 'Vẫy 1 lần'), c('y-L', 'Chữ L', A.line2, 'Vẫy 2 lần'), c('y-dot', 'Chỉ có tâm', `${A.line} U2 ${A.line2}`, 'Làm Đường ngang, xoay U2, rồi làm Chữ L')],
        },
        {
          id: 'yedges', look: 'edges', title: 'Chữ thập vàng - mặt bên', diagram: 'place', mask: mask.yedges, goal: 'yedges',
          text: ['Xoay U để tìm vị trí có nhiều cạnh khớp tâm nhất. Luôn có ít nhất 2 cạnh khớp.', 'Hai cạnh khớp nằm kề nhau: cầm chúng ở phía sau và bên phải, làm công thức rồi xoay U. Nằm đối nhau: làm công thức một lần để đưa về trường hợp kề.'],
          cases: [c('e-adj', 'Hai cạnh kề đã khớp', A.sune + ' U'), c('e-opp', 'Hai cạnh đối đã khớp', `${A.sune} U y2 ${A.sune}`, 'Làm 2 lần')],
        },
        {
          id: 'ycorners', look: 'corners', title: 'Đặt góc vàng', diagram: 'place', goal: 'ycorners', drill: 'ycorners',
          text: ['Tìm góc đã ở đúng chỗ, tức là ba màu của nó trùng ba tâm xung quanh, chưa cần đúng chiều. Cầm góc đó ở trước bên phải.', "Làm Xe rồi nhìn lại. Nếu chưa xong thì làm Xe thêm một lần, vẫn cầm góc đúng ở trước bên phải.", "Chưa góc nào đúng chỗ thì cầm mặt nào ở trước cũng được, làm Xe một lần. Sẽ có đúng một góc về chỗ, đưa nó về trước bên phải rồi nhìn lại như trên."],
          cases: [c('g-one', 'Một góc đúng', A.corners, 'Xe 1 hoặc 2 lần'), c('g-none', 'Chưa góc nào đúng', `${A.corners} y' ${A.corners}`, "Xe, đưa góc vừa đúng về trước bên phải, rồi làm tiếp")],
        },
        {
          id: 'twist', look: 'one', title: 'Xoay góc vàng', diagram: 'place', goal: 'solved', drill: 'twist',
          text: ["Đặt góc chưa đúng ở trước bên phải, lặp R' D' R D (Múc) cho tới khi mặt vàng ngửa lên (2 hoặc 4 lần).", 'Mẹo biết trước số lần: nhìn ô vàng của góc đó. Ô vàng ở mặt phải thì Múc 2 lần, ở mặt trước thì Múc 4 lần.', 'Chỉ xoay U để đưa góc sai kế tiếp vào chỗ đó, không xoay cả khối. Hai tầng dưới sẽ rối giữa chừng, đừng dừng lại: xong góc cuối cùng chúng tự về.'],
          // brief: phần cần nhớ ghi trên thẻ; mẫu phải làm thêm góc kế tiếp thì khối mới trọn
          cases: [[2, 4, 'x-right', 'Vàng ở mặt phải'], [4, 2, 'x-front', 'Vàng ở mặt trước']].map(([n, next, id, name]) => c(id, name, `${rep(A.twist, n)} U ${rep(A.twist, next)} U'`, 'Mẫu làm luôn góc sai kế tiếp', { brief: rep(A.twist, n) })),
        },
      ],
    },
    {
      id: 'cfop2', teach: ['Quạt', 'Tôm', 'Gõ', 'Búa', 'Rìu', 'Hé'], after: 'lbl', name: 'CFOP cơ bản', moves: 69, time: '35 đến 60 giây',
      intro: 'Ghép góc với cạnh để giải hai tầng cùng lúc, rồi xử lý tầng cuối bằng 16 công thức. Số nước giảm hơn một nửa.',
      steps: [
        WIDE,
        {
          id: 'cross2', title: 'Chữ thập ở đáy', diagram: 'iso', mask: mask.cross, goal: 'cross', drill: 'cross',
          text: ['Thay vì đưa từng cạnh, nhìn trước cả bốn cạnh rồi đưa vào liền một mạch. Mọi khối đều làm được trong tối đa 8 nước, thường chỉ 5 đến 6.', 'Không cần khớp tâm ngay: đặt 4 cạnh đúng thứ tự với nhau (xanh lá, cam, xanh dương, đỏ) rồi xoay D một lần cuối.'],
          cases: [c('q-ins', 'Chèn từ tầng giữa', "F'", 'Không cần đưa lên trên'), c('q-flip', 'Cạnh lật tại chỗ', "F' D R' D'", 'Lật bằng cách đi vòng qua mặt bên'), c('q-swap', 'Hai cạnh đổi chỗ', "R D R' D' R", 'Tạm đưa một cạnh ra khỏi đáy')],
        },
        {
          id: 'f2l-i', title: 'F2L trực giác', diagram: 'iso', mask: mask.f2l, goal: 'f2l',
          text: ['Góc trắng và cạnh tầng giữa vào cùng một lúc. Mọi trường hợp đều quy về hai bước: ghép chúng thành cặp ở tầng trên, rồi chèn cặp vào ô.', 'Nếu góc hoặc cạnh kẹt trong ô, đưa nó lên trên trước. Học bằng hiểu, chưa cần thuộc công thức.'],
          cases: [
            c('i-1', 'Chèn cặp bên phải', "U R U' R'", 'Cặp đã ghép sẵn'), c('i-2', 'Chèn cặp bên trước', "U' F' U F", 'Cặp đã ghép sẵn'),
            c('i-3', 'Ba nước bên phải', "R U R'", 'Góc ở trước, cạnh ở phía sau'), c('i-4', 'Ba nước bên trước', "F' U' F", 'Góc ở trước, cạnh ở bên trái'),
            c('i-5', 'Tách ra rồi ghép', "R U' R' U R U R'"), c('i-6', 'Trắng ngửa lên', "R U2 R' U' R U R'"), c('i-7', 'Góc kẹt trong ô', "R U' R' F' U' F"), c('i-8', 'Cả hai kẹt trong ô', "R U' R' U2 R U R' F' U' F", 'Lấy ra trước'),
          ],
        },
        {
          id: 'eoll', look: 'edges', title: 'OLL cạnh', diagram: 'top', mask: mask.ycross, goal: 'ycross',
          text: ['Tạo chữ thập vàng chỉ trong một lần nhìn. Chữ L nay có công thức riêng với f (hai lớp trước), không phải lặp nữa.'],
          cases: [c('2e-line', 'Đường ngang', A.line), c('2e-L', 'Chữ L', A.hook), c('2e-dot', 'Chỉ có tâm', `${A.line} ${A.hook}`, 'Hai công thức nối nhau')],
        },
        {
          id: 'coll', title: 'OLL góc', diagram: 'top', mask: mask.oll, goal: 'oll',
          text: ['Đã có chữ thập vàng, còn 7 hình. Nhận ra bằng số góc vàng ở mặt trên: 1 góc là Sune hoặc Antisune, 0 góc là H hoặc Pi, 2 góc là ba hình còn lại.'],
          cases: [oll(27, 'Sune'), oll(26, 'Antisune'), oll(21, 'Chữ H'), oll(22, 'Pi'), oll(23, 'Đèn pha'), oll(24, 'Chữ T'), oll(25, 'Nơ')],
        },
        {
          id: 'cpll', look: 'corners', title: 'PLL góc', diagram: 'pll', goal: 'solved',
          text: ['Nhìn hai góc trên cùng một mặt bên. Nếu có mặt mà hai góc cùng màu, cầm mặt đó bên trái và làm T perm. Không có mặt nào như thế thì làm Y perm.', "Khi hai cụm dính nhau, hai nước giống nhau ở chỗ nối được viết gộp: R' rồi R' thành R2."],
          cases: [pll('T', '', 'Có một cặp góc cùng màu'), pll('Y', '', 'Không có cặp nào')],
        },
        {
          id: 'epll', title: 'PLL cạnh', diagram: 'pll', goal: 'solved',
          text: ['Góc đã xong, chỉ còn cạnh. Nếu có một mặt đã đúng hết, cầm nó phía sau: đó là Ua hoặc Ub, tuỳ chiều chạy của ba cạnh. Không có mặt nào thì là H hoặc Z.'],
          cases: [pll('Ua', '', 'Ba cạnh chạy ngược kim đồng hồ'), pll('Ub', '', 'Ba cạnh chạy theo kim đồng hồ'), pll('H', '', 'Hai cặp cạnh đối đổi chỗ'), pll('Z', '', 'Hai cặp cạnh kề đổi chỗ')],
        },
      ],
    },
    {
      id: 'cfop', teach: ['Kìm', 'Chào', 'Nhún'], after: 'cfop2', name: 'CFOP trung cấp', moves: 56, time: '10 đến 25 giây',
      intro: 'Tầng cuối chỉ còn hai lần nhìn: 57 OLL và 21 PLL. Phải nhớ nhiều nhất và cũng nhanh nhất.',
      steps: [
        {
          id: 'cross3', title: 'Chữ thập ngắm trước', diagram: 'iso', mask: mask.cross, goal: 'cross', drill: 'cross',
          text: ['Thi đấu có 15 giây quan sát. Mục tiêu là nhìn hết cả chữ thập trong thời gian đó, rồi làm mà không cần nhìn, để mắt đi tìm cặp F2L đầu tiên.', 'Bấm Luyện để lấy thế ngẫu nhiên, tự nghĩ hết chuỗi trước khi xoay, rồi so với lời giải ngắn nhất.'],
          cases: [c('r-1', 'Cả bốn cạnh lệch', "R' F' D2 L", 'Xoay D giữa chừng thay cho U'), c('r-2', 'Hai cạnh lật', "F' D R' D' B D' R D", 'Dùng lại cạnh vừa đưa ra')],
        },
        {
          id: 'f2l41', title: 'F2L đủ 41 trường hợp', diagram: 'iso', mask: mask.f2l, goal: 'f2l',
          text: ['Học công thức cho những cặp mình còn làm vòng vèo. Mẫu dưới đây viết cho ô trước bên phải, ô khác thì đối xứng qua.', 'Để nhanh hơn: chèn thẳng vào ô sau thay vì xoay khối, và xoay chậm vừa đủ để mắt luôn tìm được cặp kế tiếp.'],
          cases: R.F2L,
        },
        {
          id: 'oll', title: 'OLL đủ 57 trường hợp', diagram: 'top', mask: mask.oll, goal: 'oll',
          text: ['Một công thức là vàng hết mặt trên. Nên học theo nhóm hình: 7 hình có chữ thập đã biết từ flow trước, tiếp theo là chữ T, chữ P, chữ W, rồi tới các hình chỉ có tâm.', 'Vạch bên ngoài hình vuông cho biết ô vàng đang quay ra mặt nào.'],
          cases: ollAll,
        },
        {
          id: 'pll', title: 'PLL đủ 21 trường hợp', diagram: 'pll', goal: 'solved',
          text: ['Bước cuối cùng. Nên thuộc PLL trước OLL vì chỉ có 21 công thức mà lần giải nào cũng dùng.', 'Khi quen, tập nhận ra trường hợp chỉ từ hai mặt đang nhìn thấy, không xoay khối để soi.'],
          cases: pllAll,
        },
      ],
    },
    {
      id: 'cfopx', teach: [], after: 'cfop', name: 'CFOP nâng cao', moves: 51, time: '8 đến 15 giây',
      intro: 'Vẫn là CFOP, thêm ba kỹ thuật để bớt xoay khối và bớt nước ở tầng vàng. Chỉ nên học khi đã thuộc OLL và PLL.',
      steps: [
        {
          id: 'bs', title: 'Chèn thẳng vào ô sau', diagram: 'iso', mask: mask.f2l, goal: 'f2l',
          text: ['Mỗi lần xoay cả khối là một lần mất dấu cặp kế tiếp. Ô nào cũng chèn được mà không xoay khối: cùng hai ý "ba nước" và "cặp đã ghép", chỉ đổi mặt.', 'Ô sau bên phải dùng R\', ô trước bên trái dùng L\', ô sau bên trái dùng L. Tập từng ô tới khi không phải nghĩ nên mở mặt nào.'],
          cases: [
            g('Ô sau bên phải', 'bs-r3', 'Ba nước', "R' U' R"), g('Ô sau bên phải', 'bs-rp', 'Cặp đã ghép sẵn', "U' R' U R"), g('Ô sau bên phải', 'bs-rt', 'Tách ra rồi ghép', "R' U R U' R' U' R"),
            g('Ô trước bên trái', 'bs-l3', 'Ba nước', "L' U' L"), g('Ô trước bên trái', 'bs-lp', 'Cặp đã ghép sẵn', "U' L' U L"), g('Ô trước bên trái', 'bs-lt', 'Tách ra rồi ghép', "L' U L U' L' U' L"),
            g('Ô sau bên trái', 'bs-b3', 'Ba nước', "L U L'"), g('Ô sau bên trái', 'bs-bp', 'Cặp đã ghép sẵn', "U L U' L'"), g('Ô sau bên trái', 'bs-bt', 'Tách ra rồi ghép', "L U' L' U L U L'"),
          ],
        },
        {
          id: 'keep', title: 'Cặp cuối giữ chữ thập', diagram: 'iso', mask: mask.ycross, goal: 'ycross',
          text: ['Trước khi chèn cặp cuối, liếc 3 cạnh vàng ở tầng trên. Cùng một cặp nhưng có hai cách chèn, và mỗi cách lật các cạnh vàng khác nhau. Chọn đúng thì chèn xong là có luôn chữ thập vàng.', 'Cả 3 cạnh đã ngửa: chèn bình thường. Còn một cạnh nằm nghiêng đúng chỗ như trong hình: chèn bằng Búa hoặc Kìm. Các thế khác thì cứ chèn rồi làm OLL như cũ.'],
          cases: [
            g('Cặp nằm bên phải', 'kp-r', 'Ba cạnh đã ngửa', "U R U' R'"), g('Cặp nằm bên phải', 'kp-rs', 'Một cạnh nằm nghiêng', "R' F R F'"),
            g('Cặp nằm bên trước', 'kp-f', 'Ba cạnh đã ngửa', "U' F' U F"), g('Cặp nằm bên trước', 'kp-fs', 'Một cạnh nằm nghiêng', "F R' F' R"),
          ],
        },
        {
          id: 'coll42', look: 'corners', title: 'COLL, 40 trường hợp', diagram: 'pll', mask: mask.coll, goal: 'coll',
          text: ['Khi đã có chữ thập vàng, COLL vừa lật vừa đưa 4 góc về đúng chỗ. Sau đó chỉ còn 4 cạnh, tức là Ua, Ub, H, Z hoặc xong luôn, đều là những ca PLL dễ nhìn nhất.', 'Nhận hình như OLL góc trước, rồi so màu mặt bên của các góc để biết là ca nào. Học theo thứ tự chữ H, Pi, đèn pha, chữ T, nơ. Nhóm Sune và Antisune để sau cùng, nhiều người bỏ qua vì OLL của chúng vốn đã rất nhanh.'],
          cases: R.COLL,
        },
      ],
    },
    {
      id: 'roux', teach: ['Quạt', 'Tôm', 'Gõ', 'Búa', 'Rìu', 'Nhún'], after: 'lbl', name: 'Roux cơ bản', moves: 56, time: '30 đến 60 giây',
      intro: 'Một hướng khác với CFOP: xếp hai khối ở hai bên, giải 4 góc, phần còn lại chỉ dùng M và U. Ít công thức hơn nhưng phải tự nghĩ nhiều hơn. Học được ngay sau Từng tầng, không cần qua CFOP.',
      steps: [
        WIDE,
        {
          id: 'rx-fb', title: 'Khối trái', diagram: 'left', mask: mask.blockL, goal: 'rxfb', drill: 'rx-fb',
          text: ['Khối trái gồm 5 viên nằm quanh tâm bên trái: một cạnh đáy, hai góc đáy và hai cạnh tầng giữa. Các viên khác chưa cần quan tâm.', 'Ghép cạnh đáy với một cặp góc và cạnh thành ô vuông trước, rồi thêm cặp còn lại. Bước này không có công thức: ngắm trước, càng nghĩ kỹ càng ít nước. Bấm Luyện ngẫu nhiên để tự tìm cách rồi so với lời giải của app.'],
          cases: [c('xl-3', 'Ba nước vào ô trước', "L' U' L"), c('xl-pair', 'Cặp đã ghép sẵn', "U' L' U L"), c('xl-back', 'Ba nước vào ô sau', "L U L'"), c('xl-all', 'Làm từ đầu', "F2 L F' B R B' U' B", 'Ô vuông trước, cặp còn lại sau')],
        },
        {
          id: 'rx-sb', title: 'Khối phải', diagram: 'iso', mask: mask.blocks, goal: 'rxsb', drill: 'rx-sb',
          text: ['Làm khối tương tự ở bên phải, nhưng chỉ dùng R, r, U và M. Bốn loại nước này không đụng tới khối trái.', 'Lớp giữa đang trống nên được xoay thoải mái. Dùng r thay cho R khi muốn kéo theo cạnh ở lớp giữa. Xong khối thì trả tâm vàng về phía trên.'],
          cases: [c('xr-3', 'Ba nước vào ô trước', "R U R'"), c('xr-pair', 'Cặp đã ghép sẵn', "U R U' R'"), c('xr-back', 'Ba nước vào ô sau', "R' U' R"), c('xr-dr', 'Chỉ còn cạnh đáy', "R2 U' M2 U r2", 'Cạnh đang nằm ở đáy phía trước')],
        },
        {
          id: 'rx-co', look: 'corners', title: 'Lật 4 góc', diagram: 'top', mask: mask.cmll, goal: 'rxco',
          text: ['Chỉ nhìn 4 góc ở mặt trên, kệ các cạnh. Có 7 hình, dùng chung công thức với OLL góc của CFOP cơ bản.', 'Cạnh vàng có thể đang nằm lung tung, đó là chuyện bình thường ở Roux.'],
          cases: [27, 26, 21, 22, 23, 24, 25].map((n, i) => ({ ...oll(n, ['Sune', 'Antisune', 'Chữ H', 'Pi', 'Đèn pha', 'Chữ T', 'Nơ'][i]), id: 'rx-oll' + n })),
        },
        {
          id: 'rx-cp', look: 'corners', title: 'Đổi chỗ 4 góc', diagram: 'pll', mask: mask.cmll, goal: 'rxcp',
          text: ['Nhìn hai góc trên cùng một mặt bên. Nếu có mặt mà hai góc cùng màu, cầm mặt đó bên trái và làm T perm. Không có mặt nào như thế thì làm Y perm.', "Khi hai cụm dính nhau, hai nước giống nhau ở chỗ nối được viết gộp: R' rồi R' thành R2."],
          cases: [{ ...pll('T', '', 'Có một cặp góc cùng màu'), id: 'rx-pllT' }, { ...pll('Y', '', 'Không có cặp nào'), id: 'rx-pllY' }],
        },
        {
          id: 'rx-eo', title: 'Định hướng cạnh', diagram: 'six', goal: 'rxeo',
          text: ['Còn 6 cạnh: 4 cạnh trên và 2 cạnh đáy trước, sau. Cạnh nào có ô vàng hoặc trắng quay lên hoặc xuống là đã đúng chiều. Mục tiêu là cả 6 cạnh đều đúng chiều, chưa cần đúng chỗ.', "Chuỗi M U' M' lật đúng 4 cạnh, các công thức khác đều ghép từ ý đó. Tên hình ghi số cạnh sai ở trên rồi ở đáy: EO 3/1 là 3 cạnh trên và 1 cạnh đáy. Trong hình nhỏ, ô đỏ là cạnh sai.", 'Người chơi Roux lâu năm còn cho phép tâm trắng nằm trên, ngắn hơn một chút. Bài này luôn trả tâm vàng về trên cho dễ nhìn.'],
          cases: EO.map(([top, bottom, alg, note], i) => c('rx-eo' + (i + 1), `EO ${top}/${bottom}`, alg, note)),
        },
        {
          id: 'rx-last', title: '6 cạnh cuối', diagram: 'iso', goal: 'solved',
          text: ['Hai cạnh trái và phải trước: gom chúng xuống đáy, hoặc một trên một dưới đối diện nhau, rồi đưa lên đúng chỗ. Làm xong thì cả hai mặt bên đã hoàn chỉnh.', 'Cuối cùng là 4 cạnh ở lớp giữa, chỉ dùng M và U2. Nhìn 4 cạnh này chạy vòng theo chiều nào để chọn công thức.'],
          cases: [
            lr('xe-dd', 'Cả hai ở đáy', "U M2 U' M2"), lr('xe-df', 'Một trên, một dưới', "M' U2 M' U M2 U"), lr('xe-tt', 'Cả hai ở trên', "M2 U M2 U'"),
            g('Bốn cạnh giữa', 'xe-a', 'Ba cạnh chạy vòng', "U2 M' U2 M"), g('Bốn cạnh giữa', 'xe-b', 'Ba cạnh chạy vòng ngược lại', "M' U2 M U2"), g('Bốn cạnh giữa', 'xe-c', 'Trước và sau đổi chỗ', "M2 U2 M2 U2"), g('Bốn cạnh giữa', 'xe-d', 'Trên và dưới đổi chỗ', "M' U2 M2 U2 M'"),
          ],
        },
      ],
    },
    {
      id: 'rouxf', teach: ['Kìm'], after: 'roux', name: 'Roux trung cấp', moves: 46, time: '15 đến 30 giây',
      intro: 'Hai khối và các cạnh cuối vẫn làm như bản cơ bản. Cái mới là CMLL: cả 4 góc xong chỉ bằng một công thức thay vì hai, bớt khoảng 10 nước.',
      steps: [
        {
          id: 'cmll1', look: 'corners', title: 'CMLL phần 1', diagram: 'pll', mask: mask.cmll, goal: 'rxcp',
          text: ['CMLL vừa lật vừa đưa 4 góc về đúng chỗ. Có 42 trường hợp, chia làm hai phần, học dần từng nhóm. Ca nào chưa thuộc thì cứ làm hai công thức như cũ.', 'Nhận hình góc vàng trước, rồi so màu mặt bên của các góc. Cạnh có thể đang nằm lung tung, không cần nhìn tới.', 'Công thức được phép xáo các cạnh nên nhiều ca ngắn hơn COLL. Ca nào trùng với công thức đã học hoặc với COLL thì trên thẻ có ghi.'],
          cases: CMLL.slice(0, 18),
        },
        {
          id: 'cmll2', look: 'corners', title: 'CMLL phần 2', diagram: 'pll', mask: mask.cmll, goal: 'rxcp',
          text: ['Bốn hình còn lại: chữ T, nơ, Sune và Antisune. Hai nhóm cuối khó phân biệt nhất, nên để sau khi mắt đã quen.'],
          cases: CMLL.slice(18),
        },
      ],
    },
    {
      id: 'rouxx', teach: ['Hé'], after: 'rouxf', name: 'Roux nâng cao', moves: 43, time: '8 đến 15 giây',
      intro: 'Hầu như không thêm công thức, chỉ thêm cách nhìn: gộp hai bước cạnh làm một, và có nhiều khối hơn để chọn. Nên học khi đã thuộc CMLL.',
      steps: [
        {
          id: 'rx-eolr', title: 'EOLR', diagram: 'six', goal: 'rxeolr',
          text: ['Bình thường phải định hướng 6 cạnh rồi mới đưa hai cạnh trái phải về chỗ. EOLR làm cả hai trong một chuỗi, bớt khoảng 2 đến 3 nước mỗi lần giải.', 'Trước khi lật cạnh, tìm xem hai cạnh trái phải đang ở đâu. Có nhiều cách lật cùng một hình, chọn cách đưa luôn hai cạnh đó lên đúng chỗ. Học hình mũi tên trước, vì các hình khác thường đi qua mũi tên.', 'Tâm trắng ở trên cũng được: lúc đó chỉ cần ô vàng, trắng quay lên hoặc xuống như thường. Bước cuối sẽ trả tâm vàng về trên.'],
          cases: [
            g('Hình mũi tên', 'el-1', 'EO 3/1', "M U' M' U", 'Hai cạnh bên đang ở trên'), g('Hình mũi tên', 'el-2', 'EO 3/1', "U M U' M'", 'Hai cạnh bên: một trên, một dưới'),
            g('Hình mũi tên', 'el-3', 'EO 3/1', "M' U M2 U' M'", 'Hai cạnh bên nằm chồng nhau ở phía sau'), g('Hình mũi tên', 'el-4', 'EO 3/1', "U' M2 U2 M' U' M'", 'Hai cạnh bên: một trên, một dưới'),
            g('Hình khác', 'el-5', 'EO 2/2', "M2 U M' U' M'", 'Hai cạnh bên đang ở trên'), g('Hình khác', 'el-6', 'EO 1/1', "M U' M U2 M' U' M'", 'Hai cạnh bên: một trên, một dưới'), g('Hình khác', 'el-7', 'EO 2/0', "M' U' M' U2 M' U' M'", 'Hai cạnh bên đang ở trên'),
            ...[['el-8', "M U M U'"], ['el-9', "M' U M' U'"], ['el-10', "M U' M U"]].map(([id, alg]) => c(id, 'EO 3/1', alg, 'Hai cạnh bên: một trên, một dưới', { group: 'Kết thúc với tâm trắng ở trên', after: 'M2' })),
          ],
        },
        {
          id: 'rx-fb8', title: 'Đáy trắng hoặc vàng', diagram: 'left', mask: mask.blockL, goal: 'rxfb8', drill: 'rx-fb8',
          text: ['Khối trái không nhất thiết phải có đáy trắng. Cho phép cả đáy vàng thì có tám khối để chọn thay vì bốn, bớt được khoảng nửa nước. Lợi ích chính là hiếm khi gặp khối đầu quá khó.', 'Chọn đáy vàng thì cả lần giải coi trắng là mặt trên: mọi chỗ trong bài ghi vàng sẽ thành trắng. Nên tập riêng đáy vàng vài ngày cho quen mắt trước khi trộn cả hai.'],
          cases: [['xy-3', 'Ba nước vào ô trước', "L' U' L"], ['xy-pair', 'Cặp đã ghép sẵn', "U' L' U L"], ['xy-all', 'Làm từ đầu', "x2 F2 L F' B R B' U' B", 'Cầm ngược khối rồi làm như thường']].map(([id, name, alg, note]) => c(id, name, alg, note, { after: 'x2', mask: [...centres, ...ids.blockL.map((p) => R.apply(all, 'x2')[p])] })),
        },
        {
          id: 'rx-nm', title: 'Khối lệch màu', diagram: 'iso', mask: mask.cmll, goal: 'rxcp',
          text: ['Khối phải có thể làm lệch nửa vòng so với khối trái: đáy vàng cạnh đáy trắng, trước và sau ngược màu. Giải góc và cạnh như bình thường, tới cuối xoay R2 là khớp.', 'Có thêm một khối để chọn, nên khi khối đúng màu quá dài thì làm khối lệch. Tính cả nước R2 thì trung bình chỉ bớt khoảng nửa nước, nên đây là kỹ thuật học sau cùng.', 'Khi hai khối lệch nhau, hai góc trên bên phải có ô trắng thay cho ô vàng. Coi trắng và vàng là một, rồi nhận hình CMLL như thường.'],
          cases: [
            c('nm-r2', 'Chỉ còn R2', 'R2', 'Hai khối lệch trông như thế này'), c('nm-pair', 'Cặp cuối vào khối lệch', "F' U' F R2"),
            ...[['T1', 'Chữ T'], ['T2', 'Chữ T'], ['U5', 'Đèn pha'], ['S4', 'Sune']].map(([k, shape]) => c('nm-' + k, 'CMLL ' + k, R.CMLL.find((x) => x.id === 'cmll' + k).alg + ' R2', shape)),
          ],
        },
      ],
    },
  ];
  /** Các mục ở menu: hai nhánh CFOP và Roux đều đi tiếp từ Từng tầng. */
  R.TABS = [{ flows: ['basics'] }, { flows: ['lbl'] }, { name: 'CFOP', flows: ['cfop2', 'cfop', 'cfopx'], levels: ['Cơ bản', 'Trung cấp', 'Nâng cao'] }, { name: 'Roux', flows: ['roux', 'rouxf', 'rouxx'], levels: ['Cơ bản', 'Trung cấp', 'Nâng cao'] }];
  const yellow = (s, spots) => spots.every((p) => R.colorOf(s[p]) === 'U');
  const f2l = (s) => R.placed(s, ids.f2l);
  const auf = (test) => (s) => ['', 'U', 'U2', "U'"].some((u) => test(R.apply(s, u)));
  /** Điều kiện "xong bước" dùng khi luyện không nhìn công thức. */
  R.GOALS = {
    cross: (s) => R.placed(s, ids.cross), layer1: (s) => R.placed(s, [...ids.cross, ...ids.corners1]), f2l,
    ycross: (s) => f2l(s) && yellow(s, [1, 3, 5, 7]), oll: (s) => f2l(s) && yellow(s, ids.topFace),
    yedges: auf((s) => R.placed(s, [...ids.f2l, ...ids.topEdges])), solved: auf(R.isSolved), ycorners: R.cornersHome,
    coll: auf((s) => f2l(s) && yellow(s, ids.topFace) && R.placed(s, ids.topCorners)),
    rxfb: (s) => R.homeCentres(s) && R.filled(s, ids.blockL), rxsb: R.blocksDone, rxco: (s) => R.blocksDone(s) && yellow(s, [0, 2, 6, 8]), rxcp: R.cmllDone, rxeo: (s) => R.cmllDone(s) && R.edgesOriented(s),
    rxfb8: (s) => R.filled(s, ids.blockL), rxeolr: R.sidesAny,
  };
  /** Cụm người học đã biết ở một bước: bước 0 dạy hết cụm của mức, cộng các mức đứng trước trên cùng nhánh. */
  R.learned = function (flowId, stepId) {
    const f = R.FLOWS.find((x) => x.id === flowId), out = f.after ? R.learned(f.after) : new Set(), st = f.steps.find((s) => s.id === stepId);
    (f.teach || []).forEach((n) => out.add(n));
    return out;
  };
  /** Tên các cụm có trong một công thức. */
  const namesIn = (alg, only) => R.chunks(R.parse(alg), 0, undefined, only).flatMap((h) => (h.name ? h.name.split(' + ') : []));
  // Bước 0 của mỗi mức: mọi cụm mà các ca của mức dùng tới, kèm cụm con của chúng, xếp theo nhà
  for (const f of R.FLOWS) if (f.teach) {
    const need = new Set(f.teach.concat(f.steps.flatMap((s) => s.cases.flatMap((c) => namesIn(c.alg, R.learned(f.id, s.id))))));
    for (const n of need) { const all = R.learned(f.id); all.delete(n); namesIn(R.TRIGGERS.find((c) => c.name === n).alg, all).forEach((x) => need.add(x)); } // Set duyệt tiếp cả phần tử vừa thêm
    f.steps.unshift({
      id: 'tri', title: 'Cụm tay', diagram: 'iso', fresh: f.after ? f.teach : [], cases: R.TRIGGERS.filter((c) => need.has(c.name)),
      text: [
        ...(f.after ? [] : ['Cụm tay là đoạn ngắn gặp lại trong nhiều công thức. Tập ở đây tới khi tay tự chạy, rồi nhớ công thức dài bằng tên cụm. Ở các bước sau, công thức trên thẻ được viết bằng tên cụm, còn từng nước nằm ở hàng dưới khối 3D.', 'Mỗi nhà đi từ cụm con tới cụm cha: thuộc cụm đầu rồi thì các cụm sau chỉ thêm một hai nước.']), // các mức sau đã đọc ở Từng tầng
        ...(!f.after ? [] : [f.teach.length ? 'Đây là tất cả cụm mà mức này dùng. Cụm có nhãn Mới là chưa gặp ở mức trước, các cụm còn lại để ôn.' : 'Mức này không có cụm mới. Đây là các cụm sẽ gặp lại.', "(U') sau tên cụm nghĩa là đổi nước ở giữa thành U'. Ví dụ R U R' đổi thành R U' R'."]),
        ...(f.teach.includes('Quạt') ? ['Quạt và Rìu mở đầu bằng r, tức là xoay lớp phải cùng với lớp giữa. Bước 1 nói kỹ về ký hiệu này.'] : []),
      ],
    });
  }
  /** "Xong bước này khi...": dấu hiệu nhìn thấy được trên khối để biết lúc nào đi tiếp. */
  const SOLVED = 'Cả 6 mặt đều kín màu.', F2L = 'Hai tầng dưới đã kín màu, chỉ còn tầng trên.', CROSS = 'Mặt đáy có chữ thập trắng, và 4 cạnh trắng đều khớp màu với tâm ở mặt bên.';
  const YC = 'Mặt trên có chữ thập vàng. Góc đã vàng hay chưa đều được.', TOP = 'Mặt trên kín màu vàng.', CORNERS = 'Ở mỗi mặt bên, hai góc trên cùng màu với nhau.', BOTH = 'Mặt trên có 4 góc vàng, và ở mỗi mặt bên hai góc trên cùng màu với nhau.';
  const DONE = R.DONE = {
    parts: 'Cầm một viên bất kỳ lên là biết nó là tâm, cạnh hay góc.', faces: 'Nhìn một chữ là biết xoay lớp nào, chiều nào.', tri: 'Tay tự chạy hết từng cụm, không cần nhìn công thức.',
    cross: CROSS, cross2: CROSS, cross3: 'Ngắm xong là xoay một mạch tới khi có chữ thập trắng, không phải dừng lại tìm.',
    corners: 'Mặt đáy kín màu trắng, và hàng dưới của mỗi mặt bên cùng màu với tâm.', middle: F2L, 'f2l-i': F2L, f2l41: F2L, bs: F2L,
    ycross: YC, eoll: YC, keep: 'Hai tầng dưới đã kín màu và mặt trên có sẵn chữ thập vàng.',
    yedges: '4 cạnh của chữ thập vàng đều khớp màu với tâm ở mặt bên.', ycorners: 'Góc nào cũng có ba màu trùng với ba tâm quanh nó, dù còn bị vặn.', twist: SOLVED,
    wide: 'Nhìn là phân biệt được R, r và M.', coll: TOP, oll: TOP, cpll: CORNERS, epll: SOLVED, pll: SOLVED, coll42: 'Mặt trên kín màu vàng, và ở mỗi mặt bên hai góc trên cùng màu với nhau.',
    'rx-fb': 'Hai tầng dưới của mặt trái kín một màu, và các viên đó khớp nhau ở mặt đáy, trước và sau.', 'rx-sb': 'Hai bên trái phải đều xong hai tầng dưới, chỉ còn tầng trên và cột giữa.',
    'rx-co': 'Mặt trên có 4 góc vàng. Cạnh chưa vàng cũng không sao.', 'rx-cp': BOTH, cmll1: BOTH, cmll2: BOTH,
    'rx-eo': '6 cạnh còn lại đều có ô vàng hoặc trắng quay lên trên hoặc xuống đáy.', 'rx-last': SOLVED, 'rx-eolr': 'Hai cạnh trái phải đã về chỗ, 4 cạnh còn lại đều có ô vàng hoặc trắng quay lên trên hoặc xuống đáy.',
    'rx-fb8': 'Khối trái đã xong, với đáy trắng hoặc vàng.', 'rx-nm': 'Nhận ra lúc nào khối phải lệch nửa vòng, và nhớ xoay R2 ở cuối.',
  };
  for (const f of R.FLOWS) for (const s of f.steps) s.done = DONE[s.id];

  /** Bài dạy ứng với một chặng của bộ giải: {flow, step, case}. Mức nào không có bước đó thì lấy ở mức trước. */
  const TEACH = { cross: ['cross', 'cross2', 'cross3'], f2l: ['f2l-i', 'f2l41'], 'rx-cmll': ['cmll1', 'cmll2'], 'rx-lr': ['rx-last'], 'rx-ep': ['rx-last'], 'rx-fb': ['rx-fb', 'rx-fb8'] };
  const core = (alg) => { const a = R.parse(alg).slice(); while (a.length && a[0][0] === 'U') a.shift(); while (a.length && a[a.length - 1][0] === 'U') a.pop(); return ` ${a.join(' ')} `; };
  R.lessonOf = function (flowId, stage) {
    const want = TEACH[stage.key] || [stage.key], text = ` ${stage.moves.join(' ')} `;
    for (let f = R.FLOWS.find((x) => x.id === flowId); f; f = R.FLOWS.find((x) => x.id === f.after)) {
      const steps = f.steps.filter((s) => want.includes(s.id));
      if (!steps.length) continue;
      let best = { flow: f.id, step: steps[0].id, case: null }, size = 2; // khớp dưới hai nước thì chưa nói lên điều gì
      for (const s of steps) for (const c of s.cases) { const k = core(c.alg), n = k.trim().split(' ').length; if (n >= size && (n > size || !best.case) && text.includes(k)) { best = { flow: f.id, step: s.id, case: c.id }; size = n; } }
      if (stage.key === 'ycorners' && /L y/.test(text)) best.case = 'g-none'; // phải đổi thế cầm giữa chừng nghĩa là lúc đầu chưa góc nào đúng
      if (stage.key === 'twist') best.case = text.replace(/^( U[2']?)*/, '').split(' U')[0].split("R' D' R D").length > 3 ? 'x-front' : 'x-right'; // góc đầu tiên cần Múc 2 hay 4 lần
      return best;
    }
    return null;
  };
  R.caseState = (k) => (k.from === 'solved' ? R.solved() : R.apply(R.apply(R.solved(), k.after || []), R.invert(k.alg)));
})((globalThis.Rubik = globalThis.Rubik || {}));
