עודכן: 2026-11-28 | בעלות מקצועית: ארכיטקטורה ואבטחה | סטטוס: PLANNED — המלצה לבדיקה, לא אושר ולא מומש בשרת.

# חוזי API מוצעים
v1, JSON, schema validation בשרת, HTTPS, session מאומת; CSRF ל-cookie mutations; cursor pagination, limit<=30. כל זמן RFC3339 UTC. זהו תכנון, אין שרת פעיל.

| פעולה | חוזה | הרשאה ותוצאה |
|---|---|---|
| GET /v1/intents | area, timeWindow, query, cursor | projection מצומצם; active + allowed + expires_at>now; חסימות לשני כיוונים |
| GET /v1/intents/:id | id | מידע זמין בלבד או מידע בעלים; 404 אחיד למשאב מוסתר |
| POST /v1/intents/parse | text, kind | חילוץ מוצע עם explicit/inferred/unknown; ללא פרסום; quota/timeout |
| POST /v1/intents | kind,text,title,area_id,starts_at,expires_at,capacity,payment | auth + בגיר; idempotency; 201; לא מאפשר owner/status שהלקוח קבע |
| PATCH /v1/intents/:id | editable fields, expectedVersion | בעלים; 409 בעריכה מתחרה; שינוי מהותי מודיע למשתתפים |
| POST /v1/intents/:id/requests | opening_message | לא בעלים; אין כפילות/חסימה/תפוגה; 201 PENDING |
| POST /v1/connections/:id/accept | expectedVersion | רק מפרסם; טרנזקציה וקיבולת; 200 ACCEPTED + conversation_id |
| POST /v1/connections/:id/decline | reason optional | רק מפרסם, PENDING בלבד |
| POST /v1/connections/:id/withdraw | — | רק מבקש, PENDING בלבד |
| POST /v1/connections/:id/cancel | reason optional | צד משתתף, שחרור מקום אטומי לפי מדיניות |
| GET /v1/conversations/:id/messages | cursor | חברים בלבד; read access לאחר חסימה מוגבל למדיניות ראיות |
| POST /v1/conversations/:id/messages | text,client_message_id | חברים מאושרים ללא חסימה; unique מונע שליחה חוזרת |
| POST /v1/connections/:id/complete | confirmed:true | רק אישור הצד הנוכחי; שני אישורים בלבד סופרים North Star |
| POST /v1/blocks | blocked_user_id | החוסם; ביטול pending וסגירת שליחה אטומיים |
| POST /v1/reports | target,reason,details | auth; יצירת תיק בלי לפרסם את המדווח לצד האחר |
| DELETE /v1/account | reauth proof | reauthentication; 202 deletion job עם אפשרות לבדוק סטטוס |

כל mutations רגישות מקבלות Idempotency-Key קשור ל-user+route+body hash; שימוש חוזר עם גוף שונה → 409. TTL מוצע 24 שעות. שגיאות: 400 validation, 401 auth, 403 forbidden, 404 unavailable, 409 conflict/full/expired, 429 rate limit + Retry-After, 503 transient. אין לחשוף קיום שיחה זרה בהבדל בין שגיאות.

אירועי Realtime: intent.changed, connection.changed, message.created, notification.created; payload רק IDs ו-version כאשר אפשר. הרשאה לכל subscribe; revoke בעת חסימה/מחיקה; לקוח עושה fetch מאומת, לא סומך על event. ניתוק אינו מסמן הודעה כנשלחה; queued/sending/sent/failed מוצגים במפורש. סדר הודעות לפי server sequence.

בדיקות חובה: משתמש זר לפי UUID תקין; זיוף owner; שתי בקשות זהות; אישור מקביל; הודעה אחרי חסימה; TTL בגבול; completion מצד אחד; retry אחרי timeout commit; XSS בשדה text; pagination בלי דליפת רשומות.
