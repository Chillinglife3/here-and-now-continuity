'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>(['string','number','boolean'].includes(typeof s)?String(s):'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='here-now-prototype-v1';
const demoAreas = ['ראשון לציון', 'מרכז ראשון', 'רקפות', 'נחלת יהודה', 'חולון', 'אונליין'];
const seed=[
{id:'coffee',category:'coffee',title:'קפה ושיחה טובה',short:'קפה ושיחה',text:'יש לי שעה פנויה היום. מי רוצה להיפגש לקפה ולשיחה טובה? נקבע יחד מקום ציבורי באזור.',type:'NEED',family:'purple',icon:'☕',time:'עכשיו',area:'מרכז ראשון',person:'נועה',action:'מתאים לי',capacity:1},
{id:'basket',category:'sport',title:'חסר לנו שחקן לכדורסל',short:'מי בא לכדורסל?',text:'מחפשים עוד שחקן או שחקנית למשחק ידידותי. כל הרמות מתקבלות. המגרש המדויק יתואם אחרי אישור.',type:'NEED',family:'orange',icon:'◉',time:'היום',area:'ראשון לציון',person:'עומר',action:'אני מצטרף',capacity:2},
{id:'drill',category:'loan',title:'מקדחה להשאלה',short:'מקדחה להשאלה',text:'יש לי מקדחה פנויה להשאלה עד מחר. אפשר לתאם איסוף והחזרה בשיחה. ללא תשלום.',type:'OFFER',family:'green',icon:'⚒',time:'היום',area:'רקפות',person:'דניאל',action:'אני מעוניין',capacity:1},
{id:'walk',category:'outdoors',title:'סיבוב בפארק עם הכלבים',short:'סיבוב עם הכלבים',text:'יוצאים לטיול רגוע בפארק בשעה הקרובה. נעים להכיר שכנים חדשים, גם על ארבע.',type:'NEED',family:'yellow',icon:'♧',time:'בשעה הקרובה',area:'ראשון לציון',person:'מאיה',action:'אני מצטרף',capacity:3},
{id:'plants',category:'help',title:'ייחורים מחפשים בית',short:'ייחורים למסירה',text:'כמה ייחורי פוטוס קטנים למסירה באהבה. אפשר גם לקבל טיפ קטן לגידול. האיסוף בתיאום.',type:'OFFER',family:'green',icon:'❋',time:'מחר',area:'נחלת יהודה',person:'רוני',action:'אני מעוניין',capacity:4},
{id:'english',category:'learning',title:'מתרגלים אנגלית יחד',short:'אנגלית בלי לחץ',text:'חצי שעה של שיחה באנגלית, בלי ציונים ובלי לחץ. אפשר אונליין. מחפשת שותף או שותפה לתרגול.',type:'NEED',family:'blue',icon:'Aa',time:'היום',area:'אונליין',person:'ליה',action:'מתאים לי',capacity:1}];
let stored = {};
let storedNeedsRepair = false;
try {
  const raw = localStorage.getItem(KEY);
  stored = raw === null ? {} : JSON.parse(raw);
  storedNeedsRepair = raw !== null && (!isLocalObject(stored) || isLocalObject(stored.draft) &&
    (Object.hasOwn(stored.draft, 'text') || Object.hasOwn(stored.draft, 'place')));
} catch { storedNeedsRepair = true; }

function isLocalObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function hasLocalStrings(value, keys) {
  return isLocalObject(value) && keys.every(key => typeof value[key] === 'string');
}

function localRecords(value, validate) {
  return Array.isArray(value) ? value.filter(validate) : [];
}

function localTime(value) {
  return Number.isFinite(value) && Number.isFinite(new Date(value).getTime());
}

function draftPreferences(value) {
  const fields = ['kind', 'type', 'category', 'time', 'area', 'start', 'target'];
  if (!isLocalObject(value)) return {};
  const preferences = Object.fromEntries(fields.filter(field => typeof value[field] === 'string')
    .map(field => [field, value[field]]));
  if (value.categoryChosen === true) preferences.categoryChosen = true;
  return preferences;
}

function initialState(data = {}) {
  if (!isLocalObject(data)) data = {};
  const area = demoAreas.includes(data.area) ? data.area : 'ראשון לציון';
  const now = Date.now();
  const savedAvailability = data.availability;
  let availability = null;
  if (isLocalObject(savedAvailability) && [30, 60, 90].includes(savedAvailability.duration) &&
      [300, 500, 1000].includes(savedAvailability.radius) && typeof savedAvailability.mode === 'string' &&
      Object.hasOwn(PulseModel.modes, savedAvailability.mode) && localTime(savedAvailability.until) &&
      savedAvailability.until > now) {
    const {duration, radius, mode, until} = savedAvailability;
    const oldStart = savedAvailability.suggestion?.start;
    availability = {duration, radius, mode, until, area, suggestion: null};
    if (savedAvailability.area !== area) availability.suggestion = PulseModel.propose(availability, now);
    // Reconstruct the offer from demo fixtures instead of trusting names or venues in storage.
    else if (localTime(oldStart) && oldStart < until) {
      const offer = PulseModel.propose(availability, oldStart - 5 * 60000);
      if (offer) availability.suggestion = {...offer, start: oldStart};
    }
  }
  return {
    posts: localRecords(data.posts, value => hasLocalStrings(value, ['id', 'title', 'text', 'person', 'area']) &&
      (!value.expires || localTime(value.expires)) &&
      (!value.window || localTime(value.window.start) && localTime(value.window.end)) &&
      (!value.group || hasLocalStrings(value.group, ['start', 'place']) && Number.isFinite(Date.parse(value.group.start)) &&
        Number.isInteger(value.group.target) && value.group.target >= 2 && value.group.target <= 8))
      .map(post => ({...post, capacity: Number.isInteger(post.capacity) && post.capacity > 0 ? post.capacity : post.group?.target ?? 1,
        time: typeof post.time === 'string' ? post.time : 'היום'})),
    connections: localRecords(data.connections, value => hasLocalStrings(value, ['id', 'postId', 'title', 'person']) &&
      ['PENDING', 'ACCEPTED', 'COMPLETED', 'CANCELLED', 'WITHDRAWN', 'DECLINED'].includes(value.status))
      .map(request => ({...request, messages: localRecords(request.messages, value => hasLocalStrings(value, ['text'])),
        coordination: hasLocalStrings(request.coordination, ['pickup', 'place']) &&
          (!request.coordination.loan || typeof request.coordination.returnAt === 'string') ? request.coordination : undefined})),
    intents: localRecords(data.intents, value => hasLocalStrings(value, ['id', 'text', 'category', 'kind', 'time', 'area', 'type']) &&
      DemoModel.categories.some(category => category.id === value.category) &&
      localTime(value.window?.start) && localTime(value.window?.end)),
    blocked: localRecords(data.blocked, value => typeof value === 'string'),
    reports: localRecords(data.reports, isLocalObject), draft: draftPreferences(data.draft),
    waitlist: localRecords(data.waitlist, value => hasLocalStrings(value, ['postId', 'status']) &&
      (value.status !== 'OFFERED' || localTime(value.offerUntil))),
    availability,
    meetings: localRecords(data.meetings, value => hasLocalStrings(value, ['id', 'title']) && localTime(value.start) &&
      localTime(value.confirmedAt) && hasLocalStrings(value.venue, ['id', 'title', 'spot']))
      .map(meeting => ({...meeting, cancelled: Boolean(meeting.cancelled),
        travel: ['בדרך', '5 דקות איחור', 'הגעתי'].includes(meeting.travel) ? meeting.travel : '',
        arrivedAt: localTime(meeting.arrivedAt) ? meeting.arrivedAt : undefined,
        people: localRecords(meeting.people, value => hasLocalStrings(value, ['name'])),
        notes: localRecords(meeting.notes, value => typeof value === 'string').slice(-8)})),
    demoGame: localTime(data.demoGame?.start) && Number.isInteger(data.demoGame?.seats) &&
      data.demoGame.seats >= 0 && data.demoGame.seats <= 2 ? data.demoGame : {start: Date.now() + 45 * 60000, seats: 1},
    area, reduce: Boolean(data.reduce),
  };
}
let state = initialState(stored);
let matchingIntent = null;
const displayedAttendance = new Map();
let matchReasons = new Map();
const {categories, suggestIntent, isOpenStatus, isAvailable, groupProgress, rankMatches,
  coordinationValid, inDiscoveryMode, startsSoon, lastSpot, advanceWaitlist} = DemoModel;
let view='orbit',mode='you',selected='coffee',emptyMode=false,query='',draft=state.draft;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({...state, draft: draftPreferences(draft)})); }
  catch { toast('האחסון המקומי אינו זמין. השינויים נשמרים רק עד סגירת הדף.'); }
}
function allPosts() {
  const {start, seats} = state.demoGame;
  return [...state.posts, ...seed.map(post => post.id === 'basket' ? {
    ...post, expires: start, time: dateLabel(start),
    group: {start: new Date(start).toISOString(), target: 2, demoSeats: seats, place: 'שער צפוני של המגרש'},
  } : post)];
}

function activeStandby(postId) {
  return state.waitlist.find(entry => entry.postId === postId &&
    ['WAITING', 'OFFERED'].includes(entry.status));
}

function syncWaitlist(now = Date.now()) {
  let changed = false;
  for (const id of new Set(state.waitlist.filter(entry =>
    ['WAITING', 'OFFERED'].includes(entry.status)).map(entry => entry.postId))) {
    const post = allPosts().find(item => item.id === id) || {id, cancelled: true};
    changed = advanceWaitlist(post, state.waitlist, state.connections, state.blocked, now) || changed;
  }
  if (changed) save();
  return changed;
}

function canJoin(post, now = Date.now()) {
  return isAvailable(post, state.connections, state.blocked, now) && !activeStandby(post.id);
}

function isLastSpot(post, now = Date.now()) {
  return lastSpot(post, state.connections, state.blocked, now) && !activeStandby(post.id);
}

function posts() {
  return allPosts().filter(post => !post.cancelled && !state.blocked.includes(post.id) &&
    (!post.expires || post.expires > Date.now()));
}

function visible() {
  if (emptyMode) return [];
  if (matchingIntent) {
    const matches = rankMatches(matchingIntent, allPosts(), state.connections, state.blocked, Date.now(), timeWindowFor);
    matchReasons = new Map(matches.map(match => [match.post.id, match.reason]));
    return matches.map(match => match.post);
  }
  const now = Date.now();
  return posts().filter(post => inDiscoveryMode(post, mode, state.area, now) &&
    (!query || `${post.title} ${post.text} ${post.area}`.includes(query)))
    .sort((left, right) => Number(isLastSpot(right, now) && startsSoon(right, now)) -
      Number(isLastSpot(left, now) && startsSoon(left, now)));
}

function timeWindowFor(item) {
  if (item.group) {
    const start = Date.parse(item.group.start);
    return {start, end: start + 3600000};
  }
  if (item.window) return item.window;
  return {start: item.time === 'מחר' ? expiry('היום') : Date.now(), end: item.expires ?? expiry(item.time)};
}

function toast(t){$('#toast').textContent=t;$('#toast').classList.add('visible');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4000)}
function modal(html){$('#modal').removeAttribute('aria-labelledby');$('#modalBody').innerHTML=html;if(!$('#modal').open)$('#modal').showModal()}
function close(){ $('#modal').close() }
$('#closeModal').onclick=close;$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
function render() {
  syncPulseAvailability();
  syncWaitlist();
  renderPulse();
  document.body.classList.toggle('reduce-motion', state.reduce);
  $('#areaName').textContent = state.area;
  $('#badge').textContent = state.connections.reduce((count, item) => count + unreadMessages(item), 0) || '';
  const list = visible();
  if (!list.some(post => post.id === selected)) selected = list[0]?.id;

  renderMatchContext(list.length);
  const world = $('#world');
  world.classList.toggle('showing-orbit', view === 'orbit' && list.length > 0);
  const globalResults = !matchingIntent && list.some(post => !inDiscoveryMode(post, 'near', state.area, Date.now()));
  const resultScope = globalResults ? '<div class="pulse-result-scope"><span>כולל פעילויות לדוגמה מאזורים אחרים</span>' +
    (PulseModel.around(state.area).length === 0 ? '<button id="changeDiscoveryArea" class="secondary">בחירת אזור אחר</button>' : '') + '</div>' : '';
  $('#resultCount').textContent = list.length === 1 ? 'פעילות אחת לדוגמה' : `${list.length} פעילויות לדוגמה`;
  $('#emptyBtn').textContent = emptyMode ? 'חזרה לפעילויות הדגמה' : 'התנסות במצב ללא פעילות';

  if (!list.length) {
    world.innerHTML = `<div class="empty">
      <span aria-hidden="true">◎</span>
      <h3>${matchingIntent ? 'אין התאמה כרגע' : 'לא נמצאו פעילויות'}</h3>
      <p>${matchingIntent ? (matchingIntent.window.end <= Date.now() ? 'אפשר לפתוח כוונה חדשה בחלון זמן אחר.' : matchingIntent.id ? 'הכוונה שמורה ב״שלי״. אפשר לבדוק שוב בהמשך.' : 'אפשר לשמור את הכוונה ולבדוק שוב בהמשך.') : 'כדאי להרחיב את החיפוש או לפרסם פעילות משלך.'}</p>
      ${matchingIntent && !matchingIntent.id && matchingIntent.window.end > Date.now() ? '<button id="keepIntent" class="primary">שמירת כוונה פתוחה</button>' : ''}
      <button id="resetFilters" class="secondary">הרחבת החיפוש</button>
      <button id="changeDiscoveryArea" class="secondary">בחירת אזור אחר</button>
      <button id="emptyPublish" class="primary">פרסום כוונה חדשה</button>
    </div>`;
    $('#resetFilters').onclick = () => {
      matchingIntent = null;
      emptyMode = false;
      query = '';
      $('#search').value = '';
      mode = 'you';
      setMode();
      save();
      render();
    };
    $('#emptyPublish').onclick = () => create();
    if ($('#keepIntent')) $('#keepIntent').onclick = keepIntent;
  } else if (view === 'feed') {
    world.innerHTML = `${resultScope}<ul class="feed">${list.map(post => `
      <li>
        <button class="feed-item ${post.id === selected ? 'chosen' : ''}" data-post="${esc(post.id)}"
          aria-pressed="${post.id === selected}">
          <span class="mini ${esc(post.family)}" aria-hidden="true">${discoveryIcon(post)}</span>
          <span class="feed-copy">
            <span class="feed-type">${post.type === 'NEED' ? 'בקשה' : 'הצעה'}</span>
            <strong>${esc(post.title)}</strong>
            <small>${esc(discoveryTime(post))} · ${esc(post.area)}</small>
            ${lastSpotLabel(post)}
            ${matchReason(post)}
          </span>
          <span class="feed-arrow" aria-hidden="true">‹</span>
        </button>
      </li>`).join('')}</ul>`;
  } else {
    const slots = [[55, 19, 29], [79, 43, 25], [23, 31, 27], [73, 73, 26], [23, 66, 26], [45, 88, 22]];
    world.innerHTML = `${resultScope}
      <div class="orbit pulse-orbit">
        ${presenceDots()}
        <div class="center" aria-label="כאן אני"><span class="person-icon" aria-hidden="true"></span></div>
        ${list.slice(0, slots.length).map((post, index) => {
          const [x, y, width] = slots[index];
          const type = post.type === 'NEED' ? 'בקשה' : 'הצעה';
          const single = isLastSpot(post);
          const attention = orbitAttention(post);
          const previous = displayedAttendance.get(post.id);
          displayedAttendance.set(post.id, attention.approved);
          const joined = previous !== undefined && previous < attention.approved;
          return `<button class="bubble ${esc(post.family)} ${attention.ending ? 'is-ending' : ''} ${joined ? 'is-joining' : ''} ${post.id === selected ? 'chosen' : ''}"
            data-post="${esc(post.id)}" style="left:${x}%;top:${y}%;width:${width * attention.scale}%;aspect-ratio:1"
            aria-pressed="${post.id === selected}" aria-label="${esc(post.title)}, ${type}, ${esc(discoveryTime(post))}${single ? ', חסר רק אחד' : ''}">
            <span class="icon" aria-hidden="true">${discoveryIcon(post)}</span>
            <strong>${esc(post.short || post.title)}</strong>
            ${single ? `<span class="orbit-last-spot">חסר רק אחד · <time>${esc(groupClock(post))}</time></span>` :
              `<small>${type} · ${esc(discoveryTime(post))}</small>`}
          </button>`;
        }).join('')}
      </div>
      ${list.length > slots.length ? '<p class="fine">מוצגות 6 כוונות. כל התוצאות זמינות ברשימה.</p>' : ''}`;
  }

  if ($('#changeDiscoveryArea')) $('#changeDiscoveryArea').onclick = () => chooseArea();
  $$('[data-post]').forEach(button => {
    button.onclick = () => {
      selected = button.dataset.post;
      render();
      if (view === 'feed' && innerWidth < 741) {
        showActivityDetail();
        return;
      }
      $$('[data-post]').find(item => item.dataset.post === selected)?.focus({preventScroll: true});
    };
  });
  renderSelectionPreview();
  renderDetail();
}

function discoveryTime(post) {
  if (!post.group) return post.time;
  const date = new Date(post.group.start);
  const day = date.toDateString() === new Date().toDateString() ? 'היום' :
    date.toLocaleDateString('he-IL', {day: 'numeric', month: 'numeric'});
  return `${day} ב־${groupClock(post)}`;
}

function groupClock(post) {
  return new Date(post.group.start).toLocaleTimeString('he-IL', {hour: '2-digit', minute: '2-digit'});
}

function lastSpotLabel(post) {
  return isLastSpot(post) ? '<small class="last-spot-label">חסר רק אחד</small>' : '';
}

function renderSelectionPreview() {
  const preview = $('#selectionPreview');
  const post = visible().find(item => item.id === selected);
  preview.hidden = !post || view !== 'orbit';
  if (preview.hidden) {
    preview.replaceChildren();
    return;
  }

  preview.innerHTML = `
    <button id="selectionDetails" class="selection-details" aria-describedby="selection-meta">
      <span class="selection-icon" aria-hidden="true">${discoveryIcon(post)}</span>
      <span><strong>${esc(post.title)}</strong><small id="selection-meta">${esc(discoveryTime(post))} · ${esc(post.area)}</small>${lastSpotLabel(post)}${matchReason(post)}</span>
      <span class="selection-arrow" aria-hidden="true">‹</span>
    </button>`;
  $('#selectionDetails').onclick = showActivityDetail;
}

function showActivityDetail() {
  $('#activity-title').focus({preventScroll: true});
  const reduceMotion = state.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('#detail').scrollIntoView({behavior: reduceMotion ? 'instant' : 'smooth', block: 'start'});
}

const discoveryIconIds = ['coffee', 'basket', 'drill', 'walk', 'plants', 'english'];

function discoveryIcon(post) {
  const index = discoveryIconIds.indexOf(post.id);
  if (index < 0) return activityIcon(post);
  return `<i class="drawn-icon" style="--icon-position:${index * 20}%"></i>`;
}

function activityIcon(post) {
  return post.id === 'basket' ? '🏀' : esc(post.icon);
}

function activitySummary(post, titleId, heading) {
  const organizerLabel = post.own ? 'פרסום שלך בהתנסות' : 'דמות לדוגמה · ללא אימות זהות';
  const capacity = post.capacity === 1 ? 'מקום אחד' : `${post.capacity} מקומות`;
  return `
    <div class="garden-hero">
      <div>
        <span class="garden-type">${post.type === 'NEED' ? 'בקשה' : 'הצעה'}</span>
        <${heading} id="${titleId}" class="garden-title" tabindex="-1">${esc(post.title)}</${heading}>
      </div>
      <div class="garden-art" aria-hidden="true">
        <span class="garden-leaves"></span>
        <span class="garden-icon">${activityIcon(post)}</span>
      </div>
    </div>
    <dl class="garden-facts">
      <div><dt>מתי</dt><dd>${esc(post.time)}</dd></div>
      <div><dt>איפה</dt><dd>${esc(post.area)}</dd></div>
      <div><dt>מקומות לדוגמה</dt><dd>${esc(capacity)}</dd></div>
    </dl>
    <div class="garden-person">
      <span aria-hidden="true">${esc(post.person[0])}</span>
      <div><strong>${esc(post.person)}</strong><small>${organizerLabel}</small></div>
    </div>
    <p class="garden-description">${esc(post.text)}</p>
    ${post.group ? groupSummary(post) : ''}
    ${activityPeople(post)}
    ${matchReason(post)}`;
}

function renderDetail() {
  const post = visible().find(item => item.id === selected);
  const detail = $('#detail');
  detail.hidden = !post;
  if (!post) {
    detail.replaceChildren();
    return;
  }

  const activeConnection = state.connections.find(item =>
    item.postId === post.id && ['PENDING', 'ACCEPTED'].includes(item.status)
  );
  const available = canJoin(post);
  const standby = !post.own && post.group ? activeStandby(post.id) : null;
  const action = post.own ? 'ניהול הפרסום' : activeConnection ? 'לצפייה בחיבור' :
    standby?.status === 'OFFERED' ? 'נפתח לך מקום' : standby ? 'רשימת ההמתנה שלי' :
    available ? (post.group || post.kind !== 'help' && !['help','loan'].includes(post.category) ? 'אני בפנים' : post.action) : post.group ? 'להצטרפות לרשימת ההמתנה' : 'כל המקומות תפוסים';
  detail.innerHTML = `
    <div class="garden-card">
      <div class="garden-top"><span>פרטי פעילות</span><small>הדגמה</small></div>
      ${activitySummary(post, 'activity-title', 'h3')}
      <button id="connectBtn" class="primary garden-primary" ${!post.own && !activeConnection && !available && !post.group ? 'disabled' : ''}>${esc(action)}</button>
      <p class="garden-note">${post.own ? 'בקשות שמתקבלות מופיעות בשלי' : activeConnection ? 'החיבור נשמר במכשיר הזה בלבד' : 'שיחה נפתחת אחרי אישור'}</p>
      ${post.own ? '' : '<div class="safety-actions"><button id="reportBtn">דיווח</button><button id="blockBtn">חסימה</button></div>'}
    </div>`;
  $('#connectBtn').onclick = () => {
    if (post.own) managePost(post.id);
    else if (activeConnection) connection(activeConnection.id);
    else if (standby || !available && post.group) showStandby(post.id);
    else connect(post);
  };
  if (post.id === 'basket' && !activeConnection && available && isLastSpot(post) && state.demoGame.seats === 1) {
    $('#connectBtn').insertAdjacentHTML('afterend', '<button id="simulateFullGame" class="secondary game-demo-control">דימוי תפיסת המקום האחרון</button>');
    $('#simulateFullGame').onclick = () => {
      state.demoGame.seats = 2;
      save();
      render();
      showStandby(post.id);
    };
  }
  if (!post.own) {
    $('#reportBtn').onclick = () => report(post);
    $('#blockBtn').onclick = () => block(post);
  }
}

function setMode() {
  $$('[data-mode]').forEach(button => {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}
$$('[data-mode]').forEach(button => button.onclick = () => {
  matchingIntent = null;
  mode = button.dataset.mode;
  if (mode === 'now') selected = visible().find(post => isLastSpot(post))?.id || selected;
  setMode();
  render();
  closeDiscoveryFilters();
});
$('#orbitView').onclick = () => { switchView('orbit'); closeDiscoveryFilters(); };
$('#feedView').onclick = () => { switchView('feed'); closeDiscoveryFilters(); };function switchView(v){view=v;$('#orbitView').classList.toggle('selected',v==='orbit');$('#feedView').classList.toggle('selected',v==='feed');$('#orbitView').setAttribute('aria-pressed',v==='orbit');$('#feedView').setAttribute('aria-pressed',v==='feed');render()}
$('#searchForm').onsubmit = event => {
  event.preventDefault();
  intentForm($('#search').value.trim());
};
$('#emptyBtn').onclick = () => { emptyMode = !emptyMode; render(); };
$('#publishNav').onclick = publishChoices;
$('#pulseStart').onclick = () => PulseModel.available(state.availability, Date.now()) ? showPulseAvailability() : availabilityForm();
$('#homeNav').onclick = () => { close(); scrollTo({top: 0, behavior: state.reduce ? 'auto' : 'smooth'}); };
$('#discoverNav').onclick = () => {
  close();
  const discovery = $('.discovery');
  discovery.tabIndex = -1;
  discovery.focus({preventScroll: true});
  discovery.scrollIntoView({behavior: 'instant'});
};
$('#messagesNav').onclick = messages;
$('#profileNav').onclick = mySpace;
$('#profileBtn').onclick = profile;
$('#areaBtn').onclick = () => chooseArea();
const demoTimes = ['עכשיו', 'בשעה הקרובה', 'היום', 'מחר'];

function chooseArea(afterSave = close) {
  modal(`<h2 class="modal-head">איפה בא לך להתחבר?</h2>
    <p class="modal-sub">בחירת אזור משוער. אין צורך בגישה למיקום שלך.</p>
    <label for="areaSelect">אזור הפעילות</label><select id="areaSelect">${options(demoAreas, state.area)}</select>
    <div class="form-actions"><button id="saveArea" class="primary">עדכון האזור</button></div>`);
  focusHeading();
  $('#saveArea').onclick = () => {
    const area = $('#areaSelect').value;
    if (!demoAreas.includes(area)) return;
    state.area = area;
    matchingIntent = null;
    save();
    render();
    afterSave();
  };
}

function options(items, selectedValue) {
  return items.map(item => {
    const value = typeof item === 'string' ? item : item.id;
    const label = typeof item === 'string' ? item : item.label;
    return `<option value="${esc(value)}" ${selectedValue === value ? 'selected' : ''}>${esc(label)}</option>`;
  }).join('');
}

function makeWindow(time) {
  return {start: time === 'מחר' ? expiry('היום') : Date.now(), end: expiry(time)};
}

function matchReason(post) {
  const reason = matchingIntent && matchReasons.get(post.id);
  return reason ? `<small class="match-reason">${esc(reason)}</small>` : '';
}

function focusHeading() {
  const heading = $('#modalBody h2');
  if (!heading) return;
  if (!heading.id) heading.id = 'dialog-title';
  $('#modal').setAttribute('aria-labelledby', heading.id);
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
}

function intentForm(prefill = '') {
  const suggested = suggestIntent(prefill, state.area);
  modal(`<h2 class="modal-head">מה מתאים לך עכשיו?</h2>
    <form id="intentMatchForm">
      <label for="matchText">הכוונה שלך</label>
      <textarea id="matchText" required minlength="3" maxlength="200" rows="2" placeholder="יש לי שעה פנויה, בא לי קפה">${esc(prefill)}</textarea>
      <p class="hint">אפשר לתקן את הפרטים שזוהו לפני החיפוש.</p>
      <label for="matchCategory">מה מחפשים?</label>
      <select id="matchCategory">${options(categories, suggested.category)}</select>
      <div id="matchDirection" hidden>
        <label for="matchType">בקשה או הצעה?</label>
        <select id="matchType">${options([{id:'NEED',label:'אני צריך עזרה או ציוד'},{id:'OFFER',label:'אני מציע עזרה או ציוד'}], suggested.type)}</select>
      </div>
      <div class="workflow-grid">
        <div><label for="matchTime">מתי?</label><select id="matchTime">${options(demoTimes, suggested.time)}</select></div>
        <div><label for="matchArea">איפה?</label><select id="matchArea">${options(demoAreas, suggested.area)}</select></div>
      </div>
      <div class="form-actions"><button class="primary">להצגת התאמות</button></div>
    </form>`);
  const fields = {category: $('#matchCategory'), time: $('#matchTime'), area: $('#matchArea'), type: $('#matchType')};
  const edited = new Set();
  const category = () => categories.find(item => item.id === fields.category.value);
  const updateDirection = () => { $('#matchDirection').hidden = category().kind !== 'help'; };
  for (const [key, field] of Object.entries(fields)) field.onchange = () => {
    edited.add(key);
    updateDirection();
  };
  $('#matchText').oninput = () => {
    const next = suggestIntent($('#matchText').value, state.area);
    for (const [key, field] of Object.entries(fields)) if (!edited.has(key)) field.value = next[key];
    updateDirection();
  };
  updateDirection();
  focusHeading();
  $('#intentMatchForm').onsubmit = event => {
    event.preventDefault();
    const text = $('#matchText').value.trim();
    if (text.length < 3) return;
    const time = fields.time.value;
    openMatches({text, time, area: fields.area.value, type: fields.type.value,
      category: category().id, kind: category().kind, window: makeWindow(time)});
  };
}

function openMatches(intent) {
  matchingIntent = intent;
  emptyMode = false;
  query = '';
  $('#search').value = '';
  mode = 'you';
  setMode();
  close();
  render();
  $('#matchTitle').focus();
}

function keepIntent() {
  if (!matchingIntent || matchingIntent.id || matchingIntent.window.end <= Date.now()) return;
  matchingIntent = {...matchingIntent, id: crypto.randomUUID()};
  state.intents.unshift(matchingIntent);
  save();
  render();
  $('#matchTitle').focus();
  toast('הכוונה נשמרה ב״שלי״');
}

function renderMatchContext(count) {
  const context = $('#matchContext');
  context.hidden = !matchingIntent;
  if (!matchingIntent) {
    context.replaceChildren();
    return;
  }
  const intent = matchingIntent;
  const expired = intent.window.end <= Date.now();
  context.innerHTML = `<div class="match-context">
    <div><strong id="matchTitle" tabindex="-1">${expired ? 'הכוונה פגה' : count === 1 ? 'התאמה אחת' : count ? `${count} התאמות` : 'מחפשים התאמה'}</strong>
    <small>${esc(intent.text)} · ${esc(intent.time)} · ${esc(intent.area)}</small></div>
    <button id="leaveMatches" class="secondary">לכל הפעילויות</button>
  </div>`;
  $('#leaveMatches').onclick = () => {
    matchingIntent = null;
    render();
    $('#search').focus();
  };
}

function create(type) {
  draft = {kind: 'social', type: 'NEED', text: '', time: 'היום', area: state.area, ...draft};
  if (type) draft.type = type;
  modal(`<h2 class="modal-head">פרסום חדש</h2>
    <form id="createForm">
      <label for="postKind">מה מפרסמים?</label>
      <select id="postKind">${options([
        {id: 'social', label: 'כוונה לפעילות'}, {id: 'group', label: 'פעילות קבוצתית'}, {id: 'help', label: 'עזרה או השאלה'}
      ], draft.kind)}</select>
      <div class="row" id="postDirections">
        <button type="button" id="typeNeed" class="secondary ${draft.type === 'NEED' ? 'selected-type' : ''}" aria-pressed="${draft.type === 'NEED'}">אני צריך</button>
        <button type="button" id="typeOffer" class="secondary ${draft.type === 'OFFER' ? 'selected-type' : ''}" aria-pressed="${draft.type === 'OFFER'}">אני מציע</button>
      </div>
      <label for="intentText">תיאור קצר</label>
      <textarea id="intentText" maxlength="500" minlength="5" rows="2" required placeholder="למשל: מחפש שותפים למשחק כדורסל">${esc(draft.text)}</textarea>
      <p class="hint">התיאור והאזור מוצגים בגילוי. אפשר לשתף נקודת מפגש אחרי אישור.</p>
      <div class="workflow-grid">
        <div><label for="postCategory">קטגוריה</label><select id="postCategory"></select></div>
        <div><label for="postArea">אזור</label><select id="postArea">${options(demoAreas, draft.area)}</select></div>
      </div>
      <div id="windowField">
        <label for="timeSelect">חלון זמן</label><select id="timeSelect">${options(demoTimes, draft.time)}</select>
      </div>
      <div id="groupFields" hidden>
        <div class="workflow-grid">
          <div><label for="groupStart">מועד הפעילות</label><input id="groupStart" class="field" type="datetime-local" value="${esc(draft.start)}"></div>
          <div><label for="groupTarget">משתתפים נוספים</label><input id="groupTarget" class="field" type="number" min="2" max="8" value="${esc(draft.target || 3)}"></div>
        </div>
        <label for="groupPlace">נקודת מפגש למאושרים</label>
        <input id="groupPlace" class="field" maxlength="100" value="${esc(draft.place)}" placeholder="למשל: הכניסה למגרש בבית הספר">
        <p class="hint">הפעילות תיקבע כשכל המקומות יתמלאו. נקודת המפגש תוצג למאושרים כשהפעילות תיקבע.</p>
      </div>
      <p id="createError" class="error" role="alert"></p>
      <button class="primary">לתצוגה מקדימה</button>
    </form>`);
  const field = id => $('#' + id);
  function setKindFields() {
    const group = field('postKind').value === 'group';
    const kind = field('postKind').value === 'help' ? 'help' : 'social';
    const allowed = categories.filter(item => item.kind === kind);
    const suggested = suggestIntent(field('intentText').value, state.area).category;
    const choice = [draft.category, suggested].find(id => allowed.some(item => item.id === id));
    field('postCategory').innerHTML = options(allowed, choice || (kind === 'help' ? 'help' : 'social'));
    field('groupFields').hidden = !group;
    field('postDirections').hidden = group;
    field('windowField').hidden = group;
    for (const id of ['groupStart', 'groupTarget', 'groupPlace']) {
      field(id).required = group;
      field(id).disabled = !group;
    }
  }
  function capture() {
    Object.assign(draft, {kind: field('postKind').value, text: field('intentText').value,
      category: field('postCategory').value, time: field('timeSelect').value, area: field('postArea').value,
      start: field('groupStart').value, target: field('groupTarget').value, place: field('groupPlace').value});
    const preferences = draftPreferences(draft);
    if (JSON.stringify(preferences) !== JSON.stringify(state.draft)) {
      state.draft = preferences;
      save();
    }
  }
  setKindFields();
  const form = $('#createForm');
  form.oninput = event => {
    if (event.target === field('postKind') || event.target === field('intentText') && !draft.categoryChosen) setKindFields();
    if (event.target === field('postCategory')) draft.categoryChosen = true;
    if (event.target === field('postKind')) {
      draft.categoryChosen = false;
      draft.category = '';
      setKindFields();
    }
    capture();
    if (!draft.categoryChosen) draft.category = '';
  };
  for (const [id, direction] of [['typeNeed', 'NEED'], ['typeOffer', 'OFFER']]) {
    field(id).onclick = () => { capture(); create(direction); };
  }
  form.onsubmit = event => {
    event.preventDefault();
    capture();
    const error = field('createError');
    if (draft.text.trim().length < 5) { error.textContent = 'צריך לפחות 5 תווים.'; return; }
    if (/(?:\+?972|0[234589])[-\s]?\d[-\d\s]{6,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(draft.text)) {
      error.textContent = 'יש להסיר מספר טלפון או כתובת דוא״ל מהתיאור.'; return;
    }
    if (draft.kind === 'group' && (!(Date.parse(draft.start) > Date.now()) || !draft.place.trim())) {
      error.textContent = 'בחרו מועד עתידי ונקודת מפגש.'; return;
    }
    preview();
  };
  focusHeading();
}

function dateLabel(value) {
  return new Date(value).toLocaleString('he-IL', {dateStyle: 'short', timeStyle: 'short'});
}

function preview() {
  const group = draft.kind === 'group';
  const similar = posts().find(post => draft.text.includes('מקדחה') && post.id === 'drill');
  modal(`<h2 class="modal-head">תצוגה מקדימה</h2>
    <div class="preview-card"><h3>${esc(draft.text.slice(0, 48))}</h3><p>${esc(draft.text)}</p>
      <p>${esc(draft.area)} · ${esc(group ? dateLabel(draft.start) : draft.time)}</p>
      ${group ? `<p>הפעילות תיקבע אחרי אישור של ${esc(draft.target)} משתתפים נוספים.</p>` : ''}
    </div>
    ${similar && draft.type === 'NEED' ? '<p class="notice">יש כבר מקדחה להשאלה בדמו. <button id="duplicate">לצפייה בהצעה</button></p>' : ''}
    <p class="hint">הפרסום נשמר בדפדפן הזה כחלק מההדגמה.</p>
    <div class="form-actions"><button id="publishConfirm" class="primary">פרסום בהתנסות</button><button id="editDraft" class="secondary">עריכה</button></div>`);
  focusHeading();
  $('#editDraft').onclick = () => create();
  if ($('#duplicate')) $('#duplicate').onclick = () => showPost('drill');
  $('#publishConfirm').onclick = () => {
    if (group && !(Date.parse(draft.start) > Date.now())) { create(); return; }
    const text = draft.text.trim();
    const window = makeWindow(draft.time);
    const post = {
      id: 'local-' + crypto.randomUUID(), title: text.slice(0, 48), short: text.slice(0, 22), text,
      type: group ? 'OFFER' : draft.type, time: group ? dateLabel(draft.start) : draft.time,
      area: draft.area, person: 'אני', own: true, category: draft.category, kind: draft.kind,
      capacity: group ? Number(draft.target) : 1, family: draft.kind === 'help' ? 'green' : 'orange',
      icon: draft.kind === 'help' ? '⚒' : '✧', action: 'בקשת הצטרפות', window,
      expires: group ? Date.parse(draft.start) : window.end,
    };
    if (group) post.group = {target: Number(draft.target), start: draft.start, place: draft.place.trim()};
    state.posts.unshift(post);
    state.draft = {};
    draft = {};
    save();
    if (group) {
      render();
      managePost(post.id);
    } else {
      showPost(post.id);
      toast('הפרסום נוסף להדגמה');
    }
  };
}

function showPost(id) {
  const post = posts().find(item => item.id === id);
  if (!post) { toast('הפרסום כבר לא זמין'); return; }
  selected = id;
  matchingIntent = null;
  emptyMode = false;
  query = '';
  $('#search').value = '';
  mode = 'you';
  setMode();
  save();
  switchView('feed');
  close();
  showActivityDetail();
}

function expiry(time){if(['עכשיו','בשעה הקרובה'].includes(time))return Date.now()+3600000;const now=new Date();const dp=new Intl.DateTimeFormat('en',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const parts=['year','month','day'].map(k=>Number(dp.find(p=>p.type===k).value));let noon=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]+(time==='מחר'?2:1),0));const tzPart=new Intl.DateTimeFormat('en',{timeZone:'Asia/Jerusalem',timeZoneName:'shortOffset'}).formatToParts(noon).find(p=>p.type==='timeZoneName').value;const off=Number(tzPart.replace('GMT',''));return noon.getTime()-off*3600000}
function connect(p) {
  modal(`
    <section class="garden-request">
      <div class="garden-top"><span>פרטי פעילות</span><small>הדגמה</small></div>
      ${activitySummary(p, 'request-title', 'h2')}
      <form id="requestForm">
        <p id="request-hint" class="garden-hint">השיחה תיפתח אחרי אישור מדומה. הבקשה נשמרת במכשיר הזה.</p>
        <label for="opening">הודעה ל${esc(p.person)}</label>
        <textarea id="opening" required minlength="2" maxlength="300" rows="2"
          aria-describedby="request-hint" placeholder="היי, אשמח להצטרף. עדיין רלוונטי?"></textarea>
        <button id="suggestOpening" type="button" class="secondary">משפט מוצע</button>
        <button class="primary garden-primary">שליחת בקשת הצטרפות</button>
      </form>
    </section>`);
  $('#modal').setAttribute('aria-labelledby', 'request-title');
  $('#request-title').focus({preventScroll: true});
  $('#suggestOpening').onclick = () => {
    const opening = $('#opening');
    if (!opening.value.trim()) opening.value = p.group ?
      'היי, אשמח להצטרף אם נשאר מקום. המועד מתאים לי.' :
      'היי, זה מתאים לי. אשמח שנקבע שעה ומקום.';
    opening.focus();
  };
  $('#requestForm').onsubmit = event => {
    event.preventDefault();
    const text = $('#opening').value.trim();
    if (text.length < 2) return;
    let request = state.connections.find(item =>
      item.postId === p.id && ['PENDING', 'ACCEPTED'].includes(item.status)
    );
    if (!request) {
      syncWaitlist();
      if (p.own || !canJoin(allPosts().find(item => item.id === p.id))) {
        $('#request-hint').textContent = 'הפרסום כבר לא זמין להצטרפות.';
        return;
      }
      request = {
        id: crypto.randomUUID(), postId: p.id, title: p.title, person: p.person,
        status: 'PENDING', opening: text, messages: [], myDone: false, otherDone: false
      };
      state.connections.push(request);
      save();
    }

    render();
    connection(request.id);
    const title = $('#modalBody .modal-head');
    title.tabIndex = -1;
    title.focus();
    $('#modal').addEventListener('close', () => {
      if (selected === p.id) $('#connectBtn')?.focus({preventScroll: true});
    }, {once: true});
  };
}
function groupSummary(post, revealPlace = false) {
  const {approved, target, scheduled} = groupProgress(post, state.connections);
  return `<div class="group-progress">
    <strong>${post.cancelled ? 'הפעילות בוטלה' : post.expires <= Date.now() ? 'המועד עבר' : scheduled ? 'הפעילות נקבעה' : 'מתארגנים לפעילות'}</strong>
    <span>${approved} מתוך ${target} משתתפים נוספים אושרו</span>
    <progress value="${approved}" max="${target}" aria-label="משתתפים שאושרו"></progress>
    <span>${esc(dateLabel(post.group.start))} · <span data-countdown="${Date.parse(post.group.start)}">${timeRemaining(Date.parse(post.group.start))}</span></span>
    ${revealPlace && scheduled && !post.cancelled ? `<span>נקודת מפגש: ${esc(post.group.place)}</span>` : ''}
  </div>`;
}

function mySpace() {
  syncWaitlist();
  const now = Date.now();
  const intents = state.intents.map(intent => {
    const active = intent.window.end > now;
    return `<li class="workflow-item">
      <div><strong>${esc(intent.text)}</strong><small>${active ? `${esc(intent.time)} · ${esc(intent.area)}` : 'הכוונה פגה'}</small></div>
      <div class="workflow-actions">
        ${active ? `<button class="secondary" data-recheck="${esc(intent.id)}">בדיקת התאמות</button>
          <button class="secondary" data-sim-match="${esc(intent.id)}">דימוי התאמה חדשה</button>` : ''}
        <button class="secondary" data-remove-intent="${esc(intent.id)}">הסרה</button>
      </div>
    </li>`;
  });
  const waiting = state.waitlist.filter(entry => entry.status === 'WAITING').flatMap(entry => {
    const post = allPosts().find(item => item.id === entry.postId);
    return post ? [`<li class="workflow-item"><div><strong>${esc(post.title)}</strong><small>ממתינים למקום פנוי</small></div>
      <button class="secondary" data-standby="${esc(entry.postId)}">לרשימת ההמתנה</button></li>`] : [];
  });
  const ownPosts = state.posts.filter(post => post.own).map(post => `<li class="workflow-item">
    <div><strong>${esc(post.title)}</strong><small>${post.cancelled ? 'בוטלה' : post.group ? 'פעילות קבוצתית' : 'פרסום'} · ${esc(post.time)}</small></div>
    <button class="secondary" data-manage="${esc(post.id)}">פתיחה וניהול</button>
  </li>`);
  const requests = state.connections.map(request => `<li class="workflow-item">
    <div><strong>${esc(request.title)}</strong><small>${esc(request.person)} · ${esc(statusLabel(request))}</small></div>
    <button class="secondary" data-connection="${esc(request.id)}">${request.status === 'PENDING' ? (request.incoming ? 'טיפול בבקשה' : 'בדיקת בקשה') : 'פתיחת החיבור'}</button>
  </li>`);
  modal(`<h2 class="modal-head">שלי</h2><p class="modal-sub">${pulseWeekLabel()}</p>
    ${pulseTodayMarkup()}
    ${waiting.length ? workflowSection('רשימת המתנה', waiting, '') : ''}
    ${workflowSection('כוונות פתוחות', intents, 'כוונות ששמרת מההתאמות יופיעו כאן.')}
    ${workflowSection('פרסומים ופעילויות', ownPosts, 'אפשר לפתוח פעילות או לפרסם בקשת עזרה.')}
    ${workflowSection('בקשות ותיאומים', requests, 'בקשות הצטרפות ושיחות שאושרו יופיעו כאן.')}
    <div class="workflow-actions"><button id="myMatch" class="secondary">חיפוש התאמה</button>
      <button id="myPublish" class="secondary">פרסום חדש</button><button id="mySettings" class="secondary">הגדרות הדמו</button></div>`);
  focusHeading();
  $('#myMatch').onclick = () => intentForm();
  $('#myPublish').onclick = () => create();
  $('#mySettings').onclick = profile;
  bindPulseToday();
  $$('[data-standby]').forEach(button => button.onclick = () => showStandby(button.dataset.standby));
  $$('[data-manage]').forEach(button => button.onclick = () => managePost(button.dataset.manage));
  $$('[data-connection]').forEach(button => button.onclick = () => connection(button.dataset.connection));
  $$('[data-recheck]').forEach(button => button.onclick = () => {
    const intent = state.intents.find(item => item.id === button.dataset.recheck);
    if (intent) openMatches(intent);
  });
  $$('[data-remove-intent]').forEach(button => button.onclick = () => {
    if (matchingIntent?.id === button.dataset.removeIntent) matchingIntent = null;
    state.intents = state.intents.filter(item => item.id !== button.dataset.removeIntent);
    save();
    render();
    mySpace();
  });
  $$('[data-sim-match]').forEach(button => button.onclick = () => simulateMatch(button.dataset.simMatch));
}

function workflowSection(title, items, emptyText) {
  return `<section class="workflow-section"><h3>${title}</h3>
    ${items.length ? `<ul class="workflow-list">${items.join('')}</ul>` : `<p class="hint">${emptyText}</p>`}
  </section>`;
}

function simulateMatch(id) {
  const intent = state.intents.find(item => item.id === id);
  if (!intent || intent.window.end <= Date.now()) { mySpace(); toast('חלון הזמן של הכוונה הסתיים'); return; }
  if (!state.posts.some(post => post.demoIntentId === id)) {
    const category = categories.find(item => item.id === intent.category);
    const type = intent.type === 'NEED' ? 'OFFER' : 'NEED';
    const title = intent.kind === 'social' ? `${category.label} באזור` :
      `${category.label} · ${type === 'OFFER' ? 'הצעה' : 'בקשה'}`;
    state.posts.unshift({id: 'sim-' + crypto.randomUUID(), demoIntentId: id,
      title, short: category.label, text: 'כוונה משלימה עם דמות לדוגמה.', category: intent.category, kind: intent.kind,
      type, time: intent.time, area: intent.area, person: 'תמר (הדגמה)', capacity: 1,
      window: intent.window, expires: intent.window.end, action: 'פתיחת בקשה', family: 'green', icon: '✧'});
    save();
  }
  openMatches(intent);
}

function managePost(id) {
  const post = state.posts.find(item => item.id === id && item.own);
  if (!post) return;
  const requests = state.connections.filter(item => item.postId === id && item.incoming);
  const active = isAvailable(post, state.connections, state.blocked, Date.now());
  const canSimulate = active && (!post.group || requests.filter(item => isOpenStatus(item.status)).length < post.group.target);
  const canOpenGroup = post.group && !post.cancelled && (state.meetings.some(meeting => meeting.postId === id) ||
    post.expires > Date.now() && groupProgress(post, state.connections).scheduled);
  modal(`<h2 class="modal-head">${esc(post.title)}</h2>
    <p class="modal-sub">${esc(post.area)} · הפרסום שלי בהדגמה</p>
    ${post.group ? groupSummary(post, true) : `<p>${esc(post.time)}</p>`}
    ${workflowSection('בקשות שהתקבלו', requests.map(item => `<li class="workflow-item">
      <div><strong>${esc(item.person)}</strong><small>${esc(statusLabel(item))}</small></div>
      <button class="secondary" data-managed-request="${esc(item.id)}">פתיחת בקשה</button></li>`), 'עדיין אין בקשות.')}
    <div class="workflow-actions">
      ${canOpenGroup ? '<button id="openGroupMeeting" class="primary">פתיחת כרטיס מפגש</button>' : ''}
      ${canSimulate ? '<button id="simulateApplicant" class="primary">דימוי בקשה חדשה</button>' : ''}
      ${!post.cancelled && post.expires > Date.now() ? '<button id="cancelPublish" class="secondary">ביטול הפרסום</button>' : ''}
      <button id="manageBack" class="secondary">חזרה לשלי</button>
    </div>`);
  focusHeading();
  $('#manageBack').onclick = mySpace;
  if ($('#openGroupMeeting')) $('#openGroupMeeting').onclick = () => groupMeeting(id);
  $$('[data-managed-request]').forEach(button => button.onclick = () => connection(button.dataset.managedRequest));
  if ($('#simulateApplicant')) $('#simulateApplicant').onclick = () => {
    if (!isAvailable(post, state.connections, state.blocked, Date.now())) { managePost(id); return; }
    const names = ['רותם', 'גילי', 'אורי', 'דנה', 'נועם', 'טל', 'שי', 'הדר'];
    const name = names[requests.length % names.length];
    state.connections.push({id: crypto.randomUUID(), postId: id, title: post.title, person: name + ' (הדגמה)',
      incoming: true, status: 'PENDING', opening: 'היי, זה מתאים לי. אפשר להצטרף?',
      messages: [], myDone: false, otherDone: false});
    save();
    render();
    managePost(id);
  };
  if ($('#cancelPublish')) $('#cancelPublish').onclick = () => confirmCancelPost(post);
}

function confirmCancelPost(post) {
  modal(`<h2 class="modal-head">לבטל את הפרסום?</h2>
    <p>הפרסום יוסר מהגילוי והבקשות הפעילות אליו יבוטלו בהדגמה.</p>
    <div class="workflow-actions"><button id="confirmCancelPublish" class="primary">ביטול הפרסום</button>
      <button id="keepPublish" class="secondary">חזרה</button></div>`);
  focusHeading();
  $('#keepPublish').onclick = () => managePost(post.id);
  $('#confirmCancelPublish').onclick = () => {
    post.cancelled = true;
    state.connections.filter(item => item.postId === post.id && isOpenStatus(item.status))
      .forEach(item => { item.status = 'CANCELLED'; });
    save();
    render();
    managePost(post.id);
  };
}

function showStandby(id) {
  syncWaitlist();
  const post = allPosts().find(item => item.id === id);
  if (!post?.group || post.own || post.cancelled || post.expires <= Date.now() || state.blocked.includes(id)) {
    mySpace();
    return;
  }
  const entry = activeStandby(id);
  if (!entry && canJoin(post)) {
    connect(post);
    return;
  }
  const offered = entry?.status === 'OFFERED';
  modal(`<h2 class="modal-head">${offered ? 'נפתח לך מקום' : 'רשימת המתנה'}</h2>
    <p class="modal-sub">${esc(post.title)} · ${esc(discoveryTime(post))}</p>
    <p class="notice">${offered ? `המקום שמור לך עד ${esc(new Date(entry.offerUntil)
      .toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}))}.` :
    entry ? 'אם יתפנה מקום, ההצעה תופיע בראש מסך ״שלי״.' : 'הפעילות מלאה. אפשר להצטרף לתור ולקבל הצעה אם יתפנה מקום.'}</p>
    <div class="workflow-actions">
      ${offered ? '<button id="confirmStandby" class="primary">אישור והצטרפות</button><button id="leaveStandby" class="secondary">ויתור על המקום</button>' :
      entry ? '<button id="leaveStandby" class="secondary">יציאה מרשימת ההמתנה</button>' :
      '<button id="joinStandby" class="primary">הצטרפות לרשימת ההמתנה</button>'}
      <button id="standbyBack" class="secondary">לשלי</button>
    </div>
    ${id === 'basket' && entry?.status === 'WAITING' && state.demoGame.seats > 0 ?
      '<button id="simulateGameCancellation" class="secondary game-demo-control">דימוי ביטול של משתתף</button>' : ''}`);
  focusHeading();
  $('#standbyBack').onclick = mySpace;
  if ($('#joinStandby')) $('#joinStandby').onclick = () => {
    if (!activeStandby(id) && Date.now() < post.expires && !state.connections.some(item => item.postId === id && isOpenStatus(item.status))) {
      state.waitlist.push({postId: id, status: 'WAITING'});
      save();
    }
    render();
    showStandby(id);
  };
  if ($('#leaveStandby')) $('#leaveStandby').onclick = () => {
    entry.status = 'DECLINED';
    save();
    render();
    mySpace();
  };
  if ($('#simulateGameCancellation')) $('#simulateGameCancellation').onclick = () => {
    state.demoGame.seats -= 1;
    save();
    render();
    mySpace();
  };
  if ($('#confirmStandby')) $('#confirmStandby').onclick = () => {
    syncWaitlist();
    const current = allPosts().find(item => item.id === id);
    if (entry.status !== 'OFFERED' || !isAvailable(current, state.connections, state.blocked, Date.now()) ||
        state.connections.some(item => item.postId === id && isOpenStatus(item.status))) {
      mySpace();
      return;
    }
    const request = {id: crypto.randomUUID(), postId: id, title: post.title, person: post.person,
      status: 'ACCEPTED', opening: '', messages: [], myDone: false, otherDone: false};
    entry.status = 'JOINED';
    state.connections.push(request);
    save();
    render();
    connection(request.id);
  };
}

function unreadMessages(request) {
  if (!['ACCEPTED', 'COMPLETED'].includes(request.status)) return 0;
  return request.messages?.filter(message => message.other && message.unread === true).length || 0;
}

function pendingActions() {
  const now = Date.now();
  const entries = state.waitlist.filter(entry => entry.status === 'OFFERED').flatMap(entry => {
    const post = allPosts().find(item => item.id === entry.postId);
    return post ? [`<li class="workflow-item"><div><strong>נפתח לך מקום</strong><small>${esc(post.title)}</small></div>
      <button class="secondary" data-standby="${esc(entry.postId)}">פתיחת ההצעה</button></li>`] : [];
  });
  for (const request of state.connections) {
    const post = allPosts().find(item => item.id === request.postId);
    let label;
    if (request.incoming && request.status === 'PENDING' && canJoin(post, now)) label = 'בקשה ממתינה לאישור';
    if (request.status === 'ACCEPTED' && !request.myDone && request.coordination?.loan &&
        Date.parse(request.coordination.returnAt) <= now) label = 'הגיע זמן לאשר החזרה';
    if (label) entries.push(`<li class="workflow-item"><div><strong>${label}</strong><small>${esc(request.title)}</small></div>
      <button class="secondary" data-connection="${esc(request.id)}">פתיחה</button></li>`);
  }
  return entries;
}

function messages() {
  const chats = state.connections.filter(request => ['ACCEPTED', 'COMPLETED'].includes(request.status));
  modal(`<h2 class="modal-head">הודעות</h2>
    ${workflowSection('שיחות', chats.map(request => `<li class="workflow-item">
      <div><strong>${esc(request.title)}</strong><small>${esc(request.person)}${unreadMessages(request) ? ` · ${unreadMessages(request)} חדשות` : ''}</small></div>
      <div class="workflow-actions"><button class="secondary" data-connection="${esc(request.id)}">פתיחת השיחה</button>
      ${request.status === 'ACCEPTED' && allPosts().some(post => post.id === request.postId &&
        (post.kind === 'help' || ['help', 'loan'].includes(post.category) || post.area === 'אונליין')) ?
        `<button class="secondary" data-sim-message="${esc(request.id)}">דימוי הודעה חדשה</button>` : ''}</div>
    </li>`), 'שיחות מופיעות כאן כשהחיבור מאושר. בקשות ממתינות מופיעות ב״שלי״.')}`);
  focusHeading();
  $$('[data-connection]').forEach(button => button.onclick = () => connection(button.dataset.connection));
  $$('[data-sim-message]').forEach(button => button.onclick = () => {
    const request = chats.find(item => item.id === button.dataset.simMessage);
    request.messages.push({text: 'היי, רציתי לוודא שהמועד עדיין מתאים. (הדגמה)', other: true, unread: true});
    save();
    render();
    messages();
  });
}

function statusLabel(c){return({PENDING:'ממתין לאישור',ACCEPTED:c.myDone?'ממתין להשלמה מהצד השני':'החיבור אושר',DECLINED:'הבקשה נדחתה',WITHDRAWN:'הבקשה נמשכה',COMPLETED:'הושלם משני הצדדים',CANCELLED:'החיבור בוטל'})[c.status]||c.status}
function connection(id) {
  syncWaitlist();
  const request = state.connections.find(item => item.id === id);
  if (!request) return;
  if (unreadMessages(request)) {
    for (const message of request.messages) if (message.other) message.unread = false;
    save();
    render();
  }
  const post = allPosts().find(item => item.id === request.postId);
  const category = post?.category || (post && suggestIntent(post.title + ' ' + post.text, post.area).category);
  const help = ['help', 'loan'].includes(category);
  const loan = category === 'loan' || request.coordination?.loan === true;
  const available = canJoin(post);
  const connected = ['ACCEPTED', 'COMPLETED'].includes(request.status);
  const usesMeetingCard = post && !help && post.area !== 'אונליין';
  const offerMeeting = request.status === 'ACCEPTED' && usesMeetingCard &&
    (!post.group || state.meetings.some(meeting => meeting.postId === post.id) ||
      groupProgress(post, state.connections).scheduled && post.expires > Date.now());
  let content;

  if (request.status === 'PENDING') {
    content = `<div class="preview-card"><p>${esc(request.opening)}</p></div>
      ${available ? `<p class="hint">${request.incoming ? 'בקשה ממשתתף מדומה.' : 'אפשר לדמות את תגובת הצד השני.'}</p>
        <div class="workflow-actions"><button class="primary" id="accept">${request.incoming ? 'אישור הבקשה' : 'דימוי אישור'}</button>
        <button class="secondary" id="decline">${request.incoming ? 'דחיית הבקשה' : 'דימוי דחייה'}</button></div>` :
        '<p class="notice" role="status">הפרסום מלא, בוטל או שחלף המועד שלו.</p>'}
      ${request.incoming ? '' : '<button id="withdraw" class="secondary">משיכת הבקשה שלי</button>'}`;
  } else if (connected) {
    content = `${post?.group ? groupSummary(post) : ''}
      ${offerMeeting ? '<button id="openPulseMeeting" class="primary">פתיחת כרטיס מפגש</button>' : ''}
      ${request.coordination ? coordinationSummary(request.coordination) : ''}
      ${request.status === 'ACCEPTED' && help && !request.myDone ?
        `<button id="planCoordination" class="secondary">${request.coordination ? 'עריכת התיאום' : loan ? 'תיאום איסוף והחזרה' : 'תיאום העזרה'}</button>` : ''}
      ${usesMeetingCard ? '' : `<div class="chat" role="log" aria-label="הודעות בהתנסות">
        ${request.messages.map(item => `<div class="message ${item.other ? 'other' : ''}">${esc(item.text)}</div>`).join('')}
      </div>`}
      ${request.status === 'ACCEPTED' ? `
        ${usesMeetingCard ? (offerMeeting ? '' : '<p class="hint">כרטיס המפגש ייפתח כשהפעילות תיקבע.</p>') : `<form id="chatForm" class="chat-form">
          <input id="chatInput" class="field" aria-label="הודעה חדשה" required maxlength="500" placeholder="מה תרצו לכתוב?">
          <button class="primary">שליחה</button>
        </form>`}
        <div class="workflow-actions">
          ${usesMeetingCard ? '' : !help || request.coordination ? `<button id="done" class="secondary" ${request.myDone ? 'disabled' : ''}>
            ${request.myDone ? 'ממתינים לצד השני' : loan ? 'אישור שהציוד הוחזר' : 'סימון השלמה מצדי'}
          </button>` : '<p class="hint">צריך לקבוע תיאום לפני סימון השלמה.</p>'}
          ${request.myDone ? '<button id="otherDone" class="primary">דימוי אישור מהצד השני</button>' : ''}
        </div>
        <button id="cancelConnection" class="secondary">ביטול החיבור</button>` :
        '<p class="notice">שני הצדדים אישרו שהחיבור הושלם בהדגמה.</p>'}`;
  } else {
    content = '<p class="notice">החיבור סגור.</p>';
  }

  modal(`<h2 class="modal-head">${esc(request.person)}</h2>
    <p class="modal-sub">${esc(request.title)} · הדגמה</p>
    <span class="pill">${esc(statusLabel(request))}</span>
    ${content}
    <div class="workflow-actions">
      ${request.incoming && post?.own ? '<button id="backToPost" class="secondary">ניהול הפרסום</button>' : ''}
      <button id="backMessages" class="secondary">חזרה לשלי</button>
    </div>`);
  focusHeading();

  function change(status) {
    request.status = status;
    save();
    render();
    connection(id);
  }

  if ($('#accept')) $('#accept').onclick = () => {
    syncWaitlist();
    if (request.status !== 'PENDING' || !canJoin(allPosts().find(item => item.id === request.postId))) {
      connection(id);
      return;
    }
    request.messages = [{text: request.opening, other: Boolean(request.incoming)}];
    change('ACCEPTED');
    const current = allPosts().find(item => item.id === request.postId);
    if (usesMeetingCard && (!current.group || groupProgress(current, state.connections).scheduled)) {
      meetingForRequest(request, current);
    }
  };
  if ($('#decline')) $('#decline').onclick = () => change('DECLINED');
  if ($('#withdraw')) $('#withdraw').onclick = () => change('WITHDRAWN');
  if ($('#cancelConnection')) $('#cancelConnection').onclick = () => change('CANCELLED');
  if ($('#planCoordination')) $('#planCoordination').onclick = () => coordinate(request, loan);
  if ($('#openPulseMeeting')) $('#openPulseMeeting').onclick = () => meetingForRequest(request, post);
  if ($('#chatForm')) $('#chatForm').onsubmit = event => {
    event.preventDefault();
    const text = $('#chatInput').value.trim();
    if (!text || request.status !== 'ACCEPTED') return;
    request.messages.push({text, other: false});
    save();
    connection(id);
    $('#chatInput').focus();
  };
  if ($('#done')) $('#done').onclick = () => {
    if (request.status !== 'ACCEPTED' || help && !request.coordination) return;
    request.myDone = true;
    save();
    connection(id);
  };
  if ($('#otherDone')) $('#otherDone').onclick = () => {
    if (request.status !== 'ACCEPTED' || !request.myDone) return;
    request.otherDone = true;
    change('COMPLETED');
  };
  if ($('#backToPost')) $('#backToPost').onclick = () => managePost(post.id);
  $('#backMessages').onclick = mySpace;
}

function coordinationSummary(plan) {
  return `<dl class="group-progress coordination">
    <div><dt>${plan.loan ? 'איסוף' : 'מועד העזרה'}</dt><dd>${esc(dateLabel(plan.pickup))}</dd></div>
    <div><dt>מקום</dt><dd>${esc(plan.place)}</dd></div>
    ${plan.loan ? `<div><dt>החזרה</dt><dd>${esc(dateLabel(plan.returnAt))}</dd></div>` : ''}
  </dl>`;
}

function coordinate(request, loan) {
  if (request.status !== 'ACCEPTED' || request.myDone) return;
  const current = request.coordination || {};
  modal(`<h2 class="modal-head">${loan ? 'תיאום איסוף והחזרה' : 'תיאום העזרה'}</h2>
    <p class="hint">פרטי התיאום מופיעים בחיבור שאושר.</p>
    <form id="coordinateForm">
      <label for="pickupTime">${loan ? 'מועד איסוף' : 'מועד העזרה'}</label>
      <input class="field" type="datetime-local" id="pickupTime" value="${esc(current.pickup)}" required>
      <label for="meetingPlace">נקודת מפגש</label>
      <input class="field" id="meetingPlace" maxlength="100" value="${esc(current.place)}" required>
      ${loan ? `<label for="returnTime">מועד החזרה</label>
        <input class="field" type="datetime-local" id="returnTime" value="${esc(current.returnAt)}" required>` : ''}
      <p id="coordinationError" class="error" role="alert"></p>
      <div class="workflow-actions"><button class="primary">שמירת תיאום</button>
        <button class="secondary" type="button" id="backToConnection">חזרה לחיבור</button></div>
    </form>`);
  focusHeading();
  $('#backToConnection').onclick = () => connection(request.id);
  $('#coordinateForm').onsubmit = event => {
    event.preventDefault();
    if (request.status !== 'ACCEPTED' || request.myDone) return;
    const plan = {pickup: $('#pickupTime').value, place: $('#meetingPlace').value.trim(), returnAt: $('#returnTime')?.value, loan};
    if (!coordinationValid(plan, loan)) {
      $('#coordinationError').textContent = loan ? 'בחרו מקום ומועד החזרה אחרי האיסוף.' : 'בחרו מקום ומועד לעזרה.';
      return;
    }
    request.coordination = plan;
    save();
    connection(request.id);
  };
}

function report(p){modal(`<h2 class="modal-head">דיווח על פרסום</h2><p class="modal-sub">${esc(p.title)}</p><label for="reason">סיבת הדיווח</label><select id="reason"><option>תוכן פוגעני</option><option>חשש להונאה</option><option>חשיפת מידע אישי</option><option>ספאם</option></select><p class="notice">בהתנסות הדיווח נשמר מקומית בלבד. אין צוות תמיכה שמקבל אותו.</p><div class="form-actions"><button class="primary" id="sendReport">שמירת דיווח לדוגמה</button></div>`);$('#sendReport').onclick=()=>{state.reports.push({postId:p.id,reason:$('#reason').value,at:Date.now()});save();close();toast('דיווח ההדגמה נשמר במכשיר')}}
function block(p){modal(`<h2 class="modal-head">חסימת ${esc(p.person)} בהתנסות?</h2><p class="modal-sub">הפרסום יוסתר וחיבורים קיימים אליו יבוטלו בדפדפן הזה.</p><button class="primary" id="confirmBlock">חסימה</button>`);$('#confirmBlock').onclick=()=>{state.blocked.push(p.id);state.connections.filter(c=>c.postId===p.id&&['PENDING','ACCEPTED'].includes(c.status)).forEach(c=>c.status='CANCELLED');save();render();close();toast('הפרסום הוסתר והחיבורים הפעילים בוטלו')}}
function profile(){modal(`<h2 class="modal-head">המרחב שלך</h2><p class="modal-sub">משתמש הדגמה · ללא חשבון אמיתי</p><div class="notice">הפעולות נשמרות בדפדפן הזה בלבד. אין התחברות, שרת, שליחת הודעות לאנשים או מנוע AI פעיל.</div><div class="profile-options"><label><input type="checkbox" id="reduceMotion" ${state.reduce?'checked':''}> הפחתת תנועה</label><p class="hint">${state.posts.length} פרסומים שלך · ${state.connections.filter(c=>c.status==='COMPLETED').length} חיבורים שהושלמו בהדגמה</p><button id="myPosts" class="secondary">הפרסומים שלי</button><button id="resetDemo" class="secondary">מחיקת נתוני ההתנסות</button><a class="secondary" href="project.html" target="_blank" rel="noopener">מסמכי הפרויקט והבדיקות</a></div>`);$('#reduceMotion').onchange=e=>{state.reduce=e.target.checked;save();render()};$('#myPosts').onclick=()=>{modal('<h2 class="modal-head">הפרסומים שלי</h2>'+ (state.posts.some(p=>p.own)?state.posts.filter(p=>p.own).map(p=>`<div class="request-card"><h3>${esc(p.title)}</h3><span class="pill">${p.expires>Date.now()?'פעיל בהתנסות':'פג תוקף'}</span><button class="secondary" data-delete="${esc(p.id)}">מחיקת פרסום</button></div>`).join(''):'<p>עדיין לא פרסמת כוונות בהתנסות.</p>'));$$('[data-delete]').forEach(b=>b.onclick=()=>{state.posts=state.posts.filter(p=>p.id!==b.dataset.delete);state.connections.filter(c=>c.postId===b.dataset.delete&&isOpenStatus(c.status)).forEach(c=>{c.status='CANCELLED'});save();render();profile()})};$('#resetDemo').onclick=()=>{modal('<h2 class="modal-head">למחוק את נתוני ההתנסות?</h2><p>הפרסומים, הטיוטה והשיחות המקומיות יימחקו. לא ניתן לשחזר אותם.</p><button class="primary" id="confirmReset">כן, למחוק את נתוני ההתנסות</button>');$('#confirmReset').onclick=()=>{try{localStorage.removeItem(KEY)}catch{}state=initialState();matchingIntent=null;draft={};emptyMode=false;query='';$('#search').value='';render();close();toast('נתוני ההתנסות נמחקו')}}}
const restoredMeetings = PulseModel.canonicalMeetings(state.meetings, allPosts(), state.connections);
if (JSON.stringify(restoredMeetings) !== JSON.stringify(state.meetings)) {
  state.meetings = restoredMeetings;
  storedNeedsRepair = true;
}
if (storedNeedsRepair) save();
setMode();
pruneMeetingNotes();
render();
let lastResults = '';
document.addEventListener('visibilitychange', () => { if (!document.hidden) updatePulseTimers(); });
setInterval(() => {
  updatePulseTimers();
  const queueChanged = syncWaitlist();
  const results = `${visible().map(post => post.id + (isLastSpot(post) ? '!' : '') + (orbitAttention(post).ending ? '~' : '')).join(',')}:${matchingIntent?.window.end <= Date.now()}`;
  if (!queueChanged && results === lastResults) return;
  if (document.activeElement.closest('#world, #matchContext, #selectionPreview, #detail')) return;
  lastResults = results;
  render();
}, 15000);
