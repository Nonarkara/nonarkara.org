// The webfonts, asked for politely.
//
// A stylesheet in the <head> holds every script behind it. When Google's
// font server stalled, the whole site waited with it: no desk, no room, a
// blank page for as long as the server took. A script-made link holds
// nothing. The words are set in a fallback at once and change face when,
// and if, the real one arrives.
for (const hint of document.querySelectorAll('link[data-webfonts]')) {
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = hint.href;
  document.head.append(sheet);
}
