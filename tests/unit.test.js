import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cents,validate,normalize,totals,demo,empty} from '../src/model.js';
test('decimal EUR arithmetic is exact',()=>{assert.equal(cents('0.10')+cents('0,20'),30);assert.equal(cents('123.45'),12345);for(const v of ['-1','1.001','Infinity','1e3','100000001',''])assert.throws(()=>cents(v));});
test('totals include completed tasks and are reversible',()=>{const b=demo(),s=totals(b);assert.equal(s.total,1635000);assert.equal(s.completed,85000);b.phases[0].groups[0].tasks[0].done=false;assert.equal(totals(b).remaining,s.total);});
test('parallel tasks sort by descending cents, sequential retain order',()=>{const b=demo();const g=b.phases[0].groups[1];g.tasks.reverse();normalize(b);assert.equal(g.tasks[0].cost,640000);assert.equal(b.phases[0].groups[0].tasks[0].cost,85000);});
test('validation rejects unsafe IDs, duplicate IDs, wrong amounts and size limits',()=>{assert.equal(validate(empty()).schema,1);const b=demo();assert.doesNotThrow(()=>validate(b));for(const modify of [b=>b.phases[0].id='\" onclick=\"alert(1)',b=>b.phases[0].groups[0].tasks[0].cost=0.1,b=>b.phases[0].groups[0].tasks[0].notes='x'.repeat(5001),b=>b.phases[1].id=b.phases[0].id,b=>b.phases[0].groups[0].mode='unknown',b=>b.phases[0].groups[0].tasks[0].done='yes']){const c=structuredClone(b);modify(c);assert.throws(()=>validate(c));}});
