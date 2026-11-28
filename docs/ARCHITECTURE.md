עודכן: 2026-11-28 | בעלות מקצועית: ארכיטקטורה ואבטחה | סטטוס: PLANNED — המלצה לבדיקה, לא אושר ולא מומש בשרת.

# ארכיטקטורה מוצעת
## החלטה נדרשת
מומלץ Next.js + React + TypeScript, PostgreSQL/Supabase Auth/Realtime ומונולית מודולרי. Tailwind אופציונלי. זו המלצה ל-MVP התפעולי; אב־הטיפוס המקומי אינו אישור סטאק ואינו מבטיח תאימות לייצור.

| נושא | חלופה א: Next.js + Supabase | חלופה ב: React + Firebase/Firestore |
|---|---|---|
| קשרים וקיבולת | SQL, FK וטרנזקציה עם נעילת רשומה טבעיים למודל | טרנזקציות קיימות; צריך לתכנן מסמכים, כפילויות ועקביות |
| הרשאות | RLS לצד API מאומת | Security Rules לצד שרת Admin; חובה לבדוק את שניהם |
| חיפוש עברית | נרמול + מילון מילים נרדפות + pg_trgm; לא להניח ש-FTS נותן מורפולוגיה עברית | תכנון אינדקסים/שירות חיפוש לפי יכולות ומהדורה; לא לבחור שירות נוסף בלי הוכחת צורך |
| זמן אמת | ערוצים פרטיים לשיחות + invalidation מוגבל של פיד | listeners למסמכים/שאילתות; קריאות חוזרות משפיעות על עלות |
| עלות | בסיס צפוי יחסית; compute ו-egress יכולים לגדול | מודל לפי שימוש; נדרש למדוד reads/listeners/functions |
| ניידות | PostgreSQL נייד; Auth ו-Realtime עדיין דורשים התאמה בהגירה | SDK, Rules ומודל מסמכים יוצרים תלות גבוהה יותר |
| התאמה לצוות קטן | יתרון למודל היחסי של המוצר | עדיף אם לצוות ניסיון מוכח Firebase; לא פסול טכנולוגית |

```mermaid
flowchart TD
 U["PWA בעברית"] --> A["API מאומת"]
 U --> R["ערוצים פרטיים"]
 A --> M["מודולי כוונות וחיבורים"]
 M --> D["PostgreSQL + RLS"]
 M --> O["Outbox"]
 O --> R
 J["משימות תפוגה והתראות"] --> D
 M -. "אופציונלי" .-> I["חילוץ AI מאומת"]
```

חלוקה: identity, intents, matching, connections, messaging, safety, analytics. חוזים פנימיים ו-DB אחד. אין Microservices או PostGIS בשלב הראשון: area_id קבוע מספיק; לא נאסוף קואורדינטות אנשים. API מחזיר אזור בלבד. שרת מבצע TTL בעת כל קריאה וכתיבה; cron הוא השלמה ולא תנאי להסתרת פרסום שפג.

אישור חיבור: נעילת post בטרנזקציה, אימות בעלות/חסימות/תוקף/מקום פנוי, מעבר PENDING→ACCEPTED, הקמת שיחה ומנויים, outbox, commit. שני אישורים למקום האחרון: אחד מצליח ואחד 409. כל פעולת side effect עם idempotency key ו-unique constraint. כל מי שמשנה חסימה/קיבולת משתמש באותו סדר נעילות למניעת race/deadlock.

Realtime אינו מקור אמת: אחרי reconnect fetch cursor; הודעה מזוהה ב-client_message_id למניעת כפילות. עדכון ORBIT שומר מיקום בועות קיימות; חדש אינו מזיז מוקד מקלדת. אין subscription לכל העיר.

AI: ספק מאחורי interface, סכמת JSON מאומתת, confidence + provenance לכל שדה, timeout, מכסה, ללא כלים וללא פקודות מתוך טקסט; fallback ידני. אין שימוש בנתונים אמיתיים אצל ספק AI לפני אישור.

## PWA ומכשירים
תיעוד WebKit מאפשר Push ליישומי מסך בית מ-iOS 16.4 ובקשה בעקבות פעולה יזומה. זה אינו אישור שהמוצר עובד במכשירי היעד: יש לבדוק התקנה, הרשאה, מצב סגור, חזרה מרקע, חיבור חלש, Android Chrome ו-iPhone פיזיים. אין להסתמך על Push כמסירת הודעה מובטחת. service worker לא ישמור צ׳אטים פרטיים במטמון כברירת מחדל.

## שער קבלה לתשתית
CI build; migrations נקיות; בדיקות RLS כ-anon/A/B/admin; בדיקת race של 20 אישורים למקום אחד; restore גיבוי; מחיקת משתמש; reconnect; חסימה מיידית; ניטור בלי תוכן הודעות. ספק ענן/אזור ותקציב מחייבים אישור.

מקורות רשמיים, נבדקו 28.11.2026: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), [WebKit Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
