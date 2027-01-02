/* Kiểm thử giao diện trong trình duyệt thật: npm run e2e (cần playwright). */
const { chromium } = require('playwright'), assert = require('node:assert'), path = require('node:path');
const url = 'file://' + path.resolve(__dirname, '../index.html');

async function open(b) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const idle = () => p.waitForFunction(() => !Rubik.app.busy);
  const same = (alg) => p.evaluate((a) => Rubik.app.state.join() === Rubik.apply(Rubik.solved(), a).join(), alg);
  const drag = async (from, to) => {
    await idle();
    const [a, c] = await p.evaluate(([f, t]) => [Rubik.app.view.project(...f), Rubik.app.view.project(...t)], [from, to]);
    await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 4 }); await p.mouse.move(...c, { steps: 4 }); await p.mouse.up();
    await p.waitForTimeout(60); await idle();
  };
  const press = async (alg) => { await idle(); for (const t of alg) for (let i = 0; i < (t.includes('2') ? 2 : 1); i++) { await p.keyboard.press((t.includes("'") ? 'Shift+' : '') + 'Key' + t[0].toUpperCase()); await p.waitForTimeout(30); await idle(); } };
  await p.goto(url); await p.waitForTimeout(500);
  return { p, errors, idle, same, drag, press };
}
const SCR = "L D' U2 R U L D L2 D2 F D' B2 U R2 F2 L' D2 R";
const tabId = (f) => (f.startsWith('cfop') ? 'cfop2' : f.startsWith('roux') ? 'roux' : f);
/** Mở một flow: bấm mục trên menu nếu đang đóng, rồi chọn mức nếu là CFOP. */
async function openFlow(p, f, keep) {
  if (await p.getAttribute(`[data-tab=${tabId(f)}]`, 'aria-expanded') === 'false') { await p.click(`[data-tab=${tabId(f)}]`); await p.waitForTimeout(450); }
  if (/^(cfop|roux)/.test(f) && !keep && await p.getAttribute(`[data-flow=${f}]`, 'aria-pressed') === 'false') { await p.click(`[data-flow=${f}]`); await p.waitForTimeout(100); }
}
async function fit(p, sizes) {
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(url + '#learn');
    for (const f of ['basics', 'lbl', 'cfop2', 'cfop', 'cfopx', 'roux', 'rouxf', 'rouxx']) {
      await openFlow(p, f); await p.locator('.shead').last().click(); // có thể đang mở sẵn: bấm lại để mở
      await p.waitForTimeout(450);
      if (!(await p.locator('.body').count())) await p.locator('.shead').last().click(), await p.waitForTimeout(450);
      const r = await p.evaluate(() => {
        const q = (s) => [...document.querySelectorAll(s)], box = (e) => e.getBoundingClientRect(), P = document.getElementById('panel');
        return { open: [q('.fhead[aria-expanded=true]').length, q('.shead[aria-expanded=true]').length, q('.body').length],
          under: q('.fhead[aria-expanded=true]')[0].nextElementSibling.className, tabs: new Set(q('.fhead').map((e) => Math.round(box(e).top))).size, scroll: P.scrollHeight - P.clientHeight, room: innerWidth > 680 ? box(q('.body')[0]).height : box(P).bottom - box(q('.shead')[0]).bottom,
          order: !q('.levels')[0] || box(q('.levels')[0]).bottom <= box(q('.shead')[0]).top, out: q('.fhead,.shead,.levels').filter((e) => box(e).bottom > innerHeight || box(e).top < box(P).top).length };
      });
      assert.deepEqual([r.open, r.under, r.out, w <= 680 || r.scroll <= 0], [[1, 1, 1], 'fbody', 0, true], `${w}x${h} ${f} ${JSON.stringify(r)}`);
      assert.ok(r.order, `${w}x${h} ${f}: mức phải nằm trên bước`);
      if (w <= 680) { assert.equal(r.tabs, 1, 'điện thoại: một hàng tab'); assert.ok(r.room >= (/^(cfop|roux)/.test(f) ? 135 : 170), `${w}x${h} chi tiết chỉ cao ${r.room}`); await p.click(`[data-tab=${tabId(f)}]`); await p.locator('.shead').last().click(); await p.waitForTimeout(420); assert.equal(await p.locator('.body').count(), 1, 'bấm lại tab không đóng'); }
      console.log(`${w}x${h} ${f}: chi tiết cao ${Math.round(r.room)}px`);
    }
  }
}
const parts = {
  async co_ban({ p, idle, same, drag, press }) {

  // Kéo đúng: mặt trước cột phải đi lên = R; sau đó tầng trên sang trái = U
  await drag([1, -1, 1.5], [1, 1, 1.5]); assert.ok(await same('R'), 'kéo R');
  await drag([1, 1, 1.5], [-1, 1, 1.5]); assert.ok(await same('R U'), 'kéo U');
  // Sai nước thì bật lại
  await drag([1, 1, 1.5], [-1, 1, 1.5]); assert.ok(await same('R U'), 'sai nước phải bật lại');
  await p.keyboard.press('Shift+KeyF'); await p.waitForTimeout(60); await idle(); assert.ok(await same('R U'), 'sai chiều phải bật lại');
  await p.keyboard.press('KeyF'); await p.waitForTimeout(60); await idle(); assert.ok(await same('R U F'));
  assert.equal(await p.locator('[data-tick=p-centre]').getAttribute('aria-pressed'), 'true');

  // Chuột: trái ngoài khối không làm gì, phải đổi góc nhìn (cả khi bắt đầu trên khối), giữa về góc chuẩn
  const corner = () => p.evaluate(() => Rubik.app.view.project(1.5, 1.5, 1.5).map(Math.round).join());
  const pull = async (x, y, button) => { await p.mouse.move(x, y); await p.mouse.down({ button }); await p.mouse.move(x + 90, y + 20, { steps: 4 }); await p.mouse.up({ button }); await p.waitForTimeout(350); };
  const home0 = await corner();
  await pull(40, 300, 'left'); assert.equal(await corner(), home0, 'chuột trái ngoài khối');
  await pull(345, 420, 'right'); assert.notEqual(await corner(), home0, 'chuột phải'); assert.ok(await same('R U F'));
  await p.mouse.click(345, 420, { button: 'middle' }); await p.waitForTimeout(400); assert.equal(await corner(), home0, 'chuột giữa');

  // Nước 180° bằng hai lần 90°, xoay đôi và xoay khối bằng cách kéo một lớp
  await p.click('[data-step=faces]'); await p.click('[data-case=n-R2]');
  await p.keyboard.press('KeyR'); await p.waitForTimeout(60); await idle(); await p.keyboard.press('KeyR'); await p.waitForTimeout(60); await idle(); assert.ok(await same('R2'));
  await p.click('[data-case=w-y]'); await drag([1, -1, 1.5], [-1, -1, 1.5]); assert.ok(await same('y'), 'kéo y');
  await openFlow(p, 'cfop2'); // ký hiệu nâng cao là bước đầu của CFOP cơ bản
  assert.equal(await p.getAttribute('.shead', 'data-step'), 'tri'); assert.equal(await p.getAttribute('[data-step=tri]', 'aria-expanded'), 'true'); assert.equal(await p.textContent('.shead b'), '0');
  await p.click('[data-step=wide]'); await p.waitForTimeout(450);
  await p.click('[data-case=w-r]'); await drag([1, -1, 1.5], [1, 1, 1.5]); assert.ok(await same('r'), 'kéo r');

  // Xem mẫu rồi đổi ca giữa chừng
  await openFlow(p, 'cfop'); await p.click('[data-step=pll]');
  await p.fill('#speed', '10'); await p.click('#play'); await p.waitForTimeout(150);
  await p.click('[data-case=pllT]'); await p.waitForTimeout(300);
  assert.ok(await same(["F", "R", "U'", "R'", "U", "R", "U", "R2", "F'", "R", "U", "R", "U'", "R'"]), 'thế T perm nguyên vẹn');
  await p.click('#play'); await p.waitForFunction(() => Rubik.app.player.i === Rubik.app.player.tokens.length); await idle(); assert.ok(await same(''));
  await p.click('#prev'); await p.waitForTimeout(60); await idle(); assert.ok(await same('F'));

  // Bấm Xem mẫu khi đã chạy xong: khối mới trượt vào trước, rồi mới xoay
  await p.click('#next'); await p.waitForTimeout(60); await idle();
  await p.click('#play'); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => Rubik.app.busy && Rubik.app.player.i), 0, 'đang đổi khối, chưa xoay');
  await p.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' });
  await p.waitForFunction(() => Rubik.app.player.i === Rubik.app.player.tokens.length); await idle(); assert.ok(await same(''));
  // Bấm Xem mẫu ngay khi khối đang đổi thì không bị bỏ qua
  await p.click('[data-case=pllUa]'); await p.click('#play'); await p.waitForFunction(() => Rubik.app.player.i === 7); await idle(); assert.ok(await same(''));

  // Luyện ngẫu nhiên: giải bằng phím
  await p.click('[data-act=quiz]'); await p.waitForTimeout(100);
  await p.click('[data-act=reveal]'); await p.click('#play'); await p.waitForFunction(() => Rubik.app.player.i === Rubik.app.player.tokens.length); await idle();
  assert.ok(await p.evaluate(() => Rubik.GOALS.solved(Rubik.app.state)), 'lời giải luyện tập');
  await p.click('[data-step=cross3]'); await p.click('[data-act=quiz]');
  await press(await p.evaluate(() => Rubik.crossOptimal(Rubik.app.state)));
  assert.match(await p.textContent('#toast'), /Xong trong/);
  },
  async giai({ p, idle, same, drag, press }) {
  await p.goto(url + '#solve'); await p.setViewportSize({ width: 1000, height: 600 }); await p.fill('#speed', '10'); await p.waitForTimeout(300);
  // Giải khối: chạy hết mọi chặng, cả ba flow
  await p.click('[data-view=solve]'); await p.waitForTimeout(200);
  await p.fill('#scr-in', "R U2 F' D L2 B U' R2 F D2"); await p.click('#own button'); await p.waitForTimeout(100);
  for (const f of ['cfop', 'cfop2', 'cfopx']) {
    await p.click(`[data-plan=${f}]`);
    for (let i = 0; i < 20 && (await p.evaluate(() => !!Rubik.app.player)); i++) { const n = await p.textContent('#caption'); await p.click('#play'); await p.waitForFunction((x) => document.getElementById('caption').textContent !== x, n, { timeout: 30000 }); await idle(); }
    assert.ok(await p.evaluate(() => Rubik.isSolved(Rubik.app.state)), f);
  }
  await p.click('[data-stage="1"]'); await p.click('[data-act=free]'); await press(['R', 'U']); await p.click('[data-act=guide]');
  assert.ok(await p.evaluate(() => !!Rubik.app.player));
  await p.fill('#scr-in', 'R Q'); await p.click('#own button'); assert.match(await p.textContent('#toast'), /không hợp lệ/);

  },
  async giai_roux({ p, idle }) {
  // Chuỗi xáo này đi qua đủ đáy vàng, khối lệch và EOLR
  await p.goto(url + '#solve'); await p.setViewportSize({ width: 1000, height: 600 }); await p.fill('#speed', '10'); await p.waitForTimeout(300);
  await p.fill('#scr-in', SCR); await p.click('#own button'); await p.waitForTimeout(100);
  assert.deepEqual(await p.evaluate((x) => { const g = Rubik.solve(Rubik.apply(Rubik.solved(), x), 'rouxx'); return [g[0].moves[0], g[g.length - 1].key]; }, SCR), ['x2', 'rx-nm']);
  for (const f of ['roux', 'rouxf', 'rouxx']) {
    await p.click(`[data-plan=${f}]`);
    for (let i = 0; i < 20 && (await p.evaluate(() => !!Rubik.app.player)); i++) { const n = await p.textContent('#caption'); await p.click('#play'); await p.waitForFunction((x) => document.getElementById('caption').textContent !== x, n, { timeout: 30000 }); await idle(); }
    assert.ok(await p.evaluate(() => Rubik.isSolved(Rubik.app.state)), f);
  }
  },
  async khoi_that({ p, idle, press }) {
  // Tô màu khối thật: chặn tô thiếu, báo lắp sai, chỉ bước, mở bài dạy, lưu lại
  await p.goto(url + '#solve'); await p.fill('#speed', '10'); await p.click('[data-own="1"]'); await idle();
  const alg = "R U2 F' D L2 B U' R2 F D2 L U'", colors = await p.evaluate((a) => Rubik.colorsOf(Rubik.apply(Rubik.solved(), a)), alg);
  const dye = async (c) => { await p.click('[data-act=wipe]'); await p.evaluate((c) => { for (const f of 'URFDLB') { document.querySelector(`[data-brush=${f}]`).click(); c.forEach((x, i) => { if (x === f && i % 9 !== 4) document.querySelector(`[data-cell="${i}"]`).click(); }); } }, c); await idle(); };
  await p.click('[data-brush=D]'); await p.click('[data-cell="0"]'); assert.equal(await p.getAttribute('[data-cell="0"]', 'data-c'), 'D');
  await idle(); assert.equal(await p.evaluate(() => Rubik.colorOf(Rubik.app.state[0])), 'D', 'khối 3D tô theo');
  await p.click('[data-act=check]'); assert.match(await p.textContent('#toast'), /Còn 47 ô/);
  await p.click('[data-cell="0"]'); assert.equal(await p.getAttribute('[data-cell="0"]', 'data-c'), '.');
  await p.keyboard.press('KeyR'); await idle(); assert.match(await p.textContent('#toast'), /Tô xong/);
  const twisted = colors.slice(), c = await p.evaluate(() => Rubik.spot('URF')); c.forEach((x, i) => (twisted[c[(i + 1) % 3]] = colors[x]));
  await dye(twisted); await p.click('[data-act=check]'); assert.match(await p.textContent('#own-status'), /góc bị vặn/);
  const odd = colors.slice(); [odd[c[0]], odd[c[1]]] = [odd[c[1]], odd[c[0]]];
  await dye(odd); await p.click('[data-act=check]'); assert.ok(await p.locator('.face .bad').count() >= 3, 'chỉ ra viên sai');
  await dye(colors); await p.reload(); await p.waitForTimeout(400); await p.click('[data-own="1"]'); await idle(); // màu đã tô được nhớ
  await p.click('[data-act=check]'); await p.click('[data-plan=lbl]'); await idle();
  assert.match(await p.textContent('.here'), /Chữ thập trắng/); assert.equal(await p.evaluate((a) => Rubik.app.state.join() === Rubik.apply(Rubik.solved(), a).join(), alg), true);
  assert.match(await p.textContent('#say'), /^\S+ \S/);
  await p.fill('#speed', '10');
  for (let i = 0; i < 20 && (await p.evaluate(() => !!Rubik.app.player)); i++) { const n = await p.textContent('#caption'); await p.click('#play'); await p.waitForFunction((x) => document.getElementById('caption').textContent !== x, n, { timeout: 30000 }); await idle(); }
  assert.ok(await p.evaluate(() => Rubik.isSolved(Rubik.app.state)), 'giải xong khối thật');
  // Khối chỉ còn OLL, PLL: mở đúng thẻ
  const late = await p.evaluate(() => Rubik.colorsOf(Rubik.apply(Rubik.solved(), Rubik.invert("R U R' U R U2 R'"))));
  await p.click('.bar [data-own="1"]'); await dye(late); await p.click('[data-act=check]'); await p.click('[data-plan=cfop]'); await idle(); await p.click('[data-lesson]'); await p.waitForTimeout(400);
  assert.ok(p.url().endsWith('#learn')); assert.match(await p.textContent('.case.on code'), /^Cá$/);
  // Hình nhỏ: chữ thập vàng chỉ tô cạnh và tâm, và không hai thẻ nào trong một bước trông giống nhau
  const pics = await p.evaluate(() => { const R = Rubik, yellow = (c, s) => (R.diagram(R.caseState(c), s.diagram, null, c.look || s.look).match(/<rect/g) || []).length, out = { rects: [], same: [] };
    for (const f of R.FLOWS) for (const s of f.steps) { if (s.look === 'edges' && s.diagram === 'top') for (const c of s.cases) out.rects.push(yellow(c, s));
      if (!['top', 'pll', 'place'].includes(s.diagram)) continue; const seen = {}; for (const c of s.cases) { const m = c.mask || s.mask, d = R.diagram(R.caseState(c), s.diagram, m ? new Set(m) : null, c.look || s.look); if (seen[d]) out.same.push(`${s.id}: ${seen[d]} = ${c.name}`); seen[d] = c.name; } }
    return out; });
  assert.deepEqual(pics.rects, Array(6).fill(10)); assert.deepEqual(pics.same, []);
  // Hình đúng chỗ: dấu tích xanh, dấu nhân đỏ, không mũi tên
  const marks = await p.evaluate(() => Object.fromEntries(Rubik.FLOWS.flatMap((f) => f.steps).filter((s) => s.diagram === 'place' && s.look !== 'one').flatMap((s) => s.cases.map((c) => { const d = Rubik.diagram(Rubik.caseState(c), 'place', null, s.look), n = (re) => (d.match(re) || []).length; return [c.id, [n(/#0b7a3b/g), n(/#8a2b2f/g), n(/<circle/g)].join()]; }))));
  assert.deepEqual(marks, { 'e-adj': '2,2,0', 'e-opp': '2,2,0', 'g-one': '1,3,0', 'g-none': '0,4,0' });
  // Cuối bước có dấu hiệu xong và nút sang bước sau
  const at = await p.textContent('.shead[aria-expanded=true]'); assert.ok((await p.textContent('.fin')).length > 30); await p.click('[data-next]'); await p.waitForTimeout(400); assert.notEqual(await p.textContent('.shead[aria-expanded=true]'), at);
  },
  async gio({ p, press }) {
  // Bấm giờ khối 3D và khối thật
  await p.click('[data-view=timer]'); await p.waitForTimeout(150);
  await press(await p.evaluate(() => Rubik.solve(Rubik.app.state, 'cfop').flatMap((g) => g.moves).map((t) => t.replace("2'", '2'))).then((m) => m.every((t) => 'RLUDFBMESxyz'.includes(t[0])) ? m : []));
  const done = await p.evaluate(() => Rubik.isSolved(Rubik.app.state));
  assert.equal(await p.locator('.times li').count(), done ? 1 : 0);
  await p.click('[data-mode=real]'); await p.keyboard.down('Space'); await p.waitForTimeout(450); await p.keyboard.up('Space'); await p.waitForTimeout(300); await p.keyboard.press('Space');
  assert.equal(await p.locator('.times li').count(), 1);
  await p.click('[data-p2]'); assert.match(await p.textContent('.times b'), /\+2/);
  await p.reload(); assert.equal(await p.locator('.times li').count(), 1, 'lưu qua lần mở sau');
  await p.locator('[data-del]').first().click(); assert.equal(await p.locator('.times li').count(), 0);
  },
  async menu_dt({ p }) { await fit(p, [[390, 844], [360, 640]]); },
  async menu_vua({ p }) { await fit(p, [[720, 780]]); },
  async ba_gach({ p }) {
  // Điện thoại: ba chế độ nằm trong nút ba gạch. Màn hình rộng: vẫn là hàng ngang
  const open = () => p.getAttribute('#menu', 'aria-expanded'), seen = () => p.locator('#nav a').first().isVisible(), rest = () => p.waitForTimeout(250), gone = () => p.locator('#nav a').first().waitFor({ state: 'hidden', timeout: 3000 });
  for (const [w, h] of [[390, 844], [360, 640]]) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(url + '#learn'); await gone(); assert.equal(await p.innerText('#menu'), 'Lộ trình');
    for (const l of ['en', 'es', 'pt', 'fr', 'pl', 'id', 'hi', 'ja', 'zh', 'vi']) { // ô Tay và ngón cạnh nút ngôn ngữ, vừa một hàng
      await p.selectOption('#lang', l); await p.waitForFunction((x) => document.documentElement.lang === x, l);
      const r = await p.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(), m = b('#menu'), h = b('#handbox'), g = b('#langbox'); return [m.right <= h.left, h.right <= g.left, g.right <= innerWidth, Math.abs(h.top + h.height / 2 - g.top - g.height / 2) < 2, b('header').height <= 54]; });
      assert.ok(r.every(Boolean), `${w} ${l} ${r}`);
    }
    await p.click('#menu'); await rest(); assert.equal(await seen(), true);
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('#nav a')].every((a) => { const b = a.getBoundingClientRect(); return b.height >= 44 && a.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); })), 'mục menu bấm được');
    await p.click('#nav [data-view=solve]'); await gone(); assert.equal(await p.innerText('#menu'), 'Giải khối'); assert.ok(p.url().endsWith('#solve'));
    await p.click('#menu'); await p.keyboard.press('Escape'); await rest(); assert.equal(await open(), 'false');
    await p.click('#menu'); await p.mouse.click(w / 2, h - 30); await gone(); // chạm ngoài thì đóng
    await p.click('#menu'); await p.click('#nav [data-view=timer]'); await rest(); assert.equal(await p.innerText('#menu'), 'Bấm giờ');
    await p.selectOption('#lang', 'en'); await p.waitForFunction(() => document.documentElement.lang === 'en'); assert.equal(await p.innerText('#menu'), await p.textContent('#nav [data-view=timer]'));
    await p.selectOption('#lang', 'vi'); await p.waitForFunction(() => document.documentElement.lang === 'vi');
  }
  await p.setViewportSize({ width: 1280, height: 800 }); await rest(); assert.equal(await p.locator('#menu').isVisible(), false); assert.equal(await seen(), true);
  },
  async nut_thap({ p }) {
  // Điện thoại thấp: nút góc nhìn không đè lên đồng hồ
  await p.setViewportSize({ width: 360, height: 640 }); await p.goto(url + '#timer'); await p.waitForTimeout(400);
  assert.ok(await p.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.getElementById('clock')); const c = g.getBoundingClientRect(); return [...document.querySelectorAll('.tools button')].every((x) => { const b = x.getBoundingClientRect(); return !b.width || b.left >= c.right || b.right <= c.left || b.top >= c.bottom || b.bottom <= c.top; }); }), 'nút đè đồng hồ');
  },
  async cuon({ p }) {
  // Điện thoại: cuộn xuống chỉ còn hàng bước, cuộn lên thì hàng mục và hàng mức hiện lại
  const look = () => p.evaluate(() => { const P = document.getElementById('panel').getBoundingClientRect(), see = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.bottom > P.top + 4 && b.top >= P.top - 1 && b.bottom <= P.bottom; }, top = (s) => Math.round(document.querySelector(s).getBoundingClientRect().top - P.top); return { tab: see('.fhead'), level: see('.levels'), step: see('.shead'), at: top('.shead'), title: top('.body h3') - Math.round(document.querySelector('.shead').getBoundingClientRect().bottom - P.top) }; });
  const wheel = async (dy) => { await p.mouse.wheel(0, dy); await p.waitForTimeout(450); await p.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running')); }; // máy bận thì thanh bước trượt lâu hơn
  for (const [w, h] of [[390, 844], [360, 640]]) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(url + '#learn');
    for (const [f, step] of [['lbl', 'middle'], ['rouxf', 'cmll2'], ['cfop2', 'coll']]) {
      await openFlow(p, f); await p.locator('.shead').first().click(); await p.waitForTimeout(450); await p.mouse.move(w / 2, h - 40);
      const level = f === 'lbl' ? null : true, off = level && false;
      let r = await look(); assert.deepEqual([r.tab, r.level, r.step], [true, level, true], f + ' lúc đầu');
      await wheel(300); r = await look(); assert.deepEqual([r.tab, r.level, r.step, r.at], [false, off, true, 6], f + ' cuộn xuống ' + JSON.stringify(r));
      await p.click(`[data-step=${step}]`); await p.waitForTimeout(450); r = await look(); assert.deepEqual([r.tab, r.step, r.at], [false, true, 6], f + ' đổi bước'); assert.ok(r.title >= 0 && r.title < 20, 'bài mới nằm ngay dưới hàng bước ' + r.title);
      await wheel(400); await wheel(-60); r = await look(); assert.deepEqual([r.tab, r.level, r.step], [true, level, true], f + ' cuộn lên'); assert.ok(r.at > 40);
      await wheel(80); r = await look(); assert.deepEqual([r.tab, r.level, r.step], [false, off, true], f + ' cuộn xuống lại');
      await wheel(-60);
    }
    // Chọn mức khác khi đang cuộn dở thì về đầu bài
    await openFlow(p, 'cfop'); await p.waitForTimeout(450); assert.equal(await p.evaluate(() => document.getElementById('panel').scrollTop), 0);
  }
  },
  async menu({ p, idle, same, drag, press }) {
  // Accordion: mở đúng một mục mỗi cấp, chi tiết ngay dưới tiêu đề, mọi tiêu đề nằm trong khung nhìn
  await fit(p, [[1280, 800], [1600, 1000]]);
  // Đóng ở màn hình rộng rồi thu nhỏ: tab không được trống
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(100); await p.click('[data-tab=roux]'); await p.waitForTimeout(450); assert.equal(await p.locator('.body').count(), 0);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(150); assert.equal(await p.locator('.body').count(), 1);
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(100);
  await p.click('[data-tab=roux]');
  assert.ok(await p.evaluate(() => document.getAnimations().length > 0), 'menu có hiệu ứng');
  await p.waitForTimeout(450); assert.equal(await p.locator('.fbody').count(), 0);
  await p.click('[data-tab=lbl]'); await p.click('[data-tab=cfop2]'); await p.click('[data-tab=basics]'); await p.waitForTimeout(450); // bấm dồn dập
  assert.equal(await p.locator('.fbody').count(), 1); assert.equal(await p.locator('[inert]').count(), 0);
  },
  async tay({ p, idle, same, drag, press }) {
  // Tay và ngón: bật lên, xem mẫu, nước 180° hai nhịp, lùi, luyện tự do
  await p.setViewportSize({ width: 1280, height: 800 }); await openFlow(p, 'lbl'); await p.waitForTimeout(450); await p.click('#hands');
  await p.click('[data-case=t-sexy]'); assert.equal((await p.$$eval('#tokens em', (e) => e.map((x) => x.textContent))).join(), 'Nhấc', 'Vẫy mở ra thấy Nhấc'); assert.match(await p.textContent('#finger'), /^R: Cầm ngón cái phải ở đáy/);
  const tall = await p.evaluate(() => document.getElementById('cube').clientHeight);
  await p.click('#next'); await p.waitForTimeout(60); await idle(); assert.match(await p.textContent('#finger'), /^U: Ngón trỏ phải chạm mặt sau góc sau-trên-phải/);
  assert.equal(await p.evaluate(() => document.getElementById('cube').clientHeight), tall, 'khối không nhảy cỡ');
  await drag([1, 1, 1.5], [-1, 1, 1.5]); assert.ok(await same('R U'));
  await p.click('#prev'); await p.waitForTimeout(60); await idle(); assert.ok(await same('R')); assert.match(await p.textContent('#finger'), /^U:/);
  // Các bước khác không còn cụm, bước 0 có đủ 8 cụm
  assert.equal(await p.locator('.case[data-id^=t-]').count(), 8); assert.equal(await p.locator('.new').count(), 0);
  await p.click('[data-step=yedges]'); await p.waitForTimeout(450); assert.equal(await p.locator('.case[data-id^=t-]').count(), 0); await p.click('[data-step=tri]'); await p.waitForTimeout(450);
  await p.click('.case [data-case=t-sune]'); await p.click('#play'); await p.waitForFunction(() => Rubik.app.player.i === 7); await idle(); assert.ok(await same("R U R' U R U2 R'"));
  await p.click('#prev'); await p.waitForTimeout(60); await idle(); await p.click('#prev'); await p.waitForTimeout(60); await idle();
  await p.keyboard.press('KeyU'); await p.waitForTimeout(60); await idle(); assert.match(await p.textContent('#finger'), /^U2:/); await p.click('#prev'); await p.waitForTimeout(60); await idle(); assert.ok(await same("R U R' U R"));
  // Chỉ có trong Lộ trình
  await p.click('[data-act=hide]'); await p.waitForTimeout(100); assert.match(await p.textContent('#finger'), /Hiện công thức/); await p.click('[data-act=hide]');
  await p.setViewportSize({ width: 360, height: 640 }); await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => { const f = document.getElementById('handbar').getBoundingClientRect(); return ['home', 'flip'].every((i) => document.getElementById(i).getBoundingClientRect().bottom <= f.top); }), 'nút không đè câu chỉ ngón');
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(200);
  for (const v of ['solve', 'timer']) { await p.click(`[data-view=${v}]`); await p.waitForTimeout(700); assert.ok(await p.isHidden('#handbar'), v); assert.equal(await p.evaluate(() => Rubik.app.view.handsShown()), false, v); }
  await p.click('[data-view=learn]'); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => Rubik.app.view.handsShown()));
  await p.reload(); assert.ok(await p.isChecked('#hands'), 'nhớ lựa chọn'); await p.uncheck('#hands'); assert.equal(await p.textContent('#finger'), '');
  },
  async roux({ p, idle, same, press }) {
  // CFOP nhớ mức đang học; Roux chạy hết mẫu, luyện khối trái và khối phải bằng lời giải của app
  await p.goto(url + '#learn'); await p.setViewportSize({ width: 1280, height: 800 }); await p.fill('#speed', '10');
  await openFlow(p, 'cfopx'); assert.equal(await p.getAttribute('[data-flow=cfopx]', 'aria-pressed'), 'true'); await openFlow(p, 'lbl'); await openFlow(p, 'cfopx', true); assert.equal(await p.getAttribute('[data-flow=cfopx]', 'aria-pressed'), 'true', 'nhớ mức');
  await p.click('[data-step=coll42]'); await p.waitForTimeout(450); assert.equal(await p.locator('.case[data-id^=coll]').count(), 40);
  await openFlow(p, 'roux'); assert.equal(await p.locator('.levels button').count(), 3);
  for (const [s, c] of [['rx-fb', 'xl-all'], ['rx-sb', 'xr-dr'], ['rx-eo', 'rx-eo2'], ['rx-last', 'xe-d']]) {
    await p.click(`[data-step=${s}]`); await p.waitForTimeout(450); await p.click(`.case [data-case=${c}]`); await p.waitForTimeout(700); assert.ok(await p.isVisible('#goal'), c);
    await p.click('#play'); await p.waitForFunction(() => Rubik.app.player.i === Rubik.app.player.tokens.length, null, { timeout: 20000 }); await idle(); assert.ok(await same(''), c);
  }
  await openFlow(p, 'rouxf'); await p.waitForTimeout(450); assert.equal(await p.locator('.new').count(), 1); assert.ok(await p.evaluate(() => { const n = document.querySelector('.new'), a = n.getBoundingClientRect(), b = n.closest('.case').querySelector('.tick').getBoundingClientRect(); return a.right <= b.left || a.top >= b.bottom - 12; }), 'nhãn Mới không bị che'); await p.click('[data-step=cmll1]'); await p.waitForTimeout(450); assert.equal(await p.locator('.case[data-id^=cmll]').count(), 18); await p.click('[data-step=cmll2]'); await p.waitForTimeout(450); assert.equal(await p.locator('.case[data-id^=cmll]').count(), 24);
  await openFlow(p, 'rouxx');
  for (const [s, c, end] of [['rx-eolr', 'el-1', ''], ['rx-eolr', 'el-8', 'M2'], ['rx-fb8', 'xy-all', 'x2'], ['rx-nm', 'nm-T1', '']]) {
    if (await p.getAttribute(`[data-step=${s}]`, 'aria-expanded') === 'false') await p.click(`[data-step=${s}]`); await p.waitForTimeout(450); await p.click(`.case [data-case=${c}]`); await p.waitForTimeout(700); assert.ok(await p.isVisible('#goal'), c);
    await p.click('#play'); await p.waitForFunction(() => Rubik.app.player.i === Rubik.app.player.tokens.length, null, { timeout: 20000 }); await idle(); assert.ok(await same(end), c);
  }
  await openFlow(p, 'lbl'); await openFlow(p, 'rouxx', true); assert.equal(await p.getAttribute('[data-flow=rouxx]', 'aria-pressed'), 'true'); await openFlow(p, 'roux');
  for (const [s, g] of [['rx-fb', 'rxfb'], ['rx-sb', 'rxsb']]) {
    await p.click(`[data-step=${s}]`); await p.waitForTimeout(450); await p.click('[data-act=quiz]'); await p.waitForTimeout(700);
    await press((await p.evaluate((k) => Rubik.DRILLS[k].solve(Rubik.app.state), s)).flatMap((x) => (x[0] === 'r' ? [x.toUpperCase(), 'M' + { '': "'", "'": '', 2: '2' }[x.slice(1)]] : [x]))); // r là R cùng M ngược await idle(); assert.ok(await p.evaluate((k) => Rubik.GOALS[k](Rubik.app.state), g), s); assert.match(await p.textContent('#toast'), /Xong trong/);
  }
  },
  async muc_dich({ p, idle, same, press }) {
  // Mỗi công thức cho biết viên nào đi tới đâu; tới nơi thì báo xong
  const goal = () => p.textContent('#goal'), look = () => p.evaluate(() => { const o = Rubik.app.view.intent(); return o && { ids: o.ids.length, slots: o.slots.length, paths: o.paths.length, done: o.done }; });
  await p.click('[data-case=p-edge]'); await p.waitForTimeout(60); await idle();
  assert.match(await goal(), /^Theo dõi viên cạnh/); assert.deepEqual(await look(), { ids: 2, slots: 0, paths: 0, done: false });
  await press(['R', 'U', 'F']); assert.match(await goal(), /^Viên cạnh vẫn/);
  await openFlow(p, 'lbl'); await p.waitForTimeout(450); assert.ok(await p.isHidden('#goal'), 'cụm tay không có viên mục tiêu');
  await openFlow(p, 'cfop2'); await p.click('[data-step=f2l-i]'); await p.waitForTimeout(450); await p.click('[data-case=i-5]'); await p.waitForTimeout(60); await idle();
  assert.equal(await goal(), 'Đưa cặp trắng-xanh lá-cam vào ô trước-phải');
  assert.deepEqual(await look(), { ids: 5, slots: 5, paths: 2, done: false });
  assert.deepEqual(await p.locator('#tokens small').allTextContents(), ['Ghép góc với cạnh', 'Chèn cặp vào ô']);
  await press(['R', "U'", "R'", 'U', 'R', 'U', "R'"]); assert.ok(await same('')); assert.equal(await goal(), 'Cặp đã vào đúng ô'); assert.ok((await look()).done);
  await p.click('#prev'); await p.waitForTimeout(60); await idle(); assert.ok(!(await look()).done);
  // Đang chạy mẫu thì giữ khung, chỉ hiện đường đi lúc đầu
  await p.click('#restart'); await p.waitForTimeout(60); await idle(); await p.click('#play'); await p.waitForTimeout(150); assert.equal((await look()).paths, 2);
  await p.waitForFunction(() => Rubik.app.player.i === 2); assert.equal((await look()).paths, 0); await p.waitForFunction(() => Rubik.app.player.i === 7); await idle();
  // Dừng ngay lúc đang xem mục tiêu thì không xoay
  await p.click('#restart'); await p.waitForTimeout(60); await idle(); await p.click('#play'); await p.waitForTimeout(100); await p.click('#play'); await p.waitForTimeout(1300); assert.equal(await p.evaluate(() => Rubik.app.player.i), 0);
  // Bước tầng vàng nhìn từ trên xuống, bước khác về góc thường; góc người dùng tự chọn thì giữ nguyên
  const top = () => p.evaluate(() => { const v = Rubik.app.view; return Math.round(v.project(0, 1.5, 1.5)[1] - v.project(0, 1.5, -1.5)[1]); });
  const low = await top(); await p.click('[data-step=epll]'); await p.waitForTimeout(700); const high = await top(); assert.ok(high > low * 1.3, `${low} ${high}`);
  await p.click('[data-step=f2l-i]'); await p.waitForTimeout(700); assert.ok(Math.abs(await top() - low) < 6);
  await p.click('[data-act=quiz]'); await p.waitForTimeout(60); await idle(); assert.equal(await look(), null); assert.ok(await p.isHidden('#goal'));
  await p.click('[data-view=timer]'); await p.waitForTimeout(700); assert.equal(await look(), null); assert.ok(await p.isHidden('#goal'));
  },
  async tran_ngang({ p }) {
  for (const w of [360, 720]) for (const h of ['learn', 'solve', 'timer']) {
    await p.setViewportSize({ width: w, height: 780 }); await p.goto(url + '#' + h); await p.waitForTimeout(100);
    const wide = await p.evaluate(() => { const P = document.getElementById('panel'); return document.documentElement.scrollWidth > innerWidth || P.scrollWidth > P.clientWidth ? [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)) : null; });
    assert.equal(wide, null, `${h} ${w}: ${wide}`);
  }
  },
  async ngon_ngu({ p, errors }) {
  assert.equal(await p.getAttribute('html', 'lang'), 'vi');
  await p.click('[data-tick=p-edge]'); await p.click('[data-case=p-corner]');
  const langs = await p.$$eval('#lang option', (o) => o.map((x) => x.value)); assert.equal(langs.length, 10);
  const VI = /[ăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
  for (const l of langs.slice(1)) {
    await p.goto(url + '#learn'); await p.selectOption('#lang', l); await p.waitForFunction((x) => document.documentElement.lang === x, l);
    await p.check('#hands');
    for (const w of [360, 1280]) for (const h of ['learn', 'solve', 'timer']) {
      await p.setViewportSize({ width: w, height: 780 }); await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(120);
      const r = await p.evaluate(() => {
        const P = document.getElementById('panel'), say = [...document.querySelectorAll('body *:not(option):not(script)')].map((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('') + ' ' + ['aria-label', 'title', 'placeholder'].map((a) => e.getAttribute(a) || '').join(' ')).join('\n');
        const shown = (e) => e.offsetParent && getComputedStyle(e).position !== 'absolute';
        return { say, wide: document.documentElement.scrollWidth > innerWidth || P.scrollWidth > P.clientWidth, tall: innerWidth > 680 ? [] : [...document.querySelectorAll('.fhead b')].filter((e) => e.offsetHeight > parseFloat(getComputedStyle(e).fontSize) * 2.4 + 1).map((e) => e.textContent), small: Math.min(99, ...[...document.querySelectorAll('.fhead b')].map((e) => parseFloat(getComputedStyle(e).fontSize))), cut: [...document.querySelectorAll('header a, .row button, .bar button, .fhead, .fhead b')].filter((e) => shown(e) && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 0.5)).map((e) => e.textContent.slice(0, 40)), stage: document.querySelector('canvas').clientHeight };
      });
      assert.doesNotMatch(r.say, VI, `${l} ${h}: ${(r.say.split('\n').find((s) => VI.test(s)) || '')}`); assert.ok(!r.wide, `${l} ${h} ${w}: tràn ngang`); assert.deepEqual(r.tall, [], `${l}: tên tab quá hai dòng`); if (h === 'learn' && w === 360) console.log(l, 'chữ tab nhỏ nhất', r.small); assert.equal(r.cut.join(" | "), "", `${l} ${h} ${w}: chữ bị cắt: ${r.cut.join(" | ")}`); assert.ok(r.stage > (h === "learn" ? 75 : 90), `${l} ${h} ${w}: khối còn ${r.stage}px`);
    }
  }
  // Nhớ ngôn ngữ và tiến độ sau khi tải lại
  await p.reload(); await p.waitForFunction(() => document.documentElement.lang === 'id'); await p.evaluate(() => (location.hash = 'learn')); await p.waitForTimeout(150);
  assert.equal(await p.getAttribute('[data-tick=p-edge]', 'aria-pressed'), 'true');
  // Đổi ngôn ngữ giữa chừng vẫn ở đúng ca đang mở
  await p.click('[data-case=p-corner]'); await p.selectOption('#lang', 'en'); await p.waitForTimeout(150);
  assert.match(await p.textContent('#caption'), /8 corners/); assert.equal(await p.title(), "Rubik's Trainer"); assert.deepEqual(errors, []);
  },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let bad = 0;
  // Ba luồng song song, mỗi phần một phiên trình duyệt riêng.
  const only = process.argv.slice(2), queue = Object.entries(parts).filter(([n]) => !only.length || only.includes(n));
  await Promise.all([1, 2, 3].map(async () => {
    while (queue.length) {
      const [name, fn] = queue.shift(), t0 = Date.now(), c = await b.newContext({ locale: 'vi-VN' }), t = await open(c);
      try { await fn(t); assert.deepEqual(t.errors, []); console.log('ok', name, Math.round((Date.now() - t0) / 1000) + 's'); } catch (e) { bad++; console.error('LỖI', name, e); }
      await c.close();
    }
  }));
  await b.close(); process.exit(bad ? 1 : 0);
})();
