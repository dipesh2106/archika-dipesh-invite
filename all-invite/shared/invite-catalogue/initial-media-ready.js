(() => {
  'use strict';
  if (window.LoveInviteInitialMedia) return;
  const excluded = '#invitation-loading,[data-ls-media-exclude]';
  const surfaceSelector = '#hero,#cover,#intro,#envelope,[data-hero],[data-intro],#entry-gate,.entry-gate,.envelope-screen,.opening-overlay,[class*="hero"],[class*="intro"],[class*="envelope"],[class*="cover"],[class*="door"],main,section,[style*="background"]';
  // CSSOM can quote an SVG data URL that itself contains url(#filter).
  // Read the whole CSS token; inner SVG references are not network assets.
  function urls(value) {
    const input = String(value), result = [];
    const unescape = text => text.replace(/\\(?:\r\n|[\n\r\f])/g, '').replace(/\\([0-9a-f]{1,6})(?:\r\n|[ \n\r\t\f])?|\\([^\n\r\f])/gi,
      (_, hex, char) => {
        if (!hex) return char;
        const point = parseInt(hex, 16);
        return String.fromCodePoint(!point || point > 0x10ffff || point >= 0xd800 && point <= 0xdfff ? 0xfffd : point);
      });
    let index = 0;
    while (index < input.length) {
      if (/^url\(/i.test(input.slice(index, index + 4)) && (index === 0 || !/[\w-]/.test(input[index - 1]))) {
        index += 4;
        while (/\s/.test(input[index] || '') && index < input.length) index++;
        const quote = /["']/.test(input[index] || '') ? input[index++] : '';
        let raw = '';
        while (index < input.length) {
          const char = input[index++];
          if (char === '\\' && index < input.length) { raw += char + input[index++]; continue; }
          if (quote ? char === quote : char === ')') break;
          raw += char;
        }
        if (quote) {
          while (index < input.length && /\s/.test(input[index])) index++;
          if (input[index] === ')') index++;
        }
        const url = unescape(quote ? raw : raw.trim());
        if (url && !url.startsWith('#')) result.push(url);
      } else if (input[index] === '"' || input[index] === "'") {
        const quote = input[index++];
        while (index < input.length) {
          const char = input[index++];
          if (char === '\\') index++;
          else if (char === quote) break;
        }
      } else index++;
    }
    return result;
  }
  function wait({deadline, onProgress = () => {}}) {
    const root = document.documentElement;
    const resources = new Map(), videos = new WeakSet(), listeners = [];
    let finished = false, scanning = false, stable = '', stableAt = 0, lastScan = 0, timer, expiry, observer;
    return new Promise(resolve => {
      const done = reason => {
        if (finished) return;
        finished = true;
        clearTimeout(timer); clearTimeout(expiry); observer?.disconnect();
        listeners.forEach(remove => remove());
        const result = {reason, elapsed: performance.now() - (window.__lsInitialMediaStart || performance.now())};
        window.LoveInviteInitialMedia.last = result;
        resolve(result);
      };
      function track(url, element) {
        if (!url) return null;
        let absolute;
        try { absolute = new URL(url, location.href).href; } catch { return null; }
        if (resources.has(absolute)) return resources.get(absolute);
        const record = {url: absolute, ready: false};
        resources.set(absolute, record);
        const image = element || new Image();
        if ('fetchPriority' in image) image.fetchPriority = 'high';
        if (element && image.loading === 'lazy') image.loading = 'eager';
        const loaded = async () => {
          if (!image.complete || !image.naturalWidth) return;
          try { await image.decode?.(); } catch { if (!image.naturalWidth) return; }
          record.ready = true;
          schedule();
        };
        image.addEventListener('load', loaded);
        listeners.push(() => image.removeEventListener('load', loaded));
        if (!element) image.src = absolute;
        if (image.complete) loaded();
        return record;
      }
      function box(element) {
        if (!element || element.closest(excluded) || element.closest('[hidden]')) return null;
        const rect = element.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2 || rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) return null;
        const style = getComputedStyle(element);
        return style.display === 'none' || style.visibility === 'hidden' ? null : rect;
      }
      function videoReady(video) {
        if (!videos.has(video)) {
          videos.add(video);
          const check = () => schedule();
          for (const type of ['loadeddata', 'canplay', 'error', 'emptied', 'loadstart']) {
            video.addEventListener(type, check);
            listeners.push(() => video.removeEventListener(type, check));
          }
          // Download a first frame without starting playback or bypassing a guest gesture.
          if (video.readyState < 2 && video.paused && video.preload !== 'auto') {
            video.preload = 'auto';
            if (video.networkState === HTMLMediaElement.NETWORK_EMPTY || video.networkState === HTMLMediaElement.NETWORK_IDLE) video.load();
          }
        }
        return !video.error && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0;
      }
      async function scan() {
        timer = null;
        if (finished || scanning) return;
        lastScan = performance.now();
        if (document.documentElement !== root) { done('document-replaced'); return; }
        if (performance.now() >= deadline) { done('fallback'); return; }
        scanning = true;
        try {
          const container = document.querySelector('#root,#app,#ls-invitation-root');
          const candidateSurfaces = [...document.querySelectorAll(surfaceSelector)].filter(el => box(el));
          const intro = candidateSurfaces.find(el => el.matches('[data-intro],#entry-gate,.entry-gate,.envelope-screen,.opening-overlay,.intro-screen,.intro-cover,.intro-shell,.intro-overlay'));
          const openingVideos = [...document.querySelectorAll('video')].filter(v => !v.closest(excluded) && (box(v) || intro?.contains(v) || (document.documentElement.classList.contains('intro-active') && v.matches('[data-intro-video]'))));
          const usableVideos = openingVideos.filter(v => intro?.contains(v) || v.currentSrc || v.getAttribute('src') || v.querySelector('source[src]')?.getAttribute('src'));
          const chosenVideo = usableVideos.find(v => /intro|opening|curtain/i.test(v.className + ' ' + v.id + ' ' + [...v.attributes].map(a => a.name).join(' '))) || usableVideos[0];
          const hasVideoSource = chosenVideo && (chosenVideo.currentSrc || chosenVideo.getAttribute('src') || chosenVideo.querySelector('source[src]')?.getAttribute('src'));
          let media = [], videoIsReady = true;
          if (chosenVideo) {
            if (!hasVideoSource) { stable = ''; return; }
            videoIsReady = videoReady(chosenVideo);
            if (chosenVideo.poster) media.push(track(chosenVideo.poster));
          } else {
            const scope = intro || document;
            const images = [...scope.querySelectorAll('img')].filter(img => {
              const r = box(img);
              return r && (intro || (r.width >= Math.min(150, innerWidth * .35) && r.height >= 80));
            });
            for (const img of images) {
              const src = img.currentSrc || img.getAttribute('src');
              if (!src || /^(?:data:image\/gif;base64,R0lGODlhAQAB|about:blank)/.test(src)) { stable = ''; return; }
              media.push(track(src, img));
            }
            const surfaces = intro ? [intro, ...intro.querySelectorAll(surfaceSelector + ',[style*="background"]')] : [document.body, document.documentElement, ...candidateSurfaces];
            for (const el of surfaces.slice(0, 100)) {
              if (!box(el)) continue;
              for (const pseudo of [null, '::before', '::after']) {
                for (const url of urls(getComputedStyle(el, pseudo).backgroundImage)) media.push(track(url));
              }
            }
          }
          media = [...new Set(media.filter(Boolean))];
          const loadingShell = container?.querySelector(':scope > main.loading,:scope > .loading');
          const placeholder = container && (!container.children.length || (loadingShell && !loadingShell.textContent.trim()) || /^\s*(?:loading|opening|preparing)(?:[\s\S]{0,80})$/i.test(container.innerText || ''));
          const vectorOrText = [...document.querySelectorAll('h1,h2,svg,canvas')].some(el => box(el) && !el.closest(excluded) && (el.matches('h1,h2') ? el.textContent.trim().length > 2 && !/^(loading|opening|preparing)\b/i.test(el.textContent.trim()) : el.getBoundingClientRect().width >= 120));
          const paintedSurface = candidateSurfaces.some(el => (!el.matches('main,section') || /hero|intro|envelope|cover|door/.test(el.id + ' ' + el.getAttribute('class'))) && el.textContent.trim().length > 3 && !/^(loading|opening|preparing)\b/i.test(el.textContent.trim()));
          if (placeholder || (!chosenVideo && !media.length && !paintedSurface && !vectorOrText)) { stable = ''; return; }
          const identity = (chosenVideo ? 'video:' + hasVideoSource : 'hero:') + media.map(m => m.url).sort().join('|');
          if (identity !== stable) { stable = identity; stableAt = performance.now(); }
          const readyCount = media.filter(m => m.ready).length + (chosenVideo && videoIsReady ? 1 : 0);
          const total = media.length + (chosenVideo ? 1 : 0);
          onProgress({ready: readyCount, total, kind: chosenVideo ? 'video' : 'hero'});
          const parsed = document.readyState !== 'loading';
          if (videoIsReady && media.every(m => m.ready) && parsed && performance.now() - stableAt >= 300) {
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            if (!finished && document.documentElement === root) done(chosenVideo ? 'video-ready' : 'hero-ready');
          }
        } finally { scanning = false; if (!finished) schedule(180); }
      }
      function schedule(delay = 35) {
        if (finished) return;
        if (timer != null) return;
        timer = setTimeout(scan, Math.max(delay, 120 - (performance.now() - lastScan)));
      }
      observer = new MutationObserver(records => { if (records.some(r => !r.target.closest?.(excluded))) schedule(); });
      observer.observe(document.documentElement, {subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcset', 'poster', 'class', 'style']});
      expiry = setTimeout(() => done('fallback'), Math.max(0, deadline - performance.now()));
      schedule(0);
    });
  }
  window.LoveInviteInitialMedia = {wait};
  // A few legacy public designs replace the HTML document while keeping this window.
  let watchedRoot = document.documentElement;
  const remounted = new WeakSet([watchedRoot]);
  const rewrites = new MutationObserver(() => {
    const root = document.documentElement;
    if (!root || root === watchedRoot || !document.head) return;
    watchedRoot = root;
    if (remounted.has(root)) return;
    remounted.add(root);
    const owner = window.__lsInitialMediaOwner;
    if (!owner?.src || performance.now() > (window.__lsInitialMediaStart || 0) + 8000) return;
    const loader = document.createElement('script');
    loader.src = owner.src;
    if (owner.names) loader.dataset.names = owner.names;
    if (owner.loader) loader.dataset.loader = owner.loader;
    document.head.append(loader);
  });
  rewrites.observe(document, {childList: true, subtree: true});
})();
