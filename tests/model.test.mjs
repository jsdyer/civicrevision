import test from 'node:test';import assert from 'node:assert/strict';import {filterRecords,safeHttps,ageHours,readableDelta,validSnapshot} from '../web/model.mjs';
const rows=[{title:'New article beyond defaults',comment:'Added a source',topics:['custom'],citations_added:[{text:'Official report'}],citations_removed:[],reversion:null},{title:'Parliament',comment:'Restore',topics:['institutions'],citations_added:[],citations_removed:[],reversion:'Wikipedia tagged undo'}];
test('filters dynamic topics and citation bodies',()=>{assert.equal(filterRecords(rows,{topic:'custom',query:'official',kind:'citations'}).length,1);});
test('reversion filtering does not confuse ordinary edits',()=>assert.equal(filterRecords(rows,{kind:'reversions'})[0].title,'Parliament'));
test('no match stays empty',()=>assert.equal(filterRecords(rows,{query:'not here'}).length,0));
test('only credential-free HTTPS citation links',()=>{assert.equal(safeHttps('javascript:alert(1)'),null);assert.equal(safeHttps('https://x:y@example.com'),null);assert.equal(safeHttps('https://example.com/path'),'https://example.com/path');});
test('age uses source checked time and handles invalid values',()=>{assert.equal(ageHours('2026-11-25T00:00:00Z',Date.parse('2026-11-25T12:00:00Z')),12);assert.equal(ageHours('bad'),Infinity);});
test('nullable size delta remains unknown',()=>{assert.equal(readableDelta(null),'Size comparison unavailable');assert.equal(readableDelta(5),'+5 bytes');});
test('validates capture basics',()=>{assert(!validSnapshot({}));assert(validSnapshot({schema:'civicrevision.v1',records:[],topics:[],history:[],checked_at:'2026-11-25T00:00:00Z'}));});

import {activity,intervals} from '../web/model.mjs';
test('84 UTC dates, month ends and leap years stay inclusive',()=>{
  const bins=intervals('', '2026-12-04T14:00:00Z',[]);
  assert.equal(bins.length,12);
  assert.deepEqual(bins[0],{start:'2026-09-12',end:'2026-09-18'});
  assert.equal(bins.at(-1).end,'2026-12-04');
  assert.equal(intervals('2024-02','2026-12-04',[]).at(-1).end,'2024-02-29');
  assert.equal(intervals('2026-12','2026-12-04',[]).length,2);
  assert.equal(intervals('recent','2026-12-04',[{timestamp:'2020-01-01'}]).length,1);
});
test('chart choices intersect, each axis retains alternatives, and rewrites count once',()=>{
  const bins=intervals('','2026-12-04',[]);
  const row=(title,timestamp,changes={})=>({title,timestamp,citations_added:[],citations_removed:[],comparison_available:true,...changes});
  const data=[row('A','2026-09-11'),row('A','2026-09-12',{citations_added:[1,2],citations_removed:[3]}),row('B','2026-09-18'),row('A','2026-09-19',{comparison_available:false})];
  const a=activity(data,bins,'A','2026-09-12');
  assert.equal(a.count,1);assert.equal(a.citations,1);
  assert.equal(a.ranking.length,2);assert.equal(a.series[0].count,1);
  assert.equal(a.series[1].unknown,1);assert.equal(a.series[2].count,0);
  assert.equal(activity(data,bins).count,3);
  assert.equal(activity([],bins).series.length,12);
});
