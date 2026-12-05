const repo = 'https://github.com/JSuttHoops';
const substack = 'https://jsutthoops.substack.com/';

const illustrations = {
  mail: `<rect x="27" y="24" width="106" height="60" rx="9" fill="#eefafd"/><path fill="none" stroke="#2c7992" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="m32 32 43 29a9 9 0 0 0 10 0l43-29M34 78l26-22m66 22-26-22"/>`,
  menu: `<rect x="37" y="20" width="34" height="27" rx="5" fill="#e5f7fe"/><rect x="89" y="20" width="34" height="27" rx="5" fill="#e5f7fe"/><rect x="37" y="60" width="34" height="27" rx="5" fill="#e5f7fe"/><rect x="89" y="60" width="34" height="27" rx="5" fill="#e5f7fe"/>`,
};

function artwork(name) {
  return `<svg viewBox="0 0 160 106" aria-hidden="true" focusable="false">${illustrations[name]}</svg>`;
}

function channelImage(filename) {
  return `/assets/images/channels/${filename}`;
}

function channelMedia(channel, preview = false) {
  const media = channel.media;
  if (!media) return artwork(channel.art);
  if (media.covers) {
    const covers = media.covers.map((cover) => `<img src="/assets/images/reading/${cover}.jpg" alt="" decoding="async">`);
    return `<span class="cover-art" aria-hidden="true">${covers.join('')}</span>`;
  }
  return `<img class="channel-image" src="${media.src}" alt="${preview ? media.alt ?? '' : ''}" decoding="async">`;
}

const channels = [
  { id: 'about', title: 'About Mii Channel', kind: 'Profile', media: { src: channelImage('jacob-mii.webp'), type: 'mii-portrait', alt: 'Jacob in his blue hoodie and headphones' }, color: 'mint',
    description: 'I’m Jacob Sutton. I build basketball data projects, draft models, and small tools for making sense of the game. Some people know that work as JSuttHoops.',
    links: [['GitHub profile', repo], ['JSuttHoops on Substack', substack]] },
  { id: 'cerebro-hoops', title: 'CerebroHoops.com', kind: 'Basketball platform', color: 'cream',
    media: { src: channelImage('cerebro-hoops.png'), alt: 'Cerebro Hoops homepage with recent games, player search, and popular leagues', type: 'screenshot' },
    description: 'A global basketball scoreboard and player database. Explore games, box scores, players, teams, and competitions.',
    launch: 'https://cerebrohoops.com/' },
  { id: 'writing', title: 'Writing Channel', kind: 'Essays & notes', media: { src: '/assets/images/narrative-economics-nba/image5.jpg' }, color: 'yellow',
    description: 'Short notes, longer analysis, and occasional pieces about how the tools work.', section: 'writing', links: [['Read the featured essay', '/writing/narrative-economics-nba/']] },
  { id: 'reading', title: 'Reading Channel', kind: 'Bookshelf', media: { covers: ['paved-paradise', 'flourish', 'how-to-read-numbers'] }, color: 'cream',
    description: 'Books, essays, reports, and links worth returning to.', section: 'reading' },
];

const systemChannels = {
  menu: { title: 'Console Menu', kind: 'Settings', art: 'menu', color: 'blue', description: 'Adjust the clock and menu sounds.' },
  contact: { title: 'Contact', kind: 'Links', art: 'mail', color: 'teal', description: 'Find my code and basketball writing online.', links: [['GitHub profile', repo], ['JSuttHoops on Substack', substack]] },
};
const byId = (id) => document.getElementById(id);
const consoleMenu = byId('console');
const grid = byId('channel-grid');
const dialog = byId('channel-dialog');
const preview = byId('channel-preview');
const channelBody = byId('channel-body');
const channelBack = byId('channel-back');
const channelNext = byId('channel-next');
const clockTime = byId('clock-time');
const clockDate = byId('clock-date');
const localDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let activeChannel;
let readingPage;
let shelfReady;
let launchAttempt = 0;
let opener = null;
let zoom;
let closingPreview = false;

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('jsutt-console'));
    return { sound: saved?.sound !== false, hour24: saved?.hour24 === true };
  } catch {
    return { sound: true, hour24: false };
  }
}

const preferences = readPreferences();

function updateClock() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const digits = `${preferences.hour24 ? String(hours).padStart(2, '0') : hours % 12 || 12}:${minutes}`;
  const period = hours < 12 ? 'AM' : 'PM';
  const date = localDate.format(now);
  if (clockTime.firstElementChild?.textContent !== digits || clockTime.lastElementChild?.textContent !== (preferences.hour24 ? '' : period)) {
    clockTime.innerHTML = `<span>${digits}</span><small>${preferences.hour24 ? '' : period}</small>`;
  }
  clockTime.dateTime = `${String(hours).padStart(2, '0')}:${minutes}`;
  clockDate.dateTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  clockDate.textContent = date;
}

function renderChannels() {
  grid.innerHTML = channels.map((channel) => `
    <button class="channel-tile theme-${channel.color}" type="button" data-channel="${channel.id}">
      <span class="tile-art ${channel.media?.type ?? ''}">${channelMedia(channel)}</span>
      <span class="tile-title">${channel.title}</span>
    </button>`).join('') + '<span class="channel-empty" aria-hidden="true"></span>'.repeat(12 - channels.length);
}

function renderSettings(detail) {
  detail.innerHTML = `<div class="settings-list">
    <label><span>Menu sounds</span><input type="checkbox" name="sound" ${preferences.sound ? 'checked' : ''}></label>
    <label><span>24-hour clock</span><input type="checkbox" name="hour24" ${preferences.hour24 ? 'checked' : ''}></label>
  </div>`;
  detail.querySelector('.settings-list').addEventListener('change', ({ target }) => {
    preferences[target.name] = target.checked;
    try {
      localStorage.setItem('jsutt-console', JSON.stringify(preferences));
    } catch {
      // The settings still apply to this visit if storage is unavailable.
    }
    updateClock();
  });
}

function showPreview(channel) {
  activeChannel = channel;
  dialog.className = `channel-dialog theme-${channel.color}`;
  byId('channel-title').textContent = channel.title;
  byId('preview-description').textContent = channel.description;
  const media = byId('preview-media');
  media.className = `preview-media ${channel.media?.type ?? ''}`;
  media.innerHTML = channelMedia(channel, true);
  const credit = byId('preview-credit');
  credit.replaceChildren();
  if (channel.media?.credit) {
    const link = document.createElement('a');
    link.href = channel.media.creditUrl;
    link.textContent = `Photo by ${channel.media.credit}`;
    credit.append(link);
  }
  const start = byId('channel-start');
  const launch = document.createElement('a');
  launch.textContent = 'Start';
  launch.className = 'action-button primary';
  launch.href = channel.launch || '?channel=' + (channel.id || (channel === systemChannels.menu ? 'menu' : 'contact'));
  start.replaceChildren(launch);
  if (channel.id === 'reading') {
    prepareShelf(channel);
    window.dispatchEvent(new Event('readingpreview'));
    launch.onclick = event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      launchShelf(channel, launch.href);
    };
  }
  if (!channel.launch && !document.querySelector('link[rel="prefetch"][href="' + launch.href + '"]')) {
    const hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.href = launch.href;
    document.head.append(hint);
  }
  const index = channels.indexOf(channel);
  channelBack.hidden = channelNext.hidden = index < 0;
  channelBack.disabled = index <= 0;
  channelNext.disabled = index < 0 || index === channels.length - 1;
  preview.hidden = false;
  channelBody.hidden = true;
  dialog.scrollTop = 0;
}

function animateZoom(from, closing = false, surface = dialog) {
  if (!from || reducedMotion.matches) return;
  zoom?.cancel();
  const to = surface.getBoundingClientRect();
  const tile = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
  const small = { transform: tile, opacity: .55 };
  const large = { transform: 'none', opacity: 1 };
  zoom = surface.animate(closing ? [large, small] : [small, large], {
    duration: closing ? 200 : 430,
    easing: closing ? 'cubic-bezier(.55, 0, .85, .45)' : 'cubic-bezier(.22, .8, .27, 1)',
  });
  return zoom;
}

function openChannel(channel, trigger) {
  opener = trigger;
  const origin = trigger?.getBoundingClientRect();
  closingPreview = false;
  showPreview(channel);
  if (!dialog.open) dialog.showModal();
  preview.querySelector('[data-close]').focus({ preventScroll: true });
  animateZoom(origin);
}

function enterChannel() {
  const channel = activeChannel;
  byId('channel-kind').textContent = channel.kind;
  byId('channel-description').textContent = channel.description;
  const detail = byId('channel-detail');
  const actions = byId('channel-actions');
  detail.replaceChildren();
  actions.replaceChildren();
  if (channel === systemChannels.menu) renderSettings(detail);
  if (channel.section) {
    const section = byId(channel.section);
    const content = section.querySelector('.writing-stack, .reading-shelf').cloneNode(true);
    detail.append(content);
  }
  for (const [index, [label, href]] of (channel.links ?? []).entries()) {
    const link = document.createElement('a');
    link.className = index === 0 ? 'action-button primary' : 'action-button';
    link.href = href;
    link.textContent = label;
    actions.append(link);
  }
  preview.hidden = true;
  channelBody.hidden = false;
  dialog.scrollTop = 0;
  byId('back-to-preview').focus({ preventScroll: true });
}

function browseChannel(direction) {
  const index = channels.indexOf(activeChannel);
  const channel = channels[index + direction];
  if (index < 0 || !channel || closingPreview) return;
  if (history.state?.preview) history.replaceState({preview:channel.id}, '', '#' + channel.id);
  showPreview(channel);
  if (!reducedMotion.matches) {
    preview.animate([
      {transform: `translateX(${direction * 12}%) scale(.86)`, opacity: .2},
      {transform: 'none', opacity: 1}
    ], {duration: 340, easing: 'ease-out'});
  }
  opener = grid.querySelector(`[data-channel="${channel.id}"]`);
  if (document.activeElement === document.body) preview.querySelector('[data-close]').focus();
}

function closeChannel(fromHistory = false) {
  if (closingPreview) return;
  if (!fromHistory && history.state?.preview) { history.back(); return; }
  closingPreview = true;
  const animation = animateZoom(opener?.getBoundingClientRect(), true);
  if (animation) {
    void animation.finished.then(() => dialog.close()).catch(() => {});
  } else {
    dialog.close();
  }
}

function openLinkedChannel() {
  const id = location.hash.slice(1);
  const channel = channels.find((entry) => entry.id === id);
  if (channel) openChannel(channel, grid.querySelector(`[data-channel="${id}"]`));
  else if (systemChannels[id]) {
    openChannel(systemChannels[id], byId(id === 'menu' ? 'settings-button' : 'contact-button'));
    if (id === 'menu') enterChannel();
  } else if (dialog.open) closeChannel(true);
}

grid.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-channel]');
  if (trigger) {
    history.pushState({preview:trigger.dataset.channel}, '', '#' + trigger.dataset.channel);
    openLinkedChannel();
  }
});

channelBack.addEventListener('click', () => browseChannel(-1));
channelNext.addEventListener('click', () => browseChannel(1));
byId('back-to-preview').addEventListener('click', () => {
  showPreview(activeChannel);
  if (!reducedMotion.matches) preview.animate([{transform:'scale(1.15)', opacity:0}, {transform:'none', opacity:1}], {duration:320});
  byId('channel-start').firstElementChild.focus();
});

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || (!dialog.open || preview.hidden)) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    browseChannel(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

for (const [buttonId, iconId, channel] of [
  ['settings-button', 'settings-icon', systemChannels.menu], ['contact-button', 'contact-icon', systemChannels.contact],
]) {
  const button = byId(buttonId);
  byId(iconId).innerHTML = artwork(channel.art);
  button.addEventListener('click', () => {
    const id = channel === systemChannels.menu ? 'menu' : 'contact';
    history.pushState({preview:id}, '', '#' + id);
    openLinkedChannel();

  });
}

dialog.addEventListener('click', (event) => {
  if (event.target.closest('[data-close]') || event.target === dialog) closeChannel();
});
dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeChannel();
});
dialog.addEventListener('close', () => {
  if (dialog.open || isReadingRoute()) return;
  zoom?.cancel();
  closingPreview = false;
  opener?.focus({ preventScroll: true });
  if (channels.some((channel) => `#${channel.id}` === location.hash)) {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  }
});

function buildAlbum(library) {
  const covers = document.querySelector('.reading-shelf');
  const catalog = byId('read-list');
  const books = [...catalog.querySelectorAll('.catalog a')];
  const viewer = document.createElement('dialog');
  viewer.className = 'book-viewer';
  viewer.setAttribute('aria-label', 'Book details');
  library.append(covers, catalog, viewer);
  for (const book of books) {
    const card = document.createElement('article');
    card.className = 'reading-card';
    const image = document.createElement('img');
    const edition = new URL(book.href).pathname.split('/').pop();
    image.src = '/assets/images/reading/' + edition + '.jpg';
    image.alt = '';
    const title = book.querySelector('strong');
    title.className = 'book-title';
    const author = book.querySelector('span');
    author.className = 'book-author';
    card.append(image, title, author, book);
    book.textContent = 'View on The StoryGraph';
    covers.append(card);
  }
  let selected;
  let returning = false;
  const back = document.createElement('button');
  back.className = 'action-button';
  back.textContent = 'Back to shelf';
  async function closeBook() {
    if (returning) return;
    returning = true;
    await animateZoom(selected.getBoundingClientRect(), true, viewer)?.finished.catch(() => {});
    if (history.state?.shelfBook) { returning = false; return; }
    viewer.close();
    selected.focus({preventScroll: true});
    returning = false;
  }
  function returnToShelf() {
    if (history.state?.shelfBook) history.back();
    else closeBook();
  }
  const openBooks = new Map();
  window.addEventListener('popstate', event => {
    if (openBooks.has(event.state?.shelfBook)) openBooks.get(event.state.shelfBook)();
    else if (viewer.open) closeBook();
  });
  back.onclick = returnToShelf;
  viewer.addEventListener('cancel', event => { event.preventDefault(); returnToShelf(); });
  for (const card of covers.children) {
    const image = card.querySelector('img').cloneNode();
    const heading = document.createElement('h2');
    heading.id = 'book-detail-title';
    heading.textContent = card.querySelector('.book-title').textContent;
    const author = card.querySelector('.book-author').cloneNode(true);
    const synopsis = document.createElement('p');
    synopsis.textContent = card.querySelector('em')?.textContent || card.querySelector('a').dataset.synopsis;
    const label = document.createElement('h3');
    label.textContent = 'Synopsis';
    const copy = document.createElement('section');
    copy.append(heading, author, label, synopsis);
    const links = document.createElement('footer');
    links.append(...Array.from(card.querySelectorAll('a'), link => link.cloneNode(true)));
    const detail = document.createElement('div');
    detail.className = 'book-spread';
    detail.append(image, copy);
    const button = document.createElement('button');
    button.className = 'album-cover';
    button.append(card.querySelector('img'), card.querySelector('.book-title'));
    button.querySelector('img').alt = '';
    card.replaceChildren(button);
    const openBook = () => {
      selected = button;
      links.prepend(back);
      viewer.replaceChildren(detail, links);
      viewer.setAttribute('aria-labelledby', heading.id);
      viewer.showModal();
      animateZoom(button.getBoundingClientRect(), false, viewer);
      back.focus({preventScroll: true});
    };
    const key = image.getAttribute('src');
    openBooks.set(key, openBook);
    button.onclick = () => {
      history.pushState({shelfBook:key}, '');
      openBook();
    };
  }
  if (isReadingRoute()) openBooks.get(history.state?.shelfBook)?.();
  const source = catalog.querySelector(':scope > a');
  library.append(source);
  source.className = 'shelf-source';
  catalog.remove();
}

renderChannels();
updateClock();
setInterval(updateClock, 1000);
byId('portfolio-content').hidden = true;
const route = new URLSearchParams(location.search).get('channel');
const destination = channels.find(channel => channel.id === route && !channel.launch)
  || (route === 'contact' ? systemChannels.contact : route === 'menu' ? systemChannels.menu : null);
function createChannelPage(route, destination) {
  const page = document.createElement('main');
  page.className = 'channel-page ' + route;
  page.innerHTML = '<header><a class="home-logo" href="/" aria-label="Jacob Sutton, channel menu"><img class="site-wordmark" src="/assets/images/jacob-sutton.png" width="454" height="64" alt="Jacob Sutton"></a><h1></h1></header><article><p class="lead"></p><div class="channel-library"></div></article><footer class="interior-dock"><a class="action-button" href="/">Channel Menu</a></footer>';
  page.querySelector('h1').textContent = destination.title;
  page.querySelector('.lead').textContent = destination.description;
  const library = page.querySelector('.channel-library');
  if (route === 'reading') buildAlbum(library);
  if (route === 'writing') library.append(document.querySelector('.writing-stack'));
  if (route === 'about') {
    const plaza = document.createElement('section');
    plaza.className = 'mii-plaza';
    plaza.setAttribute('aria-label', 'Jacob’s Mii');
    plaza.innerHTML = `<div class="mii-playfield">
      <div class="mii-shadow"></div>
      <button class="mii-figure" type="button" aria-label="Jacob, wave" aria-describedby="mii-guide">
        <span class="mii-name">Jacob</span><img src="/assets/images/channels/jacob-mii.webp" alt="">
      </button></div>
      <div class="mii-tools" role="group" aria-label="Choose a pose" hidden>
        <button type="button" data-pose="idle" aria-pressed="true">Relax</button>
        <button type="button" data-pose="wave" aria-pressed="false">Wave</button>
        <button type="button" data-pose="cheer" aria-pressed="false">Cheer</button>
        <button type="button" data-pose="balance" aria-pressed="false">Balance</button>
        <button type="button" data-pose="custom" aria-pressed="false">Pose Jacob</button>
      </div><fieldset class="mii-joints" hidden><legend>Adjust pose</legend>
        <label>Left arm <input type="range" name="leftArm" min="0" max="140" value="45"></label>
        <label>Right arm <input type="range" name="rightArm" min="0" max="140" value="45"></label>
        <label>Head tilt <input type="range" name="headTilt" min="-25" max="25" value="0"></label>
      </fieldset><p id="mii-guide" hidden>Grab Jacob to lift him. Move him around and release to drop.</p>`;
    library.append(plaza, byId('about').querySelector('p'));
    import('./about-mii.js').then(module => module.mountMii(plaza)).catch(() => {
      plaza.querySelector('.mii-figure').disabled = true;
    });
  }
  if (route === 'menu') renderSettings(library);
  for (const [label, href] of destination.links ?? []) {
    const link = document.createElement('a');
    link.className = 'action-button';
    link.textContent = label;
    link.href = href;
    library.append(link);
  }
  return page;
}

function isReadingRoute() {
  return new URLSearchParams(location.search).get('channel') === 'reading';
}

function prepareShelf(channel) {
  if (readingPage) return;
  readingPage = createChannelPage('reading', channel);
  shelfReady = Promise.all(Array.from(readingPage.querySelectorAll('img'), img => img.decode().catch(() => {})));
}

function showShelf(channel) {
  prepareShelf(channel);
  document.body.append(readingPage);
  consoleMenu.hidden = true;
  document.title = channel.title + ' · Jacob Sutton';
  window.dispatchEvent(new Event('channelchange'));
}

async function launchShelf(channel, href) {
  const attempt = ++launchAttempt;
  await Promise.race([shelfReady, new Promise(resolve => setTimeout(resolve, 900))]);
  if (attempt !== launchAttempt || !dialog.open || activeChannel !== channel || closingPreview || isReadingRoute()) return;
  zoom?.cancel();
  const rect = dialog.getBoundingClientRect();
  history.pushState({}, '', href);
  showShelf(channel);
  if (!reducedMotion.matches) {
    dialog.classList.add('launching-shelf');
    const timing = {duration: 720, easing: 'cubic-bezier(.22,.68,.24,1)', fill: 'both'};
    const grow = dialog.animate([
      {transform:'none', opacity:1},
      {transform:`translate(${-rect.left-innerWidth*.16}px,${-rect.top-innerHeight*.16}px) scale(${1.32*innerWidth/rect.width},${1.32*innerHeight/rect.height})`, opacity:0}
    ], timing);
    const reveal = readingPage.animate([
      {transform:`translate(${rect.left+innerWidth*.09}px,${rect.top+innerHeight*.09}px) scale(${rect.width*.82/innerWidth},${rect.height*.82/innerHeight})`, opacity:.15},
      {transform:'none', opacity:1}
    ], timing);
    await Promise.allSettled([grow.finished,reveal.finished]);
    grow.cancel();
    reveal.cancel();
    dialog.classList.remove('launching-shelf');
  }
  if (!isReadingRoute()) return;
  dialog.close();
  readingPage.querySelector('h1').tabIndex = -1;
  readingPage.querySelector('h1').focus({preventScroll:true});
}

if (destination) {
  document.title = destination.title + ' · Jacob Sutton';
  const page = createChannelPage(route, destination);
  document.body.append(page);
  if (route !== 'reading' && !reducedMotion.matches) {
    const boot = document.createElement('div');
    boot.className = 'channel-boot';
    boot.setAttribute('role', 'status');
    boot.textContent = 'Opening ' + destination.title;
    page.inert = true;
    document.body.append(boot);
    const artwork = Array.from(page.querySelectorAll('img'), image => image.decode().catch(() => {}));
    Promise.all([new Promise(resolve => setTimeout(resolve, 420)),
      Promise.race([Promise.all(artwork), new Promise(resolve => setTimeout(resolve, 1400))])
    ]).then(async () => {
      await boot.animate([{opacity:1},{opacity:0}], {duration:220}).finished;
      boot.remove();
      page.inert = false;
      page.animate([{transform:'scale(.92)', opacity:.65},{transform:'none', opacity:1}], {duration:320,easing:'ease-out'});
    });
  }
} else {
  consoleMenu.hidden = false;
  const menuTitle = document.title;
  window.addEventListener('popstate', () => {
    ++launchAttempt;
    if (isReadingRoute()) {
      if (!readingPage?.isConnected) showShelf(channels.find(channel => channel.id === 'reading'));
      if (dialog.open) dialog.close();
    } else if (readingPage?.isConnected) {
      readingPage.remove();
      consoleMenu.hidden = false;
      document.title = menuTitle;
      window.dispatchEvent(new Event('channelchange'));
      openLinkedChannel();
    }
  });
  window.addEventListener('hashchange', () => { if (!isReadingRoute() && !(dialog.open && activeChannel.id === location.hash.slice(1))) openLinkedChannel(); });
  openLinkedChannel();
}
