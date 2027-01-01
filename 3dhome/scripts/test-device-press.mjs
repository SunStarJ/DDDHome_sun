/** Preview-only controls with a fresh in-memory layout and a simulated HA bus. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { testApplication } from './server-test-helpers.mjs';

test('one device command per label press; holds open a card without toggling', async t => {
  const { base, store } = await testApplication(t, { dbPath: ':memory:' });
  store.savePreferences({ guided: true });
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket(/.*/, ws => ws.close());
  await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  await page.goto(base);
  await page.locator('#boot-loader').waitFor({ state: 'hidden', timeout: 20000 });
  page.setDefaultTimeout(5000);
  await page.evaluate(async () => {
    const { applyLayout } = await import('/js/floors.js');
    const { ha } = await import('/js/devices-panel.js');
    const { state } = await import('/js/state.js');
    const devices = ['light', 'switch', 'fan'].map((type, index) => ({
      modelId: index ? undefined : 'ceiling-light-white',
      id: type, type, name: type, entityId: type + '.test', layerId: 'lighting',
      x: index ? 1 : -2, y: .8, z: index - 1, on: false, brightness: 0,
      collectionId: index ? 'group' : null,
    }));
    for (const { entityId } of devices) ha.states.set(entityId, {
      entity_id: entityId, state: 'off', attributes: { supported_color_modes: ['onoff'] },
    });
    window.calls = [];
    ha.callService = async (domain, service) => {
      window.calls.push(domain + '.' + service);
      if (window.failCommand) throw new Error('模拟设备未响应');
    };
    ha.ready = true;
    ha._setStatus('connected');
    applyLayout({ version: 5, activeFloorId: 'test', floors: [{
      id: 'test', name: '测试层', floorBounds: { minX: -4, maxX: 4, minZ: -3, maxZ: 3 }, devices,
      deviceCollections: [{ id: 'group', name: '合集', layerId: 'lighting', x: 1, y: .8, z: .5 }],
    }] });
    (await import('/js/view.js')).setViewMode('3d', { instant: true, forceFit: true, silent: true });
    window.deviceOn = id => state.devices.find(d => d.id === id).on;
  });

  await page.evaluate(async () => {
    const { canvas } = await import('/js/scene.js');
    document.body.classList.add('sun-kiosk', 'sun-idle');
    const rect = canvas.getBoundingClientRect();
    // Only exercise the window capture handler. OrbitControls requires a real pointer ID.
    const send = (type, x, y) => {
      document.addEventListener(type, event => event.stopPropagation(), { capture: true, once: true });
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, pointerId: 91, pointerType: 'touch', isPrimary: true,
        clientX: rect.left + x, clientY: rect.top + y,
      }));
    };
    const idle = () => document.body.classList.contains('sun-idle');
    send('pointerdown', rect.width / 2, rect.height / 2);
    send('pointerup', rect.width / 2, rect.height / 2);
    if (!idle()) throw Error('model tap revealed bars');
    send('pointerdown', 10, 10);
    send('pointermove', 50, 10);
    send('pointerup', 10, 10);
    if (!idle()) throw Error('drag revealed bars');
    send('pointerdown', 10, 10);
    await new Promise(resolve => setTimeout(resolve, 550));
    send('pointerup', 10, 10);
    if (!idle()) throw Error('hold revealed bars');
    send('pointerdown', 10, 10);
    send('pointerup', 10, 10);
    if (idle()) throw Error('empty tap did not reveal bars');
    document.body.classList.remove('sun-kiosk', 'sun-idle');
  });

  // Tap the physical fixture underneath its label, then hold the same point.
  {
    const style = await page.addStyleTag({ content: '#labels { visibility: hidden !important } #labels * { pointer-events: none !important }' });
    const cdp = await page.context().newCDPSession(page);
    const fixture = await page.evaluate(async () => {
      const { entities, camera, canvas } = await import('/js/scene.js');
      const { Box3, Vector3 } = await import('three');
      const center = new Box3().setFromObject(entities.get('light')).getCenter(new Vector3()).project(camera);
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + (1 + center.x) * rect.width / 2, y: rect.top + (1 - center.y) * rect.height / 2 };
    });
    const card = page.locator('#device-card-dialog');
    for (const hold of [false, true]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [fixture] });
      if (hold) await page.waitForTimeout(550);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await card.waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(async () => (await import('/js/selection-scan.js')).getSelectionScanState().active), hold);
      assert.equal(await page.locator('.device-label[data-id="light"]').evaluate(el => el.classList.contains('selected')), hold);
      await page.keyboard.press('Escape');
      await card.waitFor({ state: 'hidden' });
    }
    await style.evaluate(el => el.remove());
    await cdp.detach();
  }

  // Include commands deferred to the next task, not just the first success.
  const commands = () => page.evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
    return window.calls.splice(0);
  });
  const label = id => page.locator('.device-label[data-id="' + id + '"]');
  const light = label('light');
  const dialog = page.locator('#device-card-dialog');
  await page.evaluate(() => document.body.classList.add('sun-kiosk', 'sun-idle'));
  await light.tap();
  assert.equal(await light.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
  assert.ok(await page.evaluate(() => document.body.classList.contains('sun-idle')));
  assert.match(await light.getAttribute('aria-label'), /点击切换开关，长按打开详情/);
  assert.deepEqual(await commands(), ['light.turn_on']);
  assert.equal(await page.evaluate(() => window.deviceOn('light')), true);

  const { x, y } = await light.evaluate(button => {
    const r = button.getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  });
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
  assert.deepEqual(await commands(), ['light.turn_off', 'light.turn_on'], 'two intentional taps must both work');

  const session = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  const point = { x, y, id: 1 };
  await touch('touchStart', point);
  await dialog.waitFor({ state: 'visible' });
  assert.ok(await light.evaluate(el => el.classList.contains('selected')));
  assert.ok(await page.evaluate(() => document.body.classList.contains('sun-idle')));
  await touch('touchEnd');
  assert.deepEqual(await commands(), [], 'releasing on top of the card does not activate anything');
  assert.equal(await dialog.locator('#control-panel').getAttribute('data-card-id'), 'light');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  await touch('touchStart', point);
  await touch('touchMove', { ...point, x: x + 16 });
  await touch('touchEnd');
  await touch('touchStart', point);
  await touch('touchCancel');
  await light.evaluate(button => button.addEventListener('gotpointercapture', e => {
    e.target.releasePointerCapture(e.pointerId);
  }, { once: true }));
  await touch('touchStart', point);
  await touch('touchMove', { ...point, x: x + 2 });
  await touch('touchEnd');
  await touch('touchStart', point);
  await touch('touchStart', point, { x: x + 75, y, id: 2 });
  await touch('touchEnd');
  assert.deepEqual(await commands(), [], 'drag, cancellation, lost capture and a second finger must not switch power');
  await light.click({ delay: 600 });
  await dialog.waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(await commands(), [], 'mouse hold only opens the card');
  await light.press('Enter');
  await light.press('Space');
  await light.click();
  assert.deepEqual(await commands(), ['light.turn_off', 'light.turn_on', 'light.turn_off']);

  const pen = type => session.send('Input.dispatchMouseEvent', { type, x, y, pointerType: 'pen', button: 'left', clickCount: 1 });
  await pen('mousePressed');
  await pen('mouseReleased');
  assert.deepEqual(await commands(), ['light.turn_on']);
  await light.tap();
  assert.deepEqual(await commands(), ['light.turn_off']);

  await page.evaluate(() => { window.failCommand = true; });
  await light.tap();
  assert.deepEqual(await commands(), ['light.turn_on']);
  assert.equal(await page.evaluate(() => window.deviceOn('light')), false, 'failed command must roll back');
  await page.evaluate(() => { window.failCommand = false; });
  await light.tap();
  assert.deepEqual(await commands(), ['light.turn_on']);
  assert.equal(await page.evaluate(() => window.deviceOn('light')), true);

  await label('group').tap();
  for (const id of ['switch', 'fan']) {
    assert.match(await label(id).getAttribute('aria-label'), /点击切换开关，长按打开详情/);
  }
  await label('switch').tap();
  await label('fan').tap();
  assert.deepEqual(await commands(), ['switch.turn_on', 'fan.turn_on']);
  await page.locator('[data-collection-action="off"]').tap();
  assert.deepEqual((await commands()).sort(), ['fan.turn_off', 'switch.turn_off']);
  assert.equal(await label('group').getAttribute('aria-expanded'), 'true');
  await label('group').tap();

  // The narrow preview has no room deck; an unbound device only updates locally.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(async () => {
    const { state } = await import('/js/state.js');
    state.devices.find(d => d.id === 'light').entityId = null;
    (await import('/js/device-state.js')).refreshDeviceViews({ rebuildLabels: true });
  });
  await light.tap();
  assert.equal(await page.evaluate(() => window.deviceOn('light')), false);
  await light.tap();
  assert.equal(await page.evaluate(() => window.deviceOn('light')), true);
  assert.deepEqual(await commands(), []);
  assert.deepEqual(errors, []);
});
