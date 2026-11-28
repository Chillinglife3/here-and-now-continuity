'use strict';

const DemoModel = (() => {
  const categories = [
    {id: 'coffee', label: 'קפה ושיחה', kind: 'social', words: /קפה|לפטפט|שיחה/},
    {id: 'sport', label: 'ספורט ומשחקים', kind: 'social', words: /כדורסל|כדורגל|טניס|ספורט|משחק|אימון/},
    {id: 'outdoors', label: 'טיול וחוץ', kind: 'social', words: /טיול|לטייל|פארק|הליכה|כלב/},
    {id: 'learning', label: 'למידה ותרגול', kind: 'social', words: /אנגלית|שיעור|ללמוד|תרגול/},
    {id: 'loan', label: 'השאלת ציוד', kind: 'help', words: /מקדח|להשאיל|השאלה|סולם|כלי עבודה|מברג/},
    {id: 'help', label: 'עזרה ושיתוף', kind: 'help', words: /עזרה|לעזור|ייחור|להרים|הובלה|למסירה/},
    {id: 'social', label: 'מפגש ופעילות אחרת', kind: 'social', words: null},
  ];

  function suggestIntent(text, defaultArea) {
    const category = categories.find(item => item.words?.test(text));
    const area = ['מרכז ראשון', 'רקפות', 'נחלת יהודה', 'חולון', 'אונליין', 'ראשון לציון'].find(item => text.includes(item));
    let time = 'היום';
    if (/מחר/.test(text)) time = 'מחר';
    else if (/עכשיו|שעה פנויה|בדקות הקרובות/.test(text)) time = 'עכשיו';
    else if (/בשעה הקרובה/.test(text)) time = 'בשעה הקרובה';
    return {category: category?.id || 'social', kind: category?.kind || 'social', time, area: area || defaultArea,
      type: /אני מציע|אני מציעה|יכול לעזור|יכולה לעזור|יש לי.{0,26}להשאיל/.test(text) ? 'OFFER' : 'NEED'};
  }

  function isOpenStatus(status) {
    return status === 'PENDING' || status === 'ACCEPTED';
  }

  function occupiedSeats(post, connections) {
    return connections.filter(item => item.postId === post.id && ['ACCEPTED', 'COMPLETED'].includes(item.status)).length;
  }

  function isAvailable(post, connections, blocked, now) {
    return Boolean(post && !post.cancelled && !blocked.includes(post.id) &&
      (!post.expires || post.expires > now) &&
      occupiedSeats(post, connections) < (post.capacity ?? 1));
  }

  function groupProgress(post, connections) {
    const approved = occupiedSeats(post, connections);
    return {approved, target: post.group.target, scheduled: approved >= post.group.target};
  }

  function areaMatch(a, b) {
    if (a === b) return 'same';
    const neighborhoods = ['מרכז ראשון', 'רקפות', 'נחלת יהודה'];
    if ((a === 'ראשון לציון' && neighborhoods.includes(b)) ||
        (b === 'ראשון לציון' && neighborhoods.includes(a))) return 'city';
    return null;
  }

  function rankMatches(intent, posts, connections, blocked, now, windowFor) {
    const intentWindow = windowFor(intent);
    if (intentWindow.end <= now) return [];
    return posts.flatMap(post => {
      if (post.own || !isAvailable(post, connections, blocked, now)) return [];
      const titleCategory = suggestIntent(post.title, post.area).category;
      const category = post.category || (titleCategory === 'social' ?
        suggestIntent(post.text || '', post.area).category : titleCategory);
      const region = areaMatch(intent.area, post.area);
      if (category !== intent.category || !region) return [];
      if (intent.kind === 'help' && post.type === intent.type) return [];
      const window = windowFor(post);
      const overlap = Math.min(window.end, intentWindow.end) - Math.max(now, window.start, intentWindow.start);
      if (overlap <= 0) return [];
      const score = (region === 'same' ? 4 : 0) + (post.time === intent.time ? 2 : 0) + Math.min(1, overlap / 3600000);
      return [{post, score, reason: [
        intent.kind === 'help' ? 'בקשה והצעה משלימות' : 'אותו עניין',
        'חלון זמן משותף',
        region === 'same' ? 'אותו אזור' : 'אותה עיר',
      ].join(' · ')}];
    }).sort((a, b) => b.score - a.score);
  }

  function coordinationValid(plan, loan) {
    const pickup = Date.parse(plan.pickup);
    return Boolean(plan.place.trim() && Number.isFinite(pickup) &&
      (!loan || (Number.isFinite(Date.parse(plan.returnAt)) && Date.parse(plan.returnAt) > pickup)));
  }

  return {categories, suggestIntent, isOpenStatus, occupiedSeats, isAvailable, groupProgress, rankMatches, coordinationValid};
})();
if (typeof module !== 'undefined') module.exports = DemoModel;
