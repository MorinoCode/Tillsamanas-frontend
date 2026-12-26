# تیل‌ساماناس · Tillsamanas

پلتفرم جامعه و ایونت‌های ایرانیان مقیم سوئد؛ آشنایی‌های واقعی و حضوری در استکهلم، یوتبوری، مالمو و سراسر سوئد.

این نسخه یک اپلیکیشن **Next.js 15 (App Router)** است و طراحی آن با هویت تازه‌ی «Solig fika» بازنویسی شده است: کاغذ گرم روشن، فیروزه‌ای ایرانی، زعفرانی سوئدی، قوس‌های تخت‌جمشیدی و مهرهای تیکتی.

## اجرا

```bash
cd website
npm install
cp .env.example .env.local   # مقادیر باید با محیط واقعی هم‌خوان باشند
npm run dev                  # http://127.0.0.1:3344
npm run build && npm start   # بیلد تولیدی
```

داده‌ها **فقط** از API می‌آیند. برای دیدن ایونت‌ها و افراد واقعی، بک‌اند باید روی `http://localhost:4000` بالا باشد (راهنمای بک‌اند: مخزن `Tillsamanas-backend`، فایل `README.md`). اگر API در دسترس نباشد، اپ حالت خالی/آفلاین نشان می‌دهد و **هیچ داده‌ی نمایشی جعلی‌ای نمی‌سازد**.

`backend` یک seed توسعه دارد که با `npm run db:seed` در مخزن بک‌اند اجرا می‌شود و چند ایونت و عضو نمونه می‌سازد. این داده‌ها **فقط برای توسعه‌اند**: اسکریپت seed اگر `DATABASE_URL` لوکال نباشد یا `NODE_ENV=production` باشد اجرا نمی‌شود (مگر با `ALLOW_DESTRUCTIVE_SEED=1`)، و روی استیج/تولید نباید اجرا شود.

## اپ موبایل (Capacitor)

اپ iOS و Android با Capacitor 9 در `android/` و `ios/` آماده شده است. چون این برنامهٔ Next.js رندر سمت سرور دارد (SSR/ISR، middleware و route handlerها)، پوستهٔ Capacitor سایت HTTPS را در WebView بارگذاری می‌کند (`server.url`؛ پیش‌فرض `https://tillsamanas.se` و قابل تغییر با `CAPACITOR_SERVER_URL`) و خروجی استاتیک گرفته نمی‌شود.

```bash
npm ci
npm run mobile:sync          # بعد از npm install یا تغییر config/پلاگین
npm run mobile:open:android  # Android Studio
npm run mobile:open:ios      # Xcode (فقط macOS)
```

دستورهای Capacitor به Node 24 یا بالاتر نیاز دارند (CI وب همچنان Node 22 است). آیکون‌ها و اسپلش‌های بومی از لوگوی سایت ساخته شده‌اند. دکمهٔ Back اندروید در `components/NativeAppBridge.tsx` و دکمهٔ اشتراک بومی در `components/app/EventShareNative.tsx` (با `@capacitor/share` در اپ و Web Share در مرورگر) مدیریت می‌شوند. دانلود خروجی داده و فایل تقویم هم در اپ از طریق ذخیره/اشتراک سیستمی (`@capacitor/filesystem` + `@capacitor/share`) انجام می‌شود. پیش‌نیازها، هدف staging، ساخت نسخهٔ انتشار و کارهای باقی‌مانده (دیپ‌لینک، Push، امضای فروشگاه و ریسک بررسی App Store) در [docs/MOBILE.md](docs/MOBILE.md) آمده است.

### متغیرهای محیطی

| متغیر | کاربرد |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | **در تولید الزامی.** origin عمومی سایت (مثل `https://tillsamanas.se`) برای canonical، Open Graph، `hreflang` و `sitemap.xml`. اگر در بیلد تولیدی ست نشود، یا به یک آدرس لوپ‌بک (`localhost`/`127.0.0.1`) اشاره کند، بیلد با خطای واضح متوقف می‌شود تا لینک‌های غیرقابل‌دسترس به کرالرها و پیش‌نمایش شبکه‌های اجتماعی نرود. |
| `ALLOW_LOCALHOST_SITE_URL` | فقط برای اجرای محلی بیلد تولیدی (`=1`). در `.env.local` می‌ماند و هرگز روی سرور ست نمی‌شود. |
| `NEXT_PUBLIC_API_URL` | آدرس API برای مرورگر |
| `NEXT_PUBLIC_API_ORIGIN` | origin سوکت؛ همچنین در `connect-src` سیاست CSP بیلد تولیدی استفاده می‌شود |
| `API_INTERNAL_URL` | آدرس API از دید سرور Next (SSR/ISR) |
| `NEXT_PUBLIC_SENTRY_DSN` | اختیاری. خالی (پیش‌فرض) یعنی SDK اصلاً import نمی‌شود و هیچ درخواست خارجی نمی‌رود. با DSN، فقط خطای مرورگر و LCP/INP/CLS خارج از بودجهٔ «good» ارسال می‌شود؛ query/body/cookie/breadcrumb/message قبل از ارسال پاک می‌شوند و CSP فقط origin همان ingest را در `connect-src` باز می‌کند. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT`، `NEXT_PUBLIC_SENTRY_RELEASE` | اختیاری. برچسب محیط/نسخه در Sentry؛ فقط وقتی DSN ست است معنا دارند و در Docker باید به‌صورت build arg و runtime env به image برسند. |

## صفحات و مدل URL

فارسی زبان پیش‌فرض است و پیشوند ندارد؛ سوئدی و انگلیسی پیشوند دارند. هر صفحه در هر سه زبان URL مستقل، `canonical` و `hreflang` دارد و انتخاب زبان یک ناوبری واقعی است (نه state کلاینت که با reload از دست برود).

| فارسی | Svenska | English | توضیح |
| --- | --- | --- | --- |
| `/` | `/sv` | `/en` | لندینگ |
| `/events` | `/sv/events` | `/en/events` | فهرست و فیلتر ایونت‌ها |
| `/nearby` | `/sv/nearby` | `/en/nearby` | افراد نزدیک (نیازمند ورود) |
| `/invites` | `/sv/invites` | `/en/invites` | دعوت‌ها |
| `/chat` | `/sv/chat` | `/en/chat` | گفت‌وگوها |
| `/profile` | `/sv/profile` | `/en/profile` | پروفایل |
| `/about` | `/sv/about` | `/en/about` | دربارهٔ ما، ایمنی و بازبینی ایونت‌ها |
| `/contact` | `/sv/contact` | `/en/contact` | ارتباط با تیم ایمنی |
| `/privacy` | `/sv/privacy` | `/en/privacy` | حریم خصوصی و داده |
| `/account-deletion` | `/sv/account-deletion` | `/en/account-deletion` | حذف حساب و روش درخواست وب (لینک عمومی حذف حساب برای Google Play) |
| `/auth/login` | `/sv/auth/login` | `/en/auth/login` | ورود |
| `/auth/register` | `/sv/auth/register` | `/en/auth/register` | ثبت‌نام و آنبوردینگ |
| `/auth/forgot` | `/sv/auth/forgot` | `/en/auth/forgot` | درخواست بازیابی رمز |
| `/auth/reset?token=` | `/sv/auth/reset` | `/en/auth/reset` | رمز تازه با توکن ایمیل |
| `/auth/verify?token=` | `/sv/auth/verify` | `/en/auth/verify` | تأیید ایمیل و نشان تأییدشده |
| `/auth/email-change?token=` | `/sv/auth/email-change` | `/en/auth/email-change` | تأیید یک طرف تغییر دوطرفهٔ ایمیل |
| هر مسیر ناموجود | | | ۴۰۴ هم‌طراحی‌شده، به زبان همان آدرس |

مسیرهای عضو‌محور (`nearby`، `invites`، `chat`، `profile`) و صفحه‌های ورود/ثبت‌نام با `noindex` و در `robots.txt` بسته شده‌اند؛ `sitemap.xml` فقط صفحات عمومی را فهرست می‌کند.

**زبان سند از سمت سرور:** هر زبان layout ریشهٔ خودش را دارد — `app/(fa)/layout.tsx` با `<html lang="fa" dir="rtl">` و `app/[locale]/layout.tsx` که `lang`/`dir` را از سگمنت آدرس می‌سازد (`/en/...` → `lang="en" dir="ltr"`، `/sv/...` → `lang="sv" dir="ltr"`). هیچ اسکریپت وصله‌ای و هیچ `div lang=` جبرانی وجود ندارد؛ HTML خام همان چیزی است که مرورگر و کرالر می‌بینند (تست `the raw server HTML carries the right <html lang dir>` این را بدون اجرای JS بررسی می‌کند).

**۴۰۴:** دو دام در این نسخهٔ Next هست: (۱) `NextResponse.rewrite(url, { status: 404 })` استاتوس را دور می‌ریزد و پاسخ ۲۰۰ می‌ماند (soft 404)؛ (۲) `notFound()` زیر layout ریشه‌ای که در سگمنت داینامیک است (`app/[locale]/layout.tsx`) به صفحهٔ `not-found` همان سگمنت نمی‌رسد و Next سند خطای بی‌زبان خودش را می‌فرستد (و اگر `loading.tsx` در سگمنت باشد، پاسخ پیش از خطا استریم می‌شود و کد ۲۰۰ برمی‌گردد). بنابراین `middleware.ts` مسیرهای ناشناخته را با یک GET داخلی به صفحهٔ واقعی ۴۰۴ همان زبان (`/not-found` یا `/{en|sv}/not-found`) رندر می‌کند و همان HTML را با کد **۴۰۴** برمی‌گرداند: استاتوس واقعی، `<html lang dir>` هم‌زبان آدرس، استایل و متن ۴۰۴ در هر سه زبان. آن سه مسیر فقط با هدر داخلی `x-tillsamanas-404-render` کد ۲۰۰ می‌دهند (برای رندر داخلی)؛ بازدید مستقیم از `/en/not-found` هم ۴۰۴ واقعی است. `cache-control` صفحه به پاسخ منتقل می‌شود، و اگر رندر داخلی شکست بخورد middleware به rewrite برمی‌گردد (همان صفحه، فقط استاتوس ۲۰۰). پیشوند پشتیبانی‌نشده (`/de/...`) به ۴۰۴ فارسی می‌رسد. مسیر فارسی پیشوند ندارد، پس `/fa` و `/fa/...` با ۳۰۸ به همان صفحهٔ بی‌پیشوند ریدایرکت می‌شوند. (نام صفحه عمداً `404` نیست: Next خودِ مسیر `/404` را با کد ۴۰۴ پاسخ می‌دهد.)

**دادهٔ نمایشی:** بکاند ردیف‌های seed را با `Event.isDemo` برمی‌گرداند؛ `components/app/DemoData.tsx` تنها جایی است که این تصمیم به متن تبدیل می‌شود (بنر `role="note"` + نشان کوچک روی کارت، دیالوگ جزئیات، فهرست دعوت‌ها و سربرگ چت، در fa/en/sv)، و در خانهٔ سه زبان داخل HTML خام هم حاضر است. seed پیش‌فرض بکاند دمو نیست، پس محیط واقعی یا ردیفی ندارد یا آن را برچسب می‌زند.

مهمانِ صفحه‌های خصوصی به همان زبان به فرم ورود می‌رود (`/sv/nearby` → `/sv/auth/login?redirect=%2Fsv%2Fnearby`)، و صفحهٔ ۴۰۴ زبان آدرس را دنبال می‌کند. امنیت: `?redirect=` فقط مسیر داخلی می‌پذیرد (`//host` و `/\host` رد می‌شوند).

## ساختار

```text
app/                 sitemap/robots، global-error، globals.css
  (fa)/              layout ریشهٔ فارسی (html lang=fa) + مسیرهای بدون پیشوند
  [locale]/          layout ریشهٔ sv/en (html lang از آدرس) + [...slug] + not-found
components/
  app/pages/         بدنهٔ صفحاتی که هم مسیر فارسی و هم پیشونددار را می‌سازند
  app/               کارت ایونت، تب‌ها، مودال‌ها، آنبوردینگ
  auth/              ProtectedRoute
  legal/             PrivacyPolicy
  ui/                BrandMark، Modal، Toast
context/AppContext   وضعیت اشتراکی، احراز هویت، مودال‌ها
lib/routes.ts        localizedHref، زبان از URL، متادیتای canonical/hreflang
lib/siteConfig.ts    اعتبارسنجی origin عمومی
lib/                 تایپ‌ها، i18n، API، سوکت، زمان
```

## سیستم طراحی

- توکن‌ها در `tailwind.config.ts`: `paper`، `surface`، `raised`، `ink`، `brand` (فیروزه‌ای)، `saffron` (زعفرانی)، `berry`، `lapis`، `forest`.
- اجزای تکراری در `app/globals.css`: `.eyebrow`، `.stamp`، `.display`، `.arch-media`، `.tile-field`، `.paper-card`، `.btn-primary`، `.btn-ghost`، `.field`، `.skip-link`.
- مودال مشترک `components/ui/Modal.tsx` مسئول scrim، قفل اسکرول، Escape، گیر انداختن تمرکز و برچسب‌های دسترس‌پذیری است.
- فونت: **Vazirmatn** (سه وزن) برای فارسی و لاتین. Manrope حذف شد چون Vazirmatn لاتین را هم پوشش می‌دهد و هیچ‌وقت انتخاب نمی‌شد؛ وزن‌های Regular و Bold از قبل preload می‌شوند.
- کنتراست: `saffron` روی `paper` فقط ۲٫۶:۱ است، بنابراین برای **متن** از `saffron-ink` (۶٫۲:۱) و `bg-saffron text-ink` (۵٫۵:۱) استفاده می‌شود. آیکون‌های معنادار هم `saffron-ink` هستند؛ خط تزئینی زیر تیتر عمداً saffron مانده است.

## دسترس‌پذیری

- `skip link` به `#main-content` در اولین Tab.
- Toastها در دو live region همیشه‌سوار اعلام می‌شوند (`role="status"` برای موفقیت، `role="alert"` برای خطا).
- منوی پروفایل یک disclosure واقعی است: `aria-expanded`، `aria-controls`، بسته‌شدن با Escape و کلیک بیرون، و بازگشت فوکوس به دکمه.
- `aria-current="page"` روی ناوبری دسکتاپ و نوار پایین موبایل.
- جست‌وجو و فیلتر شهر label پنهان (`.sr-only`) دارند و select قابل نام‌گذاری است.
- گالری آواتارها دکمه‌های واقعی با `aria-pressed` هستند، نه تصویر کلیک‌پذیر.
- هفت صفحه با `@axe-core/playwright` زیر تگ‌های WCAG 2.1 A/AA بدون violation سطح serious/critical تست می‌شوند.

## تصویر و پرفورمنس

همهٔ تصاویر از `next/image` می‌آیند: `sizes` مناسب، `priority` فقط برای hero، و AVIF/WebP با کش ۳۱ روزه. اندازه‌گیری روی بیلد تولیدی (4G شبیه‌سازی‌شده، CPU 4× کند):

| | قبل (تصاویر خام) | بعد (بهینه‌شده) |
| --- | --- | --- |
| LCP (موبایل شبیه‌سازی‌شده) | ~۴٫۰۵s | ~۲٫۰–۲٫۳s |
| تصاویر بالای صفحه | ۱۷۳KB | ۸۱KB |
| همهٔ تصاویر صفحه (بدون throttle) | ۵۰۶KB | ۱۶۶KB |

اعداد LCP روی localhost و با throttle مصنوعی گرفته شده‌اند؛ برای قضاوت نهایی باید روی شبکه و دستگاه واقعی اندازه‌گیری شوند.

## تست

```bash
npm run build       # بیلد باید قبل از تست وب اجرا شود
npm run test:e2e    # Playwright + axe: ۶۰ تست (+۱ تست شرطی دمو)
npm run test:e2e:cookie  # اثبات انتقال کوکی؛ API با AUTH_REFRESH_COOKIE=1
```

پاک‌سازی سراسری Playwright (رویدادها و حساب‌های fixture) و تست‌های کنسول مدیر به `DATABASE_URL` در محیط Playwright نیاز دارند (و اگر API با `MODERATOR_MFA_KEY` سفارشی بالا آمده، همان مقدار باید به Playwright هم برسد). هر تست enrollment مستقل خودش را با ابزار ساخت moderator در مخزن بک‌اند می‌سازد و روتیت می‌کند؛ هیچ فایل secret موقت روی دیسک نوشته نمی‌شود، ورودها بین workerهای موازی برای پنجرهٔ ۳۰ ثانیه‌ای TOTP منتظر نمی‌مانند، و teardown همهٔ moderatorهای fixture را از دیتابیس پاک می‌کند. یک دیتابیس را هم‌زمان به دو اجرای Playwright ندهید؛ هم‌زمانیِ دو run همان اکانت‌ها را روتیت می‌کند.


هر pull request وورک‌فلوی `.github/workflows/pr.yml` را اجرا می‌کند: lint، typecheck، unit + coverage، بررسی inventory پوشش، بیلد تولیدی، قرارداد API کلاینت و تست‌های auth/session. همان دستورها را محلی هم اجرا کنید: `npm run lint`، `npm run typecheck`، `npm run test:coverage`، `npm run coverage:arms:check`، `npm run build`، `npm run test:contract` و `npm run test:authorization`. Playwright همچنان به API زنده نیاز دارد و در CI شبانه (مرحله بعد) اجرا می‌شود. اسکریپت `scripts/run-deployment-browser-proofs.sh` با `DATABASE_URL`/`REDIS_URL` همان بررسی‌های cookie، mismatch و CORS را اجرا می‌کند.

وورک‌فلوی جداگانهٔ `.github/workflows/dependency-security.yml` در هر pull request، merge-queue، push به `main`، زمان‌بندی روزانه (03:43 UTC) و اجرای دستی اجرا می‌شود: lockfile را با `npm ci --ignore-scripts --no-audit --no-fund` نصب و هم‌خوانی/سلامت آن را بررسی می‌کند، هر آسیب‌پذیری `npm audit --audit-level=low` یا OSV-Scanner v2.8.1 را fail می‌کند و در مخازن عمومی روی pull requestها GitHub dependency review را در همهٔ scopeها و شدت‌ها اجرا می‌کند. هر یافته check با نام `Dependency audit and OSV scan` را fail می‌کند. این check باید در branch protection اجباری باشد و branchها باید به‌روز باشند یا merge queue فعال باشد تا جلوی ادغام را بگیرد.

سوئیت شامل: زبان/جهت/`canonical`/`hreflang` برای ده مسیر (شامل ورود و ثبت‌نام)، بررسی HTML خام (بدون JS) برای `lang`/`dir` همهٔ ۳۱ حالت (۹ مسیر × ۳ زبان + ۴ نوع ۴۰۴)، ۴۰۴ به زبان آدرس (بدون soft-404)، انتقال مهمان از صفحهٔ خصوصی به فرم ورود هم‌زبان، `sitemap`/`robots`، اسکن axe، skip link، disclosure منوی پروفایل، مودال ورود با کیبورد، و تست‌هایی که تضمین می‌کنند فید مهمان فقط از API می‌آید، fixture جعلی برنمی‌گردد، و هر ردیف دمو (`isDemo`) در هر سه زبان برچسب می‌خورد.

سفرهای کامل کاربر که در مرورگر اجرا می‌شوند: ثبت‌نام از مودال ورود تا onboarding، تأیید ایمیل از فایل `.eml` واقعی، RSVP با ورود و کارت‌های invite-only، میزبانی با تاریخ/ساعت واقعی، **پیشنهاد فیکا از کارت همسایه در `/nearby` تا دریافت دعوت توسط طرف مقابل**، **پذیرش/رد دعوت از خود صفحهٔ `/invites` و باز شدن چت از همان ردیف**، **گزارش یک پیام چت، بلاک کردن طرف مقابل، دیدن بسته شدن گفت‌وگو و بازکردن دوبارهٔ آن از همان صفحهٔ چت (با تأیید ردیف گزارش در دیتابیس و لیست بلاک سرور)**، **دانلود خروجی داده و حذف حساب با تأیید رمز (شامل شاخهٔ رمز اشتباه)**، بازنشانی رمز از ایمیل واقعی تا ورود با رمز جدید و خروج، و سه سناریوی کنسول مدیر با MFA. پول کردن ایمیل‌ها در `tests/e2e/support/mailbox.ts` است و فقط با `MAIL_TRANSPORT=file` کار می‌کند.

## امنیت و حریم خصوصی

- هدرهای امنیتی در `next.config.mjs`: `X-Content-Type-Options`، `X-Frame-Options: DENY`، `Referrer-Policy`، `Permissions-Policy`، `Cross-Origin-Opener-Policy` و در بیلد تولیدی یک **CSP** که فقط same-origin را مجاز می‌کند.
  - `script-src` شامل `'unsafe-inline'` است چون App Router دادهٔ RSC را inline می‌کند و HTML در هر درخواست رندر می‌شود؛ nonce درخواستی با HTML کش‌شده هم‌خوان نمی‌شد. هیچ origin اسکریپت خارجی مجاز نیست.
- **نشست پیش‌فرض: توکن دسترسی کوتاه‌عمر + refresh چرخشی در `localStorage`** (کلیدهای `tills_token` و `tills_refresh`). access token پانزده دقیقه اعتبار دارد و refresh سی روزه در هر تازه‌سازی چرخش می‌کند؛ توکن مصرف‌شده رد می‌شود و `sid` نشست در سرور قابل ابطال است.
  - ریسک پیش‌فرض: هر XSS می‌تواند توکن را بخواند. کاهش ریسک: CSP بالا (بدون اسکریپت خارجی)، عدم استفاده از `dangerouslySetInnerHTML` برای محتوای کاربر، عمر کوتاه access token و ابطال نشست در خروج/تغییر رمز.
  - **مسیر سخت‌شده (runtime):** اگر API با `AUTH_REFRESH_COOKIE=1` اجرا شود، refresh token فقط در کوکی `HttpOnly; Secure; SameSite=Strict` با مسیر `/api/v1/auth` قرار می‌گیرد و در بدنهٔ ورود/refresh برنمی‌گردد. وب هیچ فلگ build برای این حالت ندارد؛ در boot از `GET /api/v1/auth/capabilities` می‌خواند، access token را فقط در حافظه نگه می‌دارد، با `credentials: 'include'` بی‌صدا تازه می‌کند و پس از reload نشست را از کوکی بازیابی می‌کند؛ `localStorage`/`sessionStorage` هیچ توکنی ندارند. کوکی/بدنهٔ ناهماهنگ، Origin نامجاز یا نبود `X-Requested-With: fetch` رد می‌شود. این حالت نیازمند same-site بودن وب و API است؛ دستور `npm run deploy:check` در مخزن بک‌اند جفت ناسازگار را قبل از انتشار رد می‌کند.
  - **بازگشت:** فقط `AUTH_REFRESH_COOKIE=0` را روی API تنظیم کنید؛ build وب لازم نیست، چون حالت را در runtime می‌خواند. جزئیات در مستندات مخزن بک‌اند است: AUTH_DEPLOYMENT_SAFETY و TOKEN_STORAGE_ADR.
- صفحهٔ `/privacy` (و نسخه‌های sv/en) دقیقاً همان داده‌هایی را توضیح می‌دهد که سرور ذخیره می‌کند؛ حذف حساب و خروجی JSON از بخش «اطلاعات حساب کاربری» در پروفایل انجام می‌شود. صفحهٔ عمومی `/account-deletion` (و نسخه‌های sv/en و ردیف‌های آن در `sitemap.xml`) هر دو روش حذف داخل اپ و درخواست وب از ایمیل ثبت‌شده به `safety@tillsamanas.se` را توضیح می‌دهد و از فوتر، حریم خصوصی و صفحهٔ تماس لینک دارد.
- `error.tsx` و `global-error.tsx` در هر دو layout ریشه وجود دارند؛ یک chunk خراب دیگر کاربر را به صفحهٔ پیش‌فرض Next نمی‌اندازد. عمداً `loading.tsx` نداریم: Suspense آن پاسخ ۴۰۴ را استریم می‌کرد و کد ۲۰۰ برمی‌گشت؛ اسکلت `AppLoading` به‌صورت کامپوننت باقی مانده است.

## نسخهٔ استاتیک قدیمی (آرشیو)

نسخهٔ HTML/CSS/JS قدیمی بخشی از این مخزن نیست و توسط Next سرو نمی‌شود. فقط دارایی‌های `public/` که اپ واقعاً استفاده می‌کند در این مخزن نگهداری می‌شوند.

دارایی‌های `public/` هم به چیزهایی محدود شده که اپ واقعاً استفاده می‌کند: فاوآیکون جدید، دو عکس ایونت و فونت‌ها.
