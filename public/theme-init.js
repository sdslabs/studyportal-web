// Apply before React and styles load to avoid a light flash on dark pages.
(function () {
  var preference = 'system';
  try {
    var saved = localStorage.getItem('studyportal-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') preference = saved;
  } catch (_) { /* Storage can be unavailable in private browsing. */ }
  var dark = preference === 'dark' || (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}());
