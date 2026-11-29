'use strict';

const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const DemoModel = require('../dist/demo-model.js');
const PulseModel = require('../dist/pulse-model.js');

const source = readFileSync(require.resolve('../dist/app.js'), 'utf8');
const startup = source.slice(0, source.indexOf('function allPosts()'));

function storedState(raw) {
  const localStorage = {getItem: () => raw, setItem: (_key, value) => { raw = value; }};
  vm.runInNewContext(`${startup}
    if (storedNeedsRepair) save();
    draft = {...draft, text: 'טיוטה שנדחתה', place: 'כתובת שלא פורסמה'};
    save();`, {localStorage, DemoModel, PulseModel});
  return JSON.parse(raw);
}

test('legacy draft text and point are redacted while useful selections survive', () => {
  const result = storedState(JSON.stringify({draft:{kind:'group', text:'טקסט ישן', place:'נקודה ישנה'}}));
  assert.deepEqual(result.draft, {kind:'group'});
});

test('malformed state and invalid records recover without removing valid entries', () => {
  assert.deepEqual(storedState('{bad JSON').posts, []);
  const result = storedState(JSON.stringify({posts:[null, {id:'valid-post', title:'קפה', text:'היום',
    area:'ראשון לציון', person:'נועה', capacity:{}, time:{}}], meetings:[null, {id:'bad'}, {
    id:'valid', title:'קפה', start:1000, confirmedAt:100, people:null, notes:{bad:true},
    venue:{id:'cafe', title:'בית קפה', spot:'כניסה'}, travel:{}, arrivedAt:{},
  }]}));
  assert.equal(result.posts.length, 1);
  assert.equal(result.posts[0].capacity, 1);
  assert.equal(result.posts[0].time, 'היום');
  assert.deepEqual(result.meetings.map(meeting => meeting.id), ['valid']);
  assert.deepEqual(result.meetings[0].notes, []);
  assert.equal(result.meetings[0].travel, '');
  assert.equal(result.meetings[0].arrivedAt, undefined);
});
