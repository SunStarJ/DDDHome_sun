/** Metric device models end to end: catalog, cards, labels and persistence. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { testApplication } from './server-test-helpers.mjs';

// Fixture entities mirror the shapes real integrations publish. No tokens.
const states = new Map([
  ['sensor.state_grid_5100999389168_balance', { state: '460.71', attributes: { unit_of_measurement: 'CNY', friendly_name: '电费余额' } }],
  ['sensor.state_grid_5100999389168_esti_amt', { state: '353.4', attributes: { unit_of_measurement: 'CNY' } }],
  ['sensor.state_grid_5100999389168_month_ele_num', { state: '608.74', attributes: { unit_of_measurement: 'kWh' } }],
  ['sensor.state_grid_5100999389168_year_ele_cost', { state: '4139.85', attributes: { unit_of_measurement: 'CNY' } }],
  ['sensor.state_grid_5100999389168_year_ele_num', { state: '7917.74', attributes: { unit_of_measurement: 'kWh' } }],
  ['sensor.cdgas_detail', { state: '498.03', attributes: {
    unit_of_measurement: 'CNY', friendly_name: '燃气费', arrears_amount: 0,
    records: [
      { month: '2026-11', usage: 24.5, usage_unit: 'm³', amount: 76.13, status: 'paid' },
      { month: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`, usage: 18, usage_unit: 'm³', amount: 55.9, status: 'unpaid' },
    ],
    summary: { total_amount: 793.06, total_count: 24, unpaid_amount: 55.9, unpaid_count: 1 },
  } }],
  ['sensor.cgllc_cgs2_5e74_co2_density', { state: '462', attributes: { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' } }],
  ['sensor.cgllc_cgs2_5e74_pm25_density', { state: '11.0', attributes: { device_class: 'pm25', unit_of_measurement: 'μg/m³' } }],
  ['sensor.cgllc_cgs2_5e74_pm10_density', { state: '12', attributes: { device_class: 'pm10', unit_of_measurement: 'μg/m³' } }],
  ['sensor.cgllc_cgs2_5e74_tvoc_density', { state: '24.0', attributes: {} }],
  ['sensor.cgllc_cgs2_5e74_temperature', { state: '19.8', attributes: { unit_of_measurement: '°C' } }],
  ['sensor.cgllc_cgs2_5e74_relative_humidity', { state: '39', attributes: { unit_of_measurement: '%' } }],
  ['sensor.cgllc_cgs2_5e74_noise_decibel', { state: '36', attributes: { unit_of_measurement: 'dB' } }],
  ['sensor.cgllc_cgs2_5e74_battery_level', { state: '100', attributes: { device_class: 'battery', unit_of_measurement: '%' } }],
  ['sensor.lumi_cn_708446634_mcn02_gas_concentration_p_2_2', { state: '2', attributes: { unit_of_measurement: '%LEL', friendly_name: '厨房天然气传感器' } }],
  ['binary_sensor.lumi_cn_blt_3_1hu5ovdrock00_bmcn01_submersion_state_p_2_1', { state: 'off', attributes: { device_class: 'moisture', friendly_name: '水浸传感器' } }],
  ['sensor.miaomiaoce_t9_temperature', { state: '19.8', attributes: { unit_of_measurement: '°C' } }],
  ['sensor.miaomiaoce_t9_humidity', { state: '39', attributes: { unit_of_measurement: '%' } }],
  ['camera.chuangmi_026c02_7830_camera_control', { state: 'idle', attributes: { friendly_name: 'Mi 360° Camera (1080p) 摄像机控制' } }],
  ['camera.madv_dle3jz_280d_video_doorbell', { state: 'idle', attributes: { friendly_name: '智能门铃 可视门铃' } }],
  ['sensor.jing_shui_ji_out_tds', { state: '90', attributes: { unit_of_measurement: 'ppm' } }],
  ['sensor.jing_shui_ji_in_tds', { state: '106', attributes: { unit_of_measurement: 'ppm' } }],
  ['sensor.jing_shui_ji_water_consumption', { state: '4203', attributes: { unit_of_measurement: 'L' } }],
  ['sensor.jing_shui_ji_filter1_life_level', { state: '97', attributes: { unit_of_measurement: '%' } }],
  ['sensor.jing_shui_ji_filter2_life_level', { state: '17', attributes: { unit_of_measurement: '%' } }],
  ['binary_sensor.jing_shui_ji_filter_alarm', { state: 'off', attributes: { device_class: 'problem' } }],
  ['switch.jing_shui_ji_power', { state: 'on', attributes: {} }],
  ['switch.jing_shui_ji_filter_wash', { state: 'off', attributes: {} }],
  ['binary_sensor.jing_shui_ji_out_water', { state: 'off', attributes: {} }],
]);

const devices = [
  { id: 'bill', name: '电费', type: 'sensor', modelId: 'electricity-meter-white', x: -2, z: -1,
    metricBindings: {
      balance: 'sensor.state_grid_5100999389168_balance',
      monthCost: 'sensor.state_grid_5100999389168_esti_amt',
      monthUsage: 'sensor.state_grid_5100999389168_month_ele_num',
      yearCost: 'sensor.state_grid_5100999389168_year_ele_cost',
      yearUsage: 'sensor.state_grid_5100999389168_year_ele_num',
    },
    entityId: 'sensor.state_grid_5100999389168_balance' },
  { id: 'gas', name: '燃气费', type: 'sensor', modelId: 'gas-meter-white', x: 0, z: -1,
    metricBindings: { main: 'sensor.cdgas_detail' }, entityId: 'sensor.cdgas_detail' },
  { id: 'air', name: '空气质量', type: 'sensor', modelId: 'air-quality-monitor-white', x: 2, z: -1,
    metricBindings: {
      co2: 'sensor.cgllc_cgs2_5e74_co2_density', pm25: 'sensor.cgllc_cgs2_5e74_pm25_density',
      pm10: 'sensor.cgllc_cgs2_5e74_pm10_density', tvoc: 'sensor.cgllc_cgs2_5e74_tvoc_density',
      temperature: 'sensor.cgllc_cgs2_5e74_temperature', humidity: 'sensor.cgllc_cgs2_5e74_relative_humidity',
      noise: 'sensor.cgllc_cgs2_5e74_noise_decibel', battery: 'sensor.cgllc_cgs2_5e74_battery_level',
    },
    entityId: 'sensor.cgllc_cgs2_5e74_co2_density' },
  { id: 'gassafe', name: '燃气安全', type: 'sensor', modelId: 'gas-safety-sensor-white', x: -2, z: 1,
    metricBindings: { concentration: 'sensor.lumi_cn_708446634_mcn02_gas_concentration_p_2_2' },
    entityId: 'sensor.lumi_cn_708446634_mcn02_gas_concentration_p_2_2' },
  { id: 'leak', name: '水浸传感器', type: 'binary_sensor', modelId: 'water-leak-sensor-white', x: 0, z: 1,
    entityId: 'binary_sensor.lumi_cn_blt_3_1hu5ovdrock00_bmcn01_submersion_state_p_2_1' },
  { id: 'climate', name: '温湿度一体', type: 'sensor', modelId: 'climate-sensor-white', x: 2, z: 1,
    metricBindings: { temperature: 'sensor.miaomiaoce_t9_temperature', humidity: 'sensor.miaomiaoce_t9_humidity' },
    entityId: 'sensor.miaomiaoce_t9_temperature' },
  { id: 'cam', name: '摄像机', type: 'camera', modelId: 'camera-white', x: -2, z: 3,
    entityId: 'camera.chuangmi_026c02_7830_camera_control' },
  { id: 'doorbell', name: '智能门铃 可视门铃', type: 'camera', modelId: 'camera-white', x: 0, z: 3,
    entityId: 'camera.madv_dle3jz_280d_video_doorbell' },
  { id: 'purifier', name: '净水器', type: 'switch', modelId: 'water-purifier-white', x: 2, z: 3,
    metricBindings: {
      outTds: 'sensor.jing_shui_ji_out_tds', inTds: 'sensor.jing_shui_ji_in_tds',
      consumption: 'sensor.jing_shui_ji_water_consumption',
      filter1: 'sensor.jing_shui_ji_filter1_life_level', filter2: 'sensor.jing_shui_ji_filter2_life_level',
      alarm: 'binary_sensor.jing_shui_ji_filter_alarm', power: 'switch.jing_shui_ji_power',
      wash: 'switch.jing_shui_ji_filter_wash', outWater: 'binary_sensor.jing_shui_ji_out_water',
    },
    entityId: 'switch.jing_shui_ji_power' },
  { id: 'custom', name: '自定义水质', type: 'sensor', modelId: null, x: -4, z: 3.4 },
];

async function seed(page) {
  await page.evaluate(async ({ devices }) => {
    const { ha } = await import('/js/devices-panel.js');
    const { applyLayout } = await import('/js/floors.js');
    window.cardCalls = [];
    ha.callService = async (domain, service, data, target) => {
      window.cardCalls.push({ service: domain + '.' + service, entity: target.entity_id, data });
    };
    for (const [entityId, entity] of Object.entries(window.__states)) {
      ha.states.set(entityId, { entity_id: entityId, ...entity });
    }
    ha.ready = true;
    ha._setStatus('connected');
    applyLayout({ version: 5, idSeq: 100, activeFloorId: 'demo', floors: [{
      id: 'demo', name: '计量层', walls: [], doors: [], windows: [], zones: [], deviceCollections: [],
      floorBounds: { minX: -5, maxX: 5, minZ: -4, maxZ: 4 },
      devices: devices.map(device => ({ ...device, room: '厨房', y: device.id === 'leak' ? 0 : 1.5, rotY: 0,
        scale: { x: 1, y: 1, z: 1 }, label: { visible: true, showName: true, showState: true, offsetY: .3 } })),
      furniture: [],
    }] });
  }, { devices });
}

test('metric and camera models render cards, labels and persist through export', async t => {
  const app = await testApplication(t);
  app.store.savePreferences({ guided: true });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket(/.*/, ws => ws.close());
  await page.route('**/*', route => new URL(route.request().url()).origin === app.base ? route.continue() : route.abort());
  // Serve the signed snapshot URL locally; the app resolves it against its origin.
  await page.route('**/api/camera_proxy/**', route => route.fulfill({ contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }));
  const flat = {};
  for (const [id, entity] of states) flat[id] = entity;
  await page.addInitScript(states => { window.__states = states; }, flat);
  await page.goto(app.base);
  await page.locator('#boot-loader').waitFor({ state: 'hidden', timeout: 30000 });
  await seed(page);
  page.setDefaultTimeout(8000);

  // Smart microlabels keep their text off-screen until hover; read textContent.
  const labelOf = id => page.locator(`.device-label[data-id="${id}"]`).textContent();
  const openMode = async mode => page.locator(`#mode-tabs [data-mode="${mode}"]`).click();
  // 3D labels carry the primary reading (and the air grade).
  await openMode('env');
  await page.waitForFunction(() => document.querySelectorAll('.device-label').length > 0);
  assert.match(await labelOf('bill'), /¥460\.71/);
  assert.match(await labelOf('gas'), /¥55\.9/);
  assert.match(await labelOf('air'), /462 ppm · 优/);
  assert.match(await labelOf('gassafe'), /2 %LEL/);
  assert.match(await labelOf('climate'), /19\.8 °C/);
  await openMode('security');
  assert.match(await labelOf('cam'), /待机/);

  const openCard = async id => {
    await page.evaluate(async id => {
      const { openPanel } = await import('/js/devices-panel.js');
      openPanel(id);
    }, id);
    await page.locator('#device-card-dialog #panel-dock.device-card-open').waitFor();
    return page.locator('#device-card-dialog');
  };
  const dialog = await openCard('bill');
  assert.equal(await dialog.locator('#control-panel .card-metric strong').innerText(), '¥460.71');
  assert.equal(await dialog.locator('#control-panel .card-metric span').innerText(), '账户余额');
  assert.deepEqual(await dialog.locator('#control-panel .card-readouts .card-meter-row span').allInnerTexts(),
    ['本月电费', '当月用电', '年度电费', '年度用电']);
  assert.deepEqual(await dialog.locator('#control-panel .card-readouts .card-meter-row strong').allInnerTexts(),
    ['¥353.4', '608.74 kWh', '¥4139.85', '7917.74 kWh']);

  await openCard('gas');
  assert.match(await dialog.locator('#control-panel .card-metric strong').innerText(), /¥55\.9/);
  await dialog.locator('#control-panel .card-extra summary').click();
  const gasText = await dialog.locator('#control-panel .card-extra-fields').innerText();
  assert.match(gasText, /未缴账单/);
  assert.match(gasText, /历史账单/);
  assert.match(gasText, /未缴/);

  await openCard('air');
  assert.equal(await dialog.locator('#control-panel .card-meter-grade').innerText(), '空气质量 优');
  assert.deepEqual(await dialog.locator('#control-panel .card-readouts .card-meter-row strong').allInnerTexts(),
    ['11 μg/m³', '12 μg/m³', '24']);
  await dialog.locator('#control-panel .card-extra summary').click();
  const airDetails = await dialog.locator('.card-extra-fields .card-meter-row').allInnerTexts();
  assert.ok(airDetails.some(row => row.includes('100 %')), 'battery appears in extended attributes');

  await openCard('gassafe');
  assert.equal(await dialog.locator('#control-panel .card-meter-grade').innerText(), '燃气安全 正常');

  await openCard('leak');
  assert.equal(await dialog.locator('#control-panel .card-metric strong').innerText(), '未检测到水');

  await openCard('climate');
  assert.equal(await dialog.locator('#control-panel .card-metric strong').innerText(), '19.8 °C');
  assert.deepEqual(await dialog.locator('#control-panel .card-readouts .card-meter-row strong').allInnerTexts(), ['39 %']);

  await openCard('cam');
  assert.equal(await dialog.locator('#control-panel .card-metric strong').innerText(), '待机');
  assert.equal(await dialog.locator('#control-panel .card-camera-placeholder span').innerText(), '摄像头暂无快照');
  assert.match(await dialog.locator('#control-panel .card-camera-feed figcaption').innerText(), /摄像头 · 待机/);

  await openCard('doorbell');
  assert.equal(await dialog.locator('#control-panel h3').first().innerText(), '可视门铃');
  assert.match(await dialog.locator('#control-panel .card-camera-feed figcaption').innerText(), /可视门铃/);

  await openCard('purifier');
  assert.equal(await dialog.locator('#control-panel .card-metric strong').innerText(), '90 ppm');
  assert.equal(await dialog.locator('#control-panel .card-meter-grade').innerText(), '净水 注意');
  assert.deepEqual(await dialog.locator('#control-panel .card-readouts .card-meter-row span').allInnerTexts(),
    ['进水 TDS', '滤芯 1', '滤芯 2', '滤芯报警']);
  const worn = dialog.locator('#control-panel .card-readouts .card-meter-row.warn');
  assert.equal(await worn.count(), 1);
  assert.match(await worn.innerText(), /滤芯 2/);
  await dialog.locator('#control-panel .card-extra summary').click();
  const extrasText = await dialog.locator('#control-panel .card-extra-fields').innerText();
  assert.match(extrasText, /总耗水量/);
  assert.ok(!/热罐温度|出热水|加热/.test(extrasText), 'no heating rows for this machine');
  // The wash switch is a real control; the power toggle stays in the heading.
  const wash = dialog.locator('#control-panel [data-metric-control="wash"]');
  assert.equal(await wash.innerText(), '冲洗滤芯');
  const calls = () => page.evaluate(() => window.cardCalls);
  const before = (await calls()).length;
  await wash.click();
  await page.waitForFunction(n => window.cardCalls.length > n, before);
  assert.deepEqual((await calls()).slice(before), [
    { service: 'switch.turn_on', entity: 'switch.jing_shui_ji_filter_wash', data: {} }]);

  // A snapshot appears when HA publishes entity_picture, and hides on failure.
  await page.evaluate(async () => {
    const { ha } = await import('/js/devices-panel.js');
    const entity = { entity_id: 'camera.chuangmi_026c02_7830_camera_control', state: 'streaming',
      attributes: { friendly_name: 'Mi 360° Camera (1080p) 摄像机控制', entity_picture: '/api/camera_proxy/camera.chuangmi_026c02_7830_camera_control?token=signed' } };
    ha.states.set(entity.entity_id, entity);
    for (const listener of ha.listeners) listener(entity.entity_id, entity);
  });
  await openCard('cam');
  assert.equal(await dialog.locator('#control-panel .card-metric strong').innerText(), '直播中');
  assert.ok(await dialog.locator('#control-panel .card-camera-feed img').isVisible());
  assert.match(await dialog.locator('#control-panel .card-camera-feed img').getAttribute('src'), /camera_proxy/);
  await dialog.locator('#control-panel .card-camera-feed img').evaluate(img => img.dispatchEvent(new Event('error')));
  assert.equal(await dialog.locator('#control-panel .card-camera-placeholder span').innerText(), '快照加载失败');

  // Custom sensor icon: pick, undo, re-pick, and one glyph everywhere.
  await page.locator('#btn-edit-toggle').click();
  await page.evaluate(async () => {
    const { openPanel } = await import('/js/devices-panel.js');
    openPanel('custom');
  });
  const picker = page.locator('.device-icon-fields');
  await picker.waitFor({ state: 'visible' });
  await page.locator('.device-icon-fields input[type=search]').fill('CO');
  await picker.locator('[data-icon="co2"]').click();
  assert.equal(await page.evaluate(async () =>
    (await import('/js/floors.js')).captureCurrentFloorData().devices.find(d => d.id === 'custom').sensorIcon), 'co2');
  await page.locator('#btn-undo').click();
  assert.equal(await page.evaluate(async () =>
    (await import('/js/floors.js')).captureCurrentFloorData().devices.find(d => d.id === 'custom').sensorIcon), undefined);
  await page.locator('.device-icon-fields input[type=search]').fill('水浸');
  await picker.locator('[data-icon="flood"]').click();
  assert.equal(await page.evaluate(async () =>
    (await import('/js/floors.js')).captureCurrentFloorData().devices.find(d => d.id === 'custom').sensorIcon), 'flood');
  await page.locator('#btn-edit-toggle').click();
  await openMode('env');
  await page.waitForFunction(() => document.querySelector('.device-label[data-id="custom"] .face-icon path'));
  assert.equal(await page.evaluate(async () => {
    const { glyphs } = await import('/js/glyph-paths.js');
    return document.querySelector('.device-label[data-id="custom"] .face-icon path').getAttribute('d') === glyphs.flood;
  }), true, 'the preview label shows the chosen glyph');

  // Export → validate → re-import keeps bindings; runtime caches never leak out.
  const roundTrip = await page.evaluate(async () => {
    const { serializeLayout } = await import('/js/floors.js');
    const { validateLayout } = await import('/js/layout-schema.js');
    const layout = serializeLayout();
    validateLayout(layout);
    return layout.floors[0].devices;
  });
  const byId = Object.fromEntries(roundTrip.map(device => [device.id, device]));
  assert.deepEqual(byId.bill.metricBindings, devices[0].metricBindings);
  assert.equal(byId.cam.type, 'camera');
  assert.ok(!('metricView' in byId.bill), 'runtime metric view is not serialized');
  assert.ok(!JSON.stringify(roundTrip).includes('camera_proxy'), 'snapshot URLs stay out of layouts');
  assert.equal(byId.leak.modelId, 'water-leak-sensor-white');
  assert.equal(byId.custom.sensorIcon, 'flood', 'the chosen icon exports with the layout');

  // Reload from SQLite: models, bindings and the classic binding survive.
  await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/layout') && response.request().method() === 'PUT' && response.ok()),
    page.evaluate(async () => { await (await import('/js/floors.js')).saveLayout(); }),
  ]);
  await page.reload();
  await page.locator('#boot-loader').waitFor({ state: 'hidden', timeout: 30000 });
  await page.locator('#floor-switcher').getByText('计量层').waitFor();
  await page.evaluate(async () => {
    const { ha } = await import('/js/devices-panel.js');
    for (const [entityId, entity] of Object.entries(window.__states)) {
      const event = { entity_id: entityId, ...entity };
      ha.states.set(entityId, event);
    }
    ha.ready = true;
    ha._setStatus('connected');
    // Replay the initial full sync the way a real connection would.
    for (const [entityId, event] of ha.states) for (const listener of ha.listeners) listener(entityId, event, null, { full: true });
  });
  const restored = await page.evaluate(async () => {
    const { captureCurrentFloorData } = await import('/js/floors.js');
    return captureCurrentFloorData().devices;
  });
  const restoredBill = restored.find(device => device.id === 'bill');
  assert.deepEqual(restoredBill.metricBindings, devices[0].metricBindings);
  assert.equal(restored.find(device => device.id === 'doorbell').modelId, 'camera-white');
  await openMode('env');
  await page.waitForFunction(() => (document.querySelector('.device-label[data-id="bill"]')?.textContent || '').includes('¥'));
  assert.match(await labelOf('bill'), /¥460\.71/);
  assert.deepEqual(errors, []);
});
