עודכן: 2026-11-28 | בעלות מקצועית: ארכיטקטורה ואבטחה | סטטוס: PLANNED — המלצה לבדיקה, לא אושר ולא מומש בשרת.

# מודל נתונים ראשוני
לכל רשומה UUID, created_at; לישויות משתנות updated_at ו-version. timestamps ב-UTC; תצוגה Asia/Jerusalem. זהו מודל לוגי, לא migration שנבדקה.

| ישות | בעלות וקשרים | אילוצים ואינדקסים | הרשאה ורגישות | מחזור חיים ושמירה מוצעת |
|---|---|---|---|---|
| Auth users | שירות אימות | מזהה יציב; email/phone בשירות בלבד | המשתמש ושירות מורשה; רגיש | מחיקת חשבון מבטלת sessions |
| Profiles | user_id PK/FK | display_name; age_attested_at | רק projection מצומצם לאחר חיבור; פרטי לבעלים | הסרה/אנונימיזציה במחיקת חשבון |
| Preferences | user_id PK | area_id, quiet_hours, notification flags | בעלים בלבד | מחיקה עם משתמש |
| LocationAreas | מערכת | slug ייחודי, label, adjacency מאושר | קטלוג ציבורי; לא מיקום אדם | קבוע עם version |
| Intents | owner_id→users, area_id | סוג NEED/OFFER; starts_at<expires_at; capacity>=1; category; indexes area/status/expiry ו-owner | קריאה רק projection בטוח, active+allowed; בעלים רואה שלו | פרסום פג מוסתר מיד; תוכן מוצע למחיקה לאחר 90 יום |
| IntentPrivateText | intent_id ייחודי | original_text; לא נדרש לשמור אחרי אישור | בעלים בלבד; רגיש | מחיקה לאחר אישור/עד 7 ימים לטיוטה |
| Connections | post_id, requester_id, owner_id | unique(post_id,requester_id); status; index participants/status | שני צדדים בלבד; שינוי סטטוס דרך טרנזקציה | שמירה 180 יום מסיום לצורך תפעול; מדדים אנונימיים בנפרד |
| CompletionConfirmations | connection_id,user_id | PK כפול; participant בלבד | משתתפים; אין לשנות אישור האחר | שתי רשומות נדרשות להשלמה מאומתת |
| Conversations | connection_id UNIQUE | נוצר רק אחרי אישור | שני משתתפים | שמירת שיחות 180 יום אחרי סגירה, בכפוף למדיניות |
| ConversationMembers | conversation_id,user_id | PK כפול, role | יצירה בשרת בלבד | נמחק עם שיחה |
| Messages | conversation_id,sender_id | unique(sender_id,client_message_id); index(conversation_id,created_at,id); text 1–2000 | חבר שיחה ללא חסימה; רגיש מאוד | 180 יום מסגירת השיחה; חריג ראיות מוגבל |
| Blocks | blocker_id,blocked_id | PK זוגי; !=self; index reverse pair | רק החוסם; חסימה נבדקת בשני הכיוונים | כל עוד החשבון פעיל או עד ביטול |
| Reports | reporter_id,target_type,target_id | reason enum; status; index(status,created_at) | מדווח ומטפל מורשה; רגיש | עד 180 יום מסגירה, חריג משפטי מאושר |
| ModerationActions | report_id,actor_id | reason, outcome, appeal_state | תפקיד מורשה בלבד | 180 יום; אימות תקופת שמירה משפטית |
| Notifications | user_id,related_id | dedupe_key UNIQUE; index(user_id,read_at) | בעלים בלבד | 30 יום |
| AuditLogs | actor_id,target_id | append-only; request_id; ללא payload שיחה | הרשאת ביקורת נפרדת | 180 יום מוצעים; דרישות תקנות עשויות לשנות |
| Outbox | aggregate_id,event_type | unique(event_key); index(processed_at) | worker בלבד | 7 ימים לאחר מסירה |
| AnalyticsEvents | pseudonymous actor/session | event schema allowlist; index(time,event) | מערכת ניתוח מוגבלת | גולמי 30 יום; מצרפי 12 חודשים |

קטגוריות ותגיות: קטלוג versioned בקוד והמערך tags ב-Intent מספיקים לניסוי; מעבר לטבלאות כאשר צריך ניהול דינמי. אין Interests, PersonalCircles או דירוג חברתי בשלב זה. מצבי ניהול תוכן נפרדים ממצבי עסק: pending/allowed/hidden/removed.

## מדיניות מחיקה
התקופות הן החלטות עבודה מוצעות ולא קביעה משפטית. מחיקה מבטלת חשבון ופרסומים מיד; job מוחק/מחליף מזהים בכל הטבלאות; לא מוחק ראיות בתיק פתוח ללא בחינת צורך והגבלת גישה. גיבויים יפוגו במחזור המתועד; restore מחיל שוב tombstones כדי לא להחזיר משתמש שנמחק. אין הבטחה למחיקה מיידית מכל גיבוי. יש לבדוק התנגשות בין זכות האחר להיסטוריית שיחה לבין הסרת מזהים.

## כללי RLS
deny-by-default; אין הרשאת UPDATE ישירה לשדות status/capacity/owner. לא להשתמש ב-service_role בדפדפן. קריאת feed דרך API/projection ללא original_text/phone/coordinates. Views מוגנות לפי מנגנון security_invoker שנבדק בגרסת PostgreSQL. הרצת פונקציה מוגברת מחייבת search_path קבוע, revoke ל-PUBLIC ואימות auth.uid בתוך הפונקציה. קריאת שיחה בודקת membership ו-blocks; תפקיד מנהל אינו רואה את כל השיחות אלא ראיות תיק מורשה. יש להריץ בדיקות SQL ממשיות לפני סימון TESTED.
