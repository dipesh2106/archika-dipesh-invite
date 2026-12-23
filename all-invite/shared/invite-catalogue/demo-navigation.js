/* Optional public-demo presentation: ?xo=1 hides only the catalogue return control. */
(() => {
  'use strict';
  const script = document.currentScript;
  const roots = (script?.dataset.demoRoots || '').split(/\s+/).filter(Boolean);
  const matchesRoot = (pathname, root) => pathname === root.replace(/\/$/, '') || pathname.startsWith(root.endsWith('/') ? root : root + '/');
  if (!roots.some(root => matchesRoot(location.pathname, root))) return;
  let flag = null;
  for (const [key, value] of new URLSearchParams(location.search)) if (key.toLowerCase() === 'xo') flag = value.toLowerCase();
  if (!['', '1', 'true'].includes(flag)) return;

  const html = document.documentElement;
  if (window.LoveSolutionsDemoNavigation?.root === html) return;
  window.LoveSolutionsDemoNavigation?.disconnect();
  const style = document.createElement('style');
  style.id = 'ls-demo-xo-style';
  style.textContent = '[data-ls-catalogue-return]{display:none!important}';
  document.head.append(style);

  function localURL(anchor) {
    try {
      const url = new URL(anchor.getAttribute('href'), location.href);
      return [location.origin, 'https://www.lovesolutions.in', 'https://lovesolutions.in'].includes(url.origin) ? url : null;
    } catch { return null; }
  }
  const autoMarked = new WeakSet();
  function process(anchor) {
    if (!anchor.matches('a[href]')) return;
    const url = localURL(anchor);
    if (!url) {
      if (autoMarked.has(anchor)) {anchor.removeAttribute('data-ls-catalogue-return'); autoMarked.delete(anchor);}
      return;
    }
    const label = anchor.textContent.replace(/[←‹«↗→›»\uFE0E\uFE0F]/g, '').trim().replace(/\s+/g, ' ');
    const returnLabel = /^(?:(?:go )?back to (?:the )?(?:all )?(?:samples?|designs?|catalogue|catalog|collection|studio)|(?:see|view|browse)(?: (?:all|more))? (?:samples?|designs?))$/i.test(label);
    const catalogue = /^\/wedding-website-invite(?:\/|$)/.test(url.pathname);
    const studioReturn = url.pathname === '/celebration-invites/preview.php' && url.searchParams.get('studio') === '1';
    if (returnLabel && (catalogue || studioReturn)) {
      if (!anchor.hasAttribute('data-ls-catalogue-return')) autoMarked.add(anchor);
      anchor.setAttribute('data-ls-catalogue-return', '');
      return;
    }
    if (autoMarked.has(anchor)) {
      anchor.removeAttribute('data-ls-catalogue-return');
      autoMarked.delete(anchor);
    } else if (anchor.hasAttribute('data-ls-catalogue-return')) return;
    // Keep XO while choosing another public theme/page; never change purchase, RSVP or map destinations.
    const pageLink = !/[{}]/.test(anchor.getAttribute('href')) && (url.pathname.endsWith('/') || /\/(?:index\.html|r)$/.test(url.pathname));
    const demoTarget = pageLink && (roots.some(root => matchesRoot(url.pathname, root))
      || /^\/all-invite\/[^/]+\/demo(?:\/|$)/.test(url.pathname)
      || /^\/(?:wedding-website-invite\/|all-invite\/)elegance-collection\/websites\//.test(url.pathname));
    if (demoTarget && !/\/(?:edit|rsvp)(?:\/|$)/.test(url.pathname) && url.searchParams.get('xo') !== '1') {
      url.searchParams.set('xo', '1');
      anchor.href = url.origin === location.origin ? url.pathname + url.search + url.hash : url.href;
    }
  }
  function scan(node) {
    if (!(node instanceof Element)) return;
    const parentLink = node.closest('a[href]');
    if (parentLink) process(parentLink);
    node.querySelectorAll('a[href]').forEach(process);
  }
  const observer = new MutationObserver(records => {
    if (!style.isConnected && document.head) document.head.append(style);
    for (const record of records) {
      if (record.type === 'attributes') process(record.target);
      else {
        scan(record.target.closest?.('a[href]'));
        record.addedNodes.forEach(node => scan(node.nodeType === Node.TEXT_NODE ? node.parentElement : node));
      }
    }
  });
  observer.observe(html, {childList: true, subtree: true, attributes: true, attributeFilter: ['href']});
  scan(html);
  window.LoveSolutionsDemoNavigation = {root: html, disconnect: () => observer.disconnect()};
})();
