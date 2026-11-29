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
