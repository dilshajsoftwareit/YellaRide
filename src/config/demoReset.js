// Clears every saved demo record (rides, tickets, SOS, calls...) and reloads, so the demo starts fresh.
// Login, staff accounts, theme and pricing are kept.
const KEEP = ['yellaride_user', 'yellaride_staff', 'yellaride_otp', 'yellaride_theme', 'yellaride_pricing', 'yellaride_staff_log'];

export function resetDemoData() {
  [localStorage, sessionStorage].forEach(store => {
    Object.keys(store)
      .filter(k => k.startsWith('yellaride_') && !KEEP.includes(k) && !k.startsWith('yellaride_prefs_'))
      .forEach(k => store.removeItem(k));
  });
  window.location.reload();
}
