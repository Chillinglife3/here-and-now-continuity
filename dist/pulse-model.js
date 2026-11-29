'use strict';

const PulseModel = (() => {
  const minutes = 60000;
  const modes = {
    coffee: 'קפה', walk: 'הליכה', talk: 'שיחה', activity: 'פעילות', quiet: 'בשקט ביחד',
  };
  const neighbors = [
    {id: 'maya', name: 'מאיה', mode: 'coffee', meters: 300, verified: true, signal: 'היה כיף'},
    {id: 'omer', name: 'עומר', mode: 'coffee', meters: 470, verified: false},
    {id: 'noa', name: 'נועה', mode: 'walk', meters: 240, verified: true, signal: 'הגיעה בזמן'},
    {id: 'lior', name: 'ליאור', mode: 'walk', meters: 650, verified: true},
    {id: 'tal', name: 'טל', mode: 'talk', meters: 350, verified: false},
    {id: 'rotem', name: 'רותם', mode: 'activity', meters: 750, verified: true, signal: 'הגיע בזמן'},
    {id: 'roni', name: 'רוני', mode: 'quiet', meters: 550, verified: false},
  ];
  const venues = [
    {id: 'cafe', title: 'בית קפה שכונתי', spot: 'הכניסה הראשית לבית הקפה'},
    {id: 'garden', title: 'הגינה השכונתית', spot: 'ליד השער הראשי של הגינה'},
    {id: 'center', title: 'מרכז קהילתי', spot: 'הכניסה הראשית למרכז'},
    {id: 'court', title: 'מגרש שכונתי', spot: 'ליד השער הצפוני של המגרש'},
  ];

  function around(area) {
    // All people and distances are fixtures, including after changing the area.
    return area === 'אונליין' ? [] : neighbors;
  }

  function available(availability, now) {
    return Boolean(availability && availability.until > now);
  }

  function venuesFor(mode) {
    if (mode === 'coffee') return [venues[0], venues[2]];
    if (mode === 'activity') return [venues[3], venues[1]];
    return [venues[1], venues[2]];
  }

  function propose(availability, now) {
    if (!available(availability, now)) return null;
    const people = around(availability.area)
      .filter(person => person.mode === availability.mode && person.meters <= availability.radius)
      .slice(0, 2);
    const start = Math.ceil((now + 5 * minutes) / (5 * minutes)) * 5 * minutes;
    if (!people.length || start >= availability.until) return null;
    return {people, start, venues: venuesFor(availability.mode)};
  }

  function chatUntil(meeting) {
    return Math.min(meeting.start, meeting.confirmedAt + 15 * minutes);
  }

  function canSendNote(meeting, now) {
    return Boolean(meeting && !meeting.cancelled && now < chatUntil(meeting));
  }

  function setTravelStatus(meeting, status, now) {
    if (meeting.cancelled || meeting.arrivedAt || now > meeting.start + 60 * minutes) return false;
    if (!['בדרך', '5 דקות איחור', 'הגעתי'].includes(status)) return false;
    meeting.travel = status;
    if (status === 'הגעתי') meeting.arrivedAt = now;
    return true;
  }

  return {modes, venues, around, available, venuesFor, propose, chatUntil, canSendNote, setTravelStatus};
})();
if (typeof module !== 'undefined') module.exports = PulseModel;
