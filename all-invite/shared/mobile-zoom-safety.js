/* iPhone/iPad rendering safety. Native pinch and double-tap zoom remain enabled. */
(function () {
  'use strict';
  var root = document.documentElement;
  var previous = window.LoveMobileZoomSafety;
  if (previous && previous.root === root) return;
  if (previous && typeof previous.dispose === 'function') previous.dispose();
  window.__lsMobileZoomSafetyRequested = true;
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.LoveMobileZoomSafety = {version: '20261121', enabled: ios, root: root};
  if (!ios) return;
  var lifetime = new AbortController();
  var listenerOptions = {passive: true, signal: lifetime.signal};
  var viewport = window.visualViewport, gesture = false, fingers = false, settling = false;
  var timer = 0, lastTap = {time: 0, x: 0, y: 0};
  var style = document.createElement('style');
  style.id = 'ls-mobile-zoom-safety';
  style.textContent =
    'html[data-ls-mobile-zoomed] *,html[data-ls-mobile-zoomed] *::before,html[data-ls-mobile-zoomed] *::after{' +
    '-webkit-backdrop-filter:none!important;backdrop-filter:none!important;filter:none!important;will-change:auto!important}' +
    'html[data-ls-mobile-zoomed] .image-stream-card{animation-play-state:paused!important}' +
    'html[data-ls-mobile-zoomed] .sample-category-stage{will-change:auto!important}';
  (document.head || root).appendChild(style);
  window.LoveMobileZoomSafety.dispose = function () {
    clearTimeout(timer);
    lifetime.abort();
    style.remove();
  };
  function update() {
    var active = gesture || fingers || settling || !!(viewport && viewport.scale > 1.01);
    if (root.hasAttribute('data-ls-mobile-zoomed') !== active) root.toggleAttribute('data-ls-mobile-zoomed', active);
  }
  function settle() {
    clearTimeout(timer); settling = true; update();
    timer = window.setTimeout(function () {settling = false; update();}, 180);
  }
  document.addEventListener('gesturestart', function () {gesture = true; update();}, listenerOptions);
  document.addEventListener('gestureend', function () {gesture = false; settle();}, listenerOptions);
  document.addEventListener('touchstart', function (event) {
    fingers = event.touches.length > 1;
    var touch = event.touches[0], now = performance.now();
    if (fingers) {clearTimeout(timer); settling = false; update();}
    else if (touch && lastTap.time > 0 && now - lastTap.time < 350 && Math.abs(touch.clientX - lastTap.x) < 32 && Math.abs(touch.clientY - lastTap.y) < 32) settle();
  }, listenerOptions);
  document.addEventListener('touchend', function (event) {
    var wasPinching = fingers;
    fingers = event.touches.length > 1;
    if (!event.touches.length && event.changedTouches[0]) {
      var touch = event.changedTouches[0];
      lastTap = {time: performance.now(), x: touch.clientX, y: touch.clientY};
    }
    if (wasPinching || gesture || settling) settle();
  }, listenerOptions);
  document.addEventListener('touchcancel', function () {
    var active = fingers || gesture || settling;
    fingers = false;
    gesture = false;
    if (active) settle(); else update();
  }, listenerOptions);
  if (viewport) viewport.addEventListener('resize', update, listenerOptions);
  window.addEventListener('pageshow', function () {gesture = false; fingers = false; settling = false; update();}, listenerOptions);
  window.addEventListener('pagehide', function () {clearTimeout(timer); gesture = fingers = settling = false;}, listenerOptions);
  update();
})();
