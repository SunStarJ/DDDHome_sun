import test from 'node:test';
import assert from 'node:assert/strict';
import { collectAlerts, gridRows } from '../js/sun-alerts.js';
const now = Date.now();
const time = ms => new Date(now-ms).toISOString();
const row = (state, age=0, attributes={}) => ({state:String(state), last_updated:time(age), last_changed:time(age), attributes});
const fixture = obj => collectAlerts(new Map(Object.entries(obj)), now);
test('cleaning uses only the current run and suppresses idle or stale sessions',()=>{
 const key='vacuum.dreame_cn_123_p2029';
 const data={[key]:row('cleaning',300000),'sensor.dreame_cn_123_p2029_cleaning_time_p_4_2':row(4)};
 assert.match(fixture(data)[0].detail,/4 分钟/);
 data[key]=row('cleaning',25000000);
 assert.equal(fixture(data).length,0);
 data[key]=row('idle');
 assert.equal(fixture(data).length,0);
});
test('water events expire or clear on refill; active shortage is not a humidity inference',()=>{
 const data={'humidifier.zhimi_cn_1_ca4':row('off'),'event.zhimi_cn_1_ca4_low_water_level_e_2_1':row(time(120000))};
 assert.equal(fixture(data)[0].kind,'water');
 data['sensor.zhimi_cn_1_ca4_water_level_p_2_7']=row(66);
 assert.equal(fixture(data).length,0);
 assert.equal(fixture({'humidifier.xiaomi_cn_2_4lite':row('off'),'sensor.xiaomi_cn_2_4lite_fault_p_2_2':row('缺水')})[0].kind,'water');
});
test('battery and consumables only, no door contact or historical mobile alerts',()=>{
 const attr={device_class:'battery',unit_of_measurement:'%',friendly_name:'门磁 电池电量'};
 const data={'sensor.test_battery_level_p_3_1':row(5,6*86400000,attr),'sensor.phone_battery_level':row(1,0,attr),'binary_sensor.door':row('on'),'sensor.jing_shui_ji_rosheng_yu_bai_fen_bi':row(20)};
 assert.deepEqual(fixture(data).map(r=>r.kind),['battery','filter']);
 assert.match(fixture(data)[0].detail,/6天前/);
});
test('energy groups separate meters, keep zeros, omit unavailable and old values',()=>{
 const data=new Map(['1111','2222','3333','4444'].map((id,i)=>['sensor.test_osg_uc_123_002_'+id+'_account_balance',row([0,10,'unavailable',88][i],i===3?3*86400000:0,{unit_of_measurement:'CNY'})]));
 assert.deepEqual(gridRows(data,now).map(x=>x.account_balance),['0.00','10.00']);
});
