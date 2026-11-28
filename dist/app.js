'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='here-now-prototype-v1';
const seed=[
{id:'coffee',title:'קפה ושיחה טובה',short:'קפה ושיחה',text:'יש לי שעה פנויה היום. מי רוצה להיפגש לקפה ולשיחה טובה? נקבע יחד מקום ציבורי באזור.',type:'NEED',family:'purple',icon:'☕',time:'עכשיו',area:'מרכז ראשון',person:'נועה',action:'מתאים לי',capacity:1},
{id:'basket',title:'חסר לנו שחקן לכדורסל',short:'מי בא לכדורסל?',text:'מחפשים עוד שחקן או שחקנית למשחק ידידותי הערב. כל הרמות מתקבלות. המגרש המדויק יתואם אחרי אישור.',type:'NEED',family:'orange',icon:'◉',time:'היום',area:'ראשון לציון',person:'עומר',action:'אני מצטרף',capacity:2},
{id:'drill',title:'מקדחה להשאלה',short:'מקדחה להשאלה',text:'יש לי מקדחה פנויה להשאלה עד מחר. אפשר לתאם איסוף והחזרה בשיחה. ללא תשלום.',type:'OFFER',family:'green',icon:'⚒',time:'היום',area:'רקפות',person:'דניאל',action:'אני מעוניין',capacity:1},
{id:'walk',title:'סיבוב בפארק עם הכלבים',short:'סיבוב עם הכלבים',text:'יוצאים לטיול רגוע בפארק בשעה הקרובה. נעים להכיר שכנים חדשים, גם על ארבע.',type:'NEED',family:'yellow',icon:'♧',time:'בשעה הקרובה',area:'ראשון לציון',person:'מאיה',action:'אני מצטרף',capacity:3},
{id:'plants',title:'ייחורים מחפשים בית',short:'ייחורים למסירה',text:'כמה ייחורי פוטוס קטנים למסירה באהבה. אפשר גם לקבל טיפ קטן לגידול. האיסוף בתיאום.',type:'OFFER',family:'green',icon:'❋',time:'מחר',area:'נחלת יהודה',person:'רוני',action:'אני מעוניין',capacity:4},
{id:'english',title:'מתרגלים אנגלית יחד',short:'אנגלית בלי לחץ',text:'חצי שעה של שיחה באנגלית, בלי ציונים ובלי לחץ. אפשר אונליין. מחפשת שותף או שותפה לתרגול.',type:'NEED',family:'blue',icon:'Aa',time:'היום',area:'אונליין',person:'ליה',action:'מתאים לי',capacity:1}];
let stored={};try{stored=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}
let state={posts:stored.posts||[],connections:stored.connections||[],blocked:stored.blocked||[],reports:stored.reports||[],draft:stored.draft||{},area:stored.area||'ראשון לציון',reduce:!!stored.reduce};
let view='orbit',mode='you',selected='coffee',emptyMode=false,query='',draft=state.draft;
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('האחסון המקומי אינו זמין. השינויים נשמרים רק עד סגירת הדף.')}}
function posts(){return [...state.posts,...seed].filter(p=>!state.blocked.includes(p.id)&&(!p.expires||p.expires>Date.now()))}
function visible(){return emptyMode?[]:posts().filter(p=>(mode!=='now'||['עכשיו','בשעה הקרובה'].includes(p.time))&&(state.area==='ראשון לציון'||p.area==='אונליין'||p.area===state.area)&&(!query||`${p.title} ${p.text} ${p.area}`.includes(query)))}
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('visible');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4000)}
function modal(html){$('#modal').removeAttribute('aria-labelledby');$('#modalBody').innerHTML=html;if(!$('#modal').open)$('#modal').showModal()}
function close(){ $('#modal').close() }
$('#closeModal').onclick=close;$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
function render() {
  document.body.classList.toggle('reduce-motion', state.reduce);
  $('#areaName').textContent = state.area;
  $('#badge').textContent = state.connections.filter(c => ['PENDING', 'ACCEPTED'].includes(c.status)).length || '';
  const list = visible();
  if (!list.some(post => post.id === selected)) selected = list[0]?.id;

  const world = $('#world');
  world.classList.toggle('showing-orbit', view === 'orbit' && list.length > 0);
  $('#resultCount').textContent = list.length === 1 ? 'פעילות אחת לדוגמה' : `${list.length} פעילויות לדוגמה`;
  $('#emptyBtn').textContent = emptyMode ? 'חזרה לפעילויות הדגמה' : 'התנסות במצב ללא פעילות';

  if (!list.length) {
    world.innerHTML = `<div class="empty">
      <span aria-hidden="true">◎</span>
      <h3>לא נמצאו פעילויות</h3>
      <p>כדאי להרחיב את החיפוש או לפרסם פעילות משלך.</p>
      <button id="resetFilters" class="secondary">הרחבת החיפוש</button>
      <button id="emptyPublish" class="primary">פרסום כוונה חדשה</button>
    </div>`;
    $('#resetFilters').onclick = () => {
      emptyMode = false;
      query = '';
      $('#search').value = '';
      state.area = 'ראשון לציון';
      mode = 'you';
      setMode();
      save();
      render();
    };
    $('#emptyPublish').onclick = () => create();
  } else if (view === 'feed') {
    world.innerHTML = `<ul class="feed">${list.map(post => `
      <li>
        <button class="feed-item ${post.id === selected ? 'chosen' : ''}" data-post="${esc(post.id)}"
          aria-pressed="${post.id === selected}">
          <span class="mini ${esc(post.family)}" aria-hidden="true">${discoveryIcon(post)}</span>
          <span class="feed-copy">
            <span class="feed-type">${post.type === 'NEED' ? 'בקשה' : 'הצעה'}</span>
            <strong>${esc(post.title)}</strong>
            <small>${esc(post.time)} · ${esc(post.area)}</small>
          </span>
          <span class="feed-arrow" aria-hidden="true">‹</span>
        </button>
      </li>`).join('')}</ul>`;
  } else {
    const slots = [[55, 19, 29], [79, 43, 25], [23, 31, 27], [73, 73, 26], [23, 66, 26], [45, 88, 22]];
    world.innerHTML = `
      <div class="orbit">
        <div class="center" aria-label="כאן אני"><span class="person-icon" aria-hidden="true"></span></div>
        ${list.slice(0, slots.length).map((post, index) => {
          const [x, y, width] = slots[index];
          const type = post.type === 'NEED' ? 'בקשה' : 'הצעה';
          return `<button class="bubble ${esc(post.family)} ${post.id === selected ? 'chosen' : ''}"
            data-post="${esc(post.id)}" style="left:${x}%;top:${y}%;width:${width}%;aspect-ratio:1"
            aria-pressed="${post.id === selected}" aria-label="${esc(post.title)}, ${type}, ${esc(post.time)}">
            <span class="icon" aria-hidden="true">${discoveryIcon(post)}</span>
            <strong>${esc(post.short || post.title)}</strong>
            <small>${type} · ${esc(post.time)}</small>
          </button>`;
        }).join('')}
      </div>
      ${list.length > slots.length ? '<p class="fine">מוצגות 6 כוונות. כל התוצאות זמינות ברשימה.</p>' : ''}`;
  }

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
      <span><strong>${esc(post.title)}</strong><small id="selection-meta">${esc(post.time)} · ${esc(post.area)}</small></span>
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
    <p class="garden-description">${esc(post.text)}</p>`;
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
  const action = post.own ? 'הפרסום שלך' : activeConnection ? 'לצפייה בחיבור' : post.action;
  detail.innerHTML = `
    <div class="garden-card">
      <div class="garden-top"><span>פרטי פעילות</span><small>הדגמה</small></div>
      ${activitySummary(post, 'activity-title', 'h3')}
      <button id="connectBtn" class="primary garden-primary" ${post.own ? 'disabled' : ''}>${esc(action)}</button>
      <p class="garden-note">${activeConnection ? 'החיבור נשמר במכשיר הזה בלבד' : 'שיחה נפתחת רק אחרי אישור הדדי'}</p>
      <div class="safety-actions"><button id="reportBtn">דיווח</button><button id="blockBtn">חסימה</button></div>
    </div>`;
  $('#connectBtn').onclick = () => activeConnection ? connection(activeConnection.id) : connect(post);
  $('#reportBtn').onclick = () => report(post);
  $('#blockBtn').onclick = () => block(post);
}

function setMode() {
  $$('[data-mode]').forEach(button => {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;setMode();render()});$('#orbitView').onclick=()=>switchView('orbit');$('#feedView').onclick=()=>switchView('feed');function switchView(v){view=v;$('#orbitView').classList.toggle('selected',v==='orbit');$('#feedView').classList.toggle('selected',v==='feed');$('#orbitView').setAttribute('aria-pressed',v==='orbit');$('#feedView').setAttribute('aria-pressed',v==='feed');render()}
$('#searchForm').onsubmit=e=>{e.preventDefault();query=$('#search').value.trim();render()};$('#search').oninput=()=>{query=$('#search').value.trim();render()};$('#emptyBtn').onclick=()=>{emptyMode=!emptyMode;render()};$('#needBtn').onclick=()=>create('NEED');$('#offerBtn').onclick=()=>create('OFFER');$('#publishNav').onclick=()=>create();$('#homeNav').onclick=()=>{close();scrollTo({top:0,behavior:state.reduce?'auto':'smooth'})};$('#discoverNav').onclick=()=>{$('#search').focus();scrollTo({top:0,behavior:'auto'})};$('#messagesNav').onclick=messages;$('#profileNav').onclick=profile;$('#profileBtn').onclick=profile;
$('#areaBtn').onclick=()=>{modal('<h2 class="modal-head">איפה בא לך להתחבר?</h2><p class="modal-sub">בחירת אזור משוער. אין צורך בגישה למיקום שלך.</p><label for="areaSelect">אזור הפעילות</label><select id="areaSelect">'+['ראשון לציון','רקפות','נחלת יהודה','חולון','אונליין'].map(a=>`<option ${a===state.area?'selected':''}>${a}</option>`).join('')+'</select><div class="form-actions"><button id="saveArea" class="primary">עדכון האזור</button></div>');$('#saveArea').onclick=()=>{state.area=$('#areaSelect').value;save();render();close()}}
function create(type){draft={type:type||draft.type||'NEED',text:draft.text||'',time:draft.time||'היום',area:draft.area||state.area};modal(`<div class="step">כוונה חדשה · שלב 1 מתוך 2</div><h2 class="modal-head">מה בא לך שיקרה?</h2><p class="modal-sub">כמה מילים מספיקות כדי להתחיל.</p><form id="createForm"><div class="row"><button type="button" id="typeNeed" class="secondary ${draft.type==='NEED'?'selected-type':''}" aria-pressed="${draft.type==='NEED'}">אני צריך משהו</button><button type="button" id="typeOffer" class="secondary ${draft.type==='OFFER'?'selected-type':''}" aria-pressed="${draft.type==='OFFER'}">אני מציע משהו</button></div><label for="intentText">הרצון שלך, במילים שלך</label><textarea id="intentText" maxlength="500" minlength="5" required placeholder="למשל: מחפש שותף לטניס הערב בראשון">${esc(draft.text)}</textarea><p class="hint">בלי טלפון, כתובת מדויקת או פרטים אישיים. הטקסט יוצג בפרסום.</p><div class="row"><div><label for="timeSelect">מתי?</label><select id="timeSelect">${['עכשיו','בשעה הקרובה','היום','מחר'].map(x=>`<option ${draft.time===x?'selected':''}>${x}</option>`).join('')}</select></div><div><label for="postArea">איפה?</label><select id="postArea">${['ראשון לציון','רקפות','נחלת יהודה','אונליין'].map(x=>`<option ${draft.area===x?'selected':''}>${x}</option>`).join('')}</select></div></div><p class="hint">פרסום ידני · ללא AI. הפרטים נבחרים על ידך.</p><p id="createError" class="error" role="alert"></p><div class="form-actions"><button class="primary">לתצוגה מקדימה</button></div></form>`);const capture=()=>{draft={...draft,text:$('#intentText').value,time:$('#timeSelect').value,area:$('#postArea').value};state.draft=draft;save()};$('#typeNeed').onclick=()=>{capture();create('NEED')};$('#typeOffer').onclick=()=>{capture();create('OFFER')};$('#intentText').oninput=capture;$('#timeSelect').onchange=capture;$('#postArea').onchange=capture;$('#createForm').onsubmit=e=>{e.preventDefault();capture();if(draft.text.trim().length<5){$('#createError').textContent='צריך לפחות 5 תווים כדי להבין את הכוונה.';return}if(/(?:\+?972|0[234589])[-\s]?\d[-\d\s]{6,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(draft.text)){$('#createError').textContent='נראה שיש בטקסט טלפון או כתובת דוא״ל. הסר אותם לפני הפרסום.';return}preview()}}
function preview(){const similar=posts().find(p=>draft.text.includes('מקדחה')&&p.id==='drill');modal(`<div class="step">כוונה חדשה · שלב 2 מתוך 2</div><h2 class="modal-head">ככה זה ייראה.</h2><p class="modal-sub">בדיקה קטנה לפני שמוציאים את הרצון לעולם.</p><div class="preview-card"><span class="pill">${draft.type==='NEED'?'בקשה':'הצעה'}</span><h3>${esc(draft.text.slice(0,48))}</h3><p>${esc(draft.text)}</p><p class="hint">${esc(draft.time)} · ${esc(draft.area)} · תשלום לא צוין</p></div>${similar?'<div class="notice">יש כבר מקדחה להשאלה בנתוני ההדגמה. <button id="duplicate">לצפייה בהצעה</button></div>':''}<p class="hint">הפרסום יישמר בדפדפן הזה בלבד. הוא לא יגיע לאנשים אמיתיים. תפוגה: ${draft.time==='עכשיו'||draft.time==='בשעה הקרובה'?'בעוד שעה':draft.time==='מחר'?'בסוף מחר':'בסוף היום'} לפי שעון ישראל.</p><div class="form-actions"><button id="publishConfirm" class="primary">פרסום בהתנסות</button><button id="editDraft" class="secondary">עריכה</button></div>`);$('#editDraft').onclick=()=>create();if(similar)$('#duplicate').onclick=()=>{selected=similar.id;query='';$('#search').value='';emptyMode=false;mode='you';state.area='ראשון לציון';setMode();render();close()};$('#publishConfirm').onclick=()=>{const text=draft.text.trim();const p={id:'local-'+crypto.randomUUID(),title:text.slice(0,48),short:text.slice(0,22),text,type:draft.type,time:draft.time,area:draft.area,person:'אני',own:true,capacity:1,family:'green',icon:'✧',action:'מתאים לי',expires:expiry(draft.time)};state.posts.unshift(p);state.draft={};draft={};selected=p.id;emptyMode=false;query='';$('#search').value='';mode='you';state.area='ראשון לציון';setMode();save();render();close();toast('הכוונה פורסמה בהתנסות המקומית')}}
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
        <button class="primary garden-primary">שליחת בקשת הצטרפות</button>
      </form>
    </section>`);
  $('#modal').setAttribute('aria-labelledby', 'request-title');
  $('#request-title').focus({preventScroll: true});
  $('#requestForm').onsubmit = event => {
    event.preventDefault();
    const text = $('#opening').value.trim();
    if (text.length < 2) return;
    let request = state.connections.find(item =>
      item.postId === p.id && ['PENDING', 'ACCEPTED'].includes(item.status)
    );
    if (!request) {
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
function messages(){modal(`<h2 class="modal-head">חיבורים בדרך.</h2><p class="modal-sub">בקשות ושיחות בהתנסות שלך.</p>${state.connections.length?state.connections.map(c=>`<div class="request-card"><span class="pill">${statusLabel(c)}</span><h3>${esc(c.title)}</h3><p>עם ${esc(c.person)} · דמות לדוגמה</p><button class="secondary" data-connection="${c.id}">פתיחת החיבור</button></div>`).join(''):'<div class="empty" style="min-height:220px"><span>◎</span><h3>כאן מתחילים קשרים.</h3><p>בחר פעילות ושלח בקשה. לאחר אישור מדומה תוכל לבדוק את השיחה.</p></div>'}`);$$('[data-connection]').forEach(b=>b.onclick=()=>connection(b.dataset.connection))}
function statusLabel(c){return({PENDING:'ממתין לאישור',ACCEPTED:c.myDone?'ממתין להשלמה מהצד השני':'החיבור אושר',DECLINED:'הבקשה נדחתה',WITHDRAWN:'הבקשה נמשכה',COMPLETED:'הושלם משני הצדדים',CANCELLED:'החיבור בוטל'})[c.status]||c.status}
function connection(id){const c=state.connections.find(c=>c.id===id);if(!c)return;modal(`<h2 class="modal-head">${esc(c.person)}</h2><p class="modal-sub">${esc(c.title)} · שיחת הדגמה</p><span class="pill">${statusLabel(c)}</span>${c.status==='PENDING'?`<div class="preview-card"><p>${esc(c.opening)}</p></div><p class="notice">עכשיו אפשר לבדוק את תגובת הצד השני. הכפתורים הבאים מדמים את הפעולה של ${esc(c.person)}.</p><div class="row"><button class="primary" id="accept">דימוי אישור</button><button class="secondary" id="decline">דימוי דחייה</button></div><button id="withdraw" class="secondary" style="margin-top:12px">משיכת הבקשה שלי</button>`:['ACCEPTED','COMPLETED'].includes(c.status)?`<div class="notice">למפגש ראשון עדיף לבחור מקום ציבורי. שתפו פרטי תיאום רק בהסכמה.</div><div class="chat" role="log" aria-label="הודעות בהתנסות">${c.messages.map(m=>`<div class="message ${m.other?'other':''}">${esc(m.text)}</div>`).join('')}</div>${c.status==='ACCEPTED'?`<form id="chatForm" class="chat-form"><input id="chatInput" class="field" aria-label="הודעה חדשה" required maxlength="500" placeholder="נעים להכיר…"><button class="primary">שליחה</button></form><div class="form-actions"><button id="done" class="secondary" ${c.myDone?'disabled':''}>${c.myDone?'סימנת שהחיבור הושלם':'סימון השלמה מצדי'}</button>${c.myDone?'<button id="otherDone" class="primary">דימוי השלמה מהצד השני</button>':''}</div><button id="cancelConnection" class="safety-actions">ביטול החיבור</button>`:'<p class="notice">החיבור הושלם בהדגמה ואושר בשני הצדדים. הוא לא נספר כחיבור אמיתי.</p>'}`:'<p class="notice">החיבור סגור. לא ניתן לשלוח בו הודעות.</p>'}<div class="safety-actions"><button id="backMessages">כל החיבורים</button></div>`);
const change=s=>{c.status=s;save();render();connection(id)};if($('#accept'))$('#accept').onclick=()=>{const p=posts().find(p=>p.id===c.postId);if(!p){toast('הפרסום כבר אינו זמין');return}c.messages=[{text:c.opening,other:false},{text:'היי! שמחתי לקבל את הבקשה. איפה ומתי יהיה לך נוח? (תגובה מדומה)',other:true}];change('ACCEPTED')};if($('#decline'))$('#decline').onclick=()=>change('DECLINED');if($('#withdraw'))$('#withdraw').onclick=()=>change('WITHDRAWN');if($('#chatForm'))$('#chatForm').onsubmit=e=>{e.preventDefault();const text=$('#chatInput').value.trim();if(!text||c.status!=='ACCEPTED')return;c.messages.push({text,other:false});save();connection(id);$('#chatInput').focus()};if($('#done'))$('#done').onclick=()=>{c.myDone=true;save();connection(id)};if($('#otherDone'))$('#otherDone').onclick=()=>{c.otherDone=true;change('COMPLETED')};if($('#cancelConnection'))$('#cancelConnection').onclick=()=>change('CANCELLED');$('#backMessages').onclick=messages}
function report(p){modal(`<h2 class="modal-head">דיווח על פרסום</h2><p class="modal-sub">${esc(p.title)}</p><label for="reason">סיבת הדיווח</label><select id="reason"><option>תוכן פוגעני</option><option>חשש להונאה</option><option>חשיפת מידע אישי</option><option>ספאם</option></select><p class="notice">בהתנסות הדיווח נשמר מקומית בלבד. אין צוות תמיכה שמקבל אותו.</p><div class="form-actions"><button class="primary" id="sendReport">שמירת דיווח לדוגמה</button></div>`);$('#sendReport').onclick=()=>{state.reports.push({postId:p.id,reason:$('#reason').value,at:Date.now()});save();close();toast('דיווח ההדגמה נשמר במכשיר')}}
function block(p){modal(`<h2 class="modal-head">חסימת ${esc(p.person)} בהתנסות?</h2><p class="modal-sub">הפרסום יוסתר וחיבורים קיימים אליו יבוטלו בדפדפן הזה.</p><button class="primary" id="confirmBlock">חסימה</button>`);$('#confirmBlock').onclick=()=>{state.blocked.push(p.id);state.connections.filter(c=>c.postId===p.id&&['PENDING','ACCEPTED'].includes(c.status)).forEach(c=>c.status='CANCELLED');save();render();close();toast('הפרסום הוסתר והחיבורים הפעילים בוטלו')}}
function profile(){modal(`<h2 class="modal-head">המרחב שלך</h2><p class="modal-sub">משתמש הדגמה · ללא חשבון אמיתי</p><div class="notice">הפעולות נשמרות בדפדפן הזה בלבד. אין התחברות, שרת, שליחת הודעות לאנשים או מנוע AI פעיל.</div><div class="profile-options"><label><input type="checkbox" id="reduceMotion" ${state.reduce?'checked':''}> הפחתת תנועה</label><p class="hint">${state.posts.length} פרסומים שלך · ${state.connections.filter(c=>c.status==='COMPLETED').length} חיבורים שהושלמו בהדגמה</p><button id="myPosts" class="secondary">הפרסומים שלי</button><button id="resetDemo" class="secondary">מחיקת נתוני ההתנסות</button><a class="secondary" href="project.html" target="_blank" rel="noopener">מסמכי הפרויקט והבדיקות</a></div>`);$('#reduceMotion').onchange=e=>{state.reduce=e.target.checked;save();render()};$('#myPosts').onclick=()=>{modal('<h2 class="modal-head">הפרסומים שלי</h2>'+ (state.posts.length?state.posts.map(p=>`<div class="request-card"><h3>${esc(p.title)}</h3><span class="pill">${p.expires>Date.now()?'פעיל בהתנסות':'פג תוקף'}</span><button class="secondary" data-delete="${p.id}">מחיקת פרסום</button></div>`).join(''):'<p>עדיין לא פרסמת כוונות בהתנסות.</p>'));$$('[data-delete]').forEach(b=>b.onclick=()=>{state.posts=state.posts.filter(p=>p.id!==b.dataset.delete);save();render();profile()})};$('#resetDemo').onclick=()=>{modal('<h2 class="modal-head">למחוק את נתוני ההתנסות?</h2><p>הפרסומים, הטיוטה והשיחות המקומיות יימחקו. לא ניתן לשחזר אותם.</p><button class="primary" id="confirmReset">כן, למחוק את נתוני ההתנסות</button>');$('#confirmReset').onclick=()=>{localStorage.removeItem(KEY);state={posts:[],connections:[],blocked:[],reports:[],draft:{},area:'ראשון לציון',reduce:false};draft={};emptyMode=false;query='';$('#search').value='';render();close();toast('נתוני ההתנסות נמחקו')}}}
setMode();render();let lastIds=posts().map(p=>p.id).join(',');setInterval(()=>{const ids=posts().map(p=>p.id).join(',');if(ids!==lastIds){lastIds=ids;render()}},60000);
