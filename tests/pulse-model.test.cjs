'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pulse = require('../dist/pulse-model.js');
const now = Date.UTC(2026, 10, 28, 15, 0);
const minutes = 60000;
const availability = {area:'ראשון לציון', mode:'coffee', radius:500, until:now + 30 * minutes};

test('availability matches mode and radius and proposes two public places before expiration', () => {
  const offer = pulse.propose(availability, now);
  assert.deepEqual(offer.people.map(person => person.id), ['maya','omer']);
  assert.deepEqual(offer.venues.map(place => place.id), ['cafe','center']);
  assert.equal(offer.start, now + 5 * minutes);
  assert.equal(pulse.propose({...availability, radius:300}, now).people.length, 1);
  assert.equal(pulse.propose({...availability, mode:'quiet', radius:300}, now), null);
  assert.equal(pulse.propose({...availability, area:'אונליין'}, now), null);
  assert.equal(pulse.propose({...availability, until:now + 5 * minutes}, now), null);
  assert.equal(pulse.available(availability, availability.until), false);
});

test('short meeting chat ends at the earlier of the start and the 15-minute limit', () => {
  const early = {start:now + 8 * minutes, confirmedAt:now};
  const late = {start:now + 40 * minutes, confirmedAt:now};
  assert.equal(pulse.chatUntil(early), early.start);
  assert.equal(pulse.chatUntil(late), now + 15 * minutes);
  assert.equal(pulse.canSendNote(early, early.start - 1), true);
  assert.equal(pulse.canSendNote(early, early.start), false);
  assert.equal(pulse.canSendNote({...late, cancelled:true}, now), false);
});

test('arrival is recorded once and a cancelled meeting cannot change its travel status', () => {
  const meeting = {start:now + 10 * minutes};
  assert.equal(pulse.setTravelStatus(meeting, 'בדרך', now), true);
  assert.equal(pulse.setTravelStatus(meeting, '5 דקות איחור', now), true);
  assert.equal(pulse.setTravelStatus(meeting, 'הגעתי', now), true);
  assert.equal(meeting.arrivedAt, now);
  assert.equal(pulse.setTravelStatus(meeting, 'הגעתי', now + 1), false);
  assert.equal(meeting.arrivedAt, now);
  assert.equal(pulse.setTravelStatus({start:meeting.start,cancelled:true}, 'בדרך', now), false);
});

test('presence and offers use the same area fixture, and changing area keeps the availability deadline', () => {
  assert.equal(pulse.around('ראשון לציון').length, 7);
  assert.equal(pulse.around('מרכז ראשון').length, 3);
  assert.equal(pulse.around('חולון').length, 0);
  const started = {...availability, suggestion: pulse.propose(availability, now)};
  assert.equal(pulse.canConfirmOffer(started, started.suggestion, started.area, now), true);
  assert.equal(pulse.canConfirmOffer(started, started.suggestion, 'חולון', now), false);
  assert.equal(pulse.canConfirmOffer(started, started.suggestion, started.area, started.suggestion.start), false);
  const empty = pulse.refreshAvailability(started, 'חולון', now + minutes);
  assert.equal(empty.until, started.until);
  assert.equal(empty.suggestion, null);
  const moved = pulse.refreshAvailability(empty, 'מרכז ראשון', now + minutes);
  assert.equal(moved.until, started.until);
  assert.equal(moved.suggestion.area, 'מרכז ראשון');
  assert.equal(pulse.canConfirmOffer(moved, started.suggestion, moved.area, now + minutes), false);
  const retried = pulse.refreshAvailability(started, started.area, started.suggestion.start, true);
  assert.equal(retried.until, started.until);
  assert.ok(retried.suggestion.start > started.suggestion.start);
  assert.equal(pulse.refreshAvailability(retried, retried.area, retried.until, true), null);
});

test('legacy groups retain their latest active card but individually linked meetings stay distinct', () => {
  const posts = [{id:'group', group:{}}, {id:'individual'}];
  const approvals = [
    {id:'member-1', postId:'group'}, {id:'member-2', postId:'group'}, {id:'individual-1', postId:'individual'},
  ];
  const meetings = [
    {id:'old', requestId:'member-1', confirmedAt:now - minutes, venue:{id:'group-place'}},
    {id:'cancelled', requestId:'member-1', confirmedAt:now + minutes, venue:{id:'group-place'}, cancelled:true},
    {id:'recent', requestId:'member-2', confirmedAt:now, venue:{id:'group-place'}},
    {id:'unbound', requestId:'missing', confirmedAt:now, venue:{id:'group-place'}},
    {id:'one-to-one', requestId:'individual-1', confirmedAt:now - 2 * minutes, venue:{id:'cafe'}},
  ];
  const result = pulse.canonicalMeetings(meetings, posts, approvals);
  assert.deepEqual(result.map(meeting => meeting.id), ['recent', 'one-to-one']);
  assert.equal(result[0].postId, 'group');
  assert.equal(result[0].requestId, undefined);
  assert.equal(result[1].requestId, 'individual-1');
});
