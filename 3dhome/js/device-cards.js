import { deviceArt } from './device-card-art.js';
import { renderCardFields, icon, wrapRail } from './device-card-fields.js';
import { clearLightCard, renderLightCard } from './light-card.js';
import { lightColorService } from './light-color.js';
import { extraService } from './device-capabilities.js';
import { state } from './state.js';
import { toast } from './utils.js';
import { climateActivity, deviceModel, HVAC_MODE_NAMES, isFloorHeater } from './device-presentation.js';
import { metricSpecFor, formatMetricNumber } from './metric-device.js';

const byId = id => document.getElementById(id);

// A cover speed is an option on the next movement, not a service on its own.
export function coverOptions(panel, position) {
  const speed = panel.querySelector('[data-card-field="coverSpeed"]')?.value;
  return speed ? { position, speed } : position;
}

const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };
const bounded = n => Math.min(100, Math.max(0, Number(n) || 0));
const modeNames = { ...HVAC_MODE_NAMES, off: '已关闭' };
const binaryStates = {
  door: ['门已关闭', '门已打开'], window: ['窗已关闭', '窗已打开'], opening: ['已关闭', '已打开'],
  motion: ['未检测到活动', '检测到活动'], occupancy: ['无人', '有人'], presence: ['无人', '有人'],
  smoke: ['无烟雾警报', '烟雾警报'], moisture: ['未检测到水', '检测到漏水'],
  gas: ['无燃气警报', '燃气警报'], problem: ['正常', '异常'], lock: ['已上锁', '已解锁'],
  'water-leak-sensor': ['未检测到水', '检测到漏水'],
};
const cameraStates = { idle: '待机', recording: '录制中', streaming: '直播中', off: '已关闭' };
const cameraStateLabel = state => cameraStates[state] || state || '—';
const isDoorbell = (dev, attrs = {}) => /门铃|doorbell/i.test([dev.name, dev.entityId, attrs.friendly_name].join(' '));

function variant({ type, deviceClass, modelId, unit, name, entityId }, { hvacModes }) {
  const model = deviceModel(modelId);
  // Bills and air quality own their artwork instead of generic sensor art.
  const metric = metricSpecFor({ type, modelId });
  if (metric) return metric.id;
  if (model?.category === 'appliances') return model.groupId;
  if (type === 'cover' && modelId === 'rollerBlind') return 'rollerBlind';
  modelId = model?.groupId ?? modelId;
  if (type === 'climate' && hvacModes) {
    // Standalone heat controllers have no air outlet. Artwork only: the
    // controls and service calls still follow the entity's capabilities.
    if (isFloorHeater({ name, entityId }, hvacModes) || /暖气|温控器|恒温器/.test(name)) return 'thermostat';
  }
  if (type === 'light') {
    if (modelId === 'light-strip') return 'strip';
    if (modelId === 'ceiling-light') return 'ceiling';
    if (modelId === 'downlight') return 'spot';
  }
  if (type === 'sensor') {
    if (deviceClass === 'humidity' || (!deviceClass && /湿度/.test(name))) return 'humidity';
    if (deviceClass === 'temperature' || /℃|°C|°F|℉/.test(unit || '')) return 'temperature';
  }
  if (type === 'binary_sensor') {
    if (deviceClass === 'moisture' || modelId === 'water-leak-sensor' || (!deviceClass && /水浸|漏水|浸水/.test(name))) return 'water-leak-sensor';
    if (deviceClass === 'smoke' || modelId === 'smoke-sensor' || (!deviceClass && /烟感|烟雾/.test(name))) return 'smoke';
    if (['door', 'window', 'opening', 'lock'].includes(deviceClass) || modelId === 'contact-sensor' || (!deviceClass && /门磁|窗磁|入户门/.test(name))) return 'door';
    if (['motion', 'occupancy', 'presence'].includes(deviceClass) || modelId === 'motion-sensor') return 'motion';
  }
  return type;
}

function description(dev, caps, kind, attrs = {}) {
  const { type, on } = dev;
  const power = on ? '已开启' : '已关闭';
  const level = Math.round(bounded(dev.brightness)) + '%';
  if (metricSpecFor(dev)) {
    const view = dev.metricView;
    if (!view) return [dev.stateText || '—', '计量读数'];
    if (!view.ok) return ['—', view.boundCount ? '暂无有效读数' : '请在编辑模式中绑定指标'];
    const grade = view.grade && view.grade.id !== 'unknown' ? ` · ${view.grade.label}` : '';
    return [view.primary.text, view.primary.label + grade];
  }
  if (type === 'light') {
    const tone = dev.kelvin < 3500 ? '暖光' : dev.kelvin > 5000 ? '冷光' : '自然光';
    const caption = caps.kelvin && dev.kelvin ? tone + ' · ' + dev.kelvin + ' K' : '灯光亮度';
    return [on && caps.brightness ? level : power, on && caps.brightness ? caption : '灯光电源'];
  }
  if (type === 'cover') return [caps.position ? level : on ? '已打开' : '已关闭', kind === 'rollerBlind' ? '卷帘开度' : '窗帘开度'];
  if (type === 'fan') {
    const count = caps.percentageStep > 1 && Math.round(100 / caps.percentageStep);
    const name = deviceModel(dev.modelId)?.groupName ?? '风扇';
    return [on && caps.speed ? level : power, on && caps.speed && count
      ? `第 ${Math.round(dev.brightness / caps.percentageStep)} / ${count} 档` : name + (caps.speed ? fanSpeedLabel(kind) : '启停')];
  }
  if (type === 'climate') {
    const mode = dev.on && dev.hvacAction === 'idle' ? '待机' : modeNames[dev.hvacMode] || dev.hvacMode || power;
    return dev.temperature != null ? [dev.temperature + (dev.unit || '°C'), mode + ' · 目标温度'] : [mode, '运行模式'];
  }
  if (type === 'scene') return [dev.stateText === '已激活' ? '已激活' : on ? '执行中' : '待执行', dev.entityId?.startsWith('script.') ? '脚本' : '场景'];
  if (type === 'camera') return [cameraStateLabel(dev.stateText), isDoorbell(dev, attrs) ? '可视门铃' : '摄像头状态'];
  if (type === 'binary_sensor') {
    const states = binaryStates[dev.deviceClass] || (kind === 'door' ? binaryStates.opening : binaryStates[kind]) || ['未触发', '已触发'];
    return [states[Number(!!on)], '感应状态'];
  }
  if (type === 'sensor') return [dev.stateText || '—', ({ temperature: '温度', humidity: '湿度' })[kind] || '设备读数'];
  return [power, '电源状态'];
}

function installStepper(input) {
  const stepper = document.createElement('div');
  stepper.className = 'card-stepper';
  input.before(stepper);
  stepper.append(input);
  for (const direction of [-1, 1]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = direction < 0 ? '−' : '+';
    button.setAttribute('aria-label', direction < 0 ? '降低目标温度' : '升高目标温度');
    button.addEventListener('click', () => {
      if (input.disabled || !stepper.closest('#device-card-dialog[open]')) return;
      const previous = input.value;
      if (!previous) return;
      if (direction < 0) input.stepDown();
      else input.stepUp();
      if (previous !== input.value) input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    if (direction < 0) stepper.prepend(button);
    else stepper.append(button);
  }
}

const titles = { light: '灯光调节', fan: '风量调节', cover: '开合控制', switch: '电源控制',
  climate: '空调温控', scene: '场景控制', sensor: '实时读数', binary_sensor: '感应状态',
  'electricity-meter': '电费', 'gas-meter': '燃气费', 'air-quality-monitor': '空气质量',
  'gas-safety-sensor': '燃气安全', 'climate-sensor': '温湿度', camera: '摄像头',
  'water-purifier': '净水器' };
// Grade ids come from several scales; the chip palette is shared.
const GRADE_PALETTE = { good: 'good', normal: 'good', fair: 'fair', caution: 'caution', poor: 'poor', alarm: 'poor' };

// Compose the two existing panels once. Keep their original, bound inputs and
// listeners (including pending-write handling and local model animation).
function installCard(panel) {
  const body = panel.querySelector('.panel-body');
  const layout = document.createElement('div');
  layout.className = 'card-layout';
  layout.innerHTML = `
    <div class="card-heading"><h3></h3><i></i><span class="card-state"></span>
      <button type="button" class="card-power-action" hidden></button></div>
    <div class="device-card-visual"><div class="card-art" aria-hidden="true"></div>
      <div class="card-metric"><strong></strong><span></span></div></div>
    <div class="card-readouts"></div>
    <div class="light-color-modes" hidden></div>
    <div class="card-tracks"><div class="light-color-column" hidden></div></div>
    <div class="light-card" hidden></div>
    <div class="card-quick"><h3>快捷调节</h3></div>
    <div class="card-climate-tracks"></div>
    <div class="card-climate"></div>
    <div class="card-hvac-choices"></div>
    <div class="card-main-fields"></div>
    <div class="card-commands"></div>
    <details class="card-extra">
      <summary>${icon('settings')}扩展属性</summary>
      <div class="light-card-details" hidden></div>
      <div class="card-extra-fields"></div>
    </details>`;
  body.prepend(layout);
  const find = selector => layout.querySelector(selector);
  const heading = find('.card-heading');
  if (panel.id === 'control-panel') {
    heading.append(byId('power-row'));
    find('.card-tracks').prepend(byId('brightness-row'), byId('kelvin-row'));
    for (const id of ['brightness', 'kelvin']) {
      const input = byId(id);
      const stops = input.closest('.row').querySelector('.level-stops');
      stops.id = id + '-stops';
      find('.card-quick').append(stops);
      wrapRail(input);
    }
    find('.card-climate').append(byId('device-climate-controls'));
    find('.card-commands').append(byId('cover-actions'), byId('scene-actions'));
  } else {
    heading.append(byId('furniture-fan-controls'));
    find('.card-tracks').prepend(byId('furniture-speed-row'), byId('furniture-position-row'));
    wrapRail(byId('furniture-fan-speed'));
    wrapRail(byId('furniture-cover-position'));
    find('.card-climate').append(byId('furniture-climate-controls'));
    find('.card-commands').append(byId('furniture-cover-controls'));
  }
  const temp = panel.querySelector('#device-climate-temperature, #furniture-climate-temperature');
  if (!temp.hasAttribute('aria-label')) temp.setAttribute('aria-label', '目标温度');
  installStepper(temp);
  return layout;
}

const fanSpeedLabel = kind => kind === 'air-purifier' || kind === 'exhaust-fan' ? '风量' : '转速';

function renderControlTracks(panel, dev, caps) {
  const standard = panel.id === 'control-panel';
  if (standard) {
    const light = dev.type === 'light';
    const label = byId('brightness-row').firstElementChild;
    label.innerHTML = icon(light ? 'brightness' : dev.type);
    label.append(light ? '亮度' : dev.type === 'fan' ? fanSpeedLabel(panel.dataset.cardKind) : '开度');
    byId('kelvin-row').firstElementChild.innerHTML = icon('temperature') + '色温';
    byId('kelvin-stops').hidden = !caps.kelvin;
    panel.querySelector('.card-quick').hidden = !light || !(caps.brightness || caps.kelvin);
    for (const id of ['brightness', 'kelvin']) {
      const value = byId(id + '-val');
      value.textContent = caps.speed ? Math.round(dev.brightness) : byId(id).value;
      value.insertAdjacentHTML('beforeend', '<small>' + (id === 'brightness' ? '%' : 'K') + '</small>');
    }
  } else panel.querySelector('.card-quick').hidden = true;
  for (const input of panel.querySelectorAll('.card-tracks .card-gauge input')) {
    const ratio = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
    input.parentElement.style.setProperty('--ratio', String(ratio || 0));
  }
}

function syncStepper(panel, caps, enabled) {
  const field = panel.querySelector('.card-stepper input');
  const [minus, plus] = panel.querySelectorAll('.card-stepper button');
  const inactive = !enabled || !caps.temperature || field.disabled || !Number.isFinite(field.valueAsNumber);
  minus.disabled = inactive || field.valueAsNumber <= Number(field.min);
  plus.disabled = inactive || field.valueAsNumber >= Number(field.max);
}

// Extended attributes are transient; only the entity can confirm their state.
// Never copy them into saved layout data or write to a stale selection.
async function submitCard(panel, dev, client, key, value) {
  const { ha, isCurrent } = client;
  if (state.editMode || state.suppressHaWrite || state.showAllFloors || !dev.entityId ||
      !panel.closest('#device-card-dialog[open]') || panel.classList.contains('hidden') || !isCurrent()) return false;
  const entity = ha.getState(dev.entityId);
  const target = { entity_id: dev.entityId };
  try {
    if (key === 'light') {
      const data = dev.type === 'light' && lightColorService(entity?.attributes, value);
      if (!data) return false;
      if (data.color_temp_kelvin) await ha.setLight(dev.entityId, { on: true, kelvin: data.color_temp_kelvin });
      else await ha.callService('light', 'turn_on', data, target);
    } else {
      const action = extraService(dev, entity, key, value);
      if (!action) return false;
      await ha.callService(action.domain, action.service, action.data, target);
    }
    return true;
  } catch (error) {
    if (isCurrent() && !state.editMode) toast('HA 控制失败：' + (error.message || error), 'warn');
    return false;
  }
}

const emptyAttributes = {};

/** Resolve a runtime entity_picture against the connected HA origin. */
export function cameraPictureUrl(entity, ha) {
  const picture = entity?.attributes?.entity_picture;
  if (typeof picture !== 'string' || !/^(https?:\/\/|\/)/i.test(picture)) return null;
  try {
    const base = /^https?:\/\//i.test(String(ha?.url || '')) ? ha.url : document.baseURI;
    return new URL(picture, base).href;
  } catch {
    return null;
  }
}

// Cameras show their latest snapshot when HA offers one. The signed URL lives
// only in this img element: it is never stored on the device or in layouts.
function renderCameraCard(layout, dev, entity, ha) {
  const hero = layout.querySelector('.device-card-visual');
  let feed = layout.querySelector('.card-camera-feed');
  if (!feed) {
    feed = document.createElement('figure');
    feed.className = 'card-camera-feed';
    feed.innerHTML = '<img alt="摄像头最新快照" loading="lazy" referrerpolicy="no-referrer" decoding="async" hidden>' +
      '<div class="card-camera-placeholder" role="img"><span></span></div>' +
      '<figcaption></figcaption>';
    hero.after(feed);
  }
  const img = feed.querySelector('img');
  const placeholder = feed.querySelector('.card-camera-placeholder');
  const caption = feed.querySelector('figcaption');
  const unavailable = !entity || ['unavailable', 'unknown', 'none'].includes(entity.state);
  const source = unavailable ? null : cameraPictureUrl(entity, ha);
  const showPlaceholder = text => {
    img.hidden = true;
    placeholder.hidden = false;
    placeholder.querySelector('span').textContent = text;
    placeholder.setAttribute('aria-label', text);
  };
  img.onerror = () => showPlaceholder('快照加载失败');
  if (!source) {
    showPlaceholder(!dev.entityId ? '未绑定摄像头' : unavailable ? '摄像头不可用' : isDoorbell(dev) ? '门铃暂无快照' : '摄像头暂无快照');
  } else if (img.dataset.src !== source) {
    img.dataset.src = source;
    img.hidden = false;
    placeholder.hidden = true;
    img.src = source;
  }
  caption.textContent = `${isDoorbell(dev) ? '可视门铃' : '摄像头'} · ${cameraStateLabel(entity?.state ?? dev.stateText)}`;
}


// Bill / air-quality composition: primary reading in the hero, compact
// secondary readings, extended attributes and the gas ledger below.
function buildMeterRow(item) {
  const row = document.createElement('div');
  row.className = 'card-meter-row' + (item.warn ? ' warn' : '') + (item.muted ? ' muted' : '');
  const label = document.createElement('span');
  label.textContent = item.label;
  const value = document.createElement('strong');
  value.textContent = item.text;
  row.append(label, value);
  return row;
}

function buildGasHistory(records) {
  const wrap = document.createElement('div');
  wrap.className = 'card-meter-history';
  const caption = document.createElement('p');
  caption.textContent = '历史账单';
  wrap.append(caption);
  const table = document.createElement('table');
  const head = document.createElement('thead');
  head.innerHTML = '<tr><th>月份</th><th>用气量</th><th>金额</th><th>状态</th></tr>';
  const body = document.createElement('tbody');
  for (const record of records) {
    const row = document.createElement('tr');
    for (const text of [record.month,
      record.usage == null ? '—' : `${formatMetricNumber(record.usage)} ${record.usageUnit || 'm³'}`,
      record.amount == null ? '—' : '¥' + formatMetricNumber(record.amount),
      record.statusLabel]) {
      const cell = document.createElement('td');
      cell.textContent = text;
      row.append(cell);
    }
    if (record.status && /unpaid|pending|overdue|partial/i.test(record.status)) row.classList.add('unpaid');
    body.append(row);
  }
  table.append(head, body);
  wrap.append(table);
  return wrap;
}

// Optional switch roles (filter wash, heating) toggle through the standard
// switch service; no invented PTZ or capability calls.
async function toggleMetricSwitch(client, dev, entityId, turnOn) {
  if (state.editMode || state.suppressHaWrite || state.showAllFloors || !entityId) return false;
  if (!client?.isCurrent || !client.isCurrent()) return false;
  const entity = client.ha.getState(entityId);
  if (!entity || ['unavailable', 'unknown'].includes(entity.state)) return false;
  try {
    await client.ha.callService('switch', turnOn ? 'turn_on' : 'turn_off', {}, { entity_id: entityId });
    return true;
  } catch (error) {
    toast('HA 控制失败：' + (error.message || error), 'warn');
    return false;
  }
}

function buildMetricControl(control, reading, dev, client) {
  const row = document.createElement('div');
  row.className = 'card-meter-control';
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.metricControl = control.key;
  const on = reading.entity?.state === 'on';
  button.textContent = on ? control.onLabel : control.label;
  button.disabled = reading.status !== 'ok';
  button.setAttribute('aria-label', control.label + (on ? '，点击停止' : '，点击开始'));
  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    await toggleMetricSwitch(client, dev, reading.entityId, !on);
    button.removeAttribute('aria-busy');
  });
  row.append(button);
  return row;
}

function renderMetricCard(layout, dev, view, client) {
  const hero = layout.querySelector('.device-card-visual');
  const readouts = layout.querySelector('.card-readouts');
  const extras = layout.querySelector('.card-extra-fields');
  let chip = hero.querySelector('.card-meter-grade');
  if (view?.grade) {
    if (!chip) {
      chip = document.createElement('span');
      chip.className = 'card-meter-grade';
      hero.append(chip);
    }
    chip.dataset.grade = GRADE_PALETTE[view.grade.id] || 'unknown';
    chip.textContent = view.spec.shortTitle + ' ' + view.grade.label;
    chip.title = view.grade.basis ? '评级依据：' + view.grade.basis : '绑定读数后给出评级';
  } else chip?.remove();
  readouts.replaceChildren(...(view?.aux || []).map(buildMeterRow));
  const rows = (view?.details || []).map(buildMeterRow);
  if (view?.tiers?.length) {
    rows.push(buildMeterRow({ label: '阶梯价', text: view.tiers.slice(0, 3).join('；') }));
  }
  if (view?.history?.length) rows.push(buildGasHistory(view.history));
  for (const control of view?.spec.controls || []) {
    const reading = view.readings?.[control.key];
    if (!reading || reading.status === 'unbound' || reading.status === 'missing') continue;
    rows.push(buildMetricControl(control, reading, dev, client));
  }
  if (view && !view.boundCount) {
    const hint = document.createElement('p');
    hint.className = 'card-meter-hint';
    hint.textContent = '尚未绑定指标实体。进入编辑模式，在「计量绑定」中为每个指标选择 HA 实体。';
    rows.push(hint);
  }
  extras.replaceChildren(...rows);
}

export function renderDeviceCard(panel, dev, caps, enabled, client) {
  const layout = panel.querySelector('.card-layout') || installCard(panel);
  const find = selector => layout.querySelector(selector);
  const entity = client.ha.getState(dev.entityId);
  const attrs = entity?.attributes || emptyAttributes;
  const hero = find('.device-card-visual');
  const kind = variant(dev, caps);
  const details = find('.card-extra');
  if (panel.dataset.cardId !== dev.id || panel.dataset.cardKind !== kind || panel.dataset.cardEntity !== (dev.entityId || '')) {
    panel.dataset.cardId = dev.id;
    panel.dataset.cardEntity = dev.entityId || '';
    panel.dataset.cardKind = kind;
    panel.dataset.cardType = dev.type;
    hero.querySelector('.card-art').innerHTML = deviceArt(kind, panel.id);
    details.open = false;
    layout.parentElement.scrollTop = 0;
  }
  const level = bounded(dev.brightness);
  const action = dev.on && (dev.type === 'climate' ? climateActivity(dev.hvacMode, dev.hvacAction) : true);
  const heating = kind === 'thermostat' || action === 'heat' || dev.hvacMode === 'heat';
  const blind = kind === 'cover' && (dev.deviceClass === 'blind' || caps.tiltPosition || caps.tiltOpen || /百叶/.test(dev.name));
  panel.toggleAttribute('data-blind', blind);
  panel.toggleAttribute('data-heating', heating);
  panel.style.setProperty('--card-accent', !enabled ? '#92a7c2' : heating ? '#ffb97a' : 'var(--mint)');
  panel.style.setProperty('--lamp-glow', dev.on ? '1' : '0');
  const opening = caps.position || Number.isFinite(attrs.current_position) ? level / 100 : Number(!!dev.on);
  panel.style.setProperty('--opening', opening);
  panel.style.setProperty('--slat-height', 1 - bounded(attrs.current_tilt_position) / 120);
  panel.style.setProperty('--fan-period', (3 - level * .025) + 's');
  panel.style.setProperty('--fan-spin', attrs.direction === 'reverse' ? 'reverse' : 'normal');
  panel.dataset.energized = String(!!action && enabled);
  panel.dataset.available = String(enabled);
  panel.dataset.connection = !dev.entityId ? 'local' : enabled ? 'online' : 'offline';

  const [value, caption] = description(dev, caps, kind);
  const title = kind === 'rollerBlind' ? '卷帘控制' : blind ? '百叶控制' : kind === 'thermostat' ? (isFloorHeater(dev, caps.hvacModes) ? '地暖温控' : '温度调节')
    : kind === 'camera' && isDoorbell(dev) ? '可视门铃'
    : dev.entityId?.startsWith('script.') ? '脚本控制' : titles[kind] || titles[dev.type];
  setText(find('.card-heading h3'), title);
  const status = find('.card-state');
  const moving = dev.type === 'cover' && ({ opening: '打开中', closing: '关闭中' })[entity?.state];
  status.hidden = caps.readOnly || dev.type === 'scene';
  setText(status, !enabled ? '不可用' : moving || (dev.type === 'cover' ? (dev.on ? '已打开' : '已关闭') : dev.on ? '已开启' : '已关闭'));
  hero.hidden = (dev.type === 'light' && (caps.brightness || caps.kelvin)) ||
    (dev.type === 'climate' && (caps.temperature || caps.temperatureRange));
  setText(find('.card-metric strong'), enabled ? String(value) : dev.entityId ? '离线' : '未绑定');
  setText(find('.card-metric span'), enabled ? caption : dev.entityId ? '当前设备不可用' : '请在编辑模式中绑定设备');
  if (caps.readOnly) {
    setText(byId('sensor-row').firstElementChild, enabled ? caption : '上次读数');
    if (dev.type === 'binary_sensor') setText(byId('sensor-value'), value);
  }
  renderControlTracks(panel, dev, caps);
  if (dev.type === 'climate') syncStepper(panel, caps, enabled);
  const submit = (key, value) => submitCard(panel, dev, client, key, value);
  const root = find('.light-card');
  const lightDetails = find('.light-card-details');
  if (dev.type === 'light') {
    renderLightCard({ root, column: find('.light-color-column'), modes: find('.light-color-modes'),
      details: lightDetails, dev, attrs, caps, enabled, submit: data => submit('light', data) });
  } else clearLightCard(root);
  renderCardFields(panel, dev, caps, attrs, enabled, submit);
  // Only strip residue from other device kinds; renderCardFields and build()
  // own the rails, readouts and extra fields for everything else.
  if (metricSpecFor(dev)) renderMetricCard(layout, dev, dev.metricView, client);
  else if (dev.type === 'camera') renderCameraCard(layout, dev, entity, client.ha);
  else {
    layout.querySelector('.card-camera-feed')?.remove();
    layout.querySelector('.card-meter-grade')?.remove();
  }
  details.hidden = lightDetails.hidden && !find('.card-extra-fields').childElementCount;
}
