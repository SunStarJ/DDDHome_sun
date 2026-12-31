import test from 'node:test';
import assert from 'node:assert/strict';
import { createMonitor, createTimings } from '../js/sun-performance.js';

test('idle draws, hidden pages and isolated slow frames do not drop quality', () => {
  const m = createMonitor();
  for (let i=0;i<50;i++) {
    m.record(i*1000,true);
    m.record(i*1000+80,false);
  }
  assert.equal(m.reading(50000),undefined);
  assert.equal(m.profile.shadow,2048);
});

test('six seconds below 25 FPS per downgrade, thirty stable seconds per recovery', () => {
  const m = createMonitor();
  let t = 0;
  for (const ratio of [1,.8,.65]) {
    m.record(t,true);
    for (let i=0;i<119;i++) assert.equal(m.record(t+=50,true),false);
    assert.equal(m.reading(t),20);
    assert.equal(m.record(t+=50,true),true);
    assert.equal(m.profile.ratio,ratio);
  }
  for (const ratio of [.8,1,1.25]) {
    m.record(t,true);
    for (let i=0;i<1499;i++) assert.equal(m.record(t+=20,true),false);
    assert.equal(m.record(t+=20,true),true);
    assert.equal(m.profile.ratio,ratio);
  }
});

test('missing GPU timer never fabricates measurements or blocks CPU timing',()=>{
  const t=createTimings();
  const gl={isContextLost:()=>false,canvas:{addEventListener(){}},getExtension:()=>null};
  assert.equal(t.start(gl,1000),false);
  t.mainThread(5);
  assert.equal(t.read().cpu,5);
  assert.equal(t.read().supported,false);
  assert.equal(t.read().gpu,undefined);
});
