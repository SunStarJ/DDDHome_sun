import { setSky } from './daylight.js';
import { mountPrecipitation } from './sun-precipitation.js';
import { mountAlerts } from './sun-alerts.js';
import { cardChoices } from './sun-cards.js';
import { mountOverview } from './sun-overview.js';
import { state } from './state.js';
import { ha } from './devices-panel.js';
import { zoneReadings } from './zone-environment.js';
import * as scene from './scene.js';

// The outdoor group is a display area, not an extra physical room.
export function mountClimate() {
  if (document.getElementById('ddd-climate')) return;
  const host = document.createElement('div');
  host.id = 'ddd-climate';
  host.style.cssText =
    'position:fixed;top:84px;right:24px;z-index:65;width:max-content;max-width:calc(100vw - 16px);pointer-events:none';
  const root = host.attachShadow({ mode: 'open' });

  root.innerHTML = `<style>
*{box-sizing:border-box}aside{font:13px/1.4 "Microsoft YaHei",sans-serif;color:#edf6f7;width:258px;padding:13px 16px;background:radial-gradient(ellipse at 0% 15%,#27504c88,transparent 68%),#142127ee;box-shadow:0 8px 24px #0003;border:1px solid #68858461;border-radius:17px;backdrop-filter:blur(15px);user-select:none}
header,main,article{display:flex;align-items:center}header{gap:6px;color:#99e4cd;font-weight:bold}header span{margin-right:auto}button{background:transparent;padding:1px 5px;font-size:17px;color:#9fbcb8;cursor:pointer;border:0;pointer-events:auto;touch-action:none}#drag{cursor:grab}
main{gap:10px;margin:5px 0 8px}main b{font:500 36px/1.25 system-ui;letter-spacing:-1px}main div{display:grid;gap:2px}small{color:#acbfbe;font-size:12px}svg{width:54px;height:54px;overflow:visible}article{background:#82dfc014;color:#a3ebd2;border-radius:9px;padding:7px 9px;font-size:12px;gap:7px}footer{display:grid;grid-template-columns:1fr 1.18fr .9fr;gap:6px;margin-top:10px;padding-top:9px;border-top:1px solid #a5dfda25;font-variant-numeric:tabular-nums}
footer>div[hidden]{display:none}footer>div{display:grid;gap:3px;align-content:start}
footer>div:nth-child(2){justify-self:center}
footer>div:last-child{justify-self:end}
footer small{font:500 11px/16px "Microsoft YaHei",sans-serif;color:#acc4c6}
footer span{display:flex;align-items:baseline;gap:4px;white-space:nowrap}
footer b{font:600 16px/20px system-ui;font-variant-numeric:tabular-nums;color:#edf8f8}
footer em{font:400 11px/16px system-ui;color:#abc5c8}
footer b:empty:before{content:"—";color:#98aeb4}
footer b:empty+em{display:none}
@media(max-width:1199px){footer b{font-size:14px}footer em{font-size:10px}footer span{gap:3px}}
aside.fold{padding:6px 10px;width:auto}.fold :is(main,footer,article,#drag){display:none}
@media(max-width:740px),(max-height:610px){aside{width:210px;padding:8px 10px}main b{font-size:25px}svg{width:38px;height:38px}footer{font-size:11px}}
</style><aside><header><button id="drag" title="拖动天气卡，双击复位">⠿</button><span>室外</span><small id="source"></small><button id="fold" title="收起或展开">−</button></header>
<main><svg viewBox="0 0 64 64" fill="none" stroke="#9ee7d5" stroke-width="2.5" stroke-linecap="round"></svg><b></b><div><strong></strong><small></small></div></main>
<article></article>
<footer aria-label="室外环境">
  <div><small>风速</small><span><b id="wind"></b><em>km/h</em></span></div>
  <div><small>PM2.5</small><span><b id="pm25"></b><em>μg/m³</em></span></div>
  <div><small>能见度</small><span><b id="vis"></b><em>km</em></span></div>
</footer></aside>`;
  const pins = document.createElement('div');
  document.body.append(pins);
  const pinRoot = pins.attachShadow({ mode: 'open' });
  pinRoot.innerHTML = `<style>div{position:fixed;top:0;left:0;pointer-events:none;z-index:12;text-align:center;font:600 14px/1.35 system-ui;color:#fff;white-space:nowrap;padding:5px 10px;border-radius:12px;background:#0d1e24e8;border:1px solid #8bdec44a;box-shadow:0 3px 9px #0003}span{display:block;color:#c2d7d7;font:11px/1.4 "Microsoft YaHei",sans-serif}i{color:#8ee4c6;font:500 12px system-ui;margin-left:7px}@media(max-width:800px){div{font-size:11px;padding:3px 5px}i{font-size:10px;margin-left:3px}}</style>`;
  const heat = document.createElementNS('http://www.w3.org/2000/svg','svg');
  heat.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  pinRoot.prepend(heat);
  const layerButton = document.createElement('button');
  layerButton.id='room-layer';
  layerButton.style.cssText='width:100%;color:#a3dfd6;font-size:12px;margin-top:9px;border:1px solid #8ee4c644;border-radius:10px;padding:6px';
  root.querySelector('aside').append(layerButton);
  let layer = 0;
  const setLayer = n => {
    layer = n;
    heat.style.display = n ? '' : 'none';
    layerButton.textContent = ['房间着色 · 关','温度 · 蓝冷 / 橙暖','湿度 · 橙干 / 蓝湿'][n];
    layerButton.title = '切换房间温度、湿度着色';
  };
  setLayer(0);
  layerButton.onclick = () => {setLayer((layer+1)%3);render();};
  const zonesById = new Map();
  const mistStyle = document.createElement('style');
  mistStyle.textContent = `
    div.dry i{color:#ffc27d}
    div.wet i{color:#9fceff}
    div.mist::before,div.mist::after{content:'';position:absolute;bottom:95%;left:40%;width:20px;height:30px;
      background:radial-gradient(ellipse,#d5fbff77,transparent 70%);animation:vapour 2.8s ease-out infinite}
    div.mist::after{animation-delay:-1.4s;left:54%}
    @keyframes vapour{from{opacity:0;transform:translateY(8px) scale(.5)}30%{opacity:1}to{opacity:0;transform:translate(-6px,-32px) scale(1.7)}}
    @media(prefers-reduced-motion:reduce){div.mist::before,div.mist::after{display:none}}
  `;
  pinRoot.append(mistStyle);
  const nodes = new Map();
  const style = document.createElement('style');

  function syncDeck(outside, indoor) {
    const rules = [];
    const suppress = (selector) => rules.push('body.ddd-float ' + selector + '{display:none!important}');
    for (const zone of indoor) {
      const selector = '#room-deck section[data-room="' + CSS.escape(zone.name) + '"]';
      suppress(selector + ' h2 small');
      suppress(selector + ' .zone-readings :is([data-reading="temperature"],[data-reading="humidity"])');
      suppress(
        selector +
          ' .zone-readings:not(:has([data-reading]:not([data-reading="temperature"],[data-reading="humidity"])))',
      );
    }
    const hidden = [];
    for (const d of state.devices) {
      const metric = d.metricBindings;
      if (
        (outside &&
          d.zoneId === outside.id &&
          /_(forecast_minutely|wind_speed|warning|visibility)$/.test(d.entityId)) ||
        (d.modelId === 'climate-sensor-white' &&
          metric &&
          indoor.some(
            (z) =>
              z.environment.temperature === metric.temperature && z.environment.humidity === metric.humidity,
          ))
      ) {
        const id = CSS.escape(d.id);
        hidden.push('[data-device="' + id + '"]');
        suppress(':is(.device-label,.device-label-leader)[data-id="' + id + '"]');
        suppress('.label-guide[data-label-id="' + id + '"]');
      }
    }
    if (hidden.length) {
      const sel = ':is(' + hidden.join(',') + ')';
      suppress('#room-deck ' + sel);
      suppress('#room-deck section:has(' + sel + '):not(:has(.room-tile:not(' + sel + ')))');
    }
    if (outside) suppress('#room-deck section[data-room="' + CSS.escape(outside.name) + '"] .zone-readings');
    const css = rules.join('\n');
    if (style.textContent !== css) style.textContent = css;
  }

  document.head.append(style);
  document.body.append(host);
  const drag = root.querySelector('#drag'),
    fold = root.querySelector('#fold'),
    aside = root.querySelector('aside');
  let pos = null,
    down,
    last = '',
    collapsed = innerWidth < 740 && !document.body.classList.contains('sun-phone');
  const key = 'ddd-sun-weather-v1';
  try {
    ({ pos, collapsed } = JSON.parse(localStorage.getItem(key)) || {
      pos: null,
      collapsed: innerWidth < 740 && !document.body.classList.contains('sun-phone'),
    });
  } catch {}
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ pos, collapsed }));
    } catch {}
  }
  function place() {
    aside.classList.toggle('fold', collapsed);
    fold.textContent = collapsed ? '＋' : '−';
    host.style.left = pos ? Math.max(8, Math.min(pos.x, innerWidth - host.offsetWidth - 8)) + 'px' : 'auto';
    host.style.right = pos ? 'auto' : innerWidth < 740 ? '8px' : '24px';
    host.style.top = Math.max(8, Math.min(pos?.y ?? 84, innerHeight - host.offsetHeight - 8)) + 'px';
  }
  fold.onclick = () => {
    collapsed = !collapsed;
    render();
    save();
  };
  drag.onpointerdown = (e) => {
    e.stopPropagation();
    drag.setPointerCapture(e.pointerId);
    down = [e.clientX - host.offsetLeft, e.clientY - host.offsetTop];
  };
  drag.onpointermove = (e) => {
    if (down) {
      pos = { x: e.clientX - down[0], y: e.clientY - down[1] };
      place();
    }
  };
  drag.onlostpointercapture = () => {
    down = null;
    save();
  };
  drag.ondblclick = () => {
    pos = null;
    place();
    save();
  };
  window.addEventListener('resize', place);
  const $ = (s) => root.querySelector(s);
  const symbols = {
    sunny: '晴',
    'clear-night': '晴夜',
    cloudy: '阴',
    partlycloudy: '多云',
    rainy: '雨',
    pouring: '大雨',
    fog: '雾',
    snowy: '雪',
    windy: '有风',
    lightning: '雷电',
    'lightning-rainy': '雷雨',
    hail: '冰雹',
    'snowy-rainy': '雨夹雪',
    'windy-variant': '多风',
  };
  const alerts = mountAlerts(root);
  const precipitation = mountPrecipitation(root);
  const time = new Intl.DateTimeFormat('zh-CN', { timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23' });
  function render() {
    const zones = state.zones || [],
      outside = zones.find((z) => /室外|户外/.test(z.name) && z.environment?.temperature);
    const indoor = zones.filter((z) => z !== outside && z.environment?.temperature && z.environment.humidity);
    const prefix = outside?.environment.temperature.replace(/^sensor\./, '').replace(/_temperature$/, '');
    const match = (key) =>
      state.devices.find((d) => d.zoneId === outside?.id && d.entityId?.endsWith('_' + key))?.entityId;
    const active =
      (!!outside || indoor.length > 0) &&
      !state.editMode &&
      !state.showAllFloors &&
      !document.body.classList.contains('app-loading');
    host.hidden = !active || !outside;
    alerts(active && ha.ready && ha.status === 'connected' ? ha.states : null);
    pins.hidden = !active || state.currentMode !== 'env';
    layerButton.hidden = pins.hidden || collapsed;
    document.body.classList.toggle('ddd-float', active);
    if (!active) {
      setSky(null);
      precipitation(null);
      prev = '';
      return;
    }
    const fresh = (id, minutes = 120) => {
      const s = ha.ready && ha.status === 'connected' && ha.getState(id);
      const age = Date.now() - Date.parse(s?.last_reported || s?.last_updated);
      return s && !['unknown','unavailable'].includes(s.state) && age >= -300000 && age <= minutes*60000 ? s : null;
    };
    syncDeck(outside, indoor);
    const preferred=cardChoices.weather
    const sources = [
      ...(preferred && !['weather.shi_jia_zhuang_shi_qu_tian_qi','weather.forecast_wo_de_jia'].includes(preferred) ? [[ha.getState(preferred)?.attributes?.friendly_name||'自选天气',fresh(preferred)]] : []),
      ['Open-Meteo',fresh('weather.shi_jia_zhuang_shi_qu_tian_qi')],
      ['Met.no',fresh('weather.forecast_wo_de_jia')],
    ].filter(([,s])=>s && Number.isFinite(s.attributes.temperature) && s.attributes.temperature_unit === '°C');
    if(preferred) sources.sort((a,b)=>Number(b[1].entity_id===preferred)-Number(a[1].entity_id===preferred))
    const [provider,current] = sources[0] || [];
    const field = (k,unit) => sources.find(([,s])=>Number.isFinite(s.attributes[k]) &&
      (!unit || s.attributes[k+'_unit']===unit))?.[1]?.attributes[k];
    const temp = current?.attributes.temperature, weather = current?.state;
    const rh = field('humidity'), wind = field('wind_speed','km/h'), visibility = field('visibility','km');
    const local = k => fresh(outside?.environment[k] || match(k) || 'sensor.'+prefix+'_'+k, 45);
    const pm = fresh('weather.'+prefix,45) ? local('pm25')?.state : null;
    const warn = fresh(match('warning') || 'binary_sensor.'+prefix+'_warning')?.state;
    const stamp = current && Date.parse(current.last_reported || current.last_updated);
    $('#source').textContent = collapsed ? '' : current ? provider+' · '+time.format(stamp) : '数据待更新';
    $('#source').title = '北京时间 · HA 上报时间';
    setSky(weather);
    precipitation(outside && state.viewMode !== 'plan' ? weather : null, wind);
    for (const [id, value] of [['#wind', wind], ['#pm25', pm], ['#vis', visibility]]) {
      const n = Number(value);
      $(id).textContent = value != null && String(value).trim() && Number.isFinite(n) && n >= 0
        ? String(Math.round(n * 10) / 10) : '';
    }
    let visible = 0;
    for (const cell of root.querySelectorAll('aside footer>div')) {
      cell.hidden = !cell.querySelector('b').textContent;
      if (!cell.hidden) visible++;
    }
    $('aside footer').style.gridTemplateColumns = visible ? 'repeat('+visible+',1fr)' : '';
    $('aside footer').hidden = !visible;
    $('aside footer').style.display = visible && !collapsed ? '' : 'none';
    const t = temp == null ? '—' : Math.round(Number(temp) * 10) / 10 + '°';
    $('header span').textContent = (outside?.name || '室外') + (collapsed ? '  ' + t : '');
    $('main b').textContent = t;
    $('main strong').textContent = symbols[weather] || (temp == null ? '离线' : '室外实况');
    $('main small').textContent = '湿度 ' + (rh == null ? '—' : Number(rh) + '%' + (current?.attributes.humidity == null ? ' · Met.no' : ''));
    $('article').textContent =
      warn === 'on' ? '⚠ 气象预警已发布' : local('forecast_minutely')?.state || '短时预报暂无数据';
    $('article').style.color = warn === 'on' ? '#ffbd82' : '';
    if (last !== weather || !$('main svg').childNodes.length) {
      last = weather;
      const sun =
        '<g stroke="#ffda8b"><circle cx="25" cy="24" r="12" fill="#f9c36033"/><path d="M25 3v5m0 32v5M4 24h5m32 0h5M10 9l4 4m22 22 4 4M10 39l4-4M36 13l4-4"/></g>';
      const cloud = '<path fill="#27464c" d="M18 49a10 10 0 0 1 0-20 16 16 0 0 1 31 3 9 9 0 0 1 0 17Z"/>';
      $('main svg').innerHTML =
        weather === 'clear-night'
          ? '<path fill="#87aabd44" d="M42 10A22 22 0 1 0 55 46 23 23 0 0 1 42 10Z"/>'
          : weather === 'sunny'
            ? '<g transform="translate(6 7)">' + sun + '</g>'
            : !weather
              ? '<path d="M6 25h28a8 8 0 1 0-8-8M6 34h44a7 7 0 1 0-7-7M12 43h24a7 7 0 1 1-7 7"/>'
              : (weather === 'partlycloudy' ? sun : '') +
                cloud +
                (/snow/.test(weather) ? '<path d="M20 55v6m-3-3h6m10-3v6m-3-3h6m10-3v6m-3-3h6"/>' : '') +
                (/rain|pour/.test(weather) ? '<path d="M20 54l-3 6m16-6-3 6m16-6-3 6"/>' : '');
    }
    for (const [id, el] of nodes)
      if (!indoor.some((z) => z.id === id)) {
        el.remove();
        zonesById.get(id)?.remove();
        zonesById.delete(id);
        nodes.delete(id);
        prev = '';
      }
    for (const z of indoor) {
      let el = nodes.get(z.id);
      if (!el) {
        el = document.createElement('div');
        el.innerHTML = '<span></span><b></b><i></i>';
        pinRoot.append(el);
        nodes.set(z.id, el);
        const patch = document.createElementNS(heat.namespaceURI,'polygon');
        heat.append(patch);
        zonesById.set(z.id,patch);
        prev = '';
      }
      const entries = zoneReadings(z, ha),
        get = (k) => entries.find((e) => e.key === k)?.text || '—';
      el.querySelector('span').textContent = z.name;
      el.querySelector('b').textContent = get('temperature');
      el.querySelector('i').textContent = get('humidity') === get('temperature') ? '' : get('humidity');
      const humidity = parseFloat(el.querySelector('i').textContent);
      const dry = humidity < 35, wet = humidity > 65;
      el.classList.toggle('dry',dry);
      el.classList.toggle('wet',wet);
      const unit = { '客厅': 'jsq3','主卧':'ca4','次卧':'4lite' }[z.name];
      const mist = unit && ha.ready && ha.status==='connected' && [...ha.states.values()].some(s=>
        s.entity_id.startsWith('humidifier.') && s.entity_id.endsWith('_'+unit) && s.state==='on' &&
        (!s.attributes.action || s.attributes.action==='humidifying'));
      el.classList.toggle('mist',!!mist);
      el.querySelector('span').textContent=z.name+(dry?' · 偏干':wet?' · 偏湿':'')+(mist?' · 加湿':'');
      el.patch=zonesById.get(z.id);
      const temperature = parseFloat(get('temperature'));
      const color = layer===1 ? (!Number.isFinite(temperature)?'none':temperature<20?'#69b9ff33':temperature>26?'#ffac6038':'#72ebbe26')
        : (!Number.isFinite(humidity)?'none':dry?'#ffa94e29':wet?'#6aadff30':'#64dbb723');
      el.patch.setAttribute('fill',color);
      if (el.points!==z.points) prev='';
      el.points=z.points;
      if (el.center?.[0] !== z.x || el.center?.[2] !== z.z) prev = '';
      el.center = [z.x, 0.55, z.z];
    }
    place();
  }
  let vec = scene.camera.position.clone(),
    prev = '';
  function project() {
    if (!host.isConnected) return;
    requestAnimationFrame(project);
    // Follow mode changes before paint, independently of the HA refresh interval.
    const hide = !document.body.classList.contains('ddd-float') ||
      state.currentMode !== 'env' || state.editMode || state.showAllFloors;
    if (pins.hidden !== hide) pins.hidden = hide;
    if (layerButton.hidden !== (hide || collapsed)) layerButton.hidden = hide || collapsed;
    if (pins.hidden || document.hidden || !nodes.size) return;
    const box = scene.canvas.getBoundingClientRect(),
      key = [
        ...scene.camera.matrixWorldInverse.elements,
        ...scene.camera.projectionMatrix.elements,
        box.x,
        box.y,
        box.width,
        box.height,
        nodes.size,
        state.currentMode,
      ].join(',');
    if (prev === key) return;
    prev = key;
    const occupied = [];
    for (const el of nodes.values()) {
      const path = (el.points || []).map(p=>{
        vec.set(p.x,.01,p.z).project(scene.camera);
        return (box.x+(vec.x+1)*box.width/2)+','+(box.y+(1-vec.y)*box.height/2);
      });
      el.patch.setAttribute('points',path.join(' '));
      vec.set(...el.center).project(scene.camera);
      el.hidden = Math.abs(vec.z) > 1 || Math.abs(vec.x) > 0.95 || Math.abs(vec.y) > 0.93;
      el.patch.style.display = el.hidden ? 'none' : '';
      if (el.hidden) continue;
      const x = Math.round(box.x+(vec.x+1)*box.width/2);
      const y = Math.round(box.y+(1-vec.y)*box.height/2);
      const dy = [0,-50,50].find(offset=>!occupied.some(q=>Math.abs(q.x-x)<124 && Math.abs(q.y-y-offset)<48));
      if (dy===undefined) { el.hidden=true; continue; }
      occupied.push({x,y:y+dy});
      el.style.transform = 'translate('+x+'px,'+(y+dy)+'px) translate(-50%,-50%)';
    }
  }
  mountOverview(root, place);
  render();
  project();
  setInterval(render, 1200);
}
