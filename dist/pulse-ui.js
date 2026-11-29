'use strict';

const pulseDurations = [30, 60, 90];
const pulseRadii = [300, 500, 1000];

function closeDiscoveryFilters() {
  const filters = $('.pulse-filter');
  if (!filters.open) return;
  filters.open = false;
  filters.querySelector('summary').focus({preventScroll: true});
}

function publishChoices() {
  modal(`<h2 class="modal-head">מה לפרסם?</h2>
    <div class="pulse-choice-grid">
      <button id="needBtn" class="secondary">אני צריך/ה</button>
      <button id="offerBtn" class="secondary">אני מציע/ה</button>
    </div>`);
  focusHeading();
  $('#needBtn').onclick = () => create('NEED');
  $('#offerBtn').onclick = () => create('OFFER');
}

function timeRemaining(end, now = Date.now()) {
  const remaining = Math.max(0, Math.ceil((end - now) / 60000));
  if (!remaining) return 'הזמן הסתיים';
  return remaining >= 60 ? `נותרו ${Math.floor(remaining / 60)} ש׳ ו־${remaining % 60} דק׳` : `נותרו ${remaining} דק׳`;
}

function clockAt(time) {
  return new Date(time).toLocaleTimeString('he-IL', {hour: '2-digit', minute: '2-digit', hour12: false});
}

function renderPulse() {
  const count = PulseModel.around(state.area).length;
  $('#pulseCount').textContent = count ? `${count} פנויים סביבך עכשיו` : 'אין פנויים באזור שנבחר';
  const active = PulseModel.available(state.availability, Date.now());
  $('#pulseStart').textContent = active ? 'הזמינות שלי' : 'אני פנוי/ה עכשיו';
  const status = $('#pulseStatus');
  status.hidden = !active;
  if (active) status.textContent = pulseAvailabilityLine(state.availability);
}

function pulseAvailabilityLine(availability) {
  return `${PulseModel.modes[availability.mode]} · עד ${clockAt(availability.until)} · ${availability.radius} מ׳ בהדגמה`;
}

function presenceDots() {
  const positions = [[43, 33], [64, 34], [35, 50], [63, 56], [44, 62], [48, 70], [84, 20]];
  return PulseModel.around(state.area).map((_, index) => {
    const [x, y] = positions[index];
    return `<span class="presence-dot" aria-hidden="true" style="left:${x}%;top:${y}%"></span>`;
  }).join('');
}

function orbitAttention(post, now = Date.now()) {
  const approved = post.group ? groupProgress(post, state.connections).approved :
    state.connections.filter(item => item.postId === post.id && ['ACCEPTED', 'COMPLETED'].includes(item.status)).length;
  const minutes = ((post.expires ?? Infinity) - now) / 60000;
  const ending = minutes > 0 && minutes <= 10;
  const urgent = isLastSpot(post, now) || minutes > 0 && minutes <= 35;
  return {approved, ending, scale: urgent ? 1.055 : approved ? 1 : .96};
}

function activityNames(post) {
  const publicPeople = post.own ? ['המארגן: אני'] : [post.person.split(' (')[0]];
  if (post.id === 'basket' && state.demoGame.seats) {
    publicPeople.push('רותם');
    if (state.demoGame.seats > 1) publicPeople.push('גילי');
  }
  for (const request of state.connections) {
    if (request.postId === post.id && ['ACCEPTED', 'COMPLETED'].includes(request.status)) {
      const name = request.incoming ? request.person.split(' (')[0] : 'אני';
      if (!publicPeople.includes(name)) publicPeople.push(name);
    }
  }
  return publicPeople;
}

function activityPeople(post) {
  const publicPeople = activityNames(post);
  const isHelp = post.kind === 'help' || ['loan', 'help'].includes(post.category);
  const distance = {coffee: 300, basket: 450, walk: 250, drill: 600, plants: 800}[post.id];
  const venueOptions = PulseModel.venuesFor(post.category === 'coffee' ? 'coffee' : post.group ? 'activity' : 'walk');
  return `<div class="activity-people"><strong>${post.group ? 'מי בפנים' : 'מי פרסם'}</strong>
    <ul class="pulse-people">${publicPeople.map(name => personChip({name, verified: name === 'רותם',
      signal: name === 'רותם' ? 'הגיע בזמן' : ''})).join('')}</ul>
    ${distance && state.area !== 'אונליין' ? `<p class="hint">כ־${distance} מ׳ · מרחק לדוגמה</p>` : ''}
    ${isHelp || post.area === 'אונליין' ? '' :
      `<p class="hint">מקומות ציבוריים לדוגמה: ${venueOptions.map(venue => esc(venue.title)).join(' או ')}</p>`}
  </div>`;
}

function personChip(person) {
  return `<li class="pulse-person"><span class="pulse-initial" aria-hidden="true">${esc(person.name[0])}</span>
    <span>${esc(person.name)}${person.verified ? ' <span title="אימות מדומה" aria-label="אימות מדומה">✓</span>' : ''}
    ${person.signal ? `<small>${esc(person.signal)}</small>` : ''}</span></li>`;
}

function availabilityForm() {
  const before = state.availability;
  modal(`<h2 class="modal-head">כמה זמן פנוי לך?</h2>
    <p class="hint">הזמינות משמשת להתאמה בדמו ונכבית אוטומטית בסיום הזמן.</p>
    <form id="availabilityForm">
      <label for="pulseDuration">משך</label>
      <select id="pulseDuration">${options(pulseDurations.map(value => ({id:String(value), label:`${value} דקות`})), String(before?.duration ?? 60))}</select>
      <label for="pulseMode">מה מתאים?</label>
      <select id="pulseMode">${options(Object.entries(PulseModel.modes).map(([id,label]) => ({id,label})), before?.mode || 'coffee')}</select>
      <label for="pulseRadius">רדיוס באזור שבחרת</label>
      <select id="pulseRadius">${options(pulseRadii.map(value => ({id:String(value),label:`עד ${value} מ׳ בהדגמה`})), String(before?.radius ?? 500))}</select>
      <div class="form-actions"><button class="primary">הפעלת זמינות</button></div>
    </form>`);
  focusHeading();
  $('#availabilityForm').onsubmit = event => {
    event.preventDefault();
    const duration = Number($('#pulseDuration').value);
    const radius = Number($('#pulseRadius').value);
    const mode = $('#pulseMode').value;
    if (!pulseDurations.includes(duration) || !pulseRadii.includes(radius) || !Object.hasOwn(PulseModel.modes, mode)) return;
    const now = Date.now();
    const availability = {duration, mode, radius, area: state.area, until: now + duration * 60000};
    const suggestion = PulseModel.propose(availability, now);
    state.availability = {...availability, suggestion};
    save();
    render();
    showPulseAvailability();
  };
}

function showPulseAvailability() {
  const availability = state.availability;
  const now = Date.now();
  if (!PulseModel.available(availability, now)) {
    availabilityForm();
    return;
  }
  const suggestion = availability.suggestion;
  const offer = suggestion?.start > now ? suggestion : null;
  modal(`<h2 class="modal-head">${offer ? 'יש הצעה למפגש' : 'הזמינות שלך פעילה'}</h2>
    <p class="modal-sub">${esc(pulseAvailabilityLine(availability))}</p>
    ${offer ? `<p>${offer.people.length === 1 ? 'יש שכן אחד פנוי' : `יש עוד ${offer.people.length} פנויים`} ל${esc(PulseModel.modes[availability.mode])}
      עד כ־${Math.max(...offer.people.map(person => person.meters))} מ׳ בהדגמה.</p>
      ${meetingProposal(offer)}` : '<p class="notice">אין הצעה פעילה כרגע. אפשר להרחיב את הרדיוס או לשנות מה בא לך לעשות.</p>'}
    <div class="workflow-actions">
      <button id="editAvailability" class="secondary">שינוי הזמינות</button>
      <button id="endAvailability" class="secondary">סיום הזמינות</button>
    </div>`);
  focusHeading();
  $('#editAvailability').onclick = availabilityForm;
  $('#endAvailability').onclick = () => {
    state.availability = null;
    save();
    render();
    close();
    $('#pulseStart').focus();
  };
  if (offer) bindMeetingProposal(offer, (venue, agreedAt) => {
    if (state.availability !== availability || !PulseModel.available(availability, agreedAt)) return;
    state.availability = null;
    confirmPulseMeeting({title: PulseModel.modes[availability.mode] + ' בשכונה', people: offer.people,
      venue, start: offer.start, confirmedAt: agreedAt});
  });
}

function meetingProposal(offer) {
  return `<ul class="pulse-people">${offer.people.map(personChip).join('')}</ul>
    <form id="meetingProposal">
      <label for="venueSelect">איפה נפגשים ב־<bdi>${clockAt(offer.start)}</bdi>?</label>
      <select id="venueSelect">${options(offer.venues.map(venue => ({id:venue.id,label:venue.title})), offer.venues[0].id)}</select>
      <p class="hint">המשתתפים והמקומות מדומים. אישור מדמה הסכמה של שני הצדדים.</p>
      <button class="primary">אישור המפגש בהדגמה</button>
    </form>`;
}

function bindMeetingProposal(offer, confirm) {
  $('#meetingProposal').onsubmit = event => {
    event.preventDefault();
    const now = Date.now();
    const venue = offer.venues.find(item => item.id === $('#venueSelect').value);
    if (!venue || offer.start <= now) {
      toast('ההצעה פגה. פתחו הצעה חדשה.');
      return;
    }
    confirm(venue, now);
  };
}

function confirmPulseMeeting(meeting) {
  const record = {...meeting, id: crypto.randomUUID(), travel: '', notes: []};
  state.meetings.unshift(record);
  save();
  render();
  showMeeting(record.id);
}

function meetingForRequest(request, post) {
  const existing = state.meetings.find(item => item.requestId === request.id && !item.cancelled);
  if (existing) { showMeeting(existing.id); return; }
  if (request.status !== 'ACCEPTED' || !post || post.cancelled || state.blocked.includes(post.id)) return;
  const start = post.group ? Date.parse(post.group.start) : Date.now() + 10 * 60000;
  if (start <= Date.now() || post.group && !groupProgress(post, state.connections).scheduled) return;
  const places = post.group ? [{id:'group-place', title:'נקודת המפגש שקבע המארגן', spot:post.group.place}] :
    PulseModel.venuesFor(post.category === 'coffee' ? 'coffee' : 'walk');
  const people = post.group ? activityNames(post).filter(name => name !== 'אני' && name !== 'המארגן: אני')
    .map(name => ({name})) : [{name: request.person.split(' (')[0]}];
  const offer = {people, start, venues: places};
  modal(`<h2 class="modal-head">סוגרים מפגש</h2><p class="modal-sub">${esc(post.title)}</p>${meetingProposal(offer)}`);
  focusHeading();
  bindMeetingProposal(offer, (venue, confirmedAt) => {
    const current = allPosts().find(item => item.id === request.postId);
    if (request.status !== 'ACCEPTED' || !current || current.cancelled || state.blocked.includes(post.id) ||
        current.group && !groupProgress(current, state.connections).scheduled) return;
    confirmPulseMeeting({requestId: request.id, title: post.title, people: offer.people, venue, start, confirmedAt});
  });
}

function meetingCancelled(meeting) {
  if (meeting.cancelled) return true;
  if (!meeting.requestId) return false;
  const request = state.connections.find(item => item.id === meeting.requestId);
  if (!request || !['ACCEPTED', 'COMPLETED'].includes(request.status)) return true;
  if (meeting.arrivedAt || meeting.start <= Date.now()) return false;
  const post = allPosts().find(item => item.id === request.postId);
  return Boolean(post?.group && !groupProgress(post, state.connections).scheduled);
}

function showMeeting(id) {
  pruneMeetingNotes();
  const prior = state.meetings.find(item => item.id === id);
  if (!prior) return;
  const now = Date.now();
  const cancelled = meetingCancelled(prior);
  const meeting = {...prior, cancelled};
  const chatOpen = PulseModel.canSendNote(meeting, now);
  const canTravel = !cancelled && !meeting.arrivedAt && now <= meeting.start + 3600000;
  modal(`<h2 class="modal-head">כרטיס מפגש</h2>
    <p class="modal-sub">${esc(meeting.title)} · הדגמה</p>
    <div class="group-progress">
      <strong>${cancelled ? 'המפגש בוטל' : meeting.travel || 'המפגש נקבע'}</strong>
      <span>${esc(dateLabel(meeting.start))} · <span data-countdown="${meeting.start}">${timeRemaining(meeting.start, now)}</span></span>
      ${cancelled ? '' : `<span>${esc(meeting.venue.title)} · ${esc(meeting.venue.spot)}</span>`}
    </div>
    <ul class="pulse-people">${meeting.people.map(personChip).join('')}</ul>
    ${canTravel ? `<div class="workflow-actions pulse-trip">
      ${['בדרך', '5 דקות איחור', 'הגעתי'].map(status => `<button class="secondary" data-trip="${esc(status)}"
        aria-pressed="${meeting.travel === status}">${esc(status)}</button>`).join('')}
    </div>` : ''}
    ${!cancelled && !meeting.arrivedAt && now < meeting.start + 3600000 ? '<button id="cancelPulseMeeting" class="secondary">ביטול המפגש</button>' : ''}
    ${chatOpen ? `<div id="meetingNotes"><p class="hint">תיאום קצר עד ${clockAt(PulseModel.chatUntil(meeting))}</p>
      <ul class="workflow-list">${meeting.notes.map(note => `<li class="workflow-item">${esc(note)}</li>`).join('')}</ul>
      <form id="meetingNoteForm" class="chat-form">
        <input id="meetingNote" aria-label="הודעת תיאום" class="field" maxlength="160" required placeholder="הודעה קצרה…">
        <button class="primary">שליחה</button>
      </form></div>` : '<p class="hint">חלון ההודעות הקצר למפגש סגור.</p>'}
    <div class="workflow-actions"><button id="meetingBack" class="secondary" data-meeting="${esc(meeting.id)}">לשלי</button></div>`);
  focusHeading();
  $('#meetingBack').onclick = mySpace;
  $$('[data-trip]').forEach(button => button.onclick = () => {
    if (!meetingCancelled(prior) && PulseModel.setTravelStatus(prior, button.dataset.trip, Date.now())) save();
    showMeeting(id);
  });
  if ($('#cancelPulseMeeting')) $('#cancelPulseMeeting').onclick = () => {
    prior.cancelled = true;
    save();
    showMeeting(id);
  };
  if ($('#meetingNoteForm')) $('#meetingNoteForm').onsubmit = event => {
    event.preventDefault();
    const note = $('#meetingNote').value.trim();
    if (note && !meetingCancelled(prior) && PulseModel.canSendNote(prior, Date.now())) {
      prior.notes = [...prior.notes, note].slice(-8);
      save();
    }
    showMeeting(id);
  };
}

function pruneMeetingNotes(now = Date.now()) {
  let changed = false;
  for (const meeting of state.meetings) if (meeting.notes.length &&
      (meetingCancelled(meeting) || !PulseModel.canSendNote(meeting, now))) {
    meeting.notes = [];
    changed = true;
  }
  if (changed) save();
  return changed;
}

function updatePulseTimers() {
  const now = Date.now();
  $$('[data-countdown]').forEach(item => { item.textContent = timeRemaining(Number(item.dataset.countdown), now); });
  if (state.availability && !PulseModel.available(state.availability, now)) {
    state.availability = null;
    save();
    renderPulse();
  }
  pruneMeetingNotes(now);
  if ($('#meetingNoteForm')) {
    const active = state.meetings.find(meeting => meeting.id === $('#meetingBack')?.dataset.meeting);
    if (active && (meetingCancelled(active) || !PulseModel.canSendNote(active, now))) showMeeting(active.id);
  }
}

function pulseWeekLabel(now = Date.now()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  const people = new Set(state.meetings.filter(meeting => !meetingCancelled(meeting) && meeting.arrivedAt >= start.getTime())
    .flatMap(meeting => meeting.people.map(person => person.id || person.name)));
  return people.size === 1 ? 'השבוע הגעת למפגש עם שכן אחד בהדגמה' :
    `השבוע הגעת למפגשים עם ${people.size} שכנים בהדגמה`;
}

function pulseTodayMarkup() {
  const today = new Date().toDateString();
  const items = state.meetings.filter(meeting => meeting.start >= Date.now() ||
    new Date(meeting.start).toDateString() === today).map(meeting => `<li class="workflow-item">
      <div><strong>${esc(meeting.title)}</strong><small>${meetingCancelled(meeting) ? 'בוטל' :
        esc(meeting.travel || 'נקבע')} · ${esc(dateLabel(meeting.start))}</small></div>
      <button class="secondary" data-meeting="${esc(meeting.id)}">פתיחת כרטיס מפגש</button>
    </li>`);
  if (PulseModel.available(state.availability, Date.now())) {
    items.unshift(`<li class="workflow-item"><div><strong>פנוי/ה עכשיו</strong><small>${esc(pulseAvailabilityLine(state.availability))}</small></div>
      <button id="todayAvailability" class="secondary">פתיחת הזמינות</button></li>`);
  }
  return workflowSection('היום', [...pendingActions(), ...items], 'כשתאשרו מפגש, הוא יופיע כאן.');
}

function bindPulseToday() {
  $$('[data-meeting]').forEach(button => button.onclick = () => showMeeting(button.dataset.meeting));
  if ($('#todayAvailability')) $('#todayAvailability').onclick = showPulseAvailability;
}
