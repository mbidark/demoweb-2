# পাঠশালা ২১ — PHP ওয়েবসাইট ডেমো

এটি PHP 8.1+ প্রয়োজন এমন বাংলা-প্রথম, ইংরেজি-সমর্থিত ওয়েবসাইট। “পাঠশালা ২১”, উত্তরা ঠিকানা, কোর্স, শিক্ষক, সময়সূচি, নোটিশ, ফি ও ফলাফলের নাম/সংখ্যা—সবই কাল্পনিক ডেমো তথ্য। প্রকাশের আগে অনুমতিপ্রাপ্ত প্রকৃত প্রতিষ্ঠানের তথ্য দিয়ে বদলান।

## চালানো

Project root-এ PHP 8.1 বা নতুন সংস্করণ দিয়ে চালান:

```sh
php -S 0.0.0.0:8080 -t .
```

তারপর `http://localhost:8080/` খুলুন। PHP process-টির `data/` folder-এ লেখার অনুমতি লাগবে, যাতে admin panel পরিবর্তন সংরক্ষণ করতে পারে।

## Admin panel

- URL: `http://localhost:8080/admin/`
- Demo password: `12345`
- সফলভাবে login করলে প্রথমে dashboard খুলবে। এখানে আবেদন, কোর্স, ইভেন্ট ও শাখার live count, সাম্প্রতিক আবেদন এবং দ্রুত কাজের shortcut দেখা যাবে।
- Password plaintext-এ রাখা হয় না; login-এ `password_verify()` ব্যবহার করা হয়। Admin-এর **সেটিংস → অ্যাকাউন্ট নিরাপত্তা** থেকে বর্তমান password যাচাই করে অন্তত ১০ অক্ষরের নতুন password দিন; hash ডিফল্টে `data/admin-password.php`-তে, আর persistent data directory configure করা থাকলে সেখানে `admin-password.php`-তে সংরক্ষিত হয়।
- Admin-এর header-এর hamburger button ফোন ও desktop—দুই জায়গাতেই একইভাবে কাজ করে। চাপলে পাশের navigation drawer খুলবে; page বাছলে, close button/scrim চাপলে বা Escape দিলে বন্ধ হবে। Drawer-এর search দিয়ে দ্রুত section খুঁজুন।
- Admin-এর পাতাগুলো **কনটেন্ট**, **ভর্তি**, **প্রতিষ্ঠান**, **লাইব্রেরি** ও **সেটিংস** ভাগে সাজানো। পরিচয়, accent color, হোমপেজের section ও password একটিমাত্র **সেটিংস** পাতায় আছে।
- Public ভর্তি form জমা হলে আবেদনটি Admin-এর **ভর্তি → আবেদন** পাতায় private ভাবে সংরক্ষিত হয়; Google Sheet বা Apps Script URL লাগে না। আবেদনটি দেখা এবং যোগাযোগের পর মুছে ফেলা যায়।
- কোর্স, ব্যাচ, ফলাফল, নোটিশ ও শিক্ষকের কার্ড খুলে edit করুন। **নতুন যোগ করুন** চাপলে নতুন কার্ড তালিকার শুরুতে আসে; লম্বা তালিকার কার্ডগুলো বন্ধ/খুলে দেখা যায়। Save-এর পর আগের scroll position বজায় থাকে।
- **যোগাযোগ / শাখা** পাতা থেকে একাধিক শাখা যোগ করুন; শাখার ঠিকানা, ফোন, WhatsApp, ইমেইল, Facebook, Maps, ক্লাসের সময় ও বিকাশ/নগদ নম্বর আলাদা করে রাখুন। শাখার ID একবার তৈরি হলে স্থায়ী থাকে—শাখা মুছে আবার তৈরি না করে নাম/ঠিকানা বদলান।
- Public Contact পাতাটি `contact.php`; Admin-এর **যোগাযোগ / শাখা** section-এ ঠিকানা, ফোন, WhatsApp, ইমেইল, Maps ও payment তথ্য সম্পাদনা করুন। Map preview-এর জন্য Google Maps-এর **Share → Embed a map** থেকে পুরো iframe code বা শুধু `src` URL paste করুন; Admin প্রয়োজনীয় URL আলাদা করে সংরক্ষণ করবে।
- সব page-এর shared header ও footer যথাক্রমে `includes/header.php` এবং `includes/footer.php`-তে; `index.php`, `about.php`, `contact.php` ইত্যাদি আলাদা route, যেগুলো `includes/page.php` দিয়ে একই layout ব্যবহার করে।
- Admin toolbar-এর শাখা selector শুধু ব্যাচ, শিক্ষক, নোটিশ ও ইভেন্ট সম্পাদনার সময় দেখায়। নতুন রেকর্ড নির্বাচিত শাখায় যুক্ত হয়; কোনো রেকর্ডের শাখা “সব শাখায়” রাখলে সেটি shared হিসেবে সবখানে দেখা যায়।
- Public সাইটে শাখা বাছাই শুধু ভর্তি ও যোগাযোগের অভিজ্ঞতায় আছে: ভর্তি পাতার selector এবং যোগাযোগ পাতার শাখা-কার্ড থেকে বাছুন। অন্য public পাতায় শাখা-ভিত্তিক filtering নেই; সেখানে সব শাখার তথ্য একসঙ্গে দেখানো হয়।
- Floating WhatsApp button নির্বাচিত শাখার বৈধ WhatsApp নম্বরে সরাসরি যায়; **যোগাযোগ / শাখা** থেকে country code-সহ নম্বর (শুধু digit) দিন। নম্বর না থাকলে ভুল বা ফাঁকা WhatsApp link দেখানো হয় না।
- পরিবর্তন সংরক্ষণের জন্য একটি মাত্র **সংরক্ষণ করুন** button আছে; এটি toolbar-এ স্থির থাকে।
- ইভেন্ট যোগ বা সম্পাদনা করলে সর্বশেষ তিনটি ইভেন্ট হোমপেজে এবং পরিচিতি পাতায় দেখা যাবে। `events.php`-তে ছবিসহ সব ইভেন্ট একসঙ্গে দেখা যায়; সেখানে শাখা ও সাল অনুযায়ী filter করা যায়। Admin-এর ইভেন্ট সম্পাদনায় শাখা, তারিখ, ছবি, caption ও দুই ভাষার লেখা দিন।
- **সেটিংস** পাতায় accent color ও demo banner বদলান; একই জায়গা থেকে হোমপেজের নোটিশ, ইভেন্ট, কোর্স, ব্যাচ ও ফলাফল section আলাদা করে দেখান/লুকান। লুকানো section-এর নিজস্ব public page থাকবে।
- ফলাফলের তালিকায় বছর নির্বাচন করে সেই বছরের রেকর্ড আলাদা করে দেখা ও সম্পাদনা করুন।
- পরিবর্তন সংশ্লিষ্ট JSON ফাইলে লেখা হয় এবং public pages-এ সঙ্গে সঙ্গে দেখা যায়।
- About পাতার মূল ছবি ও অতিরিক্ত ছবির/লেখার ব্লক সব **প্রতিষ্ঠান → পরিচিতি** section-এ আছে; আলাদা “আরও ছবি ও লেখা” page নেই। **পরিচিতিতে ছবি যোগ করুন** চাপুন, তারপর ছবির field-এ upload করা ছবি বসিয়ে caption/লেখা দিন এবং Save করুন।
- **কনটেন্ট → হোমপেজ**-এ “swipe photo gallery” থেকে ছবির রেকর্ড যোগ/সরান। প্রতিটি ছবিতে Media Library থেকে upload করা ছবি বেছে নিন; Save করলে public home page-এ আঙুলে swipe বা mouse/trackpad-এ scroll করা যায়।
- **লাইব্রেরি → ছবি**-তে একসঙ্গে একাধিক JPEG, PNG, WebP, GIF বা AVIF বেছে নিন (প্রতি ছবি সর্বোচ্চ ৮ MB ও ৪০ megapixel)। Upload-এর আগে local preview দেখুন এবং বাদ দিতে চান এমন ছবি queue থেকে সরান; **host-এ upload** চাপলে ছবিগুলো `images/uploads/`-এ random filename-এ ধারাবাহিকভাবে রাখা হবে। Upload-এর পর কোনো content-এর ছবি field-এ ক্লিক করে এই page-এ এসে **ব্যবহার করুন** চাপুন; page Save না করা পর্যন্ত ছবিটি public page-এ যুক্ত হয় না। Field থেকে ছবি খুলতে **ছবি সরান** ব্যবহার করুন। Library-তে **মুছুন** দিলে site content-এর সব reference-ও সরবে। ছবির জন্য PHP-র `fileinfo` extension এবং upload folder-এ write permission দরকার।

**নিরাপত্তা:** `12345` শুধু লোকাল ডেমোর প্রাথমিক password। Admin panel-এর **সেটিংস → অ্যাকাউন্ট নিরাপত্তা** থেকে এটি বদলে নিন। HTTPS ব্যবহার করুন এবং PHP runtime-কে `data/` ও `images/uploads/`-এ প্রয়োজনমতো write access দিন। Login-এ session cookie, CSRF token ও অস্থায়ী attempt lockout আছে।

## কনটেন্টের কাঠামো

পরিবর্তনযোগ্য কনটেন্ট আলাদা JSON ফাইলে থাকে। সাধারণ সম্পাদনার জন্য Admin panel ব্যবহার করুন; সরাসরি JSON বদলালে বৈধ JSON format বজায় রাখুন এবং প্রতিটি বাংলা লেখার সঙ্গে ইংরেজি অনুবাদও দিন।

- `data/site.json`: প্রতিষ্ঠানের নাম, ধরন, রং, হোমপেজ ও সাধারণ পরিচিতি
- `data/locations.json`: প্রতিটি শাখার স্থায়ী ID, নাম, ঠিকানা, ফোন, WhatsApp, ইমেইল, Maps, সময় ও পেমেন্ট
- `data/programmes.json`: কোর্স / প্রোগ্রাম
- `data/batches.json`: শ্রেণি, দিন, সময়, শিক্ষক ও আসন
- `data/results.json`: বছর, পরীক্ষা, শিক্ষার্থী ও ফলাফল
- `data/notices.json`: তারিখ ও ঘোষণা
- `data/teachers.json`: শিক্ষক, বিষয়, অভিজ্ঞতা ও পরিচিতি
- `data/about-sections.json`: পরিচিতি পাতার একাধিক লেখা/ছবির ব্লক ও caption
- `data/home-photos.json`: হোমপেজের horizontal swipe gallery-র ছবি ও caption
- `data/events.json`: তারিখসহ ইভেন্ট, লেখা, ছবি ও caption
- `data/admissions.php`: public form থেকে আসা ব্যক্তিগত ভর্তি আবেদন (প্রথম submission-এর পর তৈরি; PHP file হিসেবে সরাসরি খুললে তথ্য দেখায় না)
- `data/admin-password.php`: Admin-এর password hash (শুধু password পরিবর্তনের পর তৈরি হয়)

Frontend-এর বাংলা-ইংরেজি UI dictionary `js/i18n.js`-এ আছে। ভাষা দর্শকের browser-এ মনে রাখা হয়। `css/`, `js/` এবং `images/`-এর বাকি ফাইলগুলো presentation ও interactive behavior-এর জন্য ব্যবহৃত হয়।

Public pages এবং Admin panel-এর custom cursor `js/cursor.js`-এ পরিচালিত হয়। Mouse/pen pointer নড়লে প্রথম সফল render-এর পরেই native cursor লুকায়; touch screen-এ আঙুল active থাকলেই cursor দেখা যায়, আর passive touch listeners page-এর scroll/gesture আটকায় না।

Admission বা Contact পাতায় বাছা শাখা browser-এ মনে থাকে এবং এই দুই পাতার মধ্যে গেলে নির্বাচিত branch বজায় থাকে। Contact পাতায় একাধিক শাখার card দেখা যায়। অন্য public page-এ কোনো branch picker নেই এবং batch/teacher/notice-এর মতো শাখাভিত্তিক records একসঙ্গে দেখায়; Events gallery-তে সব শাখার ছবি থাকে এবং ইচ্ছামতো branch/year filter করা যায়। Admin-এর Events editor-এ ইভেন্টকে নির্দিষ্ট শাখায় যুক্ত করুন, অথবা `locationId` খালি রেখে সব শাখার জন্য shared রাখুন। পুরোনো records-এ `locationId` না থাকলে সেগুলো shared হিসেবে ধরা হয়।

Public site header scroll করার সময় viewport-এর top-এ স্থির থাকে। Menu drawer খোলা থাকলে পেছনের page scroll lock থাকে; drawer-এর title/brand স্থির থাকে এবং শুধু navigation link list scroll করে। Admission branch picker, Events gallery filter, ফলাফল filter এবং Admin-এর branch selector/record dropdown-গুলো custom, keyboard-accessible site menu; browser-এর native select popup ব্যবহার হয় না। Public language switcher menu drawer-এর ভেতরে আছে।

পুরোনো deployment-এর persistent data-তে `locations.json` না থাকলে সাইট `site.json`-এর আগের যোগাযোগ/পেমেন্ট তথ্য থেকে “প্রধান শাখা” তৈরি করে; পরের Admin save-এ আলাদা `locations.json` ফাইল লেখা হবে।

## ভর্তি ফর্ম

ভর্তি form জমা হলে তথ্য এই সাইটের private `data/admissions.php`-তে লেখা হয় এবং Admin → **ভর্তি → আবেদন** পাতায় দেখা যায়। Google Sheet, Apps Script, API key বা আলাদা account setup দরকার নেই। Server-এ PHP চালু থাকতে হবে এবং PHP process-কে `data/` folder-এ write permission দিতে হবে। Admin inbox-এ আবেদনটি দেখা, যোগাযোগের পর মুছে ফেলা যায়। Deployment-এ `PATHSHALA_DATA_DIR` environment variable দিয়ে writable private data folder নির্ধারণ করা যায়।

## Deploy ও domain

এটি আর static-only HTML site নয়। **PHP চালাতে পারে এমন hosting** বেছে নিন; Cloudflare Pages বা Netlify-এর সাধারণ static hosting একা PHP execute করবে না। PHP 8.1+ এবং `data/` folder-এ সীমিত write permission দরকার। PHP hosting-এর `public_html` বা document root-এ পুরো project upload করুন, যাতে `.htaccess`, `index.php`, `admin/`, `includes/`, `data/`, `css/`, `js/` ও `images/` একসাথে থাকে। `.htaccess` homepage-কে `index.php` হিসেবে serve করে এবং `/about`, `/courses`-এর মতো clean URL-গুলোকে সংশ্লিষ্ট PHP page-এ route করে; Apache rewrite support চালু থাকতে হবে। Hosting provider-এর PHP version selector-এ PHP 8.1 বা নতুন সংস্করণ নিন।

### Update-এর পরেও তথ্য অক্ষত রাখা

Admin-এর প্রতিটি save-এর আগে বর্তমান JSON ফাইলগুলোর snapshot তৈরি হয়। ডিফল্টে live data `data/`-তে এবং snapshots project folder-এর পাশের `.pathshala-backups/`-এ থাকে। Site-code update বা redeploy-তে এই folder-গুলো মুছে গেলে backup-ও মুছে যাবে—তাই production-এ hosting-এর persistent volume বা web-root-এর বাইরের স্থায়ী directory ব্যবহার করুন:

1. Hosting-এ persistent directory তৈরি করুন; web server/PHP user-কে সেখানে read/write access দিন. বিদ্যমান সাইট migrate করলে প্রথমে `data/`-এর সব JSON এবং থাকলে `admin-password.php` নতুন data directory-তে copy করুন—এতে পুরোনো কনটেন্ট ও password ঠিক থাকবে.
2. PHP-FPM/runtime environment-এ `PATHSHALA_DATA_DIR=/srv/pathshala/data` এবং `PATHSHALA_BACKUP_DIR=/srv/pathshala/backups` সেট করুন (নিজস্ব absolute path ব্যবহার করুন; filesystem root নয়).
3. পরের Admin save-এর পর নিশ্চিত করুন ওই দুই directory-তে JSON এবং dated snapshot তৈরি হয়েছে. Environment variable পরিবর্তনের পর PHP service পুনরায় চালু লাগতে পারে.
4. `PATHSHALA_DATA_DIR`-এর মধ্যে JSON files এবং `admin-password.php` থাকে. Site update করার সময় persistent data ও backup directory কখনো replace/delete করবেন না.
5. Uploaded photos-ও persistent রাখতে deploy-এর সময় `images/uploads/` অক্ষত রাখুন, অথবা `PATHSHALA_UPLOAD_DIR` দিয়ে আলাদা persistent directory configure করুন. এই folder-এর আলাদা off-site backup রাখুন; JSON snapshots ছবির ফাইল কপি করে না.

Restore করতে site বন্ধ/maintenance mode-এ রেখে backup snapshot-এর JSON files `PATHSHALA_DATA_DIR`-এ কপি করুন; `admin-password.php` restore করতে চাইলে একই persistent data directory-র saved file থেকে আলাদা করে কপি করুন. `images/uploads/`-এর backup-ও একই সঙ্গে ফিরিয়ে আনুন, তারপর public pages ও admin login যাচাই করুন. Snapshot-এ আগের JSON-ই থাকে; ছবির backup আলাদা.

### Render-এ deploy

Repository-টি GitHub-এ push করে Render Dashboard-এ **New → Blueprint** বেছে নিন এবং repository connect করুন। `render.yaml` PHP 8.3/Apache Docker web service, health check এবং `/var/www/storage`-এ 1 GB persistent disk তৈরি করে। Persistent disk-সহ service-এর জন্য paid Starter plan নির্ধারিত; deploy করার আগে Render-এর বর্তমান pricing দেখুন।

Render disk-এ admin-এর JSON content, ভর্তি আবেদন, password পরিবর্তন, backups ও uploaded photos থাকবে। প্রথম startup-এ bundled JSON files শুধু খালি storage-এ copy হয়; পরের deploy-তে সংরক্ষিত content overwrite হয় না। Apache-এর `/images/uploads/` URL alias disk থেকে photos পরিবেশন করে। Blueprint deploy শেষে `/admin/`-এ login করে demo password `12345` অবিলম্বে পরিবর্তন করুন; production-এ demo password রাখবেন না।

Domain যুক্ত করতে hosting dashboard-এর নির্দেশনা অনুযায়ী domain/DNS configure করুন, HTTPS চালু করুন এবং নিজের domain অনুযায়ী `sitemap.xml`-এর `example.com` বদলান। Production-এ Admin password বদলান, HTTPS বাধ্যতামূলক করা এবং file permissions পরীক্ষা করা জরুরি।

## প্রকাশের আগে বদলানোর তালিকা

- [ ] প্রতিষ্ঠানের প্রকৃত নাম, ধরন, পূর্ণ ঠিকানা ও এলাকা
- [ ] সচল ফোন, WhatsApp, ইমেইল, Facebook ও Google Maps link
- [ ] লোগোর HEX palette, প্রকৃত কোর্স, ফি, ব্যাচ, শিক্ষক ও আসন-তথ্য
- [ ] অনুমতিপ্রাপ্ত ফলাফল/শিক্ষক/ক্লাসরুমের ছবি এবং বর্তমান নোটিশ
- [ ] বিকাশ/নগদ নম্বর ও payment instructions
- [ ] Admin password বদল, HTTPS ও `data/` / `images/uploads/`-এর file permissions
- [ ] নিজের domain, `sitemap.xml` এবং সব demo তথ্য
