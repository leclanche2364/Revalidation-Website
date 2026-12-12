import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate, registrations, londonDate} from '../tools/nmc-practice-hours-calculator/rules.mjs'
const run = (extra = {}, today = '2024-02-29') => calculate({
  registration:'Nurse', Nurse:'Total', Nursetotal:'300', ...extra
}, today)
const first = extra => run(extra).results[0]

test('CAL 01-07, 16: active source, exact deficits, estimates', () => {
  assert.equal(first({Nursetotal:'0', Nurseshift:'12'}).plan.shifts,38)
  const r = first({Nurseshift:'11',NurseshiftMin:'30'})
  assert.deepEqual([r.percent,r.left,r.plan.shifts],[66.7,9000,14])
  const shifts = {Nurse:'Shifts',Nurserows:['a'],acount:'20',agross:'12',agrossMin:'30',abreakMin:'30'}
  assert.equal(first(shifts).minutes,14400)
  assert.equal(first({...shifts,Nurserows:['a','b'],acount:'10',bcount:'8',bgross:'7',bgrossMin:'30',bbreak:'0'}).left,16200)
  const pattern = {Nurse:'Pattern', Nurseweekly:'22',NurseweeklyMin:'30',Nurseweeks:'20'}
  assert.equal(first(pattern).minutes,27000)
  assert.equal(first({...pattern,Nurseweeks:'19.999'}).minutes,26998)
  const near = first({Nursetotal:'449',NursetotalMin:'59'})
  assert.deepEqual([near.left,near.percent],[1,99.9])
  assert.equal(run({Nurseshift:"11",NurseshiftMin:"30"}).unusual,false)
  assert.equal(first({Nursetotal:'600'}).minutes,36000)
  for (let h=0;h<=600;h++) {
    const item = first({Nursetotal:String(h)})
    assert.equal(item.left,Math.max(450-h,0)*60)
    assert.ok(item.percent<=100)
  }
})
test('CAL 08-14, 21: independent targets and exceptions', () => {
  const all = {distinct:true,Nursetotal:'450',Midwife:'Total',Midwifetotal:'450',
    'Nursing associate':'Total','Nursing associatetotal':'450'}
  assert.equal(registrations.size,8)
  for (const [registration,roles] of registrations) {
    const result = run({...all,registration})
    assert.equal(result.remaining,0)
    assert.equal(result.total,27000 * registration.split(' + ').filter(s=>s!=='SCPHN').length)
    assert.deepEqual(result.results.map(r=>r.key),roles)
  }
  const both = {...all,registration:'Nurse + midwife',Midwifetotal:'100'}
  for (const h of ['450','800','1200']) assert.equal(run({...both,Nursetotal:h}).remaining,21000)
  assert.throws(()=>run({...both,distinct:false}))
  assert.equal(run({...all,registration:'Nurse + nursing associate','Nursing associatetotal':'449'}).remaining,60)
  assert.ok(run({exception:true}).special && run({registration:'other'}).special)
})
test('CAL 15: invalid entries', () => {
  for (const n of ['','NaN','-1','Infinity','99999999','0.5',undefined]) assert.throws(()=>run({Nursetotal:n}))
  for (const bad of [{acount:'1.1'},{abreak:'12'},{abreak:'13'},{agross:'25'},{agross:'0'},{Nursepace:'0'},{Nurseshift:'0'},{Nurserows:[]}])
    assert.throws(()=>run({Nurse:'Shifts',Nurserows:['a'],acount:'1',agross:'12',abreak:'0',...bad}))
})
test('CAL 17-20: London dates, DST, partial weeks and deadlines', () => {
  assert.equal(londonDate(new Date('2024-03-31T23:30Z')),'2024-04-01')
  const data = {due:'2024-05-09',Nursepace:'15'}
  assert.deepEqual(first(data).plan,{calendar:900,weeks:10})
  assert.equal(first({...data,apply:'2024-03-03',Nurseavailable:'0.4'}).plan.calendar,21000)
  for (const apply of ['2024-02-29','2024-02-28']) assert.deepEqual(first({...data,apply}).plan,{})
  for (const bad of [{apply:'2024-05-10'},{apply:'2024-02-30'},{start:'2024-03-01'},{start:'2024-02-28',apply:'2024-02-27'},{Nurseavailable:'10.1'},{start:'2024-02-29'}])
    assert.throws(()=>run({...data,...bad}))
})
