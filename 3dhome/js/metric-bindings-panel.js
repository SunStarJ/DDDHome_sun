/**
 * Edit-mode binding editor for multi-metric devices (electricity, gas, air
 * quality). Each role gets its own entity picker; the primary role doubles
 * as the device's classic single binding so ownership and undo keep working.
 */
import { state } from './state.js';
import { attachEntityPicker } from './entity-picker.js';
import { canEditKind } from './canvas-layers.js';
import { transactDeviceOrganization } from './device-organization-history.js';
import { metricBindingsOf, metricSpecFor, primaryEntityId, refreshMetricDevice, refreshMetricDevices } from './metric-device.js';

let fieldset, list, legend, hint, hooks = {}, builtSpecId = null;
const current = () => state.devices.find(device => device.id === state.selectedDeviceId);
const enabled = () => canEditKind('device') && !!current();

export function initMetricBindingsPanel(options = {}) {
  hooks = options;
  fieldset = document.createElement('fieldset');
  fieldset.className = 'device-metric-fields device-config-only';
  fieldset.innerHTML = '<legend>计量绑定</legend><p class="field-hint"></p>';
  legend = fieldset.querySelector('legend');
  hint = fieldset.querySelector('.field-hint');
  list = document.createElement('div');
  list.className = 'metric-binding-list';
  fieldset.append(list);
  document.addEventListener('deviceorganizationrestore', syncAfterHistory);
  document.addEventListener('entitybindingschange', syncAfterHistory);
  return fieldset;
}

function syncAfterHistory() {
  if (!hooks.ha || !state.editMode) return;
  refreshMetricDevices(state.devices, id => hooks.ha.getState(id));
  syncMetricBindingsPanel();
}

function roleRow(spec, role) {
  const row = document.createElement('div');
  row.className = 'field metric-binding-field';
  const label = document.createElement('label');
  label.textContent = role.label;
  const select = document.createElement('select');
  select.dataset.metricRole = role.key;
  if (role.domains) select.dataset.metricDomains = role.domains.join(' ');
  select.setAttribute('aria-label', role.label + '实体');
  row.append(label, select);
  if (spec.attributes) {
    const hint = document.createElement('p');
    hint.className = 'field-hint';
    hint.textContent = '解析账单实体的 state/amount、records、summary、arrears_amount 与 tier_pricing 属性。';
    row.append(hint);
  }
  return row;
}

function fillRoleSelect(select, entityId) {
  const domains = (select.dataset.metricDomains || 'sensor').split(' ').filter(Boolean);
  const listEntities = () => hooks.ha?.status === 'connected' ? hooks.ha.listEntities(domains) : [];
  const remote = listEntities();
  const options = [new Option('— 未绑定 —', '')];
  for (const entity of remote) {
    options.push(new Option(`${entity.attributes?.friendly_name || entity.entity_id} (${entity.entity_id})`, entity.entity_id));
  }
  if (entityId && !options.some(option => option.value === entityId)) options.push(new Option(entityId, entityId));
  select.replaceChildren(...options);
  select.value = entityId || '';
  attachEntityPicker(select, {
    emptyLabel: '选择传感器实体',
    isConnected: () => hooks.ha?.status === 'connected',
    getEntities: listEntities,
    getState: id => hooks.ha?.getState(id),
    isEnabled: () => enabled(),
  });
}

function commitRole(role, entityId) {
  const device = current();
  if (!device || !enabled()) return;
  const changed = transactDeviceOrganization('修改计量绑定', () => {
    const next = { ...metricBindingsOf(device) };
    if (entityId) next[role] = entityId;
    else delete next[role];
    device.metricBindings = next;
    device.entityId = primaryEntityId(device);
  });
  if (changed) {
    if (hooks.ha) refreshMetricDevice(device, id => hooks.ha.getState(id));
    hooks.onRefresh?.(device);
  }
}

export function syncMetricBindingsPanel(reset = false) {
  if (!fieldset) return;
  const device = current();
  const spec = metricSpecFor(device);
  fieldset.hidden = !state.editMode || !spec;
  if (!spec) { builtSpecId = null; return; }
  if (builtSpecId !== spec.id) {
    list.replaceChildren(...spec.roles.map(role => roleRow(spec, role)));
    legend.textContent = spec.auxiliary ? '滤芯绑定' : '计量绑定';
    hint.textContent = spec.auxiliary
      ? '为滤芯 1、2、3 分别选择独立的剩余寿命传感器（%）。电源与风量仍由上方设备绑定中的风扇（fan）实体控制。'
      : '为每个指标选择一个 HA 传感器；主指标同时作为设备绑定显示。';
    builtSpecId = spec.id;
  }
  const bindings = metricBindingsOf(device);
  for (const select of list.querySelectorAll('select[data-metric-role]')) {
    const role = select.dataset.metricRole;
    const value = bindings[role] || '';
    if (select.dataset.value === value && !reset) continue;
    select.dataset.value = value;
    fillRoleSelect(select, value);
    select.onchange = () => {
      select.dataset.value = select.value;
      commitRole(role, select.value || null);
    };
  }
  fieldset.disabled = !enabled();
}
