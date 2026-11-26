# Privacy

Rootline keeps the least it needs, shows people what it holds, and lets them take it or delete it.

## What each feature stores
| Feature | Stores | Doesn't store |
|---|---|---|
| Never Miss a Date | the notice (encrypted), extracted date, court, A-number (encrypted), reminders | anything not on the notice |
| Encounter Mode / Find My Family | time, optional location at the moment of an alert, delivery log, locator checks you log | continuous location; anything from behind a login |
| Scam Shield | nothing (the message is checked and discarded) | the message |
| Filing Pre-flight | nothing new (reads your documents) | |
| Safe Translation Check | source text, translation, back-translation, signer name | |
| Survivor Safe Path | encrypted notes and screener answers, visible to your attorney only | anything in notifications |
| Permit, benefits, plan, school, career, money, coach | the entries you make | |

## Who can see it
- **You:** everything, on the "My data" page, including who has looked at your record and why.
- **Your legal team:** your case, only while assigned. Every view is logged. Caseworkers never see screener answers.
- **A trusted contact:** only what you shared (family plan, emergency card).
- **An employer:** only your permit dates, and only if you turn that on. Recruiters see your degree and field only if you turn that on.
- **Rootline staff (admin):** system health, not case content.

## Retention
Documents until you delete them. Audit logs 2 years. Simulated messages 30 days.

## Export and delete
"Download my data" gives a JSON file with your records and original files. "Delete everything" removes every row and file for your household; it requires that you downloaded first. "Quick hide" signs you out everywhere and clears this device.

## No trackers
No analytics that identify a person and no third-party trackers. AI providers receive only the document or text needed for the task, through the NVIDIA API Catalog (or the OpenRouter fallback when NVIDIA is down).
