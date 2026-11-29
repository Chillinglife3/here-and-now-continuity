'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../dist/demo-model.js');

const now = 1000;
const openWindow = {start: 1000, end: 3000};
const windowFor = item => item.window;
const coffee = {id: 'coffee', title: 'קפה ושיחה', category: 'coffee', kind: 'social', type: 'NEED',
  area: 'מרכז ראשון', time: 'עכשיו', window: openWindow, expires: 3000, capacity: 1};
const coffeeIntent = {...model.suggestIntent('יש לי שעה פנויה, בא לי קפה', 'ראשון לציון'), window: openWindow};
const match = (posts, connections = [], blocked = []) =>
  model.rankMatches(coffeeIntent, posts, connections, blocked, now, windowFor);

test('Hebrew suggestion detects category, time, area and offer direction', () => {
  assert.deepEqual(coffeeIntent, {category:'coffee', kind:'social', type:'NEED',
    time:'עכשיו', area:'ראשון לציון', window: openWindow});
  assert.deepEqual(model.suggestIntent('אני מציעה מקדחה להשאלה מחר ברקפות', 'ראשון לציון'),
    {category:'loan', kind:'help', type:'OFFER', time:'מחר', area:'רקפות'});
});

test('ranked matches exclude expired, full, cancelled, blocked, own and non-overlapping posts', () => {
  const posts = [
    coffee,
    {...coffee, id:'exact', area:'ראשון לציון'},
    {...coffee, id:'expired', expires: now},
    {...coffee, id:'full'},
    {...coffee, id:'cancelled', cancelled:true},
    {...coffee, id:'blocked'},
    {...coffee, id:'own', own:true},
    {...coffee, id:'later', window:{start:3000, end:4000}},
    {...coffee, id:'other-region', area:'חולון'},
    {...coffee, id:'legacy-drill', category:undefined, title:'מקדחה להשאלה', text:'נתאם בשיחה'},
  ];
  const results = match(posts, [{postId:'full',status:'ACCEPTED'}], ['blocked']);
  assert.deepEqual(results.map(result => result.post.id), ['exact', 'coffee']);
  assert.match(results[0].reason, /אותו אזור/);
  assert.match(results[1].reason, /אותה עיר/);
  assert.deepEqual(model.rankMatches({...coffeeIntent, window:{start:1,end:now}}, posts, [], [], now, windowFor), []);
});

test('help matches only the complementary direction and the same category', () => {
  const loan = {...coffee, id:'loan', category:'loan', kind:'help', type:'OFFER', area:'רקפות'};
  const intent = {...model.suggestIntent('צריך מקדחה ברקפות', 'ראשון לציון'), window:openWindow};
  const results = model.rankMatches(intent, [loan, {...loan,id:'need',type:'NEED'}, {...loan,id:'help',category:'help'}],
    [], [], now, windowFor);
  assert.deepEqual(results.map(result => result.post.id), ['loan']);
});

test('pending requests reserve no seats, approval reaches the threshold, cancellation frees a seat', () => {
  const group = {...coffee, id:'group', capacity:2, group:{target:2}};
  const requests = [{postId:'group',status:'ACCEPTED'}, {postId:'group',status:'PENDING'},
    {postId:'other',status:'ACCEPTED'}];
  assert.deepEqual(model.groupProgress(group, requests), {approved:1,target:2,scheduled:false});
  assert.equal(model.isAvailable(group, requests, [], now), true);
  requests[1].status = 'ACCEPTED';
  assert.deepEqual(model.groupProgress(group, requests), {approved:2,target:2,scheduled:true});
  assert.equal(model.isAvailable(group, requests, [], now), false);
  requests[1].status = 'CANCELLED';
  assert.equal(model.isAvailable(group, requests, [], now), true);
  assert.equal(model.isAvailable(group, requests, [], group.expires), false);
});

test('coordination requires a place and a return after pickup for a loan', () => {
  const plan = {place:'ספרייה', pickup:'2026-11-28T15:00', returnAt:'2026-11-28T16:00'};
  assert.equal(model.coordinationValid(plan, true), true);
  assert.equal(model.coordinationValid({...plan, place:' '}, true), false);
  assert.equal(model.coordinationValid({...plan, returnAt:plan.pickup}, true), false);
  assert.equal(model.coordinationValid({...plan, returnAt:undefined}, false), true);
});

test('discovery separates nearby areas from all areas and uses group start for now', () => {
  const soon = {...coffee, group: {target: 2, start: new Date(now + 40 * 60000).toISOString()}};
  const later = {...soon, group: {...soon.group, start: new Date(now + 70 * 60000).toISOString()}};
  const online = {...coffee, area: 'אונליין'};
  assert.equal(model.inDiscoveryMode(soon, 'now', 'ראשון לציון', now), true);
  assert.equal(model.inDiscoveryMode(later, 'now', 'ראשון לציון', now), false);
  assert.equal(model.inDiscoveryMode(coffee, 'near', 'ראשון לציון', now), true);
  assert.equal(model.inDiscoveryMode(online, 'near', 'ראשון לציון', now), false);
  assert.equal(model.inDiscoveryMode(online, 'you', 'ראשון לציון', now), true);
});

test('full group waits, then a vacancy offers one spot in queue order and expires forward', () => {
  const group = {...coffee, capacity: 2, expires: now + 40 * 60000,
    group: {target: 2, demoSeats: 2}};
  const entries = [
    {postId: group.id, id: 'first', status: 'WAITING'},
    {postId: group.id, id: 'second', status: 'WAITING'},
  ];
  assert.equal(model.advanceWaitlist(group, entries, [], [], now), false);
  group.group.demoSeats = 1;
  assert.equal(model.lastSpot(group, [], [], now), true);
  assert.equal(model.advanceWaitlist(group, entries, [], [], now), true);
  assert.equal(entries[0].status, 'OFFERED');
  assert.equal(entries[1].status, 'WAITING');
  const firstExpiry = entries[0].offerUntil;
  assert.equal(firstExpiry, now + 10 * 60000);
  assert.equal(model.advanceWaitlist(group, entries, [], [], firstExpiry - 1), false);
  assert.equal(model.advanceWaitlist(group, entries, [], [], firstExpiry), true);
  assert.equal(entries[0].status, 'EXPIRED');
  assert.equal(entries[1].status, 'OFFERED');
  assert.equal(model.advanceWaitlist(group, entries, [], [group.id], firstExpiry + 1), true);
  assert.equal(entries[1].status, 'CLOSED');
});

test('reservation cannot run past the start of the group', () => {
  const group = {...coffee, expires: now + 2 * 60000, group: {target: 1}};
  const entries = [{postId: group.id, status: 'WAITING'}];
  model.advanceWaitlist(group, entries, [], [], now);
  assert.equal(entries[0].offerUntil, group.expires);
  model.advanceWaitlist(group, entries, [], [], group.expires);
  assert.equal(entries[0].status, 'CLOSED');
});
