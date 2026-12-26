/**
 * The Capacitor runtime injects `window.Capacitor` into every WebView page, so
 * the native shell can be detected without shipping Capacitor's JavaScript to
 * normal web visitors. Plugin code is imported only inside the app.
 */
type CapacitorWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean };
};

export function isNativeRuntime(): boolean {
  const capacitor = (window as CapacitorWindow).Capacitor;
  return capacitor?.isNativePlatform?.() === true;
}
