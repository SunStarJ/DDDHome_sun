const stamp = s => Date.parse(s?.last_changed);
const clock = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const duration = n => Math.floor(n/60)+':'+String(n%60).padStart(2,'0');

// Only the main relay paired with the Mac meter can be powered on.
export function macOutlet(ha, watts) {
  const meter = /^sensor\.([a-z0-9_]+)_electric_power_p_\d+_\d+$/.exec(watts?.entity_id);
  if (!meter || watts.attributes?.unit_of_measurement !== 'W') return;
  return ha.getState('switch.' + meter[1] + '_on_p_2_1');
}

export function canPowerMac(ha, relay) {
  return ha.ready && ha.status === 'connected' && relay?.state === 'off' &&
    /^mac(?:\s|$)/i.test(relay.attributes?.friendly_name || '');
}

export async function powerMac(ha, watts) {
  const relay = macOutlet(ha, watts);
  if (!canPowerMac(ha, relay)) return;
  await ha.callService('switch', 'turn_on', {}, { entity_id: relay.entity_id });
}

export function macCountdown(states, watts, relay, now) {
  const rule = [...states.values()].find(s=>s.entity_id.startsWith('automation.') &&
    (s.attributes.id==='mac_outlet_zero_watts_10min' || s.attributes.friendly_name==='Mac 插座 · 连续 10 分钟零功率自动断电'));
  if (rule?.state!=='on' || relay?.state!=='on' || !/^0+(\.0+)?$/.test(watts?.state) ||
      watts.attributes.unit_of_measurement!=='W') return '';
  const start = Math.max(stamp(watts),stamp(relay));
  const left = Math.ceil((start+600000-now)/1000);
  return left>0 && left<=600 && stamp(rule)<=start ? '预计断电 '+duration(left) : '';
}

export function activities(states,now) {
  const rows = [];
  const dreame = states.get('vacuum.dreamebot_l10_pro');
  const robot = [dreame,...[...states.values()].filter(s=>/^vacuum\.dreame_cn_\d+_p2029$/.test(s.entity_id))]
    .find(s=>['cleaning','returning','paused'].includes(s?.state) && now-stamp(s)<21600000);
  if (robot) {
    const text = [{cleaning:'清扫中',returning:'回充中',paused:'暂停'}[robot.state]];
    const attrs = robot.attributes;
    if (robot===dreame && Number(attrs.cleaned_area)>0) text.push(Number(attrs.cleaned_area)+' m²');
    if (robot===dreame && Number(attrs.cleaning_time)>0) text.push(Number(attrs.cleaning_time)+' 分钟');
    rows.push({kind:'robot',title:'追觅 L10 Pro',text:text.join(' · ')});
  }
  for (const s of states.values()) {
    if (!/^media_player\.(xiao_ai_yin_xiang_7484|xiaomi_cn_\d+_lx06)$/.test(s.entity_id) || s.state!=='playing') continue;
    const a=s.attributes, title=a.media_title || '正在播放';
    const text=[a.media_artist,a.friendly_name].filter(Boolean).join(' · ');
    const elapsed = Math.max(0,(now-Date.parse(a.media_position_updated_at))/1000 || 0);
    const progress = Number.isFinite(a.media_position) && a.media_duration>0 ?
      Math.min(100,Math.max(0,100*(a.media_position+elapsed)/a.media_duration)) : null;
    rows.push({kind:'music',title,text,progress});
    break;
  }
  return rows;
}

export function activityPanel(root, anchor) {
  const style = document.createElement('style');
  style.textContent = `
    #rail #activity{display:grid;gap:6px;color:#edfafa;font:12px system-ui}
    #rail #activity:empty,#rail .body[hidden]+#activity{display:none}
    #rail #activity>div{display:grid;grid-template-columns:30px minmax(0,1fr);align-items:center;column-gap:9px;
      padding-top:8px;margin-top:6px;border-top:1px solid var(--edge);overflow:hidden}
    #rail #activity i{grid-row:1/3;display:grid;place-items:center;border-radius:50%;background:#80f5cb21;
      width:30px;height:30px;color:#9beed1;font:19px system-ui}
    #rail #activity b,#rail #activity small{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
    #rail #activity small{color:#afc8ce}#rail #activity progress{grid-column:2;width:100%;height:4px;accent-color:#8ce3c3}
  `;
  const box=document.createElement('div');
  box.id='activity';
  root.append(style);
  anchor.after(box);
  let prev;
  return (states,now)=>{
    const rows=states ? activities(states,now) : [];
    const key=JSON.stringify(rows);
    if (key===prev) return;
    prev=key;
    box.replaceChildren();
    for (const item of rows) {
      const el=document.createElement('div');
      el.innerHTML='<i></i><b></b><small></small>';
      el.children[0].textContent=item.kind==='music'?'♫':'◉';
      el.children[1].textContent=item.title;
      el.children[2].textContent=item.text;
      if (item.progress!=null) {
        const bar=document.createElement('progress');
        bar.max=100;bar.value=item.progress;el.append(bar);
      }
      box.append(el);
    }
  };
}

export function nextSolar(sun,now) {
  const a=sun?.attributes;
  if (!a) return '';
  const events=[['日出',Date.parse(a.next_rising)],['日落',Date.parse(a.next_setting)]]
    .filter(([,t])=>t>now).sort((a,b)=>a[1]-b[1]);
  return events.length ? events[0][0]+' '+clock.format(events[0][1]) : '';
}
