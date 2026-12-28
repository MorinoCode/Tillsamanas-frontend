import { Language } from '@/lib/i18n';

export interface ProfileAccountCopy {
  unverifiedTitle: string;
  unverifiedBody: string;
  resend: string;
  sent: string;
  resendFailed: string;
  requestReview: string;
  reviewSent: string;
  reviewFailed: string;
  verified: string;
  exportTitle: string;
  exportBody: string;
  export: string;
  exportDone: string;
  exportFailed: string;
  deleteTitle: string;
  deleteBody: string;
  delete: string;
  deleteConfirmTitle: string;
  deleteConfirmBody: string;
  deleteConfirmOAuthBody: string;
  deleteConfirmPhraseLabel: string;
  password: string;
  cancel: string;
  confirm: string;
  wrongPassword: string;
  deleteFailed: string;
  editProfile: string;
  city: string;
  aboutMe: string;
  noBio: string;
  interests: string;
  noInterests: string;
  privateHint: string;
  hostingHint: string;
  settingsTitle: string;
  settingsClose: string;
  settingsPrivate: string;
  settingsPrivateHint: string;
  settingsEmail: string;
  settingsEmailHint: string;
  settingsReminders: string;
  settingsRemindersHint: string;
  settingsDigest: string;
  settingsDigestHint: string;
  settingsVersion: string;
  settingsEditDetails: string;
  settingsCloseButton: string;
  switchAccount: string;
}

const PROFILE_COPY: Record<Language, ProfileAccountCopy> = {
  fa: {
    unverifiedTitle: 'ایمیل شما هنوز تأیید نشده است',
    unverifiedBody: 'نشان «تأییدشده» فقط پس از کلیک روی لینک ایمیل نمایش داده می‌شود.',
    resend: 'ارسال دوبارهٔ ایمیل تأیید',
    sent: 'اگر حسابت ایمیل تأییدنشده داشته باشد، لینک تازه ارسال شد.',
    resendFailed: 'ارسال ایمیل تأیید ناموفق بود. دوباره تلاش کنید.',
    requestReview: 'درخواست بازبینی دستی برای میزبانی',
    reviewSent: 'درخواست بازبینی ثبت شد؛ تیم آن را بررسی می‌کند.',
    reviewFailed: 'ثبت درخواست بازبینی ناموفق بود. دوباره تلاش کنید.',
    verified: 'ایمیل تأییدشده',
    exportTitle: 'دریافت نسخه‌ای از داده‌های من',
    exportBody: 'پروفایل، RSVPها، دعوت‌ها و پیام‌ها به‌صورت یک فایل JSON.',
    export: 'دانلود داده‌ها',
    exportDone: 'فایل داده‌ها آماده شد.',
    exportFailed: 'دریافت داده‌ها ناموفق بود. دوباره تلاش کنید.',
    deleteTitle: 'حذف حساب',
    deleteBody:
      'حساب و پروفایل شخصی‌ات ناشناس می‌شود. ایونت‌های آینده‌ات لغو و به مهمان‌ها اطلاع داده می‌شود؛ ایونت‌های گذشته با «عضو حذف‌شده» می‌مانند و گفت‌وگوهای مشترک برای طرف مقابل باقی می‌مانند، ولی پیام‌های تو حذف می‌شوند.',
    delete: 'حذف حساب من',
    deleteConfirmTitle: 'حذف حساب؟',
    deleteConfirmBody:
      'این کار برگشت‌پذیر نیست: پروفایل ناشناس می‌شود، ایونت‌های آینده لغو می‌شوند و پیام‌هایت حذف می‌شوند. برای تأیید رمز عبورت را وارد کن.',
    deleteConfirmOAuthBody:
      'این کار برگشت‌پذیر نیست: پروفایل ناشناس می‌شود، ایونت‌های آینده لغو می‌شوند و پیام‌هایت حذف می‌شوند. برای تأیید، کلمه DELETE را بنویس.',
    deleteConfirmPhraseLabel: 'برای تأیید عبارت DELETE را وارد کنید',
    password: 'رمز عبور',
    cancel: 'انصراف',
    confirm: 'حذف برای همیشه',
    wrongPassword: 'رمز عبور درست نیست.',
    deleteFailed: 'حذف حساب ناموفق بود. دوباره تلاش کنید.',
    editProfile: 'ویرایش پروفایل',
    city: 'شهر',
    aboutMe: 'درباره من',
    noBio: 'توضیحی نوشته نشده است.',
    interests: 'علایق و سرگرمی‌ها',
    noInterests: 'هنوز علاقه‌مندی اضافه نشده است.',
    privateHint: 'پنهان‌سازی پروفایل از رادار افراد نزدیک',
    hostingHint: 'نمایش وضعیت آمادگی برای میزبانی ایونت‌ها',
    settingsTitle: 'تنظیمات تیل‌ساماناس',
    settingsClose: 'بستن تنظیمات',
    settingsPrivate: 'حالت خصوصی',
    settingsPrivateHint: 'پنهان از رادار افراد نزدیک',
    settingsEmail: 'ایمیل اطلاع‌رسانی',
    settingsEmailHint: 'دعوت‌ها، درخواست‌های حضور و جوابشان، تغییر و لغو ایونت‌ها',
    settingsReminders: 'یادآوری ایونت',
    settingsRemindersHint: '۲۴ ساعت قبل از شروع',
    settingsDigest: 'ایمیل هفتگی',
    settingsDigestHint: 'پنجشنبه‌ها، ایونت‌های شهر شما بر اساس علاقه‌هایتان',
    settingsVersion: 'نسخه وب‌اپلیکیشن',
    settingsEditDetails: 'ویرایش اطلاعات',
    settingsCloseButton: 'بستن',
    switchAccount: 'ورود به حسابی دیگر',
  },
  sv: {
    unverifiedTitle: 'Din e-post är inte bekräftad än',
    unverifiedBody: 'Märket »verifierad« visas först efter att du klickat på länken i mejlet.',
    resend: 'Skicka bekräftelsemejlet igen',
    sent: 'Om kontot har en obekräftad e-post har en ny länk skickats.',
    resendFailed: 'Det gick inte att skicka bekräftelsemejlet. Försök igen.',
    requestReview: 'Begär manuell granskning för värdskap',
    reviewSent: 'Granskningsbegäran är registrerad och teamet tittar på den.',
    reviewFailed: 'Det gick inte att skicka begäran. Försök igen.',
    verified: 'E-post bekräftad',
    exportTitle: 'Hämta en kopia av mina uppgifter',
    exportBody: 'Profil, anmälningar, inbjudningar och meddelanden som en JSON-fil.',
    export: 'Ladda ner uppgifterna',
    exportDone: 'Filen med uppgifterna är klar.',
    exportFailed: 'Det gick inte att hämta uppgifterna. Försök igen.',
    deleteTitle: 'Radera kontot',
    deleteBody:
      'Kontot och den personliga profilen anonymiseras. Dina kommande evenemang ställs in och gästerna meddelas; tidigare evenemang finns kvar med »tidigare medlem« och delade samtal finns kvar för den andra personen, men dina meddelanden tas bort.',
    delete: 'Radera mitt konto',
    deleteConfirmTitle: 'Radera kontot?',
    deleteConfirmBody:
      'Detta går inte att ångra: profilen anonymiseras, kommande evenemang ställs in och dina meddelanden tas bort. Ange lösenordet för att bekräfta.',
    deleteConfirmOAuthBody:
      'Detta går inte att ångra: profilen anonymiseras, kommande evenemang ställs in och dina meddelanden tas bort. Skriv DELETE för att bekräfta.',
    deleteConfirmPhraseLabel: 'Skriv DELETE för att bekräfta',
    password: 'Lösenord',
    cancel: 'Avbryt',
    confirm: 'Radera permanent',
    wrongPassword: 'Lösenordet stämmer inte.',
    deleteFailed: 'Det gick inte att radera kontot. Försök igen.',
    editProfile: 'Redigera profilen',
    city: 'Stad',
    aboutMe: 'Om mig',
    noBio: 'Ingen beskrivning har lagts till än.',
    interests: 'Intressen',
    noInterests: 'Inga intressen tillagda än.',
    privateHint: 'Dölj profilen i närhetsradarn',
    hostingHint: 'Visa att du är redo att vara värd',
    settingsTitle: 'Inställningar',
    settingsClose: 'Stäng inställningarna',
    settingsPrivate: 'Privat läge',
    settingsPrivateHint: 'Dold i närhetsradarn',
    settingsEmail: 'E-postaviseringar',
    settingsEmailHint: 'Inbjudningar, förfrågningar och svar, ändrade och inställda evenemang',
    settingsReminders: 'Evenemangspåminnelser',
    settingsRemindersHint: '24 timmar innan start',
    settingsDigest: 'Veckomejl',
    settingsDigestHint: 'På torsdagar, evenemang i din stad utifrån dina intressen',
    settingsVersion: 'Webbappens version',
    settingsEditDetails: 'Redigera uppgifterna',
    settingsCloseButton: 'Stäng',
    switchAccount: 'Byt konto',
  },
  en: {
    unverifiedTitle: 'Your email is not confirmed yet',
    unverifiedBody: 'The “verified” badge appears only after you click the link in the email.',
    resend: 'Resend verification email',
    sent: 'If the account has an unconfirmed email, a fresh link has been sent.',
    resendFailed: 'Could not send the verification email. Please try again.',
    requestReview: 'Request manual hosting review',
    reviewSent: 'Your review request is queued; the team will look at it.',
    reviewFailed: 'Could not request a review. Please try again.',
    verified: 'Email confirmed',
    exportTitle: 'Get a copy of my data',
    exportBody: 'Profile, RSVPs, invitations and messages as one JSON file.',
    export: 'Download my data',
    exportDone: 'Your data file is ready.',
    exportFailed: 'Could not fetch your data. Please try again.',
    deleteTitle: 'Delete account',
    deleteBody:
      'Your account and personal profile are anonymised. Upcoming events you host are cancelled and guests are notified; past events remain with a “former member” host and shared conversations stay for the other person, while your messages are removed.',
    delete: 'Delete my account',
    deleteConfirmTitle: 'Delete the account?',
    deleteConfirmBody:
      'This cannot be undone: your profile is anonymised, upcoming events are cancelled and your messages are removed. Enter your password to confirm.',
    deleteConfirmOAuthBody:
      'This cannot be undone: your profile is anonymised, upcoming events are cancelled and your messages are removed. Type DELETE to confirm.',
    deleteConfirmPhraseLabel: 'Type DELETE to confirm',
    password: 'Password',
    cancel: 'Cancel',
    confirm: 'Delete permanently',
    wrongPassword: 'That password is not correct.',
    deleteFailed: 'Could not delete the account. Please try again.',
    editProfile: 'Edit profile',
    city: 'City',
    aboutMe: 'About me',
    noBio: 'No bio added yet.',
    interests: 'Interests',
    noInterests: 'No interests listed yet.',
    privateHint: 'Hide your profile from the nearby radar',
    hostingHint: 'Show that you are ready to host',
    settingsTitle: 'Tillsamanas settings',
    settingsClose: 'Close settings',
    settingsPrivate: 'Private mode',
    settingsPrivateHint: 'Hidden from the nearby radar',
    settingsEmail: 'Email notifications',
    settingsEmailHint: 'Invites, join requests and answers, changed and cancelled events',
    settingsReminders: 'Event reminders',
    settingsRemindersHint: '24 hours before it starts',
    settingsDigest: 'Weekly email',
    settingsDigestHint: 'On Thursdays, events in your city, closest to your interests first',
    settingsVersion: 'Web app version',
    settingsEditDetails: 'Edit details',
    settingsCloseButton: 'Close',
    switchAccount: 'Switch account',
  },
};

export function getProfileAccountCopy(lang: Language): ProfileAccountCopy {
  return PROFILE_COPY[lang];
}
