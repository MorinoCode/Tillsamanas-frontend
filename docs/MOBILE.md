# اپ موبایل (Capacitor 9)

این مخزن برای ساخت اپ‌های iOS و Android با Capacitor آماده شده است. پروژه‌های بومی در `android/` و `ios/` ساخته شده‌اند و با هر تغییر کانفیگ یا پلاگین با `npm run mobile:sync` هم‌گام می‌شوند.

## معماری و دلیل انتخاب آن

اپ وب یک برنامهٔ **Next.js با رندر سمت سرور** است: SSR/ISR، `middleware.ts`، route handlerها (فید Atom، sitemap، تصویر OG، IndexNow) و بهینه‌ساز تصویر. خروجی استاتیک (`output: 'export'`) این قابلیت‌ها را حذف می‌کند و برای این پروژه ممکن نیست.

بنابراین پوستهٔ Capacitor **سایت HTTPS منتشرشده را در WebView بارگذاری می‌کند** (`server.url` در `capacitor.config.ts`، پیش‌فرض `https://tillsamanas.se`). نتیجه‌ها:

- یک انتشار وب، همهٔ اپ‌های نصب‌شده را به‌روز می‌کند و باینری اپ کوچک می‌ماند.
- اپ برای نمایش محتوا به اینترنت نیاز دارد. اگر سایت در دسترس نباشد، Capacitor صفحهٔ محلی `capacitor/www/offline.html` را نشان می‌دهد. دکمهٔ «تلاش دوباره» به همان `server.url` فعلی برمی‌گردد: `scripts/mobile-sync.mjs` بعد از هر `npm run mobile:sync` لینک را در کپی‌های اندروید و iOS با آدرس هدف همان sync هم‌گام می‌کند؛ پس در staging و سرور محلی هم به همان آدرس برمی‌گردد. اگر مستقیم `npx cap sync` اجرا شود، لینک روی `https://tillsamanas.se` می‌ماند.
- چون صفحه از همان origin واقعی سایت (`https://tillsamanas.se`) بارگذاری می‌شود، نشست، کوکی، CSP و CORS مثل وب کار می‌کنند و نیازی به اضافه‌کردن originهای `capacitor://localhost` یا `https://localhost` به بک‌اند نیست.
- Capacitor خودش `server.url` را برای production توصیه نمی‌کند. برای App Store، گایدلاین‌های ۴٫۲ (حداقل عملکرد بومی) و ۲٫۵٫۲ (کد دانلودی) ریسک بررسی دارند. اگر اپ را برای فروشگاه آماده می‌کنید، پیش از ارسال چند قابلیت بومی واقعی دیگر (اعلان‌ها، دیپ‌لینک) اضافه کنید یا در آینده یک پوستهٔ bundled جدا بسازید.

## نسخه‌ها و پیش‌نیازها

| مورد | نسخه / نیاز |
| --- | --- |
| Capacitor | `9.2.1` (`@capacitor/core`، `@capacitor/cli`، `@capacitor/android`، `@capacitor/ios`) و `@capacitor/app@9.0.3`، `@capacitor/share@9.0.3`، `@capacitor/filesystem@9.0.0` و `@capacitor/clipboard@9.0.3` |
| Node برای دستورهای موبایل | **۲۴ یا بالاتر** (CLI نسخهٔ ۹ با Node 22 اجرا نمی‌شود). CI وب همچنان Node 22 است و Capacitor را اجرا نمی‌کند؛ فقط `npm ci` هشدار engine می‌دهد. |
| Android | Android Studio `2026.1.4` یا بالاتر، Android SDK API `37` (compile/target)، `minSdk 26` (Android 8+)، **JDK 21** برای Gradle (ماژول‌های Capacitor 9 با toolchain 21 کامپایل می‌شوند؛ JDK 18 یا 25 کافی نیست) |
| iOS | macOS با Xcode `27` یا بالاتر، iOS `16+`؛ پروژه از Swift Package Manager استفاده می‌کند و به CocoaPods نیاز ندارد |
| حساب فروشگاه | Apple Developer Program و Google Play Console (برای امضا و انتشار) |

در ویندوز فقط Android ساخته می‌شود؛ ساخت و اجرای iOS روی مک انجام می‌شود.

## ساختار فایل‌ها

```text
capacitor.config.ts        appId، appName، آدرس سرور، صفحهٔ آفلاین، تنظیم SystemBars
capacitor/www/index.html   پوستهٔ محلی (الزام CLI برای webDir؛ در حالت server.url استفاده نمی‌شود)
capacitor/www/offline.html صفحهٔ خطای اتصال با دکمهٔ تلاش دوباره
scripts/mobile-sync.mjs     اجرای cap sync و هم‌گام‌سازی لینک «تلاش دوباره» صفحهٔ آفلاین با server.url
android/                   پروژهٔ Gradle (AGP 9.4.1، applicationId = se.tillsamanas.app)
ios/                       پروژهٔ Xcode + CapApp-SPM (bundle id = se.tillsamanas.app، iOS 16+)
assets/                    منابع آیکون و اسپلش (icon-only، icon-foreground، icon-background، splash)
components/NativeAppBridge.tsx  Back اندروید و باز کردن Universal/App Links (فقط داخل اپ بومی)
lib/deepLink.ts             اعتبارسنجی لینک هم‌origin و ناوبری داخل WebView
lib/appAssociation.ts       ساخت AASA و assetlinks از Team ID/SHA-256
app/.well-known/            مسیرهای apple-app-site-association و assetlinks.json
components/app/EventShareNative.tsx  دکمهٔ اشتراک بومی (Web Share در وب، @capacitor/share در اپ)
lib/fileDelivery.ts         ذخیره/اشتراک فایل دانلودی (blob در وب، Filesystem + Share در اپ)
android/.../MainActivity.java  فعال‌سازی WebAuthn/پاسکی در WebView اندروید
ios/App/App/App.entitlements   Associated Domains (applinks + webcredentials)
ios/App/App/PrivacyInfo.xcprivacy  Privacy Manifest (دلیل FileTimestamp برای Filesystem)
.github/workflows/mobile.yml  CI بیلد APK دیباگ اندروید و بیلد شبیه‌ساز iOS
```

- `appId` فعلی `se.tillsamanas.app` و `appName` برابر `Tillsamanas` است. این شناسه در پروژه‌های بومی هم نوشته شده است. اگر باندل نهایی فرق دارد، **قبل از اولین ثبت در فروشگاه** آن را در `capacitor.config.ts`، `android/app/build.gradle` (و namespace/پکیج جاوا) و `PRODUCT_BUNDLE_IDENTIFIER` در Xcode عوض کنید؛ بعد از انتشار قابل تغییر نیست.
- آیکون‌ها و اسپلش‌های بومی از لوگوی سایت ساخته شده‌اند. برای تغییر لوگو، فایل‌های `assets/` را عوض کنید و با `npx --yes @capacitor/assets@4.0.0 generate --ios --android` (از پوشهٔ `frontend/`) دوباره بسازید. **این ابزار را به `package.json` اضافه نکنید:** وابستگی‌های انتقالی‌اش آسیب‌پذیری باز دارند و gate امنیتی (npm audit/OSV) را fail می‌کنند؛ فقط ابزار موقت تولید تصویر است.
- خروجی‌های تولیدشده (`android/app/src/main/assets/public`، فایل‌های `capacitor.config.json`، `ios/App/App/public`، `ios/App/CapApp-SPM/symlinks` و `ios/capacitor-cordova-ios-plugins`) در `.gitignore` خود پروژه‌های بومی هستند و با `mobile:sync` ساخته می‌شوند؛ آن‌ها را دستی commit نکنید. فایل `ios/App/CapApp-SPM/Package.swift` را Capacitor CLI مدیریت می‌کند (دستی ویرایش نکنید)، ولی مثل قالب رسمی Capacitor در مخزن commit می‌شود و با هر `mobile:sync` به‌روز می‌شود.

## دستورها

از پوشهٔ `frontend/`:

```bash
npm ci
npm run mobile:sync          # cap sync + تنظیم لینک «تلاش دوباره» صفحهٔ آفلاین روی آدرس هدف
npm run mobile:open:android  # باز کردن پروژه در Android Studio (ویندوز/مک/لینوکس)
npm run mobile:run:android   # ساخت و اجرا روی امولاتور یا دستگاه متصل
npm run mobile:open:ios      # باز کردن پروژه در Xcode (فقط macOS)
npm run mobile:run:ios       # ساخت و اجرا روی شبیه‌ساز یا دستگاه iOS (فقط macOS)
```

بعد از هر `npm install`، تغییر `capacitor.config.ts` یا اضافه‌کردن پلاگین، یک بار `npm run mobile:sync` اجرا کنید. برای staging یا سرور محلی هم از همین دستور استفاده کنید (نه `npx cap sync` مستقیم) تا لینک «تلاش دوباره» صفحهٔ آفلاین با همان آدرس هدف هم‌گام شود.

### هدف staging یا سرور محلی

آدرس هدف با متغیر `CAPACITOR_SERVER_URL` عوض می‌شود. اگر آدرس با `http://` باشد، `cleartext` فقط برای همان sync روشن می‌شود؛ با sync دوباره روی HTTPS به حالت امن برمی‌گردد.

```powershell
# PowerShell (ویندوز)
$env:CAPACITOR_SERVER_URL = "https://staging.tillsamanas.se"
npm run mobile:sync
Remove-Item Env:CAPACITOR_SERVER_URL   # تا sync بعدی دوباره production باشد
```

```bash
# Git Bash / macOS / Linux
CAPACITOR_SERVER_URL=https://staging.tillsamanas.se npm run mobile:sync
```

- امولاتور Android می‌تواند به Next محلی روی `http://10.0.2.2:3344` وصل شود، اما آدرس API داخل بیلد وب باید از دید امولاتور هم قابل دسترسی باشد؛ برای تست دستگاه واقعی، staging معمولاً ساده‌تر است.
- پس از تست staging، حتماً دوباره `npm run mobile:sync` را بدون `CAPACITOR_SERVER_URL` اجرا کنید تا کانفیگ بومی و لینک «تلاش دوباره» به `https://tillsamanas.se` برگردد.
- صفحهٔ آفلاین در هر sync لینک «تلاش دوباره» را از `CAPACITOR_SERVER_URL` همان اجرا می‌گیرد (مثلاً `https://staging.tillsamanas.se` یا `http://10.0.2.2:3344`)؛ پس در WebView همان اپ می‌ماند و به production نمی‌رود.
- اگر در امولاتور `http://10.0.2.2:3344` در دسترس نبود، `adb reverse tcp:3344 tcp:3344` را اجرا کنید و با `CAPACITOR_SERVER_URL=http://localhost:3344` sync بگیرید.

### ساخت نسخهٔ انتشار

- **Android (AAB امضاشده از ترمینال):** امضای release در `android/app/build.gradle` فقط از متغیرهای محیطی خوانده می‌شود و هیچ keystore یا رمزی در مخزن نیست (`*.jks`، `*.keystore` و `*.aab` در `.gitignore` هستند). یک بار کلید upload را بیرون از مخزن بسازید (مثلاً در `C:\keys\tillsamanas-upload.jks`) و رمزها را در password manager نگه دارید:
  ```bash
  keytool -genkeypair -v -keystore tillsamanas-upload.jks -alias upload \
    -keyalg RSA -keysize 4096 -validity 10000
  ```
  چهار متغیر لازم را در همان ترمینال تنظیم کنید. `ANDROID_KEYSTORE_PATH` باید مسیر مطلق فایل keystore باشد:
  ```powershell
  # PowerShell (ویندوز)
  $env:ANDROID_KEYSTORE_PATH = "C:\keys\tillsamanas-upload.jks"
  $env:ANDROID_KEYSTORE_PASSWORD = "..."
  $env:ANDROID_KEY_ALIAS = "upload"
  $env:ANDROID_KEY_PASSWORD = "..."
  ```
  ```bash
  # Git Bash / macOS / Linux
  export ANDROID_KEYSTORE_PATH=/absolute/path/tillsamanas-upload.jks
  export ANDROID_KEYSTORE_PASSWORD='...'
  export ANDROID_KEY_ALIAS=upload
  export ANDROID_KEY_PASSWORD='...'
  ```
  سپس از پوشهٔ `frontend/` با JDK 21 بسازید (در Git Bash روی ویندوز `sh gradlew ...` و در PowerShell یا CMD `gradlew.bat ...`):
  ```bash
  cd android
  sh gradlew bundleRelease
  ```
  - خروجی AAB امضاشده: `android/app/build/outputs/bundle/release/app-release.aab` برای Play Console. این فایل در gitignore است و commit نمی‌شود.
  - برای نصب مستقیم روی دستگاه: `sh gradlew assembleRelease` که APK امضاشده با همان کلید را در `android/app/build/outputs/apk/release/app-release.apk` می‌سازد.
  - بررسی امضا: `keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab` یا `jarsigner -verify`.
  - بدون این چهار متغیر، بیلد debug (`assembleDebug`) کار می‌کند اما `bundleRelease` و `assembleRelease` با خطای «Keystore file not set for signing config release» متوقف می‌شوند و فایل بدون امضا ساخته نمی‌شود. اگر فقط بخشی از متغیرها تنظیم شده باشد یا مسیر keystore نامعتبر باشد، Gradle خطای روشن نشان می‌دهد.
  - `versionCode` و `versionName` فعلی در `android/app/build.gradle` برابر `2` و `1.0.1` است. پیش از هر آپلود به Play Console این دو را بالا ببرید.
- **iOS:** روی مک پروژه را با `npm run mobile:open:ios` باز کنید، در Signing & Capabilities تیم Apple را انتخاب کنید، `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` را در تنظیمات پروژه بالا ببرید و با `Product > Archive` بسازید و به App Store Connect بفرستید.

## رفتارهای بومی آماده‌شده

- **Back اندروید و دیپ‌لینک:** `components/NativeAppBridge.tsx` با `@capacitor/app` گوش می‌دهد؛ ابتدا مودال باز را با Escape می‌بندد، اگر تاریخچهٔ WebView قابل برگشت باشد `history.back()` می‌زند و در ریشهٔ سایت `exitApp()` می‌کند. همین کامپوننت رویداد `appUrlOpen` و `getLaunchUrl` را می‌گیرد و فقط لینک هم‌origin را با `openAppLink` باز می‌کند؛ لینک خارجی، URL بدشکل و صفحهٔ فعلی نادیده گرفته می‌شوند. در مرورگر معمولی هیچ شنونده‌ای ثبت نمی‌شود و کد Capacitor اصلاً دانلود نمی‌شود (import فقط داخل runtime بومی).
- **کپی بومی:** `components/app/useCopyFeedback.ts` در مرورگر از `navigator.clipboard` استفاده می‌کند و داخل اپ بومی `@capacitor/clipboard` را import می‌کند تا روی WebViewهایی که دسترسی کلیپ‌بورد را رد می‌کنند هم کپی کار کند. وضعیت موفقیت/خطا کنار همان دکمه نشان داده می‌شود.
- **اشتراک‌گذاری بومی:** `components/app/EventShareNative.tsx` در مرورگر از Web Share API استفاده می‌کند و داخل اپ Capacitor فقط در runtime بومی `@capacitor/share` را import می‌کند تا شیت اشتراک سیستمی iOS و Android با عنوان محلی و لینک نشان‌دار (`utm_source=native`) باز شود. لغو شیت بی‌صدا است و خطای واقعی پیام `shareFailed` را نشان می‌دهد. در وب، chunk پلاگین اصلاً دانلود نمی‌شود.
- **ذخیره یا اشتراک فایل‌های دانلودی:** خروجی JSON پروفایل و فایل ICS تقویم در مرورگر با blob download معمولی دانلود می‌شوند؛ داخل اپ Capacitor، `lib/fileDelivery.ts` فایل را با `@capacitor/filesystem` در cache اپ می‌نویسد و با `@capacitor/share` شیت سیستمی iOS و Android را باز می‌کند تا کاربر فایل را در Files ذخیره یا به اپ دیگری بفرستد. لغو شیت خطا نیست و فقط خطای واقعی پیام خطا را نشان می‌دهد. نام فایل سرور پیش از ساخت مسیر cache پاک‌سازی می‌شود.
- **Safe area و edge-to-edge:** viewportها `viewport-fit=cover` دارند، استایل‌ها از `env(safe-area-inset-*)` استفاده می‌کنند و کانفیگ `SystemBars.insetsHandling = "native"` است؛ روی WebViewهای قدیمی‌تر Capacitor خودش padding می‌دهد و روی WebView 140+ صفحه edge-to-edge را با insetها نشان می‌دهد. هدر و نوار پایین از قبل safe-area را رعایت می‌کنند.
- **لینک‌های بیرونی:** به‌صورت پیش‌فرض Capacitor لینک‌های خارج از دامنه را در مرورگر سیستم باز می‌کند و `allowNavigation` خالی است؛ ناوبری داخلی در WebView می‌ماند.
- **نشست:** حالت پیش‌فرض توکن‌ها در `localStorage` است که WebView نگه می‌دارد. اگر بک‌اند روی حالت کوکی (`AUTH_REFRESH_COOKIE=1`) باشد، پیش از انتشار حتماً ورود، refresh و خروج را روی دستگاه واقعی iOS و Android تست کنید.
- **محافظت از داده‌های محلی اندروید:** در `AndroidManifest.xml` مقدار `android:allowBackup="false"` است و فایل‌های `res/xml/backup_rules.xml` و `res/xml/data_extraction_rules.xml` همهٔ دامنه‌ها (از جمله `device_*`) را از پشتیبان ابری و انتقال دستگاه‌به‌دستگاه حذف می‌کنند؛ پس `localStorage`، کوکی‌ها و توکن‌های نشست WebView از دستگاه خارج نمی‌شوند. `FileProvider` فقط `<cache-path>` را به اشتراک می‌گذارد (فایل‌های JSON و ICS در cache نوشته می‌شوند) و مسیرهای external و files حذف شده‌اند.
- **صفحهٔ آفلاین:** `capacitor/www/offline.html` با `server.errorPath` نمایش داده می‌شود. لینک «تلاش دوباره» آن پس از هر `npm run mobile:sync` به `server.url` همان sync اشاره می‌کند (توسط `scripts/mobile-sync.mjs`).

## وضعیت انتشار

برنامهٔ کامل انتشار، چک‌لیست تست دستگاه، گام‌های حساب‌ها و امضا، طرح Push، متن‌های فروشگاه و یادداشت بازبین در [`MOBILE-RELEASE.md`](./MOBILE-RELEASE.md) آمده است.

- **آماده در مخزن:** صفحهٔ عمومی سه‌زبانهٔ حذف حساب (`/account-deletion`) با روش درون‌اپ و درخواست وب (لینک Play)، کپی بومی (`@capacitor/clipboard`)، دانلود/اشتراک فایل JSON و ICS، Back اندروید، دیپ‌لینک (AASA/assetlinks محیط‌محور، intent-filter با `autoVerify`، entitlement اپل، `appUrlOpen`/`getLaunchUrl` با مصرف یک‌باره در هر نشست WebView و رد مسیرهای protocol-relative)، پاسکی‌ها (`webcredentials`، `common.get_login_creds`، فعال‌سازی WebAuthn در `MainActivity` و پیام راهنمای fallback در `MfaChallenge` و `MfaSettings`)، `ITSAppUsesNonExemptEncryption=false`، `PrivacyInfo.xcprivacy` و workflow CI موبایل.
- **نیازمند مقدار واقعی (کاربر):** `APPLE_TEAM_ID` روی سرور وب برای AASA و `ANDROID_CERT_SHA256` روی **وب و API** (مقدار یکسان)؛ تا وقتی مقدار معتبر نباشد فایل‌های association پاسخ ۴۰۴ می‌دهد. API از همین مقدار `config.webauthn.expectedOrigins` را می‌سازد و مقدار نامعتبر boot را متوقف می‌کند. مسیرهای `APP_LINK_PATHS` در `lib/appAssociation.ts` و intent-filter منیفست با تست parity هم‌گام نگه داشته می‌شوند.
- **پاسکی اندروید در بک‌اند:** WebView اندروید origin را با قالب `android:apk-key-hash:<base64url(SHA-256)>` می‌فرستد. زیرساخت origin در بک‌اند هست (`src/services/webauthnOrigins.ts` و `config.webauthn.expectedOrigins` = origin وب + originهای اندروید از `ANDROID_CERT_SHA256`؛ مقدار نامعتبر باعث خطای boot می‌شود)، اما **مسیرهای MFA/پاسکی بک‌اند فعلاً حذف شده‌اند**؛ پس پاسکی اندروید تا بازگرداندن آن مسیرها و دادن `expectedOrigin: config.webauthn.expectedOrigins` به verifier کار نمی‌کند. جزئیات در `MOBILE-RELEASE.md`.
- **نیازمند حساب/امضا/دستگاه:** Apple Developer سازمانی (D-U-N-S)، Google Play Console، keystore و Play App Signing، گواهی iOS، تست دستگاه واقعی، اسکرین‌شات‌ها و آیکون ۵۱۲/feature graphic. Push عمداً پیاده‌سازی نشده تا پروژهٔ Firebase/FCM، کلید APNs و امضای واقعی آماده شود.
- **دامنه:** در زمان بررسی این محیط، `tillsamanas.se` در DNS عمومی وجود نداشت (NXDOMAIN). پیش از تست دستگاه، DNS و انتشار سایت روی این دامنه باید فعال باشد، وگرنه اپ صفحهٔ آفلاین را نشان می‌دهد؛ یا `CAPACITOR_SERVER_URL` باید به آدرس staging/تولید واقعی اشاره کند.

## بررسی‌های انجام‌شده

- `npm run mobile:sync` موفق است و پلاگین‌های app، clipboard، filesystem و share را در هر دو پروژه ثبت می‌کند.
- **بیلد واقعی Android:** با JDK 21 (Temurin) و Android SDK Platform 37.0، دستور `./gradlew assembleDebug --no-daemon` موفق شد (`BUILD SUCCESSFUL`، APK دیباگ ۶٫۴ مگابایت). بررسی `aapt2` پکیج `se.tillsamanas.app`، `compileSdk/targetSdk 37`، `minSdk 26`، intent-filter با `autoVerify` و مجوزهای Credential Manager را تأیید کرد. ساخت/آرشیو iOS و تست تعاملی روی دستگاه واقعی در این محیط ممکن نبود.
- **بیلد release امضاشده:** با یک keystore موقت در همین محیط، `bundleRelease` و `assembleRelease` موفق شدند؛ AAB در `android/app/build/outputs/bundle/release/app-release.aab` با `jarsigner -verify` و `keytool -printcert` امضایش تأیید شد و APK با `apksigner` امضای V2 و نسخهٔ `1.0.1 (2)` داشت. همان APK روی امولاتور Pixel_10 نصب و اجرا شد و کرش نکرد (صفحهٔ آفلاین چون دامنه در دسترس نبود). بدون متغیرهای محیطی، `bundleRelease` متوقف می‌شود و `assembleDebug` کار می‌کند. کلید واقعی upload هنوز باید توسط شما ساخته و بیرون از مخزن نگه داشته شود.
- **smoke test امولاتور:** APK روی AVD `Pixel_10` (Android 37.0) نصب و در cold start اجرا شد (`topResumedActivity=se.tillsamanas.app/.MainActivity`) و کرش نکرد. چون `tillsamanas.se` در DNS عمومی نیست، صفحهٔ آفلاین `offline.html` با متن‌های سه‌زبانه، دکمه‌های تلاش دوباره/حریم خصوصی و safe area درست نمایش داده شد.
- تست‌های واحد مسیرهای association، دیپ‌لینک، کپی بومی، Back/لینک‌ها در `NativeAppBridge`، middleware و پیام راهنمای پاسکی اضافه شدند و پوشش ۱۰۰٪ (statements/branches/functions/lines) حفظ شد.
- sync با `CAPACITOR_SERVER_URL=http://10.0.2.2:3344` فقط همان اجرا cleartext را روشن می‌کند و sync بعدی روی HTTPS آن را برمی‌دارد.
- **لینک تلاش دوبارهٔ صفحهٔ آفلاین:** `npm run mobile:sync` با staging لینک را در کپی‌های اندروید و iOS به `https://staging.tillsamanas.se` و sync با `CAPACITOR_SERVER_URL=http://10.0.2.2:3344` (فقط `-- android`) آن را به `http://10.0.2.2:3344` تغییر داد؛ sync نهایی بدون متغیر هر دو را به `https://tillsamanas.se` برگرداند. کلیک «تلاش دوباره» روی امولاتور Pixel_10 با هدف محلی (`http://localhost:3344` و `adb reverse`) هم تست شد: صفحهٔ آفلاین نمایش داده شد و کلیک دکمه همان صفحهٔ محلی را داخل WebView اپ باز کرد، بدون خروج به مرورگر.
