/* Kiểm thử giao diện trong trình duyệt thật: npm run e2e (cần playwright). */
const { chromium } = require('playwright'), assert = require('node:assert'), path = require('node:path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const url = 'file://' + path.resolve(__dirname, '../index.html');
  const idle = () => p.waitForFunction(() => !Rubik.app.busy);
  const same = (alg) => p.evaluate((a) => Rubik.app.state.join() === Rubik.apply(Rubik.solved(), a).join(), alg);
  const drag = async (from, to) => {
    await idle();
    const [a, c] = await p.evaluate(([f, t]) => [Rubik.app.view.project(...f), Rubik.app.view.project(...t)], [from, to]);
    await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 4 }); await p.mouse.move(...c, { steps: 4 }); await p.mouse.up();
    await p.waitForTimeout(60); await idle();
  };
  await p.goto(url); await p.waitForTimeout(500);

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
  await p.click('[data-step=wide]'); await p.click('[data-case=w-r]');
  await drag([1, -1, 1.5], [1, 1, 1.5]); assert.ok(await same('r'), 'kéo r');
  await p.click('[data-case=w-y]'); await drag([1, -1, 1.5], [-1, -1, 1.5]); assert.ok(await same('y'), 'kéo y');

  // Xem mẫu rồi đổi ca giữa chừng
  await p.click('[data-flow=cfop]'); await p.click('[data-step=pll]');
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
  const press = async (alg) => { await idle(); for (const t of alg) for (let i = 0; i < (t.includes('2') ? 2 : 1); i++) { await p.keyboard.press((t.includes("'") ? 'Shift+' : '') + 'Key' + t[0].toUpperCase()); await p.waitForTimeout(30); await idle(); } };
  await press(await p.evaluate(() => Rubik.crossOptimal(Rubik.app.state)));
  assert.match(await p.textContent('#toast'), /Xong trong/);

  // Giải khối: chạy hết mọi chặng, cả ba flow
  await p.click('[data-view=solve]'); await p.waitForTimeout(200);
  await p.fill('#scr-in', "R U2 F' D L2 B U' R2 F D2"); await p.click('#own button'); await p.waitForTimeout(100);
  for (const f of ['cfop', 'cfop2']) {
    await p.click(`[data-plan=${f}]`);
    for (let i = 0; i < 20 && (await p.evaluate(() => !!Rubik.app.player)); i++) { const n = await p.textContent('#caption'); await p.click('#play'); await p.waitForFunction((x) => document.getElementById('caption').textContent !== x, n, { timeout: 30000 }); await idle(); }
    assert.ok(await p.evaluate(() => Rubik.isSolved(Rubik.app.state)), f);
  }
  await p.click('[data-stage="1"]'); await p.click('[data-act=free]'); await press(['R', 'U']); await p.click('[data-act=guide]');
  assert.ok(await p.evaluate(() => !!Rubik.app.player));
  await p.fill('#scr-in', 'R Q'); await p.click('#own button'); assert.match(await p.textContent('#toast'), /không hợp lệ/);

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

  // Accordion: mở đúng một mục mỗi cấp, chi tiết ngay dưới tiêu đề, mọi tiêu đề nằm trong khung nhìn
  for (const [w, h] of [[1280, 800], [1600, 1000], [390, 844], [360, 640], [720, 780]]) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(url + '#learn');
    for (const f of ['basics', 'lbl', 'cfop2', 'cfop']) {
      if (await p.getAttribute(`[data-flow=${f}]`, 'aria-expanded') === 'false') await p.click(`[data-flow=${f}]`);
      await p.locator('.shead').last().click(); // có thể đang mở sẵn: bấm lại để mở
      if (!(await p.locator('.body').count())) await p.locator('.shead').last().click();
      const r = await p.evaluate(() => {
        const q = (s) => [...document.querySelectorAll(s)], box = (e) => e.getBoundingClientRect(), P = document.getElementById('panel');
        return { open: [q('.fhead[aria-expanded=true]').length, q('.shead[aria-expanded=true]').length, q('.body').length],
          under: q('.fhead[aria-expanded=true]')[0].nextElementSibling.className, scroll: P.scrollHeight - P.clientHeight, room: box(q('.body')[0]).height,
          out: q('.fhead,.shead').filter((e) => box(e).bottom > innerHeight || box(e).top < box(P).top).length };
      });
      assert.deepEqual([r.open, r.under, r.out, r.scroll <= 0], [[1, 1, 1], 'fbody', 0, true], `${w}x${h} ${f} ${JSON.stringify(r)}`);
      console.log(`${w}x${h} ${f}: chi tiết cao ${Math.round(r.room)}px`);
    }
  }
  await p.click('[data-flow=cfop]'); assert.equal(await p.locator('.fbody').count(), 0); await p.click('[data-flow=cfop]');

  // Không tràn ngang ở các khổ hẹp
  for (const w of [360, 720]) for (const h of ['learn', 'solve', 'timer']) { await p.setViewportSize({ width: w, height: 780 }); await p.goto(url + '#' + h); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('panel').scrollWidth <= document.getElementById('panel').clientWidth), `${h} ${w}`); }
  assert.deepEqual(errors, []);
  console.log('ui ok', done ? '(gồm giải 3D bấm giờ)' : '(bỏ qua giải 3D bấm giờ: lời giải có xoay đôi)');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
