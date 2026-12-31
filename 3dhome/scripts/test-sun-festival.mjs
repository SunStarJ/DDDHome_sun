import test from 'node:test'
import assert from 'node:assert/strict'
import {festivalAt} from '../js/sun-festival.js'
const at=s=>festivalAt(new Date(s))
test('Beijing midnight and ordinary days',()=>{
  assert.equal(at('2026-12-30T15:59:59Z'),null)
  assert.deepEqual(at('2026-12-30T16:00Z'),['元旦','迎 2027'])
  assert.deepEqual(at('2026-12-31T16:00Z'),['元旦','2027 年'])
  assert.equal(at('2027-01-01T16:00Z'),null)
})
test('Spring festival and lantern handoff',()=>{
  assert.deepEqual(at('2027-02-05'),['新春','除夕'])
  assert.deepEqual(at('2027-02-06'),['新春','正月初一'])
  assert.deepEqual(at('2027-02-19'),['新春','正月十四'])
  assert.equal(at('2027-02-20')[0],'元宵')
  assert.equal(at('2027-02-21'),null)
})
test('Other holidays, including overlapping ones',()=>{
  for(const [date,name] of Object.entries({'2027-04-05':'清明','2027-06-09':'端午','2027-08-08':'七夕','2027-09-15':'中秋','2027-10-01':'国庆','2027-12-22':'冬至','2025-10-06':'中秋','2025-10-07':'国庆'}))
    assert.equal(at(date)[0],name)
})
