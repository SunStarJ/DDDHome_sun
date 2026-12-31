const hour = 3600000;
const reported = s => Date.parse(s?.last_reported || s?.last_updated || s?.last_changed);
const usable = s => s && !['unknown', 'unavailable', ''].includes(s.state);
function number(s) {
  return usable(s) && /^\d+(\.\d+)?$/.test(s.state) ? Number(s.state) : NaN;
}

// Use device-specific suffixes and the HA device prefix, never a shared room humidity reading.
export function collectAlerts(states, now = Date.now()) {
  const rows = [];
  const add = (kind, label, detail) => rows.push({ kind, label, detail });
  const recent = (s, hours) => usable(s) && now - reported(s) <= hours * hour;
  function low(s, kind, label) {
    const n = number(s);
    if (n <= 20 && recent(s, 24 * 30)) {
      const age = Math.floor((now - reported(s)) / (24 * hour));
      add(kind, label, (age ? age + '天前 ' : '剩余 ') + n + '%');
    }
  }
  for (const [id, s] of states) {
    const base = id.split('.')[1];
    const sensor = key => states.get('sensor.' + base + '_' + key);
    if (/^vacuum\.dreame_cn_\d+_p2029$/.test(id)) {
      const status = { cleaning: '清扫中', paused: '已暂停', returning: '回充中', error: '需要检查' }[s.state];
      if (status && recent(s, 6)) {
        const time = sensor('cleaning_time_p_4_2');
        const progress = s.state === 'cleaning' && recent(time, 0.25) &&
          reported(time) >= Date.parse(s.last_changed) && number(time) > 0;
        add('robot', '扫地机', status + (progress ? ' · ' + number(time) + ' 分钟' : ''));
      }
      for (const [key, name] of [['brush_life_level_p_9_2','主刷'],['brush_life_level_p_10_2','边刷'],['filter_life_level_p_11_1','滤芯']]) {
        low(sensor(key), 'filter', '扫地机' + name);
      }
    }
    if (id.startsWith('humidifier.')) {
      const room = /^deerma_cn_\d+_jsq3$/.test(base) ? '客厅' :
        /^zhimi_cn_\d+_ca4$/.test(base) ? '主卧' : /^xiaomi_cn_\d+_4lite$/.test(base) ? '次卧' : '';
      if (!room) continue;
      if (room === '次卧') low(sensor('filter_life_level_p_4_1'), 'filter', '次卧加湿器滤芯');
      if (!usable(s)) continue;
      const fault = sensor('fault_p_2_2');
      const shortage = states.get('binary_sensor.' + base + '_water_shortage_fault_p_7_1');
      const water = sensor('water_level_p_2_7');
      const event = states.get('event.' + base + (room === '客厅' ? '_lack_of_water_e_7_1' : '_low_water_level_e_2_1'));
      const at = Date.parse(event?.state);
      const empty = recent(shortage, 24) && shortage.state === 'on' ||
        recent(fault, 24) && ['缺水','水量不足'].includes(fault.state) ||
        recent(water, 24) && number(water) === 0;
      const refilled = number(water) > 0 && reported(water) > at ||
        shortage?.state === 'off' && reported(shortage) > at ||
        ['正常','无故障'].includes(fault?.state) && reported(fault) > at ||
        s.state === 'on' && Date.parse(s.last_changed) > at;
      if (recent(water, 24) && water.attributes?.unit_of_measurement === '%' &&
          number(water) > 0 && number(water) <= 20 && !empty) {
        add('water',room + '加湿器','水量 '+number(water)+'%');
      }
      if (empty || (!refilled && at <= now && now - at < hour)) {
        add('water', room + '加湿器', empty ? '缺水' : '刚刚报告缺水');
      }
    }
    if (s.attributes?.device_class === 'battery' && s.attributes.unit_of_measurement === '%' &&
        /^sensor\..+_battery_level_p_/.test(id) && !id.includes('_p2029_')) {
      const name = (s.attributes.friendly_name || '').replace(/\s*(电量|电池)?\s*电池电量$/, '').trim();
      low(s, 'battery', name?.replace(/门窗传感器2\s+门窗传感器$/, '门窗传感器2') || '传感器');
    }
  }
  for (const [key, name] of [['chu_lu','初滤'],['kou_gan','口感滤芯'],['ro','RO 滤芯']]) {
    const prefix = 'jing_shui_ji_' + key + (key === 'ro' ? '' : '_');
    const life = states.get('sensor.' + prefix + 'sheng_yu_bai_fen_bi');
    const warning = states.get('binary_sensor.' + prefix + 'dao_qi_yu_jing_sheng_yu_10');
    if (recent(warning, 24) && warning.state === 'on' && !(number(life) <= 20 && recent(life, 720))) {
      add('filter', '净水机' + name, '即将到期');
    } else low(life, 'filter', '净水机' + name);
  }
  const order = { water: 0, robot: 1, battery: 2, filter: 3 };
  return rows.sort((a,b) => order[a.kind] - order[b.kind]);
}

export function mountAlerts(root) {
  const style = document.createElement('style');
  style.textContent = `
    #notices{position:fixed;top:23px;left:50%;transform:translateX(-50%);z-index:6;
      width:max-content;max-width:min(390px,calc(100vw - 460px));padding:0 13px;
      border:1px solid #a9d6d32e;border-radius:21px;background:#16272ded;backdrop-filter:blur(14px);
      box-shadow:0 5px 22px #08192025;pointer-events:auto;color:#e4f3f2;text-align:left;
      font:500 14px/1.4 "Microsoft YaHei",sans-serif;touch-action:manipulation}
    #notices[hidden]{display:none}
    #notices div{display:flex;align-items:center;gap:9px;min-height:40px;--tone:#f6c28c}
    #notices div+div{border-top:1px solid #b3dbd41a}
    #notices .water{--tone:#8fceff}#notices .robot{--tone:#8ae8cf}
    #notices svg{height:19px;width:19px;flex:none;color:var(--tone)}
    #notices span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:auto}
    #notices b{color:var(--tone);font-size:13px;font-weight:500;white-space:nowrap}
    #notices small{color:#adc5c7;font-size:12px;font-variant-numeric:tabular-nums}
    #notices[aria-expanded=true]{max-height:45dvh;overflow:auto;border-radius:15px;touch-action:pan-y}
    @media(max-width:940px),(max-height:600px){
      #notices{top:64px;max-width:calc(100vw - 24px);font-size:12px}
      #notices div{min-height:34px;gap:6px}
    }
  `;
  const box = document.createElement('button');
  box.id = 'notices';
  box.hidden = true;
  root.append(style, box);
  const paths = {
    robot: 'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0 M9 8h6m-9 6q6 7 12 0',
    water: 'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2 M9 15q0 2 2 3',
    battery: 'M2 6h17v12H2zM22 10v4M5 9v6',
    filter: 'M4 3h16v4l-6 7v5l-4 2v-7L4 7zM5 7h14',
  };
  let last, expanded = false, rows = [];
  function draw() {
    if (!rows.length) expanded = false;
    const key = JSON.stringify([rows, expanded]);
    if (last === key) return;
    last = key;
    box.hidden = !rows.length;
    box.setAttribute('aria-expanded', String(expanded));
    box.title = rows.length === 1 ? rows[0].label + ' · ' + rows[0].detail : expanded ? '收起提醒' : '查看全部提醒';
    box.replaceChildren();
    if (!rows.length) return;
    const summary = {kind:rows[0].kind,label:'提醒',detail:String(rows.length)};
    for (const item of expanded ? rows : [summary]) {
      const line = document.createElement('div');
      line.className = item.kind;
      line.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path/></svg><span></span><b></b>';
      line.querySelector('path').setAttribute('d', paths[item.kind]);
      line.querySelector('span').textContent = item.label;
      line.querySelector('b').textContent = item.detail;
      box.append(line);
    }
  }
  let timer;
  box.onclick = () => {
    expanded = !expanded;
    clearTimeout(timer);
    if (expanded) timer = setTimeout(()=>{ expanded=false;draw(); },15000);
    draw();
  };
  window.addEventListener('pointerdown', e => {
    if (expanded && !e.composedPath().includes(box)) { expanded = false; draw(); }
  }, true);
  return states => { rows = states ? collectAlerts(states) : []; draw(); };
}

// Only retain the last four digits for display. No estimates from individual appliances.
export function gridRows(states, now = Date.now()) {
  const accounts = new Map();
  for (const [id, s] of states) {
    const m = id.match(/^sensor\.(.+_osg_uc_.*_(\d{4}))_(previous_daily_usage|current_month_usage|account_balance|previous_settled_month_usage|previous_settled_month_charge|current_year_usage|current_year_charge|amount_due)$/);
    if (!m || !usable(s) || !/^-?\d+(\.\d+)?$/.test(s.state) || !(now - reported(s) <= 48 * hour)) continue;
    if (s.attributes?.unit_of_measurement !== (/(_charge|account_balance|amount_due)$/.test(m[3]) ? 'CNY' : 'kWh')) continue;
    if (!accounts.has(m[1])) accounts.set(m[1], { tail: m[2] });
    const row = accounts.get(m[1]);
    row.reported = Math.max(row.reported ?? 0, reported(s));
    row[m[3]] = Number(s.state).toFixed(2);
  }
  return [...accounts.values()].sort((a,b) => a.tail.localeCompare(b.tail));
}
