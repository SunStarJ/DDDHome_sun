/** Offline tests for the multi-metric device models (no browser, no HA). */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  METRIC_DEVICE_SPECS, airQualityGrade, computeMetricView, currentMonthKey, formatMetricNumber,
  gasSafetyGrade, metricBindingsOf, metricLabelValue, metricSpecFor, monthKeyOf, parseGasEntity,
  primaryEntityId, refreshMetricDevice,
} from '../js/metric-device.js';
import { validateDevicePresentation } from '../js/device-presentation.js';

// Example fixtures only — real bindings are chosen per installation.
const gridEntities = {
  'sensor.state_grid_5100999389168_balance': { entity_id: 'sensor.state_grid_5100999389168_balance', state: '460.71', attributes: { unit_of_measurement: 'CNY', friendly_name: '电费余额' } },
  'sensor.state_grid_5100999389168_esti_amt': { entity_id: 'sensor.state_grid_5100999389168_esti_amt', state: '353.4', attributes: { unit_of_measurement: 'CNY' } },
  'sensor.state_grid_5100999389168_month_ele_num': { entity_id: 'sensor.state_grid_5100999389168_month_ele_num', state: '608.74', attributes: { unit_of_measurement: 'kWh' } },
  'sensor.state_grid_5100999389168_year_ele_cost': { entity_id: 'sensor.state_grid_5100999389168_year_ele_cost', state: '4139.85', attributes: { unit_of_measurement: 'CNY' } },
  'sensor.state_grid_5100999389168_year_ele_num': { entity_id: 'sensor.state_grid_5100999389168_year_ele_num', state: '7917.74', attributes: { unit_of_measurement: 'kWh' } },
};
const gasEntity = {
  entity_id: 'sensor.cdgas_detail', state: '498.03',
  attributes: {
    unit_of_measurement: 'CNY', friendly_name: '燃气费',
    arrears_amount: 0,
    records: [
      { month: '2026-10', usage: 21, usage_unit: 'm³', amount: 65.52, status: 'paid' },
      { month: '2026-11', usage: 24.5, usage_unit: 'm³', amount: 76.13, status: 'paid' },
      { month: '2026-12', usage: 18, usage_unit: 'm³', amount: 55.9, status: 'unpaid' },
    ],
    summary: { total_amount: 793.06, total_count: 24, unpaid_amount: 55.9, unpaid_count: 1 },
    tier_pricing: [{ name: '一档', range: '0-500 m³', price: 2.98 }],
  },
};
const cgllcEntities = {
  'sensor.cgllc_cgs2_5e74_co2_density': { entity_id: 'sensor.cgllc_cgs2_5e74_co2_density', state: '462', attributes: { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' } },
  'sensor.cgllc_cgs2_5e74_pm25_density': { entity_id: 'sensor.cgllc_cgs2_5e74_pm25_density', state: '11.0', attributes: { device_class: 'pm25', unit_of_measurement: 'μg/m³' } },
  'sensor.cgllc_cgs2_5e74_pm10_density': { entity_id: 'sensor.cgllc_cgs2_5e74_pm10_density', state: '12', attributes: { device_class: 'pm10', unit_of_measurement: 'μg/m³' } },
  'sensor.cgllc_cgs2_5e74_tvoc_density': { entity_id: 'sensor.cgllc_cgs2_5e74_tvoc_density', state: '24.0', attributes: {} },
  'sensor.cgllc_cgs2_5e74_temperature': { entity_id: 'sensor.cgllc_cgs2_5e74_temperature', state: '19.8', attributes: { unit_of_measurement: '°C' } },
  'sensor.cgllc_cgs2_5e74_relative_humidity': { entity_id: 'sensor.cgllc_cgs2_5e74_relative_humidity', state: '39', attributes: { unit_of_measurement: '%' } },
  'sensor.cgllc_cgs2_5e74_noise_decibel': { entity_id: 'sensor.cgllc_cgs2_5e74_noise_decibel', state: '36', attributes: { unit_of_measurement: 'dB' } },
  'sensor.cgllc_cgs2_5e74_battery_level': { entity_id: 'sensor.cgllc_cgs2_5e74_battery_level', state: '100', attributes: { device_class: 'battery', unit_of_measurement: '%' } },
};
const getState = fixtures => id => fixtures[id];

const meter = (modelId, metricBindings) => ({ id: 'm1', type: 'sensor', modelId, metricBindings, entityId: null, name: '电表' });

test('metric specs only resolve for the dedicated models', () => {
  assert.ok(metricSpecFor({ modelId: 'electricity-meter-white' }));
  assert.ok(metricSpecFor({ modelId: 'gas-meter-white' }));
  assert.ok(metricSpecFor({ modelId: 'air-quality-monitor-white' }));
  assert.ok(metricSpecFor({ modelId: 'gas-safety-sensor-white' }));
  assert.ok(metricSpecFor({ modelId: 'climate-sensor-white' }));
  assert.equal(metricSpecFor({ modelId: 'temperature-sensor-white' }), null);
  assert.equal(metricSpecFor({ modelId: 'camera-white' }), null);
  assert.equal(metricSpecFor({}), null);
  for (const spec of Object.values(METRIC_DEVICE_SPECS)) {
    assert.deepEqual(new Set(spec.roles.map(role => role.key)), new Set([...new Set(spec.roles.map(role => role.key))]));
  }
});

test('electricity view prefers balance, folds the rest into compact rows', () => {
  const device = meter('electricity-meter-white', {
    balance: 'sensor.state_grid_5100999389168_balance',
    monthCost: 'sensor.state_grid_5100999389168_esti_amt',
    monthUsage: 'sensor.state_grid_5100999389168_month_ele_num',
    yearCost: 'sensor.state_grid_5100999389168_year_ele_cost',
    yearUsage: 'sensor.state_grid_5100999389168_year_ele_num',
  });
  const view = computeMetricView(device, getState(gridEntities));
  assert.equal(view.ok, true);
  assert.equal(view.primary.label, '账户余额');
  assert.equal(view.primary.text, '¥460.71');
  assert.deepEqual(view.aux.map(row => [row.label, row.text]), [
    ['本月电费', '¥353.4'], ['当月用电', '608.74 kWh'], ['年度电费', '¥4139.85'], ['年度用电', '7917.74 kWh'],
  ]);
  assert.equal(primaryEntityId(device), 'sensor.state_grid_5100999389168_balance');
  refreshMetricDevice(device, getState(gridEntities));
  assert.equal(device.stateText, '460.71');
  assert.equal(device.unit, '元');
  assert.equal(device.haUnavailable, false);
  assert.equal(metricLabelValue(device).value, '¥460.71');
});

test('electricity falls back to the month cost when balance is offline', () => {
  const broken = { ...gridEntities, 'sensor.state_grid_5100999389168_balance': { entity_id: 'x', state: 'unavailable', attributes: {} } };
  const device = meter('electricity-meter-white', {
    balance: 'sensor.state_grid_5100999389168_balance',
    monthCost: 'sensor.state_grid_5100999389168_esti_amt',
  });
  const view = computeMetricView(device, getState(broken));
  assert.equal(view.primary.label, '本月电费');
  assert.equal(view.primary.text, '¥353.4');
  assert.equal(view.aux.length, 0, 'unbound roles are skipped');
  refreshMetricDevice(device, getState(broken));
  assert.equal(device.haUnavailable, false, 'a live secondary reading keeps the device online');
});

test('electricity degrades safely with no bindings at all', () => {
  const device = meter('electricity-meter-white', {});
  const view = computeMetricView(device, getState(gridEntities));
  assert.equal(view.ok, false);
  assert.equal(view.primary.text, '—');
  refreshMetricDevice(device, getState(gridEntities));
  assert.equal(device.stateText, '');
  assert.equal(metricLabelValue(device), null);
});

test('gas bill parses attributes and defaults to the current month record', () => {
  assert.equal(currentMonthKey(new Date('2026-12-14')), '2026-12');
  assert.equal(monthKeyOf('2026-12'), '2026-12');
  assert.equal(monthKeyOf('2026-1'), '2026-01');
  assert.equal(monthKeyOf('not a month'), null);
  const bill = parseGasEntity(gasEntity, new Date('2026-12-27'));
  assert.equal(bill.current.month, '2026-12');
  assert.equal(bill.stateAmount, 498.03);
  assert.equal(bill.records.length, 3);
  assert.equal(bill.summary.totalCount, 24);

  const device = meter('gas-meter-white', { main: 'sensor.cdgas_detail' });
  const view = computeMetricView(device, getState({ 'sensor.cdgas_detail': gasEntity }));
  assert.equal(view.primary.label, '本月燃气费');
  assert.equal(view.primary.text, '¥55.9');
  assert.deepEqual(view.aux.map(row => [row.label, row.text]), [
    ['本月用气量', '18 m³'], ['当前金额', '¥498.03'],
  ]);
  const unpaid = view.details.find(row => row.label === '未缴账单');
  assert.ok(unpaid, 'summary rows are exposed');
  assert.match(unpaid.text, /1 期/);
  assert.equal(view.history.length, 3);
  assert.equal(view.history[0].statusLabel, '未缴');
  assert.equal(view.tiers.length, 1);
  refreshMetricDevice(device, getState({ 'sensor.cdgas_detail': gasEntity }));
  assert.equal(device.stateText, '55.9');
  assert.equal(device.unit, '元');
});

test('gas bill degrades when attributes are missing or empty', () => {
  const bare = { entity_id: 'sensor.cdgas_detail', state: '498.03', attributes: {} };
  const device = meter('gas-meter-white', { main: 'sensor.cdgas_detail' });
  const view = computeMetricView(device, getState({ 'sensor.cdgas_detail': bare }));
  assert.equal(view.primary.label, '当前金额');
  assert.equal(view.primary.text, '¥498.03');
  assert.equal(view.history.length, 0);

  const empty = computeMetricView(meter('gas-meter-white', { main: 'sensor.cdgas_detail' }), getState({
    'sensor.cdgas_detail': { entity_id: 'sensor.cdgas_detail', state: 'unknown', attributes: { records: [] } },
  }));
  assert.equal(empty.ok, false);
  assert.equal(empty.primary.text, '—');

  const unbound = computeMetricView(meter('gas-meter-white', {}), getState({}));
  assert.equal(unbound.ok, false);
  assert.equal(unbound.boundCount, 0);
  const label = refreshMetricDevice(meter('gas-meter-white', {}), getState({}));
  assert.equal(label, true);
});

test('gas arrears surface as a warning row', () => {
  const owing = { ...gasEntity, attributes: { ...gasEntity.attributes, arrears_amount: 12.5 } };
  const view = computeMetricView(meter('gas-meter-white', { main: 'sensor.cdgas_detail' }),
    getState({ 'sensor.cdgas_detail': owing }));
  const arrears = view.aux.find(row => row.key === 'arrears');
  assert.ok(arrears && arrears.warn);
  assert.equal(arrears.text, '¥12.5');
});

test('air quality grades from CO2/PM2.5 and shows compact particulates', () => {
  const device = meter('air-quality-monitor-white', {
    co2: 'sensor.cgllc_cgs2_5e74_co2_density',
    pm25: 'sensor.cgllc_cgs2_5e74_pm25_density',
    pm10: 'sensor.cgllc_cgs2_5e74_pm10_density',
    tvoc: 'sensor.cgllc_cgs2_5e74_tvoc_density',
    temperature: 'sensor.cgllc_cgs2_5e74_temperature',
    humidity: 'sensor.cgllc_cgs2_5e74_relative_humidity',
    noise: 'sensor.cgllc_cgs2_5e74_noise_decibel',
    battery: 'sensor.cgllc_cgs2_5e74_battery_level',
  });
  const view = computeMetricView(device, getState(cgllcEntities));
  assert.equal(view.grade.id, 'good');
  assert.equal(view.grade.label, '优');
  assert.equal(view.primary.text, '462 ppm');
  // eTVOC keeps whatever unit HA reports, even when it is empty.
  assert.deepEqual(view.aux.map(row => [row.label, row.text]), [
    ['PM2.5', '11 μg/m³'], ['PM10', '12 μg/m³'], ['eTVOC', '24'],
  ]);
  const detail = Object.fromEntries(view.details.map(row => [row.label, row.text]));
  assert.equal(detail['温度'], '19.8 °C');
  assert.equal(detail['相对湿度'], '39 %');
  assert.equal(detail['电池'], '100 %');
  refreshMetricDevice(device, getState(cgllcEntities));
  assert.equal(metricLabelValue(device).value, '462 ppm · 优');
  assert.equal(device.stateText, '462');
  assert.equal(device.unit, 'ppm');
});

test('air quality degrades for missing sensors without guessing', () => {
  assert.equal(airQualityGrade({}).id, 'unknown');
  assert.equal(airQualityGrade({ co2: 462 }).id, 'good');
  assert.equal(airQualityGrade({ co2: 1600 }).id, 'caution');
  assert.equal(airQualityGrade({ pm25: 90 }).id, 'poor');
  assert.equal(airQualityGrade({ co2: 900, pm25: 40 }).id, 'caution', 'worst yardstick wins');
  const partial = computeMetricView(meter('air-quality-monitor-white', {
    humidity: 'sensor.cgllc_cgs2_5e74_relative_humidity',
  }), getState(cgllcEntities));
  assert.equal(partial.grade.id, 'unknown');
  assert.equal(partial.primary.text, '39 %');
});

test('gas safety grades concentration and honours the work-state entity', () => {
  assert.equal(gasSafetyGrade({ value: 2, unit: '%LEL' }, '正常').id, 'normal');
  assert.equal(gasSafetyGrade({ value: 6, unit: '%LEL' }).id, 'caution');
  assert.equal(gasSafetyGrade({ value: 9, unit: '%LEL' }).id, 'alarm');
  assert.equal(gasSafetyGrade({ value: 900, unit: 'ppm' }).id, 'caution');
  assert.equal(gasSafetyGrade({}, 'Alarm!').id, 'alarm');
  assert.equal(gasSafetyGrade({}, null).id, 'unknown');

  const device = meter('gas-safety-sensor-white', {
    concentration: 'sensor.lumi_cn_708446634_mcn02_gas_concentration_p_2_2',
    status: 'sensor.lumi_cn_708446634_mcn02_gas_sensor_status',
  });
  const fixtures = {
    'sensor.lumi_cn_708446634_mcn02_gas_concentration_p_2_2': { entity_id: 'x', state: '2', attributes: { unit_of_measurement: '%LEL', friendly_name: '厨房天然气传感器' } },
    'sensor.lumi_cn_708446634_mcn02_gas_sensor_status': { entity_id: 'y', state: 'normal', attributes: {} },
  };
  const view = computeMetricView(device, getState(fixtures));
  assert.equal(view.primary.label, '燃气浓度');
  assert.equal(view.primary.text, '2 %LEL');
  assert.equal(view.grade.id, 'normal');
  assert.deepEqual(view.aux.map(row => [row.label, row.text]), [['工作状态', '正常']]);
  refreshMetricDevice(device, getState(fixtures));
  assert.equal(metricLabelValue(device).value, '2 %LEL · 正常');

  const alarming = computeMetricView(meter('gas-safety-sensor-white', {
    status: 'sensor.lumi_cn_708446634_mcn02_gas_sensor_status',
  }), getState({ 'sensor.lumi_cn_708446634_mcn02_gas_sensor_status': { entity_id: 'y', state: 'alarm', attributes: {} } }));
  assert.equal(alarming.grade.id, 'alarm');
  assert.equal(alarming.primary.text, '警报');
});

test('climate combo shows temperature first and humidity as a sibling', () => {
  const device = meter('climate-sensor-white', {
    temperature: 'sensor.miaomiaoce_t9_temperature',
    humidity: 'sensor.miaomiaoce_t9_humidity',
    battery: 'sensor.miaomiaoce_t9_battery',
  });
  const fixtures = {
    'sensor.miaomiaoce_t9_temperature': { entity_id: 't', state: '19.8', attributes: { unit_of_measurement: '°C' } },
    'sensor.miaomiaoce_t9_humidity': { entity_id: 'h', state: '39', attributes: { unit_of_measurement: '%' } },
    'sensor.miaomiaoce_t9_battery': { entity_id: 'b', state: '87', attributes: { unit_of_measurement: '%' } },
  };
  const view = computeMetricView(device, getState(fixtures));
  assert.equal(view.primary.label, '温度');
  assert.equal(view.primary.text, '19.8 °C');
  assert.deepEqual(view.aux, [{ key: 'humidity', label: '湿度', text: '39 %', warn: false }]);
  assert.deepEqual(view.details, [{ label: '电池', text: '87 %', unit: '%' }]);
  assert.equal(primaryEntityId(device), 'sensor.miaomiaoce_t9_temperature');
});

test('bindings normalize junk and validation rejects bad entity ids', () => {
  const device = meter('electricity-meter-white', {
    balance: 'sensor.ok', phantom: 'sensor.other', monthCost: 42, monthUsage: '   ',
  });
  assert.deepEqual(metricBindingsOf(device), { balance: 'sensor.ok' });
  assert.equal(primaryEntityId(device), 'sensor.ok');

  assert.throws(() => validateDevicePresentation({ type: 'sensor', modelId: 'electricity-meter-white', metricBindings: 'x' }), /计量绑定设置无效/);
  assert.throws(() => validateDevicePresentation({ type: 'sensor', modelId: 'electricity-meter-white', metricBindings: { balance: {} } }), /实体/);
  assert.throws(() => validateDevicePresentation({ type: 'sensor', modelId: 'electricity-meter-white', metricBindings: { '不良 role': 'sensor.x' } }), /角色/);
  validateDevicePresentation({ type: 'sensor', modelId: 'electricity-meter-white', metricBindings: { balance: 'sensor.a.b' } });
  validateDevicePresentation({ type: 'sensor', modelId: 'temperature-sensor-white' });
});

test('numbers format without trailing zeros', () => {
  assert.equal(formatMetricNumber(460.71), '460.71');
  assert.equal(formatMetricNumber(353.4), '353.4');
  assert.equal(formatMetricNumber(4139.856), '4139.86');
  assert.equal(formatMetricNumber(608), '608');
  assert.equal(formatMetricNumber('x'), null);
});

// The user's machine: two filters, no heating entities bound at all.
const purifierBasic = {
  outTds: 'sensor.jing_shui_ji_out_tds', inTds: 'sensor.jing_shui_ji_in_tds',
  consumption: 'sensor.jing_shui_ji_water_consumption',
  filter1: 'sensor.jing_shui_ji_filter1_life_level', filter2: 'sensor.jing_shui_ji_filter2_life_level',
  alarm: 'binary_sensor.jing_shui_ji_filter_alarm', power: 'switch.jing_shui_ji_power',
  wash: 'switch.jing_shui_ji_filter_wash', outWater: 'binary_sensor.jing_shui_ji_out_water',
};
const purifierBasicStates = {
  'sensor.jing_shui_ji_out_tds': { state: '90', attributes: { unit_of_measurement: 'ppm' } },
  'sensor.jing_shui_ji_in_tds': { state: '106', attributes: { unit_of_measurement: 'ppm' } },
  'sensor.jing_shui_ji_water_consumption': { state: '4203', attributes: { unit_of_measurement: 'L' } },
  'sensor.jing_shui_ji_filter1_life_level': { state: '97', attributes: { unit_of_measurement: '%' } },
  'sensor.jing_shui_ji_filter2_life_level': { state: '17', attributes: { unit_of_measurement: '%' } },
  'binary_sensor.jing_shui_ji_filter_alarm': { state: 'off', attributes: { device_class: 'problem' } },
  'switch.jing_shui_ji_power': { state: 'on', attributes: {} },
  'switch.jing_shui_ji_filter_wash': { state: 'off', attributes: {} },
  'binary_sensor.jing_shui_ji_out_water': { state: 'off', attributes: {} },
};
// A generic machine: five cartridges and the optional heating capability.
const purifierHeated = {
  ...purifierBasic,
  filter3: 'sensor.wp_filter3_life', filter4: 'sensor.wp_filter4_life', filter5: 'sensor.wp_filter5_life',
  hotTemp: 'sensor.wp_hot_temp', hotWater: 'binary_sensor.wp_hot_water', heating: 'switch.wp_heating',
};
const purifierHeatedStates = {
  ...purifierBasicStates,
  'sensor.wp_filter3_life': { state: '64', attributes: { unit_of_measurement: '%' } },
  'sensor.wp_filter4_life': { state: '41', attributes: { unit_of_measurement: '%' } },
  'sensor.wp_filter5_life': { state: '8', attributes: { unit_of_measurement: '%' } },
  'sensor.wp_hot_temp': { state: '85', attributes: { unit_of_measurement: '°C' } },
  'binary_sensor.wp_hot_water': { state: 'off', attributes: {} },
  'switch.wp_heating': { state: 'off', attributes: {} },
};
const purifier = metricBindings => ({ id: 'wp', type: 'switch', modelId: 'water-purifier-white', metricBindings, entityId: null, name: '净水器' });

test('water purifier shows TDS first and only the bound filter slots', () => {
  const view = computeMetricView(purifier(purifierBasic), getState(purifierBasicStates));
  assert.equal(view.primary.label, '出水 TDS');
  assert.equal(view.primary.text, '90 ppm');
  assert.deepEqual(view.aux.map(row => [row.label, row.text]), [
    ['进水 TDS', '106 ppm'], ['滤芯 1', '97 %'], ['滤芯 2', '17 %'], ['滤芯报警', '正常'],
  ]);
  assert.ok(view.aux.find(row => row.key === 'filter2').warn, 'a worn cartridge is flagged');
  assert.ok(!view.aux.some(row => row.key === 'filter3'), 'unbound slots stay hidden');
  const details = Object.fromEntries(view.details.map(row => [row.label, row.text]));
  assert.equal(details['总耗水量'], '4203 L');
  assert.equal(details['出水状态'], '未出水');
  assert.ok(!('热罐温度' in details) && !('出热水' in details), 'no heating rows without bindings');
  assert.equal(view.grade.id, 'caution', '17% remaining is a caution');
  assert.equal(view.grade.label, '注意');
  assert.equal(primaryEntityId(purifier(purifierBasic)), 'switch.jing_shui_ji_power');
  const device = purifier(purifierBasic);
  refreshMetricDevice(device, getState(purifierBasicStates));
  assert.equal(device.stateText, '90');
  assert.equal(metricLabelValue(device).value, '90 ppm · 注意');
});

test('water purifier grades alarms and unknown states honestly', () => {
  const alarming = { ...purifierBasicStates, 'binary_sensor.jing_shui_ji_filter_alarm': { state: 'on', attributes: {} } };
  const view = computeMetricView(purifier(purifierBasic), getState(alarming));
  assert.equal(view.grade.id, 'alarm');
  assert.equal(view.aux.find(row => row.key === 'alarm').text, '报警');
  const unknown = { ...purifierBasicStates, 'binary_sensor.jing_shui_ji_filter_alarm': { state: 'unknown', attributes: {} } };
  const graded = computeMetricView(purifier(purifierBasic), getState(unknown));
  assert.equal(graded.grade.id, 'unknown', 'an unknown alarm never renders as normal');
});

test('water purifier supports five cartridges and optional heating', () => {
  const view = computeMetricView(purifier(purifierHeated), getState(purifierHeatedStates));
  const filters = view.aux.filter(row => row.key.startsWith('filter'));
  assert.deepEqual(filters.map(row => [row.label, row.text]), [
    ['滤芯 1', '97 %'], ['滤芯 2', '17 %'], ['滤芯 3', '64 %'], ['滤芯 4', '41 %'], ['滤芯 5', '8 %'],
  ]);
  assert.equal(view.grade.id, 'alarm', '8% remaining means replacement');
  const details = Object.fromEntries(view.details.map(row => [row.label, row.text]));
  assert.equal(details['热罐温度'], '85 °C');
  assert.equal(details['出热水'], '未出热水');
  // Control roles never leak into reading rows.
  assert.ok(!view.aux.some(row => /冲洗|加热|电源/.test(row.label)));
  assert.ok(!view.details.some(row => /冲洗|加热控制|电源/.test(row.label)));
});
