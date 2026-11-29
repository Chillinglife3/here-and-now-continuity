'use strict';

const PulseModel = (() => {
  const minutes = 60000;
  const modes = {
    coffee: 'קפה', walk: 'הליכה', talk: 'שיחה', activity: 'פעילות', quiet: 'בשקט ביחד',
  };
  const neighbors = [
    {id: 'maya', name: 'מאיה', area: 'מרכז ראשון', mode: 'coffee', meters: 300, verified: true, signal: 'היה כיף'},
    {id: 'omer', name: 'עומר', area: 'מרכז ראשון', mode: 'coffee', meters: 470, verified: false},
    {id: 'noa', name: 'נועה', area: 'מרכז ראשון', mode: 'walk', meters: 240, verified: true, signal: 'הגיעה בזמן'},
    {id: 'lior', name: 'ליאור', area: 'רקפות', mode: 'walk', meters: 650, verified: true},
    {id: 'tal', name: 'טל', area: 'רקפות', mode: 'talk', meters: 350, verified: false},
    {id: 'rotem', name: 'רותם', area: 'נחלת יהודה', mode: 'activity', meters: 750, verified: true, signal: 'הגיע בזמן'},
    {id: 'roni', name: 'רוני', area: 'נחלת יהודה', mode: 'quiet', meters: 550, verified: false},
  ];
  const venues = [
    {id: 'cafe', title: 'בית קפה שכונתי', spot: 'הכניסה הראשית לבית הקפה'},
    {id: 'garden', title: 'הגינה השכונתית', spot: 'ליד השער הראשי של הגינה'},
    {id: 'center', title: 'מרכז קהילתי', spot: 'הכניסה הראשית למרכז'},
    {id: 'court', title: 'מגרש שכונתי', spot: 'ליד השער הצפוני של המגרש'},
  ];

  function around(area) {
    // All people and distances are fixtures. The city includes its three demo neighborhoods.
    return area === 'ראשון לציון' ? neighbors : neighbors.filter(person => person.area === area);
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
    return {area: availability.area, people, start, venues: venuesFor(availability.mode)};
  }

  function refreshAvailability(availability, area, now, retry = false) {
    if (!available(availability, now)) return null;
    if (availability.area === area && !retry) return availability;
    const current = {...availability, area};
    return {...current, suggestion: propose(current, now)};
  }

  function canConfirmOffer(availability, offer, area, now) {
    return Boolean(available(availability, now) && availability.suggestion === offer &&
      availability.area === area && offer?.area === area && offer.start > now && offer.start < availability.until);
  }

  function canonicalMeetings(meetings, posts, connections) {
    const groupPostIds = new Set(posts.filter(post => post.group).map(post => post.id));
    const requests = new Map(connections.map(request => [request.id, request]));
    const latest = new Map();
    const individual = [];
    for (const meeting of meetings) {
      const postId = meeting.postId || requests.get(meeting.requestId)?.postId;
      if (!groupPostIds.has(postId) && !meeting.postId && meeting.venue.id !== 'group-place') {
        individual.push(meeting);
        continue;
      }
      // A legacy group linked to a deleted post cannot be used to reveal its old meeting point.
      if (!postId) continue;
      const prior = latest.get(postId);
      const cancelled = Boolean(meeting.cancelled);
      if (!prior || Number(prior.cancelled) > Number(cancelled) ||
          prior.cancelled === cancelled && meeting.confirmedAt > prior.confirmedAt) {
        const {requestId, ...record} = meeting;
        latest.set(postId, {...record, postId, cancelled});
      }
    }
    return [...individual, ...latest.values()].sort((left, right) => right.confirmedAt - left.confirmedAt);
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

  return {modes, venues, around, available, venuesFor, propose, refreshAvailability, canConfirmOffer,
    canonicalMeetings, chatUntil, canSendNote, setTravelStatus};
})();
if (typeof module !== 'undefined') module.exports = PulseModel;
