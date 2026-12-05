// Both documents participate in a same-origin screen transition, including history traversal.
function screenDepth(url) {
  const screen = new URL(url);
  if (screen.pathname.startsWith('/writing/')) return 2;
  return screen.searchParams.has('channel') ? 1 : 0;
}

window.addEventListener('pagereveal', event => {
  const activation = window.navigation?.activation;
  if (!event.viewTransition || !activation?.from?.url) return;
  const returning = screenDepth(location.href) < screenDepth(activation.from.url)
    || (activation.navigationType === 'traverse' && activation.entry.index < activation.from.index);
  document.documentElement.toggleAttribute('data-return', returning);
});

let departure;
window.addEventListener('pageshow', () => {
  departure?.cancel();
  departure = undefined;
});

document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  const url = new URL(link.href);
  if (!['https:', 'http:'].includes(url.protocol) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const logoReturn = link.classList.contains('home-logo') && screenDepth(location.href) > 0;
  if (!logoReturn && url.origin === location.origin && ('onpagereveal' in window ||
      (url.pathname === location.pathname && url.search === location.search))) return;
  event.preventDefault();
  if (departure) return;
  const surface = link.closest('dialog[open]') || document.body;
  const scale = screenDepth(url) < screenDepth(location.href) ? .8 : 1.22;
  const origin = '50% ' + (innerHeight / 2 - surface.getBoundingClientRect().top) + 'px';
  departure = surface.animate([{opacity: 1, transformOrigin: origin},
    {transform: 'scale(' + scale + ')', transformOrigin: origin, opacity: 0}],
    {duration: 320, easing: 'ease-in', fill: 'forwards'});
  departure.finished.then(() => location.assign(url.href)).catch(() => {});
});
