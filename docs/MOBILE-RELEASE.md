# برنامهٔ انتشار اپ موبایل — وضعیت و چک‌لیست

این سند مکمل [`MOBILE.md`](./MOBILE.md) است و اولویت‌های ۱ تا ۳ را با وضعیت واقعی مخزن، کارهای باقی‌مانده و متن‌های آماده دنبال می‌کند. تاریخ به‌روزرسانی: ۲۰۲۶-۱۲-۲۵.

## یک‌نگاه

| بخش | وضعیت در مخزن | کار باقی‌مانده (مسئول) |
| --- | --- | --- |
| ساخت واقعی Android | ✅ `assembleDebug` با JDK 21 و SDK 37 لوکال موفق شد (APK: `android/app/build/outputs/apk/debug/app-debug.apk`، ۶٫۴ مگابایت)؛ smoke test روی امولاتور Pixel_10 (Android 37): نصب، cold start بدون کرش و نمایش درست صفحهٔ آفلاین | تست تعاملی روی دستگاه اندروید/آیفون واقعی و ساخت AAB امضاشده (کاربر) |
| CI موبایل | ✅ `.github/workflows/mobile.yml` برای APK دیباگ اندروید و بیلد شبیه‌ساز iOS | commit و push به مخزن فرانت و اولین اجرای سبز؛ بیلد iOS فقط روی runner مک‌اواس اجرا می‌شود (کاربر) |
| کپی بومی | ✅ `@capacitor/clipboard@9.0.3` در `useCopyFeedback` با fallback وب | تست لمس/کپی روی دستگاه واقعی |
| دانلود JSON و ICS | ✅ از قبل با `@capacitor/filesystem` + `@capacitor/share` در اپ | تست شیت اشتراک و ذخیره در Files روی دستگاه |
| دیپ‌لینک | ✅ مسیرهای `/.well-known/*` محیط‌محور، intent-filter با `autoVerify`، entitlement اپل، و `appUrlOpen`/`getLaunchUrl` در `NativeAppBridge` | مقدار واقعی `APPLE_TEAM_ID` (وب) و `ANDROID_CERT_SHA256` (وب و API)، انتشار AASA/assetlinks، تست روی دستگاه |
| پاسکی‌ها (WebAuthn) | ⚠️ بخش کلاینت آماده است (`webcredentials` در AASA و entitlement، فعال‌سازی WebView اندروید در `MainActivity`، پیام راهنمای fallback در `MfaChallenge` و `MfaSettings`)؛ مسیرهای MFA/پاسکی بک‌اند فعلاً حذف شده‌اند و `config.webauthn.expectedOrigins` فقط شامل origin وب و originهای `android:apk-key-hash` است | بازگرداندن مسیرهای ثبت/ورود پاسکی بک‌اند با `expectedOrigin: config.webauthn.expectedOrigins` + همان association واقعی + تنظیم `ANDROID_CERT_SHA256` روی وب و API + تست پاسکی روی دستگاه؛ ورود فعلی فقط با رمز عبور است |
| Push | ⏳ فقط طرح دقیق در همین سند | حساب Firebase/FCM، کلید APNs، پیاده‌سازی کلاینت و بک‌اند، به‌روزرسانی حریم خصوصی (کاربر + توسعه) |
| آمادگی بازبینی فروشگاه | ✅ `ITSAppUsesNonExemptEncryption=false`، `PrivacyInfo.xcprivacy`، یادداشت بازبین و فهرست داده‌ها در همین سند | تکمیل فرم‌های App Privacy/Play Data Safety، تست کامل دستگاه، حساب آزمایشی واقعی |
| مدارک فروشگاه | ⏳ متن‌های پیش‌نویس fa/sv/en در همین سند | اسکرین‌شات‌های واقعی دستگاه (iPhone 6.9 اینچ + iPad)، آیکون ۵۱۲ و feature graphic برای Play (کاربر) |
| امضا و فروشگاه | ⚠️ پیکربندی امضای release اندروید با متغیرهای محیطی آماده است و نسخهٔ Android به `1.0.1 (2)` رسید؛ حساب‌ها هنوز ساخته نشده‌اند | Apple Developer سازمانی (D-U-N-S)، Google Play Console، keystore واقعی و Play App Signing، گواهی iOS (کاربر) |

## ۱) ساخت، CI و تست دستگاه

### ساخت Android (تأییدشده در این محیط)

- Capacitor 9 پلاگین‌ها را با **Java toolchain 21** کامپایل می‌کند؛ JDK پیش‌فرض سیستم (۱۸) یا JBR نسخهٔ ۲۵ کافی نیست و Gradle دقیقاً JDK 21 می‌خواهد.
- با `JAVA_HOME` روی Temurin 21، `ANDROID_HOME` روی SDK نصب‌شده و Platform 37.0 (که Gradle خودش نصب کرد) اجرا شد:
  `sh gradlew assembleDebug --no-daemon --console=plain` → `BUILD SUCCESSFUL in 1m 18s` (۱۷۵ تسک).
- بررسی APK با `aapt2`: پکیج `se.tillsamanas.app`، نسخهٔ `1.0.1 (2)`، `minSdk 26`، `compileSdk/targetSdk 37`، intent-filter با `autoVerify=true` و مسیرهای ایونت/راهنما/شهر در سه زبان، مجوزهای `INTERNET`، `USE_BIOMETRIC` و `USE_FINGERPRINT` (از Credential Manager برای پاسکی).
- **بیلد release امضاشده (تأییدشده در این محیط):** با keystore موقت، `bundleRelease` و `assembleRelease` موفق شدند؛ `app-release.aab` با `jarsigner -verify` و `keytool -printcert` تأیید شد و `app-release.apk` با `apksigner` امضای V2 و نسخهٔ `1.0.1 (2)` داشت. همین APK ریلیز (با R8/minify) روی امولاتور Pixel_10 نصب و اجرا شد، صفحهٔ آفلاین را نشان داد و کرش نکرد. بدون متغیرهای محیطی، `bundleRelease` با «Keystore file not set for signing config release» متوقف می‌شود و `assembleDebug` کار می‌کند. اگر فقط بخشی از متغیرها تنظیم شود یا مسیر keystore نامعتبر باشد، Gradle نام متغیرهای جاافتاده یا مسیر نامعتبر را نشان می‌دهد.
- **سخت‌سازی داده‌ها:** `android:allowBackup="false"` همراه با `fullBackupContent` (`res/xml/backup_rules.xml`) و `dataExtractionRules` (`res/xml/data_extraction_rules.xml`) همهٔ دامنه‌ها را از پشتیبان ابری و انتقال دستگاه‌به‌دستگاه حذف می‌کند تا `localStorage`، کوکی و توکن‌های نشست WebView از دستگاه خارج نشوند. `FileProvider` فقط `<cache-path>` را ارائه می‌دهد و مسیرهای external و files را ندارد.
- APK دیباگ در gitignore است؛ برای تست دستی: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.
- **smoke test امولاتور:** روی AVD `Pixel_10` (سیستم‌تصویر Android 37.0) APK نصب شد، اپ در cold start بالا آمد (`topResumedActivity=se.tillsamanas.app/.MainActivity`) و کرش نکرد. چون `tillsamanas.se` هنوز در DNS عمومی نیست، اپ صفحهٔ آفلاین `offline.html` را با متن‌های fa/sv/en، دکمه‌های «تلاش دوباره» و «حریم خصوصی» و padding امنیتی درست نشان داد. تست ورود، اشتراک، کپی و Back روی دستگاه واقعی همچنان لازم است.

### CI (`.github/workflows/mobile.yml`)

- **Android** (ubuntu-latest): Node 24، JDK 21 (Temurin)، `android-actions/setup-android@v4`، نصب `platforms;android-37.0` و `build-tools;37.0.0`، `npm ci`، `npm run mobile:sync -- android`، `./gradlew assembleDebug` و آپلود APK (۱۴ روز).
- **iOS** (macos-latest): Node 24، انتخاب جدیدترین Xcode نصب‌شده، `npm ci`، `npm run mobile:sync -- ios`،
  `xcodebuild -project App.xcodeproj -scheme App -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath "$RUNNER_TEMP/DerivedData" CODE_SIGNING_ALLOWED=NO build` و آپلود `App.app` شبیه‌ساز. scheme مشترک `ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme` در مخزن هست تا build روی runner به scheme خودساختهٔ Xcode وابسته نباشد.
- workflow فقط با تغییرات `android/`، `ios/`، `capacitor/`، `capacitor.config.ts`، `assets/`، `package*.json` یا خودش اجرا می‌شود؛ تغییرات وب در CI معمولی پوشش داده می‌شوند.
- **پیش‌نیاز:** این فایل و کل پوشه‌های `android/` و `ios/` هنوز در GitHub نیستند (commit/push نشده‌اند). بعد از push، اولین اجرا را در تب Actions بررسی کنید. اگر Xcode نصب‌شده روی runner از نسخهٔ موردنیاز Capacitor 9 قدیمی‌تر بود، runner مک‌اواس جدیدتر (مثل `macos-26` یا image دارای Xcode 27) را تنظیم کنید.

### چک‌لیست تست روی دستگاه واقعی (iPhone + Android)

> این تست‌ها در این محیط انجام نشده‌اند (دستگاه واقعی و Xcode در دسترس نبود). هر مورد را روی هر دو پلتفرم علامت بزنید.

- [ ] ورود با ایمیل/رمز، ثبت‌نام، تأیید ایمیل از لینک ایمیل (لینک باید در اپ یا مرورگر درست باز شود).
- [ ] خروج در حالت توکن (`localStorage`) و در حالت `AUTH_REFRESH_COOKIE=1` (کوکی)؛ بعد از خروج، Back به صفحهٔ عضو برنگردد.
- [ ] دکمهٔ Back اندروید: بستن مودال‌ها (ورود، جزئیات ایونت، تأیید حذف حساب)، برگشت در تاریخچه، خروج در ریشه.
- [ ] iOS: دکمه‌های بازگشت داخل صفحات و مودال‌ها. Capacitor به‌صورت پیش‌فرض swipe-back مرورگر را فعال نمی‌کند؛ رفتار فعلی را تأیید کنید و اگر لازم بود بعداً ژست native اضافه شود.
- [ ] اشتراک ایونت با `@capacitor/share`: لغو شیت بی‌صدا باشد؛ انتخاب Telegram/WhatsApp/SMS مقصد درست را باز کند.
- [ ] لینک‌های `t.me`، `wa.me` و `sms:` از مرورگر سیستم/اپ مربوط باز شوند و داخل WebView گیر نکنند.
- [ ] کپی لینک و کپشن با `@capacitor/clipboard` در اپ (و `navigator.clipboard` در مرورگر).
- [ ] خروجی JSON پروفایل و فایل `.ics` تقویم: ذخیره در Files یا اشتراک‌گذاری؛ لغو شیت خطا نشان ندهد.
- [ ] Safe area روی گوشی دارای notch/Dynamic Island و گوشی اندروید edge-to-edge؛ هدر و نوار پایین بریده نشوند.
- [ ] حالت پرواز/قطع اینترنت: صفحهٔ آفلاین `offline.html` و دکمهٔ «تلاش دوباره»؛ بازگشت اینترنت و بارگذاری دوباره. دکمهٔ «تلاش دوباره» باید به همان آدرس هدف (production، staging یا سرور محلی) برگردد و داخل اپ بماند.
- [ ] چرخش صفحه، بازگشت از بک‌گراند، و بازیابی نشست.
- [ ] بعد از فعال‌شدن association: باز شدن لینک ایونت/راهنما/شهر از پیام‌رسان‌ها در اپ (Universal Link / App Link) و رسیدن به همان صفحه.
- [ ] بعد از فعال‌شدن association و بازگرداندن مسیرهای پاسکی بک‌اند: ورود/ثبت پاسکی؛ در صورت خطا، نمایش پیام راهنما. (در وضعیت فعلی بک‌اند مسیرهای MFA/پاسکی حذف‌اند و ورود فقط با رمز عبور است.)
- [ ] بعد از فعال‌شدن Push: درخواست مجوز (Android 13+ / iOS)، دریافت اعلان در پیش‌زمینه و پس‌زمینه، لمس اعلان و باز شدن صفحهٔ مرتبط.

## ۲) حساب‌ها و امضا (کاربر)

1. **شناسهٔ نهایی:** `se.tillsamanas.app` در `capacitor.config.ts`، Android (`applicationId`/namespace) و iOS (`PRODUCT_BUNDLE_IDENTIFIER`) یکسان است. بعد از اولین انتشار قابل تغییر نیست.
2. **Apple Developer Program (سازمانی):** به D-U-N-S نیاز دارد و آماده‌سازی‌اش زمان می‌برد. سپس App ID با bundle id `se.tillsamanas.app` و قابلیت Associated Domains و Push Notifications (برای آینده) ثبت شود.
3. **Google Play Console:** تأیید هویت؛ حساب‌های شخصی جدید قبل از انتشار عمومی به تست بسته با ۱۲ تستر به مدت ۱۴ روز نیاز دارند. برای سازمان می‌توان حساب سازمانی ساخت.
4. **keystore اندروید:** بیرون از مخزن بسازید و رمزها را در password manager نگه دارید:
   ```bash
   keytool -genkeypair -v -keystore tillsamanas-upload.jks -alias upload \
     -keyalg RSA -keysize 4096 -validity 10000
   ```
   سپس چهار متغیر محیطی `ANDROID_KEYSTORE_PATH` (مسیر مطلق keystore)، `ANDROID_KEYSTORE_PASSWORD`، `ANDROID_KEY_ALIAS` و `ANDROID_KEY_PASSWORD` را تنظیم کنید و از `frontend/android` دستور `sh gradlew bundleRelease` را اجرا کنید؛ خروجی `android/app/build/outputs/bundle/release/app-release.aab` است. نمونهٔ PowerShell/Git Bash و بررسی امضا در بخش «ساخت نسخهٔ انتشار» در [`MOBILE.md`](./MOBILE.md) آمده است.
   Play App Signing را فعال کنید. اثرانگشت SHA-256 **کلید امضای Play** (Play Console → App integrity → App signing key certificate) را در `ANDROID_CERT_SHA256` بگذارید؛ اگر با کلید upload به‌صورت مستقیم روی دستگاه تست می‌کنید، اثرانگشت آن را هم با کاما اضافه کنید.
5. **iOS:** در Xcode وارد تیم شوید و signing خودکار را برای target `App` فعال کنید. entitlement `applinks` و `webcredentials` در `ios/App/App/App.entitlements` از قبل هست و Xcode با حساب واقعی آن را در profile لحاظ می‌کند. گواهی توزیع و provisioning از Xcode/App Store Connect ساخته می‌شود.

## ۳) دیپ‌لینک و پاسکی‌ها

### آنچه پیاده شده است

- **وب:** `app/.well-known/apple-app-site-association/route.ts` و `app/.well-known/assetlinks.json/route.ts` از `APPLE_TEAM_ID` و `ANDROID_CERT_SHA256` ساخته می‌شوند. تا وقتی مقدار معتبر نباشد پاسخ 404 است (هیچ فایل جعلی منتشر نمی‌شود). `middleware.ts` این مسیرها را از fallback صفحهٔ ۴۰۴ کنار می‌گذارد. مسیرهای مجاز در `APP_LINK_PATHS` (`lib/appAssociation.ts`) تعریف شده‌اند: ایونت‌ها، راهنماها و شهرها در `fa`، `sv` و `en`.
- **AASA:** شامل `applinks` (Universal Links) و `webcredentials` (برای پاسکی‌ها) با `TeamID.se.tillsamanas.app`.
- **assetlinks:** شامل `delegate_permission/common.handle_all_urls` (App Links) و `delegate_permission/common.get_login_creds` (پاسکی‌ها) برای پکیج `se.tillsamanas.app`؛ چند اثرانگشت با کاما پشتیبانی می‌شود.
- **اندروید:** intent-filter با `autoVerify` در `AndroidManifest.xml`؛ `MainActivity` در صورت پشتیبانی WebView، WebAuthn را با `WEB_AUTHENTICATION_SUPPORT_FOR_APP` فعال می‌کند (وابستگی‌های `androidx.webkit` و Credential Manager اضافه شده‌اند).
- **iOS:** فایل `App.entitlements` شامل `applinks:tillsamanas.se` و `webcredentials:tillsamanas.se` و اتصال آن در build settings پروژه. `App.swift` از قبل URL و `NSUserActivity` را به `SceneDelegateProxy` کپسایتر می‌دهد و `NativeAppBridge` رویداد `appUrlOpen` و `getLaunchUrl` را می‌گیرد.
- **اپ:** `lib/deepLink.ts` فقط URLهای هم‌origin را می‌پذیرد، مسیرهای protocol-relative (مثل `//evil.example`) را رد می‌کند و مسیر همان صفحه را داخل WebView باز می‌کند؛ لینک‌های خارجی، URL بدشکل و صفحهٔ فعلی نادیده گرفته می‌شوند. لینک cold start فقط یک‌بار در هر نشست WebView مصرف می‌شود (`sessionStorage` با fallback حافظه) تا remount شدن layout هنگام تغییر زبان کاربر را به لینک قدیمی برنگرداند. ثبت listenerها مرحله‌به‌مرحله است و خطای نیمه‌کاره listenerهای ثبت‌شده را پاک می‌کند. `MfaChallenge` و `MfaSettings` در اپ بومی زیر دکمهٔ پاسکی پیام راهنما نشان می‌دهند که در صورت کار نکردن پاسکی از کد برنامهٔ احراز هویت یا کد بازیابی استفاده شود.
- **پاسکی اندروید در بک‌اند:** WebAuthn در WebView اندروید origin را به شکل `android:apk-key-hash:<base64url(SHA-256 cert)>` می‌فرستد، نه `https://tillsamanas.se`. زیرساخت origin در بک‌اند باقی است: `src/services/webauthnOrigins.ts` این originها را از همان `ANDROID_CERT_SHA256` (فهرست کاما-جدا از اثرانگشت‌های SHA-256 با دونقطه) می‌سازد و `config.webauthn.expectedOrigins` آرایه‌ای از origin وب + originهای اندروید است؛ مقدار نامعتبر هنگام boot خطا می‌دهد و تست واحد با `@simplewebauthn/server` واقعی پذیرش origin اندروید و رد گواهی ناشناس را ثابت می‌کند. **با این حال مسیرهای MFA/پاسکی بک‌اند در حال حاضر حذف شده‌اند**؛ پس هیچ مسیر ثبت/ورودی وجود ندارد که `expectedOrigins` را به verifier بدهد و پاسکی اندروید تا بازگرداندن آن مسیرها کار نمی‌کند.

### فعال‌سازی

1. روی سرور وب این متغیرها را تنظیم و اپ وب را دوباره deploy/restart کنید:
   - `APPLE_TEAM_ID` = Team ID ده‌کاراکتری اپل
   - `ANDROID_CERT_SHA256` = اثرانگشت(های) SHA-256 با دونقطه، مثلاً `AA:BB:...` (کلید امضای Play و در صورت نیاز upload)
   - **همین `ANDROID_CERT_SHA256` را روی سرور API (بک‌اند) هم تنظیم کنید** تا `config.webauthn.expectedOrigins` ساخته شود و مقدار نامعتبر boot را متوقف کند (فعلاً مسیر verify پاسکی حذف است). `WEBAUTHN_RP_ID` و `WEBAUTHN_ORIGIN` بک‌اند هم باید با دامنهٔ واقعی وب یکی باشند (پیش‌فرض از `PUBLIC_WEB_URL` می‌آید).
2. بررسی فایل‌ها:
   ```bash
   curl -s https://tillsamanas.se/.well-known/apple-app-site-association
   curl -s https://tillsamanas.se/.well-known/assetlinks.json
   curl -s 'https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://tillsamanas.se&relation=delegate_permission/common.handle_all_urls'
   curl -s https://app-site-association.cdn-apple.com/a/v1/tillsamanas.se
   ```
3. اندروید: `adb shell pm verify-app-links --re-verify se.tillsamanas.app` و سپس `adb shell pm get-app-links se.tillsamanas.app` (باید `verified` باشد).
4. iOS: لینک `https://tillsamanas.se/en/events/...` را در Notes پیست و لمس کنید؛ باید اپ باز شود. برای شبیه‌ساز: `xcrun simctl openurl booted 'https://tillsamanas.se/en/events/...'`.
5. **پاسکی‌ها:** فقط بعد از تأیید association روی دامنه کار می‌کنند و به امضای واقعی اپ وابسته‌اند. روی iOS entitlement `webcredentials` + AASA؛ روی اندروید `get_login_creds` در assetlinks + فعال‌بودن WebView با WebAuthn + **مقدار یکسان `ANDROID_CERT_SHA256` روی وب و API** لازم است. **در وضعیت فعلی بک‌اند مسیرهای MFA/پاسکی حذف شده‌اند**، بنابراین ثبت/ورود پاسکی تا بازگرداندن آن مسیرها (با `expectedOrigin: config.webauthn.expectedOrigins`) کار نمی‌کند و ورود با رمز عبور انجام می‌شود. `mediation: "conditional"` در WebView پشتیبانی نمی‌شود. ورود/ثبت واقعی پاسکی روی دستگاه امضاشده باید بعد از بازگرداندن مسیرها تست شود.
6. مسیرهای `APP_LINK_PATHS` و intent-filter منیفست را هم‌زمان تغییر دهید تا دو پلتفرم یکسان بمانند.

## ۴) Push Notification (طرح پیاده‌سازی؛ بعد از امضا)

بدون پروژهٔ Firebase، کلید APNs و امضای واقعی قابل پیاده‌سازی/تست end-to-end نیست؛ عمداً کد نیمه‌کاره اضافه نشده است.

**کلاینت:**

- نصب `@capacitor/push-notifications@9.x` (سازگار با `@capacitor/core@9`) و `npx cap sync`؛ افزودن پوشش تست در `NativeAppBridge` یا کامپوننت جدا.
- iOS: فعال‌سازی Push Notifications و Background Modes (Remote notifications) در Xcode، ساخت APNs Auth Key (`.p8`) و آپلود در Firebase.
- Android: پروژهٔ Firebase با پکیج `se.tillsamanas.app`، قرار دادن `google-services.json` بیرون از git (در CI از secret بازسازی شود؛ بلوک `google-services` در `android/app/build.gradle` از قبل آماده است). مجوز `POST_NOTIFICATIONS` (Android 13+) با `PushNotifications.requestPermissions()`.
- ثبت توکن بعد از ورود و ارسال آن به بک‌اند؛ حذف توکن هنگام خروج. گوش‌دادن به `pushNotificationActionPerformed` و باز کردن مسیر با `openAppLink` (نیازمند دیپ‌لینک فعال).

**بک‌اند:**

- مدل جدید Prisma (به‌همراه migration): `DeviceToken { id, userId, token @unique, platform, locale, createdAt, lastSeenAt }` با relation به `User` و cascade delete.
- endpointهای احرازشده برای ثبت/حذف توکن (مثلاً `POST/DELETE /api/v1/devices/push-token`) همراه با محدودیت نرخ و تست مجوز.
- سرویس ارسال (FCM HTTP v1) که در کنار ساخت رکورد `Notification` در `backend/src/services/notifications.ts` برای رویدادهای جدید، دعوت‌ها، پیام‌های چت و گزارش‌های ایمنی فراخوانی شود. دادهٔ اعلان شامل `{ notificationId, path }` با مسیرهای مجاز اپ؛ احترام به تنظیمات اعلان کاربر؛ حذف توکن‌های نامعتبر؛ idempotency و retry محدود.
- متغیرهای محیطی بک‌اند: `FIREBASE_SERVICE_ACCOUNT_JSON` (یا `GOOGLE_APPLICATION_CREDENTIALS`) و پیکربندی APNs در Firebase؛ در CI فقط از secretها.
- به‌روزرسانی متن حریم خصوصی و فرم‌های App Privacy / Play Data Safety برای «شناسه‌های دستگاه / توکن Push» و هدف «اعلان‌های سرویس».
- معیار پذیرش: اعلان تستی روی iOS و Android در پیش‌زمینه/پس‌زمینه می‌رسد، لمس آن صفحهٔ مرتبط را در اپ باز می‌کند و خروج کاربر توکن را حذف می‌کند.

## ۵) آمادگی بازبینی App Store و Google Play

- **گایدلاین ۴٫۲ و ۲٫۵٫۲:** چون سایت از راه دور در WebView بارگذاری می‌شود، بازبین ممکن است اپ را «فقط یک وب‌سایت» یا «کد دانلودی» بداند. قابلیت‌های بومی فعلی (اشتراک سیستمی، ذخیره/اشتراک فایل، Back اندروید، دیپ‌لینک، پاسکی) و Push آینده را در یادداشت بازبین توضیح دهید. اگر رد شد، گزینهٔ بلندمدت ساخت پوستهٔ سبک bundled مخصوص موبایل است (سند `MOBILE.md`).
- **رمزنگاری:** `ITSAppUsesNonExemptEncryption` برابر `false` در `Info.plist` تنظیم شد (فقط HTTPS/TLS استاندارد و رمزنگاری سیستمی؛ در App Store Connect همان پاسخ را بدهید و در صورت تغییر الگوریتم‌ها بازبینی کنید).
- **Privacy Manifest:** `ios/App/App/PrivacyInfo.xcprivacy` با دلیل `C617.1` برای `FileTimestamp` (موردنیاز `@capacitor/filesystem`) اضافه و به Resources پروژه در pbxproj اضافه شد. Capacitor core و پلاگین‌ها manifest خودشان را دارند. قبل از آپلود، در Xcode گزارش Privacy Report را بسازید و وجود همهٔ SDKها را بررسی کنید.
- **فرم داده‌ها (App Privacy / Play Data Safety):** این فهرست را با تنظیمات واقعی production و DSN سنتری تأیید کنید:
  - اطلاعات حساب: ایمیل، نام، شهر انتخابی، آواتار/بیو — مرتبط با کاربر، برای عملکرد اپ.
  - محتوای کاربر: ایونت‌ها، پیام‌های چت، گزارش‌ها/بلاک — مرتبط با کاربر.
  - شناسه‌ها: شناسهٔ کاربر، توکن نشست (در `localStorage` یا کوکی refresh)؛ پس از Push: توکن دستگاه.
  - عیب‌یابی: رویدادهای خطای Sentry فقط اگر `NEXT_PUBLIC_SENTRY_DSN` تنظیم باشد؛ داده‌ها پیش از ارسال پاک‌سازی می‌شوند.
  - بدون تبلیغات و بدون ردیابی بین‌اپلیکیشنی؛ داده‌ها در انتقال با HTTPS رمزنگاری می‌شوند؛ حذف حساب در اپ (پروفایل من → اطلاعات حساب کاربری → حذف حساب من → تأیید با رمز عبور) و در صفحهٔ اختصاصی `https://tillsamanas.se/account-deletion` توضیح داده شده است.
  - **لینک عمومی حذف حساب برای Play:** `https://tillsamanas.se/account-deletion` (سوئدی: `/sv/account-deletion`، انگلیسی: `/en/account-deletion`). این صفحهٔ مستقل و ایندکس‌پذیر هر سه زبان، دو روش را توضیح می‌دهد: (۱) درخواست وب بدون نیاز به اپ با ارسال ایمیل از نشانی ثبت‌شده به `safety@tillsamanas.se` (با دکمهٔ `mailto:` و موضوع آماده، بررسی مالکیت حساب و نتیجه به همان ایمیل)، (۲) حذف داخل اپ. همچنین فهرست می‌کند چه داده‌ای پاک/ناشناس می‌شود (پروفایل، نشست‌ها، توکن‌ها، پاسکی/MFA، اعلان‌ها، پیام‌ها، ایونت‌های آینده) و چه چیزی باقی می‌ماند (ایونت‌های گذشته، گفت‌وگوی طرف مقابل، گزارش‌های تخلف دربارهٔ حساب به‌عنوان شاهد). صفحه در `sitemap.xml` هر سه زبان، فوتر، صفحهٔ حریم خصوصی و صفحهٔ تماس لینک دارد.
  - **وابستگی عملیاتی روش وب:** درخواست‌های حذف به صندوق `safety@tillsamanas.se` می‌رسند و بررسی/اجرای آن‌ها دستی است؛ پیش از انتشار باید صاحب صندوق و روند پاسخ‌گویی مشخص باشد. صفحه عمداً هیچ مدت‌زمان عددی وعده نمی‌دهد.
- **رده‌بندی سنی:** محتوای کاربرساز و چت دارد؛ پرسش‌نامهٔ IARC (Play) و Age Rating (App Store) را با گزینه‌های واقعی محتوا پر کنید (احتمالاً ۱۲+؛ تأیید نهایی با شماست).

### پیش‌نویس یادداشت بازبین (App Review Information)

```text
Tillsamanas is a community app for Iranian events and meetups in Sweden.
The app wraps our existing server-rendered member website in a native
Capacitor shell so members always get the current events, guides and chats.
Native features include the system share sheet for events, saving/sharing
calendar (.ics) and data-export (.json) files, Android back-button handling,
Universal Links/App Links for event, guide and city pages, and passkey-ready
client code (backend passkey endpoints are currently removed).

Demo account (reviewer):
  email: <fill in a real demo account>
  password: <fill in>
Steps: sign in, open Events, open an event, join or save it, open its chat,
share the event, save the calendar file, open Profile > Account Information to
see data export and account deletion.

User-generated content: members create events and chat messages. Members can
report content and block other members; reports are reviewed by our
moderation team. Community guidelines: https://tillsamanas.se/guidelines
Safety contact: safety@tillsamanas.se
Account deletion: Profile > Account Information > Delete my account (password
required), or send a web request from the registered email address to
safety@tillsamanas.se without the app. Full steps in all three languages:
https://tillsamanas.se/en/account-deletion
Export compliance: only standard HTTPS/TLS; ITSAppUsesNonExemptEncryption=false.
```

## ۶) مدارک فروشگاه

### دارایی‌های تصویری موردنیاز

- App Store: اسکرین‌شات iPhone 6.9 اینچ (پیشنهادی ۱۳۲۰×۲۸۶۸) و چون `TARGETED_DEVICE_FAMILY = "1,2"` است، اسکرین‌شات iPad 13 اینچ (۲۰۶۴×۲۷۵۲). حداقل ۳ اسکرین‌شات از صفحات واقعی اپ (کشف ایونت، جزئیات ایونت/اشتراک، پروفایل/حذف حساب یا راهنما).
- Google Play: آیکون ۵۱۲×۵۱۲ PNG (۳۲ بیت با آلفا)، feature graphic ۱۰۲۴×۵۰۰، حداقل ۲ اسکرین‌شات گوشی. منابع آیکون/اسپلش در `frontend/assets/` هست (`icon-only.png`، `icon-foreground.png`، `icon-background.png`، `splash.png`) و آیکون ۵۱۲ و feature graphic باید از آن ساخته شود.
- اسکرین‌شات‌ها باید از نسخهٔ واقعی اجراشده روی دستگاه/شبیه‌ساز گرفته شوند (در این محیط ممکن نبود).

### متن‌های پیش‌نویس (نیازمند تأیید نهایی برند)

| فیلد | فارسی (fa) | Svenska (sv) | English (en) |
| --- | --- | --- | --- |
| نام | Tillsamanas | Tillsamanas | Tillsamanas |
| زیرعنوان App Store (≤۳۰ کاراکتر) | دورهمی‌های ایرانیان سوئد | Iranska träffar i Sverige | Iranian events in Sweden |
| توضیح کوتاه Play (≤۸۰ کاراکتر) | ایونت‌ها و دورهمی‌های ایرانیان سوئد را پیدا کن و به دوستانت بپیوند. | Hitta iranska evenemang och träffar i Sverige – gå med och bjud in vänner. | Find Iranian events and meetups in Sweden, join in and invite friends. |
| کلیدواژه‌ها (App Store، هر کدام ≤۳۰ کاراکتر) | دورهمی,ایونت,ایرانیان سوئد,راهنما,شهرها | iranska evenemang,träffar,guider,städer,gemenskap | iranian events,iranians in sweden,meetups,community,guides |
| دسته‌بندی | Social Networking (یا Events) | Social Networking | Social Networking |
| آدرس پشتیبانی | `https://tillsamanas.se/contact` | same | same |
| حریم خصوصی | `https://tillsamanas.se/privacy` | `https://tillsamanas.se/sv/privacy` | `https://tillsamanas.se/en/privacy` |
| حذف حساب (لینک Play) | `https://tillsamanas.se/account-deletion` | `https://tillsamanas.se/sv/account-deletion` | `https://tillsamanas.se/en/account-deletion` |

**توضیح کامل (پیش‌نویس):**

- **fa:** «Tillsamanas جامعه‌ای برای پیدا کردن و ساختن دورهمی‌های ایرانیان در سوئد است. ایونت‌های نزدیکت را ببین، به آن‌ها بپیوند، با میزبان و مهمان‌ها گفت‌وگو کن، راهنماها و شهرها را بخوان و دوستانت را به دورهمی‌ها دعوت کن.»
- **sv:** «Tillsamanas är en gemenskap för att hitta och skapa iranska träffar i Sverige. Se evenemang nära dig, gå med, chatta med värdar och gäster, läs guider och städer och bjud in dina vänner.»
- **en:** «Tillsamanas is a community for finding and hosting Iranian meetups in Sweden. Discover events near you, join in, chat with hosts and guests, read guides and city pages, and invite your friends.»

## ۷) انتشار و پایدارسازی

- **نسخه‌بندی:** Android `versionCode`/`versionName` در `android/app/build.gradle` (فعلاً `2` و `1.0.1`)؛ iOS `CURRENT_PROJECT_VERSION`/`MARKETING_VERSION` در project settings. هر آپلود به فروشگاه باید شمارهٔ build را بالا ببرد.
- **روند انتشار:** بیلد امضاشده → Play Internal testing و TestFlight → (برای حساب شخصی جدید Play) تست بسته با ۱۲ تستر به مدت ۱۴ روز → انتشار عمومی.
- **کلیدها در CI (بعد از آماده‌شدن امضا):**
  - Android: امضای release در `android/app/build.gradle` این متغیرها را می‌خواند: `ANDROID_KEYSTORE_PATH`، `ANDROID_KEYSTORE_PASSWORD`، `ANDROID_KEY_ALIAS`، `ANDROID_KEY_PASSWORD`. در CI (GitHub Environment محدود به release) فایل keystore را به‌صورت secret `ANDROID_KEYSTORE_BASE64` نگه دارید، در یک step آن را در `$RUNNER_TEMP` decode کنید و `ANDROID_KEYSTORE_PATH` را به همان مسیر بدهید؛ برای آپلود خودکار AAB سرویس‌اکانت Google Play هم لازم است.
  - iOS: App Store Connect API Key (`APP_STORE_CONNECT_API_KEY_ID`، issuer ID، فایل `.p8`) و گواهی/پروفایل توزیع؛ archive و آپلود با Xcode Cloud یا runner مک‌اواس. هیچ keystore/گواهی/کلیدی در مخزن commit نشود.
- **پس از انتشار:** کرش‌های نیتیو در Xcode Organizer و Play Console دیده می‌شوند؛ Sentry فعلی فقط داخل WebView کار می‌کند. در صورت نیاز بعداً `@sentry/capacitor` اضافه شود.
- **تست نهایی:** نسخهٔ امضاشده (نه دیباگ) را روی دستگاه واقعی نصب و چک‌لیست بخش ۱ را کامل کنید؛ به‌خصوص خروج، اشتراک، آفلاین، دیپ‌لینک و (پس از فعال‌سازی) پاسکی و Push.

## ۸) کارهایی که در این محیط ممکن نبود

- ساخت/آرشیو iOS و اجرای شبیه‌ساز (نیازمند macOS + Xcode 27؛ در CI مک‌اواس انجام می‌شود).
- تست تعاملی روی آیفون و اندروید واقعی (دستگاه در دسترس نبود؛ فقط smoke test نصب/اجرا/صفحهٔ آفلاین روی امولاتور اندروید انجام شد).
- ساخت حساب‌های Apple/Google، keystore/گواهی واقعی، پروژهٔ Firebase/FCM و کلید APNs.
- گرفتن Team ID و اثرانگشت SHA-256 واقعی برای انتشار AASA/assetlinks و تست end-to-end دیپ‌لینک، پاسکی و Push.
- اسکرین‌شات‌ها و گرافیک فروشگاه از اپ اجراشده روی دستگاه.
