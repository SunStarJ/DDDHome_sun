import { mountCards, cardChoices, studio } from './sun-cards.js'
import { mountFestival } from './sun-festival.js';
import { monitor, timings } from './sun-performance.js';
import { state } from './state.js';
import { canvas, renderer } from './scene.js';
import { activityPanel, macCountdown, macOutlet, canPowerMac, powerMac, nextSolar } from './sun-activity.js';
import { gridRows } from './sun-alerts.js';
import { toast } from './utils.js';
import { ha } from './devices-panel.js';

const paths = {
  users:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M8.5 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8 M16 4q6 3 0 7 M17 14q5 1 5 7',
  monitor: 'M3 4h18v13H3z M12 17v4M8 21h8',
  rack: 'M3 3h18v7H3zM3 14h18v7H3zM6 6.5h1M6 17.5h1M11 6.5h7M11 17.5h7',
  wifi: 'M2 8q10-9 20 0M5 12q7-6 14 0M8.5 16q3.5-3 7 0M12 20h.1',
  person: 'M12 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8M4 21a8 7 0 0 1 16 0',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M12 7a5 5 0 1 1 0 10 5 5 0 1 1 0-10',
  moon: 'M19 16A10 10 0 0 1 8 4a9 9 0 1 0 11 12Z',
  powerOn: 'M12 2v10 M6.5 5.5a9 9 0 1 0 11 0',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
};
const icon = (k) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
const face = `<svg id="dial" viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="#10252d" stroke="#83b9b74d"/>${Array.from({ length: 60 }, (_, i) => `<path d="M50 6v${i % 5 ? 2 : 6}" transform="rotate(${i * 6} 50 50)" stroke="${i % 5 ? '#547176' : '#a0decb'}" stroke-width="${i % 5 ? 1 : 2}"/>`).join('')}<g stroke-linecap="round"><path id="hh" d="M50 52V27" stroke="#e8f7f5" stroke-width="4"/><path id="mm" d="M50 55V16" stroke="#93e4c9" stroke-width="3"/><path id="ss" d="M50 59V13" stroke="#ffc074" stroke-width="1.4"/></g><circle cx="50" cy="50" r="3" fill="#fbb575"/></svg>`;
const computer = `<svg class="computer" viewBox="0 0 64 50"><defs><linearGradient id="alu" x2=".9" y2="1"><stop stop-color="#e0ecf5"/><stop offset="1" stop-color="#819da9"/></linearGradient></defs><rect x="3" y="12" width="58" height="34" rx="9" fill="#516b78"/><path d="M3 30 9 10Q10 5 16 5H48Q54 5 55 10L61 30Q61 37 53 37H11Q3 37 3 30Z" fill="url(#alu)"/><circle cx="32" cy="21" r="5" fill="#627e89"/><path d="M12 41h5m3 0h5" stroke="#0e252c" stroke-width="2"/><circle cx="52" cy="41" r="1.3" fill="#b9e0e6"/></svg>`;

const key = 'ddd-sun-overview-1';
const cn = { timeZone: 'Asia/Shanghai' };
const time = new Intl.DateTimeFormat('zh-CN', {
  ...cn,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const date = new Intl.DateTimeFormat('zh-CN', { ...cn, month: 'long', day: 'numeric', weekday: 'short' });
const valid = (s) => s && !['unavailable', 'unknown', ''].includes(s.state);
const value = (s) => (valid(s) ? s.state : null);
const age = (s, now) => now - Date.parse(s?.last_reported || s?.last_updated);
const fresh = (s, now) => valid(s) && age(s, now) < 30 * 60000;
const esc = (v) =>
  String(v ?? '—')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

// Supply, load and user activity are different signals. No service calls.
export function macStatus({ relay, watts, active, heartbeat, tracker }, now) {
  const power = fresh(watts, now) ? Number(watts.state) : null;
  const recent = [heartbeat, active].some((s) => fresh(s, now));
  if (value(relay) === 'off') return power > 0 ? '信号冲突' : '插座断电';
  if (recent && value(active) === 'on' && fresh(active, now)) return '使用中';
  if (fresh(tracker, now) && value(tracker) === 'home') return '网络在线';
  if (recent) return value(active)==='off' ? '待机' : '近期上报';
  if (power > 0) return '插座有负载';
  if (value(relay) === 'on') return '插座供电';
  return '状态未知';
}
export function mountOverview(root, place) {
  const css = document.createElement('style');
  css.textContent = `
 :host{--mint:#97e6ce;--dim:#a7bcbe;--edge:#88b6ad32;--glass:#142229ed}
 #rail{width:282px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 155px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#557572 transparent;pointer-events:auto;border-radius:17px;display:grid;gap:9px;font:13px/1.4 "Microsoft YaHei",sans-serif;color:#eef6f6;font-variant-numeric:tabular-nums}
 #rail aside{width:100%;box-shadow:none;padding:10px 14px}
 #rail main{margin:0 0 4px}#rail main b{font-size:30px}#rail svg{width:46px;height:46px}
 #rail footer{margin-top:5px}
 #summary{display:grid;gap:8px}
 #clock,.panel{border-radius:16px;background:var(--glass);border:1px solid var(--edge);padding:11px 14px;backdrop-filter:blur(14px)}
 #clock,.row,.who,.tools,.pair{display:flex;align-items:center;justify-content:space-between;gap:6px}
 #clock{background:linear-gradient(110deg,#1e3839f5,#142229f5);padding-block:9px}
 time{font:500 27px/1.15 system-ui;letter-spacing:.4px;font-variant-numeric:tabular-nums;color:#f1fffa}
 #calendar,#summary small{font-size:11px;color:var(--dim)}
 #summary button{font-size:12px;color:var(--mint);padding:4px 6px;border:1px solid var(--edge);border-radius:8px}
 #summary button:hover{background:#8ee5c31c}
 #summary.join{gap:0;border-radius:16px;background:var(--glass);border:1px solid var(--edge);overflow:hidden}
 .join .panel,.join #clock{border:0;border-radius:0}
 .join .panel{background:transparent;border-top:1px solid var(--edge)}
 .panel h3{margin:0;color:var(--mint);font-size:13px;font-weight:600;letter-spacing:.5px}
 #summary .panel button{border:none;font-size:16px;padding:0 4px;line-height:18px}
 .body{margin-top:9px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:6px}
 .who{justify-content:flex-start;background:#8dc1bc0e;border-radius:11px;padding:7px;min-width:0}
 .who b,.who small{display:block;max-width:74px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .avatar{display:grid;place-items:center;background:#324954;color:#bed9e9;border:1px solid #addbd92b;border-radius:50%;width:31px;height:31px;font-size:14px}
 #summary .ok{color:#86e7bd}#summary .away{color:#f6c28c}
 .sub{margin-top:6px;font-size:11px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px}
 .metrics b{display:block;font:600 15px/1.6 system-ui}
 .meter{height:4px;background:#ffffff16;border-radius:4px;overflow:hidden}.meter i{display:block;height:100%;background:var(--mint);border-radius:4px}
 .net{border-top:1px solid var(--edge);padding-top:7px}
 #rail.compact .panel{display:none}#rail.compact #merge{display:none}
 @media(max-width:740px),(max-height:600px){#rail{width:235px;max-height:calc(100dvh - 115px)}time{font-size:21px}#clock,.panel{padding:8px}#summary button{padding:4px}#rail.compact{width:251px}}
 #rail{width:min(316px,calc(100vw - 16px));gap:9px;max-height:calc(100dvh - 106px);scrollbar-width:none;align-content:start}
 #rail>*{min-width:0;flex-shrink:0}#rail #summary{overflow:visible}
 #rail #clock{position:relative;background:radial-gradient(ellipse at 90% 20%,#37757166,transparent 65%),linear-gradient(120deg,#142832,#193c43);overflow:hidden;padding:15px 18px;box-shadow:inset 0 1px #d0fff60c;min-height:135px}
 #clock:before{content:"";position:absolute;inset:0;opacity:.13;background:repeating-radial-gradient(ellipse at 98% 160%,transparent 0 11px,#82dcd3 12px,transparent 13px);mask-image:linear-gradient(25deg,transparent 24%,#000 100%);pointer-events:none}
 #clock.night{background:radial-gradient(ellipse at 85% 40%,#475c8666,transparent 65%),linear-gradient(120deg,#111c2a,#22334e)}
 #clock .zone{display:flex;align-items:center;gap:6px;color:#aae6d6;font-size:12px;letter-spacing:1px}#clock .zone em{color:#8faeb6;font:11px system-ui;letter-spacing:.5px}
 #clock time{font:500 49px/1.25 system-ui;letter-spacing:-2px;font-variant-numeric:tabular-nums}#clock #sec{color:#8fe0cf;font:500 19px system-ui;margin-left:6px;font-variant-numeric:tabular-nums}
 #clock #calendar{color:#cadfdf;font-size:13px;letter-spacing:1px}
 #rail #dial{width:96px;height:96px;filter:drop-shadow(0 4px 8px #001b2255);flex-shrink:0}
 #rail .tools{display:flex;gap:5px;margin-left:auto}
 #rail .tools button{border:1px solid var(--edge);border-radius:8px;font-size:11px;font-weight:400;padding:3px 6px;color:#a9d6cd}
 #rail aside header{gap:3px}#rail aside header>span{letter-spacing:0}
 #rail .fold{width:100%;padding:6px 10px}#rail .fold #drag{display:block}
 #rail .fold main,#rail .fold footer,#rail .fold article,#rail.compact #summary{display:none}
 #rail .panel{padding:11px 15px}#rail .panel h3{display:flex;align-items:center;gap:7px;letter-spacing:1px;color:#b5e9dc}
 #rail svg.icon{width:16px;height:16px;vertical-align:middle;flex-shrink:0}
 .pair{gap:9px}.who{border:1px solid #a5e8d11c;border-radius:13px;background:linear-gradient(130deg,#31554d66,#25353966);padding:8px 9px;gap:9px}
 .who:nth-child(even){background:linear-gradient(130deg,#3a526e66,#25353966)}
 .who .avatar{width:35px;height:35px;border-radius:50%;position:relative;display:grid;place-items:center;border:1px solid #ffffff29;color:#b0eddc;background:#43766366;flex:none}
 .who:nth-child(even) .avatar{color:#b6d5fb;background:#47678566}
 .who .avatar:after{content:"";position:absolute;bottom:-1px;right:-1px;border-radius:50%;width:9px;height:9px;background:var(--dot);border:2px solid #1b2d32}
 #rail .avatar .icon{width:24px;height:24px}#rail .who small{margin-top:2px}#rail .who b{font-size:14px}
 #rail .mac{display:grid;grid-template-columns:51px 1fr auto;gap:10px;align-items:center}
 #rail .computer{width:51px;height:42px}#rail .mac b{font:600 15px system-ui}#rail .mac small{display:block;margin-top:2px}
 #rail .mac-name{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
 #summary .mac button.mac-on{display:grid;place-items:center;width:34px;height:34px;padding:0;border-radius:50%;background:#83efbf1c;color:#94f3c3;border:1px solid #94f3c365}
 #summary .mac button.mac-on:disabled{opacity:.5;cursor:wait}
 #rail .power{font:600 17px system-ui;color:#f2cb92;white-space:nowrap}
 #rail .sub{padding-left:2px;display:flex;align-items:center;gap:5px;font-size:11px}
 #rail .metrics{text-align:center;gap:7px;margin-bottom:6px}
 .ring{margin:auto;position:relative;width:69px;height:69px;display:grid;place-content:center;border-radius:50%;background:radial-gradient(circle,#192930 58%,transparent 60%),conic-gradient(var(--color) var(--amount),#ffffff13 0)}
 #rail .ring b{font:600 13px/1.3 system-ui;letter-spacing:-.3px;font-variant-numeric:tabular-nums}
 #rail .net{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:2px}
 #rail .net div{display:flex;align-items:center;gap:7px;line-height:1.3}#rail .net small{display:block}#rail .net .icon{color:#91dfc7;width:21px;height:21px}
 #rail .net span{font-size:12px}
 @media(max-width:740px),(max-height:630px){#rail{width:275px;max-height:calc(100dvh - 100px)}#rail #clock{min-height:96px;padding:10px 13px}#clock time{font-size:38px}#rail #dial{width:75px;height:75px}#rail .panel{padding:9px 11px}.who{padding:6px;gap:5px}.ring{width:62px;height:62px}#rail.compact #clock{min-height:0;padding:6px 11px}#rail.compact #clock time{font-size:28px}#rail.compact #calendar,#rail.compact .zone em{display:none}#rail.compact #dial{width:44px;height:44px}}
  @media(min-width:741px) and (min-height:601px){
   #rail #clock{min-height:154px;padding:13px 16px;isolation:isolate;position:sticky;top:0;z-index:2;background-color:#142832}
   #clock>div{width:100%;z-index:1;white-space:nowrap}
   #clock time{display:block;font:700 clamp(90px,6.2vw,101px)/1.03 "Segoe UI",system-ui,sans-serif;letter-spacing:-.047em;font-variant-numeric:tabular-nums;color:#f7fffd;text-shadow:0 2px 7px #10252e88}
   #clock #sec{position:absolute;right:16px;bottom:13px;font-size:16px;color:#a8dacf}
   #clock #sec:after{content:' 秒';font-size:11px}
   #clock #calendar{font-size:clamp(11px,.9vw,13px);letter-spacing:0}
   #rail #dial{position:absolute;right:12px;top:10px;width:46px;height:46px;opacity:.94}
   #rail #clock .zone{font-size:13px;font-weight:600}
 }
 @media(min-width:741px) and (max-height:825px){
   #rail{max-height:calc(100dvh - 102px);gap:6px}
   #rail aside{padding-block:6px}#rail .panel{padding-block:7px}
   #rail .body{margin-top:5px}#rail .who{padding-block:4px}
   #rail .ring{width:60px;height:60px}
   #rail .net{padding-top:4px}#rail .metrics{margin-bottom:3px}
 }
`;
  root.append(css);
  css.textContent += `
    #rail .grid-power{margin-top:10px;border-top:1px solid var(--edge);padding-top:7px;font-size:11px}
    #rail .grid-power summary{list-style:none;cursor:pointer;color:#a5e5d6;font-weight:600;line-height:24px}
    #rail .grid-power summary::before{content:"账单明细 ﹀";float:right;font-size:10px;color:#a6bfbe}
    #rail .grid-power[open] summary::before{content:"收起 ︿"}
    #rail .grid-power .daily+ .daily{margin-top:3px}
    #rail .grid-power .bill{border-top:1px solid var(--edge);margin-top:5px}
    #rail .grid-power .bill>div{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;text-align:right;padding:4px 0}
    #rail .grid-power .bill span:first-child{color:#abc5c5;text-align:left}
    #rail .grid-power .daily{font-weight:400;color:#eef6f6;line-height:1.4;display:grid;grid-template-columns:auto 1fr 1fr 1fr;gap:4px;align-items:center;text-align:right;padding:2px 0}
    #rail .grid-power b{font:500 12px system-ui;color:#f4cf98;display:flex;align-items:center;gap:2px}
    #rail .grid-power small{display:block;font-size:10px}
    #rail .grid-power span{min-width:0;overflow-wrap:anywhere}
  `;
  const rail = document.createElement('div');
  rail.id = 'rail';
  const summary = document.createElement('div');
  summary.id = 'summary';
  rail.append(root.querySelector('aside'), summary);
  root.append(rail);
  let prefs = { join: true, compact: innerWidth < 740 || document.body.classList.contains('sun-phone'), closed: {} };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(key) || '{}'));
  } catch {}
  if(studio) prefs={join:true,compact:false,closed:{}}
  const titles = ['家庭成员', '设备状态', '家庭基础设施'];

  const clock = document.createElement('div');
  clock.id = 'clock';
  clock.innerHTML =
    '<div><div class="zone"><span id="period"></span>北京时间 <em>UTC+8</em></div><time></time><span id="sec"></span><div id="calendar"></div></div>' +
    face;
  rail.prepend(clock);
  const updateFestival = mountFestival(clock);
  const tools = document.createElement('div');
  tools.className = 'tools';
  tools.innerHTML = '<button id="merge"></button><button id="min" title="收起或展开概览"></button>';
  root.querySelector('header').insertBefore(tools, root.querySelector('#fold'));
  summary.innerHTML = titles
    .map(
      (title, i) =>
        `<section class="panel"><div class="row"><h3>${icon(['users', 'monitor', 'rack'][i])}${title}</h3><button aria-label="展开或收起${title}" data-index="${i}"></button></div><div class="body"></div></section>`,
    )
    .join('');
  const $ = (sel) => root.querySelector(sel);
  const phone = document.body.classList.contains('sun-phone');
  const chip = document.createElement('button');
  if (phone) {
    prefs.compact = true;
    chip.id = 'sun-quick';
    chip.title = '展开天气与家庭概览';
    chip.innerHTML = '<b></b><span></span>⌄';
    chip.onclick = () => $('#min').click();
    root.append(chip);
    css.textContent += `
      #sun-quick { display:none; }
      #rail.compact { display:none }
      #rail.compact + #sun-quick {
        position:fixed; display:flex; align-items:center; justify-content:center; gap:10px;
        top:var(--preview-top,8px); left:calc(50% - 18px); transform:translateX(-50%);
        height:44px; max-width:calc(100vw - 174px); white-space:nowrap;
        color:#99e4cd; background:#142229ed; border:1px solid #68858461;
        border-radius:14px; padding:0 13px; font:500 14px system-ui;
      }
      #sun-quick b {color:#f5fffd; font:600 20px system-ui; font-variant-numeric:tabular-nums}
      @media(max-width:350px){#sun-quick span{display:none}}
      @media(orientation:landscape){#rail.compact + #sun-quick{left:50%}}
    `;
  }
  function applyFloatingStyle() {
    rail.classList.toggle('floating', rail.classList.contains('split') || document.body.classList.contains('sun-kiosk'));
  }
  window.addEventListener('sun-kiosk-change', applyFloatingStyle);
  applyFloatingStyle();
  css.textContent += `
    #rail.floating {
      --edge:#b5e8dd22;
      --glass:linear-gradient(125deg,#37646242,#0c1b234d);
      --dim:#c0d2d3;
      text-shadow:0 1px 4px #07131b80;
    }
    #rail.floating #clock,#rail.floating aside,#rail.floating #summary.join,
    #rail.floating #summary:not(.join) .panel {
      background:var(--glass);
      border:1px solid var(--edge);
      border-radius:20px;
      backdrop-filter:blur(12px);
      box-shadow:inset 0 1px #dbfff908;
    }
    #rail.floating #clock:before {opacity:.065}
    #rail.floating .who,#rail.floating article {background:#b8fff30a}
    #rail.floating.split .tools {visibility:var(--sun-tools,visible)}
    @media(max-width:1100px){#notices{visibility:var(--sun-device-cover,visible)}}
    #rail.split #toggleWeather {visibility:var(--sun-device-cover,var(--sun-tools,visible))}
    #rail.split #weatherStack,#rail:not(.split),#sun-quick {visibility:var(--sun-device-cover,visible)}
    /* Anchor content at the corners. The empty space still belongs to the scene. */
    #rail.floating.split {bottom:var(--gap);max-height:none}
    #rail.floating.split #weatherStack,#rail.floating.split #summary {
      height:calc(100dvh - 84px - var(--gap));max-height:none;
      display:flex;flex-direction:column;gap:12px;pointer-events:none;
      border:0;background:none;box-shadow:none;backdrop-filter:none;border-radius:0;
    }
    #rail.floating.split.compact #summary {display:none}
    #rail.floating.split #weatherStack > *,#rail.floating.split #summary .panel,#rail.floating.split #summary:not(.join) .panel {
      flex:none;pointer-events:auto;backdrop-filter:none;
      background:none;border:none;box-shadow:none;border-radius:0;padding:8px;
    }
    #rail.floating.split #clock:before {display:none}
    #rail.floating.split #dial {top:0;right:6px}
    #rail.floating.split #clock time {font-weight:600;line-height:1.06}
    #rail.floating.split #clock #sec {bottom:8px;right:10px}
    #rail.floating.split aside,#rail.floating.split #summary .panel:last-child {margin-top:auto}
    #rail.floating.split aside main {margin:8px 0}
    #rail.floating.split aside article {padding:0;background:none}
    #rail.floating.split #summary .who {background:none;border:0;padding:4px 0}
    #rail.floating.split #summary.join .panel:last-child {border-top:1px solid var(--edge);padding-top:16px}
    #rail.floating.split #summary.join .panel:nth-child(2) {border-top:1px solid var(--edge)}
    #rail #energy:empty,#rail .body[hidden]+#energy {display:none}
    #rail.split #energy .grid-power summary {font-size:12px}
    #rail.split #energy .grid-power .daily {font-size:13px}
    #rail.floating.split #summary .row button {visibility:var(--sun-tools,visible)}
    #rail.floating.split #fold {visibility:var(--sun-device-cover,var(--sun-tools,visible))}
    #rail.floating.split #summary .row h3 {font-size:12px;color:#a4c4c5}
    #rail.floating.split #summary .body {margin-top:6px}
    @media(max-height:700px){
      #rail.floating.split #summary,#rail.floating.split #weatherStack {gap:4px;pointer-events:auto}
      #rail.floating.split #summary .panel {padding-block:4px}
    }
    #rail.floating.split .ring {background:radial-gradient(circle,#223239 58%,transparent 60%),conic-gradient(var(--color) var(--amount),#ffffff13 0)}
  `;
  const perf = document.createElement('section');
  perf.id = 'wall-perf';
  {
    css.textContent += `
      #rail #wall-perf{padding:8px 14px;font-variant-numeric:tabular-nums}
      #rail #wall-perf .perf-title{display:flex;gap:6px;align-items:center;color:#a8ddd3;font-size:12px}
      #rail #wall-perf .perf-title::before{content:"";width:6px;height:6px;border-radius:50%;background:#8ce3c3}
      #rail #wall-perf em{margin-left:auto;font:500 11px system-ui;color:#a6d6f7}
      #rail #wall-perf .stats{display:flex;justify-content:space-between;gap:6px;margin-top:7px;font:600 13px system-ui}
      #rail #wall-perf small{display:block;font:400 10px/17px system-ui;color:#aac2c6}
      #rail #wall-perf .stats span:last-child{text-align:right}
      #rail #wall-perf .work{margin-top:5px}
      #rail.floating.split #weatherStack>#wall-perf{border-top:1px solid var(--edge)}
      #rail aside.fold+#wall-perf{display:none}
    `;
    const fold = /SM-F926/i.test(navigator.userAgent);
    perf.innerHTML = `<div class="perf-title">${fold ? 'Fold3' : '本机'} · 渲染监测<em></em></div>
      <div class="stats"><span><small>CPU 主线程</small><b></b></span><span><small>GPU 绘制</small><b></b></span><span><small>三维帧率</small><b></b></span></div>
      <small class="work"></small>`;
    if (state.wallDisplay) $('aside').after(perf);
  }
  function updateMonitor() {
    if (!perf.isConnected || !perf.offsetHeight) return;
    const fps = monitor.reading(performance.now());
    const { cpu, gpu, supported } = timings.read();
    const [main, graphics, rate] = perf.querySelectorAll('b');
    const ms = n => Number.isFinite(n) ? n.toFixed(1)+' ms' : '采样中';
    main.textContent = ms(cpu);
    graphics.textContent = supported ? ms(gpu) : '不支持';
    rate.textContent = fps ? Math.round(fps)+' FPS' : '按需';
    perf.querySelector('em').textContent = !state.wallDisplay ? '本机采样' : monitor.profile.name+' · '+monitor.profile.shadow+' 阴影';
    const { calls } = renderer.info.render;
    perf.querySelector('.work').textContent = '最近采样 · '+canvas.width+'×'+canvas.height+' · '+calls+' 次绘制';
  }
  const panels = [...summary.querySelectorAll('.body')];
  const activity = activityPanel(root,panels[1]);
  const energy = document.createElement('div');
  energy.id = 'energy';
  panels[2].after(energy);
  function layout() {
    rail.classList.toggle('hideWeather', !!prefs.hideWeather);
    const toggle = $('#toggleWeather');
    if (toggle) {
      toggle.textContent = prefs.hideWeather ? '时间与天气  ﹀' : '时间与天气  ︿';
      toggle.setAttribute('aria-expanded', String(!prefs.hideWeather));
    }
    summary.classList.toggle('join', prefs.join);
    rail.classList.toggle('compact', prefs.compact);
    $('#merge').textContent = prefs.join ? '拆分' : '合并';
    $('#min').textContent = prefs.compact ? '展开' : '收起';
    panels.forEach((p, i) => {
      p.hidden = !!prefs.closed[i];
      const btn = $('[data-index="' + i + '"]');
      btn.textContent = p.hidden ? '＋' : '−';
      btn.setAttribute('aria-expanded', String(!p.hidden));
    });
    place();
  }
  tools.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'merge') prefs.join = !prefs.join;
    else if (b.id === 'min') prefs.compact = !prefs.compact;
    else if (b.dataset.index !== undefined) prefs.closed[b.dataset.index] = !prefs.closed[b.dataset.index];
    else return;
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {}
    layout();
  };
  panels.forEach(p => { p.parentElement.onclick = tools.onclick; });
  if (!phone) {
    const wide = matchMedia('(min-width: 1000px) and (min-height: 601px)');
    const left = document.createElement('div');
    left.id = 'weatherStack';
    const toggle = document.createElement('button');
    toggle.id = 'toggleWeather';
    toggle.onclick = () => {
      prefs.hideWeather = !prefs.hideWeather;
      try {
        localStorage.setItem(key, JSON.stringify(prefs));
      } catch {}
      layout();
    };
    function arrange() {
      rail.classList.toggle('split', wide.matches);
      applyFloatingStyle();
      if (wide.matches) {
        rail.prepend(toggle, left);
        left.append(clock, $('aside'));
        if (state.wallDisplay || studio) left.append(perf);
        rail.insertBefore(tools, summary);
      } else {
        $('header').insertBefore(tools, $('#fold'));
        rail.prepend(clock, $('aside'));
        if (state.wallDisplay) $('aside').after(perf);
        toggle.remove();
        left.remove();
      }
      layout();
    }
    css.textContent += `
      #rail.split {
        --gap:clamp(16px,1.7vw,32px);
        --column:clamp(252px,21vw,324px);
        position:fixed;right:var(--gap);top:84px;width:var(--column);
        display:flex;flex-direction:column;gap:12px;max-height:calc(100dvh - 104px);
        background:none;border-radius:0;overflow:visible;pointer-events:none;
      }
      .split #weatherStack,.split #summary {
        pointer-events:auto;display:grid;gap:12px;overflow:auto;scrollbar-width:none;
        border-radius:18px;box-shadow:0 12px 32px #06131b33;
      }
      .split #weatherStack {
        position:fixed;top:84px;left:var(--gap);width:var(--column);max-height:calc(100dvh - 104px);
      }
      #rail.split #summary {overflow:auto;min-height:0;flex-shrink:1}
      #rail.split .join .panel {background:transparent;backdrop-filter:none}
      #rail.split .panel {padding:15px 14px}
      #rail.split aside {padding:14px;line-height:1.55}
      #rail.split main {margin:10px 0}
      #rail.split footer {margin-top:10px}
      #rail.split #drag {display:none}
      #rail.split #clock {position:relative;min-height:0;padding:14px}
      .split #clock time {font-size:clamp(78px,6.65vw,103px);line-height:1.12}
      #rail.split #dial {width:clamp(33px,3vw,47px);height:auto}
      #rail.split .tools,#toggleWeather {
        position:fixed;top:24px;right:calc(var(--gap) + 112px);height:40px;
        background:#16282ead;border:1px solid var(--edge);border-radius:13px;pointer-events:auto;
      }
      #rail.split .tools button,#toggleWeather {border:none;font-size:13px;color:#bbe4dc;padding:0 12px;height:40px}
      #rail.split button:hover {background-color:#88dbbf20}
      #toggleWeather {left:var(--gap);right:auto;border:1px solid var(--edge)}
      #rail.split.hideWeather #weatherStack,#rail.split.compact #summary {display:none}
      @media(max-width:1199px){
        #rail.split .ring{width:60px;height:60px}
        #rail.split .panel,#rail.split aside{padding-inline:10px}
        #rail.split #dial{top:7px}
      }
    `;
    wide.addEventListener('change', arrange);
    arrange();
  }

  if(!phone){
    mountCards(root,ha,state,perf).catch(()=>console.warn('卡片管理未加载，保留原始布局'))
  }
  function update(i, html) {
    if (panels[i].cached !== html) {
      panels[i].innerHTML = html;
      panels[i].cached = html;
    }
  }
  let poweringMac = false;
  panels[1].addEventListener('click', async (event) => {
    const button = event.target.closest('button.mac-on');
    if (!button || poweringMac) return;
    event.stopPropagation();
    poweringMac = true;
    button.disabled = true;
    try {
      await powerMac(ha, ha.getState(button.dataset.meter));
    } catch {
      toast('Mac 插座通电失败，请检查连接', 'warn');
    } finally {
      poweringMac = false;
      button.disabled = false;
      draw();
    }
  });
  function draw() {
    updateMonitor();
    const now = Date.now();
    const [h, m, sec] = time.format(now).split(':');
    $('time').textContent = h + ':' + m;
    if (phone) {
      chip.querySelector('b').textContent = $('time').textContent;
      chip.querySelector('span').textContent = $('main b').textContent;
    }
    $('#sec').textContent = sec;
    const night = +h < 6 || +h >= 18;
    clock.classList.toggle('night', night);
    if ($('#period').dataset.phase !== String(night)) {
      $('#period').innerHTML = icon(night ? 'moon' : 'sun');
      $('#period').dataset.phase = String(night);
    }
    for (const [id, angle] of [
      ['hh', h * 30 + m * 0.5],
      ['mm', m * 6 + sec * 0.1],
      ['ss', sec * 6],
    ])
      $('#' + id).setAttribute('transform', 'rotate(' + angle + ' 50 50)');

    const live = ha.ready && ha.status === 'connected';
    const next = live && nextSolar(ha.getState('sun.sun'),now);
    updateFestival(now);
    $('#calendar').textContent = date.format(now).replace('周',' 周') + (next && !phone ? ' · '+next : '');
    activity(live && !document.querySelector('#device-card-dialog[open]') ? ha.states : null,now);
    if (!ha.ready || ha.status !== 'connected') {

      energy.replaceChildren();
      energy.cached = null;
      panels.forEach((_, i) => update(i, '<small>等待 HA 连接</small>'));
      return;
    }
    const all = [...ha.states.values()].filter((s) => s?.entity_id),
      find = (re) => all.find((s) => re.test(s.entity_id));
    const people = all.filter((s) => s.entity_id.startsWith('person.') && (cardChoices.people ? s.entity_id === cardChoices.people : s.attributes?.source));
    update(
      0,
      people.length
        ? '<div class="pair">' +
            people
              .map((s) => {
                const name = s.attributes.friendly_name || '成员',
                  st = value(s),
                  home = st === 'home';
                const tracker = ha.getState(s.attributes.source);
                const battery = tracker?.attributes?.battery_level;
                const late = !valid(tracker) || age(tracker || s, now) > 6 * 3600000;
                return `<div class="who"><span class="avatar" style="--dot:${!st || late ? '#b4bfc5' : home ? '#7fe2b3' : '#f3bb79'}">${icon('person')}</span><div><b>${esc(name)}</b><small class="${!st || late ? '' : home ? 'ok' : 'away'}">${!st ? '未知' : (late ? '上次' : '') + (home ? '在家' : '离家')}</small>${Number.isFinite(battery) ? '<small>电量 ' + battery + '%</small>' : ''}</div></div>`;
              })
              .join('') +
            '</div>'
        : '<small>暂无成员定位</small>',
    );
    const active = find(/^binary_sensor\..*mac_mini_active$/);
    const base = active?.entity_id.slice(14, -7);
    const mac = (k) => base && ha.getState('sensor.' + base + '_' + k);
    const watts = cardChoices.mac ? ha.getState(cardChoices.mac) : all.find(
      (s) =>
        s.entity_id.startsWith('sensor.') &&
        /^mac\s/i.test(s.attributes?.friendly_name || '') &&
        s.attributes?.unit_of_measurement === 'W',
    );
    const relay = macOutlet(ha, watts);
    const startButton = canPowerMac(ha, relay)
      ? `<button type="button" class="mac-on" data-meter="${esc(watts.entity_id)}" title="开启 Mac 插座" aria-label="开启 Mac 插座" ${poweringMac ? 'disabled' : ''}>${icon('powerOn')}</button>`
      : '';
    const tracker = base && ha.getState('device_tracker.' + base);
    const heartbeat = mac('last_update_trigger');
    const countdown = macCountdown(ha.states,watts,relay,now);
    const status = countdown || (relay && !valid(relay) ? '插座离线' :
      macStatus({ active, heartbeat, watts, relay, tracker }, now));
    const app = value(mac('frontmost_app')),
      connection = value(mac('connection_type'));
    const power = value(relay)==='off' ? '已关闭' :
      value(watts) == null ? '功率未知' : (fresh(watts, now) ? '' : '上次 ') + esc(watts.state) + ' W';
    const extras = value(relay)==='off' ? '' : [connection && esc(connection), app && '上次应用 ' + esc(app)].filter(Boolean).join(' · ');
    update(
      1,
      active || watts
        ? `<div class="mac">${computer}<div><div class="mac-name"><b>Mac mini</b>${startButton}</div><small class="${status === '使用中' || status === '网络在线' ? 'ok' : ''}">${status}</small></div><span class="power" title="Mac 计量插座功率，不代表电脑在线">${icon('bolt')} ${power}</span></div>${extras ? '<div class="sub">'+icon('wifi')+extras+'</div>' : ''}`
        : '<small>未找到 Mac mini</small>',
    );
    const cpu = find(/_monitor_cpu_percent$/),
      prefix = cpu?.entity_id.slice(0, -11);
    const host = (k) => prefix && ha.getState(prefix + k);
    const uptime = host('uptime'),
      seconds = valid(uptime) && uptime.attributes.unit_of_measurement === 's' ? Number(uptime.state) : NaN;
    const duration = Number.isFinite(seconds)
      ? Math.floor(seconds / 86400) + ' 天 ' + Math.floor((seconds % 86400) / 3600) + ' 小时'
      : '—';
    const router = find(/_connected_device_number_p_2_3$/) || find(/_connected_device_number$/);
    const accounts = gridRows(ha.states, now).filter(a => !ha.gridMeterTail || a.tail === ha.gridMeterTail);
    const gridPower = accounts.length ? '<details class="grid-power"><summary>国家电网' + accounts.map(a =>
      `<span class="daily"><b>${icon('bolt')}${a.tail}</b><span><small>昨日·度</small>${a.previous_daily_usage ?? '—'}</span><span><small>本月·度</small>${a.current_month_usage ?? '—'}</span><span><small>余额·元</small>${a.account_balance ?? '—'}</span></span>`
    ).join('') + '</summary>' + accounts.map(a =>
      `<div class="bill"><small>${now-a.reported>86400000?'数据较旧 · ':''}上报 ${new Date(a.reported).toLocaleString('zh-CN',{...cn,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small><div><b>尾号 ${a.tail}</b><small>电量·度</small><small>电费·元</small></div>
       <div><span>上期结算</span><span>${a.previous_settled_month_usage ?? '—'}</span><span>${a.previous_settled_month_charge ?? '—'}</span></div>
       <div><span>本年累计</span><span>${a.current_year_usage ?? '—'}</span><span>${a.current_year_charge ?? '—'}</span></div>
       ${a.amount_due != null ? `<div><span>应交金额</span><span></span><span>${a.amount_due} 元</span></div>` : ''}</div>`
    ).join('') + '</details>' : ha.gridMeterTail ? '<div class="grid-power"><small>国家电网 · 暂无近期数据</small></div>' : '';
    if (energy.cached !== gridPower) {
      const expanded = energy.querySelector('details')?.open;
      energy.innerHTML = gridPower;
      if (expanded && energy.firstElementChild) energy.firstElementChild.open = true;
      energy.cached = gridPower;
    }
    const meters = [
      ['CPU', cardChoices.server ? ha.getState(cardChoices.server) : cpu, '#8ce3c3'],
      ['内存', host('memory_percent'), '#8fc2fb'],
      ['磁盘', host('disk_usage_percent'), '#fac085'],
    ];
    update(
      2,
      '<div class="metrics">' +
        meters
          .map(([label, s, c]) => {
            const n = valid(s) ? Number(s.state) : NaN;
            return `<div><div class="ring" style="--color:${c};--amount:${Number.isFinite(n) ? Math.min(100, Math.max(n, 0)) : 0}%"><small>${label}</small><b>${Number.isFinite(n) ? n.toFixed(1) + '%' : '—'}</b></div></div>`;
          })
          .join('') +
        `</div><div class="net"><div>${icon('wifi')}<span><small>路由器接入</small>${valid(router) ? esc(router.state) + ' 台' : '—'}</span></div><div>${icon('rack')}<span><small>服务器运行</small>${duration}</span></div></div>`,
    );
  }
  draw();
  layout();
  setInterval(draw, 1000);
}
