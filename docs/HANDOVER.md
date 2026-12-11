# Stella Sharm Tours — Handover / تسليم المشروع

This file contains **no passwords or keys**. They live only on the server (`/srv/stella/production/env/`, owner-only files) and in the accounts listed in §8.
هذا الملف **لا يحتوي على أي كلمة مرور أو مفتاح**. كلها موجودة فقط على الخادم وفي الحسابات المذكورة في القسم ٨.

---

## English

### 1. What is running

- **One VPS** (Hostinger, 2 vCPU, 8 GB RAM, Ubuntu). All services run in Docker Compose under the project `stella-production`:
  - `caddy`: HTTPS and certificates; the only public entry, ports 80/443.
  - `web` (public site, Next.js) and `admin` (staff dashboard, Next.js).
  - `api` (Hono, Node 22): prices, bookings, staff login.
  - `worker`: e-mails, photo/video processing, translations, daily exchange rates.
  - `postgres` 16: the database. It is never exposed to the internet.
- **Addresses:** `stellasharmtours.com` (site), `admin.` (dashboard, staff sign-in with e-mail and password), `api.` (public data), `media.` (photos and videos).
- **Data on the server:** `/srv/stella/production/` → `media/` (public renditions), `originals/` (uploaded files), `backups/` (nightly database dumps), `env/` (settings and secrets, owner-only).
- **Photos and videos** are kept by browsers for a year (their addresses change whenever the file changes). Withdrawing or archiving a photo in the dashboard stops the server from sending it at once; a visitor who already downloaded it may still have it in their browser. **If a CDN (e.g. Cloudflare) is ever added in front of `media.`, every withdrawal must also be purged from the CDN.**
- **No online payments.** Bookings are requests: they are saved, staff are e-mailed, and the customer gets a WhatsApp message. Prices exist only in the database and are changed in the dashboard.

### 2. Changing content

Everything visible (trips, prices, photos, hero videos, FAQ, pages, languages) is edited in the dashboard. No deploy is needed. Every text exists in 7 languages (EN, IT, ES, FR, DE, RU, TR), and other languages are machine-translated automatically.

### 3. Releasing code and rolling back

- A pull request into `main` runs all checks. **Merging it deploys to production automatically** (~25 min): build → test the exact images → deploy → health check → external smoke test, with **automatic rollback** on failure.
- Manual rollback: GitHub → Actions → **Release to production** → Run workflow → `rollback`. On the server: `bash /srv/stella/repo/infra/deploy-release.sh production --rollback`.
- Details: `docs/RUNBOOK.md` → _Release_, _Diagnose and roll back_.

### 4. Backups and restore

- **Nightly:** database dump to `/srv/stella/production/backups/`, kept per the retention in `infra/backup/`. Off-site copy to the client's Backblaze B2 bucket with `restic` (once enabled; see `TOMORROW` §3).
- **Restore test** (done 2026-12-10): restoring the latest dump into a throwaway container reproduced production exactly (trips 42, bookings 5, media 129, prices 83).
- How to restore: `docs/RUNBOOK.md` → _Backup and monthly restore drill_. Do the drill **monthly**.
- **Keep the `RESTIC_PASSWORD` in the client's password manager.** Without it the off-site backup cannot be read.

### 5. Alerts and monitoring

- Every 5 minutes, `stella-monitor@production` checks the site, the containers, backups, staff e-mail and the exchange-rate age.
- On failure, one e-mail goes to the address in `/etc/stella/alerts/email`, sent through the same Gmail SMTP as bookings. It names the failed check. Next step: `journalctl -u <that unit> -n 50`, then the RUNBOOK.

### 6. Staff accounts and sign-in

- Staff sign in with **e-mail and password only** (owner decision 2026-12-10). There is no browser password in front of `admin.` and no two-step verification.
- What protects the dashboard: HTTPS; passwords of at least 12 characters, checked against a list of breached passwords; sign-in rate limits per account and per address with a growing lockout; an e-mail on sign-in from a new device; the staff API answers only through `admin.`.
- Forgotten password: use **Forgot password** on the sign-in page; the reset link goes to the account's e-mail. The owner manages staff (invite, change role, disable) on the dashboard's users page. Disabling an account or changing its role signs it out everywhere.
- Use a long, unique password per person, kept in a password manager. Never share one account between people.

### 7. Public pages and the security policy (CSP)

- Public pages are **static**: each page is rendered once per language and served from memory. After a dashboard change the worker refreshes it (at most ~60 s). A restart empties this cache; pages are rendered again on their next visit.
- Because one cached page is shared by every visitor, it cannot carry a per-visit "nonce". Instead, a small server in the `web` container (`apps/web/server-csp.mjs`) runs in front of Next. For every HTML page it sends, it allows exactly the inline scripts Next wrote as pure data (`self.__next_f.push(<JSON>)` and the script loader), each by its SHA-256 hash. Any other inline script, such as one injected by an attacker or a browser extension, is blocked. There is no `'unsafe-inline'` or `'unsafe-eval'`. The admin dashboard keeps its own nonce policy.
- Hashes are computed for every response, so a new build or new content never needs a hash list to be updated.
- **If something on a public page stops working after an update** (a button does nothing, a page stays blank):
  1. In the browser: DevTools → Console. A CSP block reads _"Refused to execute inline script because it violates the following Content Security Policy directive"_ and names the hash it expected.
  2. On the server: `docker compose … logs --since 1h web | grep 'CSP: inline script not allowed'` shows the first characters of every inline script the server refused to hash.
  3. If that script is Next's own (for example a new Next version writes a new kind of inline script), extend `isDataPush` in `apps/web/server-csp.mjs`. Only add shapes that **cannot run code** (pure JSON data), add a case to `apps/web/src/server-csp.test.ts`, and release normally. **Never** add `'unsafe-inline'`. A quick fix is a rollback to the previous release.
  4. CI guards this: `tests/e2e/csp.spec.ts` opens the home page, a collection and a trip in all 7 languages on the production build. It fails on any CSP violation, and if the policy's hashes differ from the scripts in the page.
- **Do not wrap server content in `<Suspense>`** on public pages. A boundary that finishes after the rest of the page is revealed by React's own inline script, which has no hash, so the browser blocks it. This happened on the home page after the first static release and was fixed on 2026-12-10 (#63); `apps/web/src/server-suspense.test.ts` now fails the build if it comes back.
- **Measured in production (2026-12-10, release #57 + #63):** every public page type is served from the page cache (`x-nextjs-cache: HIT`) in all 7 languages. Server CPU per page view, web + Caddy: home ≈ 11 ms, trip ≈ 6 ms (before: 35–45 ms in the web container alone). Unknown addresses answer 404 and are never cached. **Estimated capacity: about 2,000–3,000 visitors at the same moment** (was ≈ 700), limited by bandwidth (hero videos) before CPU. The night load test (`load/run-final.sh pages`) confirms the number.

### 8. Accounts the client must own (transfer them, then change every credential)

| Account                               | Used for                | After handover                                                                                                                          |
| ------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Hostinger                             | the VPS                 | client owns billing + login; **change the root/SSH access**, remove the developer's SSH key from `~/.ssh/authorized_keys`               |
| Namecheap                             | domain + DNS            | client owns; change password, enable 2FA                                                                                                |
| GitHub `mazendraz/Stella-Sharm-Tours` | code, releases          | transfer the repository to the client's account; rotate the `DEPLOY_SSH_KEY` secret (new key pair, update `authorized_keys` on the VPS) |
| Google account (SMTP sender)          | booking + alert e-mails | client owns; **create a new app password** and revoke the old one                                                                       |
| Backblaze B2                          | off-site backups        | client owns; rotate the application key                                                                                                 |
| Dashboard users                       | staff                   | **disable the developer account**; the owner invites staff from the dashboard's users page                                              |

**Change every password and key after handover.** On the server, generate new values for `SESSION_SECRET`, `IP_HASH_SALT`, `WEB_REVALIDATE_SECRET`, `TOTP_ENC_KEY` and the database passwords, then restart. See `docs/RUNBOOK.md`. Never paste them into chat or e-mail. Rotating `SESSION_SECRET` signs every staff member out; rotating `TOTP_ENC_KEY` only voids setup/reset links not used yet.

### 9. Where to read more

`docs/RUNBOOK.md` (operations) · `docs/04-security-plan.md` (security rules) · `CHANGELOG.md` (what changed) · `docs/DECISIONS.md` (decisions).

---

<div dir="rtl">

## العربية

### ١. ما الذي يعمل

- **خادم واحد (VPS)** لدى Hostinger (معالجان، 8 جيجابايت ذاكرة، Ubuntu). كل الخدمات تعمل داخل Docker Compose باسم `stella-production`:
  - `caddy`: شهادات HTTPS، وهو المدخل العام الوحيد.
  - `web`: الموقع العام. `admin`: لوحة التحكم.
  - `api`: الأسعار والحجوزات وتسجيل دخول الموظفين.
  - `worker`: الرسائل ومعالجة الصور والفيديو والترجمة وأسعار الصرف اليومية.
  - `postgres`: قاعدة البيانات، وهي غير مكشوفة للإنترنت.
- **العناوين:** `stellasharmtours.com` للموقع.
  - `admin.` للوحة التحكم، ويدخلها الموظف بالبريد الإلكتروني وكلمة المرور.
  - `api.` للبيانات العامة، و`media.` للصور والفيديو.
- **البيانات على الخادم** داخل `/srv/stella/production/`:
  - `media/`: الصور المنشورة.
  - `originals/`: الملفات الأصلية.
  - `backups/`: النسخ الاحتياطية الليلية.
  - `env/`: الإعدادات والأسرار، يقرؤها المالك فقط.
- **الصور والفيديو** تحتفظ بها المتصفحات لمدة سنة، ويتغير عنوان الملف كلما تغيّر محتواه. سحب صورة أو أرشفتها من اللوحة يوقف الخادم عن إرسالها فورًا، لكن الزائر الذي حمّلها من قبل قد تبقى لديه في المتصفح. **إذا أُضيفت شبكة CDN (مثل Cloudflare) أمام `media.` يجب حذف كل صورة مسحوبة من ذاكرة الـCDN أيضًا.**
- **لا يوجد دفع إلكتروني.** الحجز طلب يُحفظ في قاعدة البيانات، ويُرسل بريد إلى الموظفين، ويصل العميل رسالة واتساب. الأسعار موجودة في قاعدة البيانات فقط، وتُعدَّل من اللوحة.

### ٢. تعديل المحتوى

كل ما يظهر على الموقع يُعدَّل من لوحة التحكم بدون أي نشر جديد للكود: الرحلات والأسعار والصور وفيديوهات الواجهة والأسئلة الشائعة والصفحات واللغات. كل نص مكتوب بسبع لغات (الإنجليزية والإيطالية والإسبانية والفرنسية والألمانية والروسية والتركية)، وبقية اللغات تُترجَم آليًا.

### ٣. نشر الكود والتراجع

- كل طلب دمج (Pull Request) إلى `main` يمر بكل الاختبارات. **الدمج ينشر على الموقع تلقائيًا** خلال 25 دقيقة تقريبًا، مع **تراجع تلقائي** إذا فشل فحص الصحة.
- للتراجع يدويًا: GitHub ← Actions ← **Release to production** ← Run workflow ← `rollback`.

### ٤. النسخ الاحتياطي والاستعادة

- نسخة ليلية من قاعدة البيانات في `backups/`، ونسخة خارجية مشفّرة في حساب Backblaze B2 الخاص بالعميل بعد تفعيلها.
- اختبار الاستعادة (2026-12-10) أعاد نسخة مطابقة تمامًا للموقع: 42 رحلة، 5 حجوزات، 129 ملف وسائط، 83 سعرًا.
- اتبع خطوات `docs/RUNBOOK.md` وكرر الاختبار **شهريًا**.
- **احفظ `RESTIC_PASSWORD` في مدير كلمات المرور الخاص بالعميل.** بدونه لا يمكن قراءة النسخة الخارجية.

### ٥. التنبيهات

فحص كل 5 دقائق للموقع والحاويات والنسخ الاحتياطي وبريد الموظفين وعمر سعر الصرف. عند أي عطل يُرسل بريد واحد إلى العنوان المسجل في `/etc/stella/alerts/email`، عبر نفس حساب Gmail المستخدم للحجوزات.

### ٦. حسابات الموظفين وتسجيل الدخول

- يدخل الموظفون **بالبريد الإلكتروني وكلمة المرور فقط** (قرار المالك 2026-12-10). لا توجد كلمة مرور للمتصفح أمام `admin.` ولا تحقق بخطوتين.
- ما يحمي اللوحة: HTTPS، وكلمات مرور لا تقل عن 12 حرفًا وتُرفض إن كانت ضمن كلمات مرور مسرّبة، وحد لمحاولات الدخول لكل حساب ولكل عنوان مع قفل يطول مع التكرار، وبريد تنبيه عند الدخول من جهاز جديد، وواجهة الموظفين لا تعمل إلا عبر `admin.`.
- نسيان كلمة المرور: زر **Forgot password** في صفحة الدخول، ويصل رابط التغيير إلى بريد الحساب. المالك يدير الموظفين (دعوة، تغيير الدور، تعطيل) من صفحة المستخدمين في اللوحة، وتعطيل الحساب أو تغيير دوره يُخرجه من كل الأجهزة.
- لكل شخص كلمة مرور طويلة خاصة به تُحفظ في مدير كلمات المرور، ولا يشترك شخصان في حساب واحد.

### ٧. الصفحات العامة وسياسة الأمان (CSP)

- الصفحات العامة **ثابتة**: كل صفحة تُنشأ مرة واحدة لكل لغة وتُخدَم من الذاكرة، ويحدّثها العامل بعد أي تعديل في لوحة التحكم (خلال ~60 ثانية تقريبًا). إعادة التشغيل تفرغ هذه الذاكرة، فتُنشأ الصفحات من جديد عند أول زيارة.
- لأن الصفحة الواحدة يشاركها كل الزوار، لا يمكن أن تحمل رمز "nonce" لكل زيارة. لذلك يعمل خادم صغير داخل حاوية `web` (`apps/web/server-csp.mjs`) أمام Next، ويسمح في كل صفحة HTML فقط بالسكربتات المضمّنة التي كتبها Next كبيانات خالصة (`self.__next_f.push(<JSON>)` ومحمّل السكربتات)، كلٌّ ببصمة SHA-256 الخاصة به. أي سكربت مضمّن آخر (حقنه مهاجم أو إضافة متصفح) يُمنع. لا يوجد `'unsafe-inline'` ولا `'unsafe-eval'`. لوحة التحكم تحتفظ بسياسة الـ nonce الخاصة بها.
- البصمات تُحسب لكل استجابة، فلا يحتاج أي إصدار جديد أو محتوى جديد إلى تحديث قائمة بصمات.
- **إذا توقف شيء في صفحة عامة بعد تحديث** (زر لا يعمل، صفحة فارغة):
  1. في المتصفح: DevTools ← Console. الحجب يظهر كرسالة _"Refused to execute inline script because it violates the following Content Security Policy directive"_ مع البصمة المتوقعة.
  2. على الخادم: `docker compose … logs --since 1h web | grep 'CSP: inline script not allowed'` يعرض بداية كل سكربت مضمّن رفض الخادم حساب بصمته.
  3. إذا كان السكربت من Next نفسه (مثلًا إصدار جديد من Next يكتب نوعًا جديدًا)، تُوسَّع الدالة `isDataPush` في `apps/web/server-csp.mjs` بأشكال **لا يمكنها تشغيل كود** فقط (بيانات JSON خالصة)، مع إضافة حالة في `apps/web/src/server-csp.test.ts`، ثم يُنشر الإصدار بالطريقة المعتادة. **لا تُضف أبدًا** `'unsafe-inline'`. الحل السريع هو التراجع إلى الإصدار السابق.
  4. الـ CI يحمي ذلك: `tests/e2e/csp.spec.ts` يفتح الصفحة الرئيسية ومجموعة ورحلة بكل اللغات السبع على نسخة الإنتاج، ويفشل عند أي حجب، أو إذا اختلفت بصمات السياسة عن سكربتات الصفحة.
- **لا تضع محتوى الخادم داخل `<Suspense>`** في الصفحات العامة. الجزء الذي يكتمل بعد باقي الصفحة يُظهره React بسكربت مضمّن بلا بصمة، فيحجبه المتصفح. حدث هذا في الصفحة الرئيسية بعد أول إصدار ثابت وأُصلح في 2026-12-10 (#63)، والاختبار `apps/web/src/server-suspense.test.ts` يوقف البناء إذا تكرر.
- **قياسات الإنتاج (2026-12-10، الإصدار #57 + #63):** كل أنواع الصفحات العامة تُخدَم من ذاكرة الصفحات (`x-nextjs-cache: HIT`) بكل اللغات السبع. وقت المعالج لكل صفحة (web + Caddy): الرئيسية ≈ 11 ms، الرحلة ≈ 6 ms (قبلها 35–45 ms في حاوية web وحدها). العناوين غير الموجودة ترجع 404 ولا تُخزَّن. **السعة المقدّرة: حوالي 2,000–3,000 زائر في نفس اللحظة** (كانت ≈ 700)، والحد الأول هو سعة الشبكة (فيديوهات الواجهة) قبل المعالج. اختبار الحمل الليلي (`load/run-final.sh pages`) يؤكد الرقم.

### ٨. الحسابات التي يجب أن يملكها العميل

| الحساب             | الاستخدام              | بعد التسليم                                                            |
| ------------------ | ---------------------- | ---------------------------------------------------------------------- |
| Hostinger          | الخادم                 | ملكية العميل، **وتغيير صلاحيات الدخول وحذف مفتاح SSH الخاص بالمطوّر**  |
| Namecheap          | النطاق وDNS            | تغيير كلمة المرور وتفعيل التحقق بخطوتين                                |
| GitHub             | الكود والنشر           | نقل المستودع إلى حساب العميل وتغيير مفتاح النشر `DEPLOY_SSH_KEY`       |
| حساب Google المرسل | رسائل الحجز والتنبيهات | **إنشاء كلمة مرور تطبيق جديدة** وإلغاء القديمة                         |
| Backblaze B2       | النسخ الخارجي          | تغيير مفتاح التطبيق                                                    |
| مستخدمو اللوحة     | الموظفون               | تعطيل حساب المطوّر، والمالك يدعو الموظفين من صفحة المستخدمين في اللوحة |

**بعد التسليم يجب تغيير كل كلمات المرور والمفاتيح**، ومنها أسرار الخادم وكلمات مرور قاعدة البيانات، وفق `docs/RUNBOOK.md`. لا تُرسل أي كلمة مرور في محادثة أو بريد إلكتروني. تغيير `SESSION_SECRET` يُخرج كل الموظفين من اللوحة، وتغيير `TOTP_ENC_KEY` يُلغي فقط روابط الإعداد أو تغيير كلمة المرور التي لم تُستخدم بعد.

</div>
