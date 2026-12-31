import test from 'node:test';
import assert from 'node:assert/strict';
import { activities, macCountdown, nextSolar } from '../js/sun-activity.js';
import { applyHaStateToDevice } from '../js/ha-client.js';
const now = Date.now();
const item=(entity_id,state,attributes={},age=0)=>({entity_id,state,attributes,last_changed:new Date(now-age).toISOString()});
test('Mac estimates only a live armed interval and cancels on load, offline or shutdown',()=>{
  const auto=item('automation.mac','on',{id:'mac_outlet_zero_watts_10min'},900000);
  const states=new Map([[auto.entity_id,auto]]);
  const watts=item('sensor.power','0',{unit_of_measurement:'W'},120000);
  const relay=item('switch.mac','on',{},720000);
  assert.match(macCountdown(states,watts,relay,now),/8:00/);
  for(const state of ['1','unknown','unavailable']) assert.equal(macCountdown(states,{...watts,state},relay,now),'');
  assert.equal(macCountdown(states,watts,{...relay,state:'off'},now),'');
  auto.state='off';
  assert.equal(macCountdown(states,watts,relay,now),'');
});
test('only active media and cleaning show activity, and time is bounded',()=>{
  const robot=item('vacuum.dreamebot_l10_pro','cleaning',{cleaned_area:17,cleaning_time:32});
  const music=item('media_player.xiao_ai_yin_xiang_7484','playing',{media_position:120,media_duration:100});
  const states=new Map([robot,music].map(s=>[s.entity_id,s]));
  const rows=activities(states,now);
  assert.match(rows[0].text,/17 m²/);
  assert.equal(rows[1].progress,100);
  robot.state='docked';music.state='idle';
  assert.deepEqual(activities(states,now),[]);
  assert.equal(nextSolar(null,now),'');
});
test('retain room names for both lights and relay lamps',()=>{
  for(const id of ['light.a','switch.a']){
    const d={type:'light',name:'厨房灯'};
    applyHaStateToDevice(d,item(id,'on',{friendly_name:'开关'}));
    assert.equal(d.name,'厨房灯');
    assert.equal(d.on,true);
  }
});
