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

function photo(filename, credit, id) {
  return { src: channelImage(`${filename}.jpg`), credit, creditUrl: `https://unsplash.com/photos/${id}` };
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
  { id: 'about', title: 'About Mii Channel', kind: 'Profile', media: photo('about-desk', 'Gabriel Cox', '6e7F96dBlAA'), color: 'mint',
    description: 'I’m Jacob Sutton. I build basketball data projects, draft models, and small tools for making sense of the game. Some people know that work as JSuttHoops.',
    links: [['GitHub profile', repo], ['JSuttHoops on Substack', substack]] },
  { id: 'cerebro-hoops', title: 'CerebroHoops.com', kind: 'Basketball platform', color: 'cream',
    media: { src: channelImage('cerebro-hoops.png'), alt: 'Cerebro Hoops homepage with recent games, player search, and popular leagues', type: 'screenshot' },
    description: 'A global basketball scoreboard and player database. Explore games, box scores, players, teams, and competitions.',
    launch: 'https://cerebrohoops.com/' },
  { id: 'writing', title: 'Writing Channel', kind: 'Essays & notes', media: { src: '/assets/images/narrative-economics-nba/image5.jpg' }, color: 'yellow',
    description: 'Short notes, longer analysis, and occasional pieces about how the tools work.', section: 'writing', links: [['Read the featured essay', '/writing/narrative-economics-nba/']] },
  { id: 'reading', title: 'Reading Channel', kind: 'Bookshelf', media: { covers: ['why-we-click', 'flourish', 'how-to-read-numbers'] }, color: 'cream',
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
let opener = null;
let zoom;
let closingPreview = false;
let audio;

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('jsutt-console'));
    return { sound: saved?.sound === true, hour24: saved?.hour24 === true };
  } catch {
    return { sound: false, hour24: false };
  }
}

const preferences = readPreferences();

function playChime(closing = false) {
  if (!preferences.sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  void audio.resume().then(() => {
    const start = audio.currentTime;
    for (const [index, pitch] of (closing ? [587, 440] : [523, 784]).entries()) {
      const oscillator = audio.createOscillator();
      const volume = audio.createGain();
      const note = start + index * 0.075;
      oscillator.type = 'sine';
      oscillator.frequency.value = pitch;
      volume.gain.setValueAtTime(0.001, note);
      volume.gain.exponentialRampToValueAtTime(0.11, note + 0.015);
      volume.gain.exponentialRampToValueAtTime(0.001, note + 0.22);
      oscillator.connect(volume).connect(audio.destination);
      oscillator.start(note);
      oscillator.stop(note + 0.22);
    }
  }).catch(() => {});
}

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
    if (target.name === 'sound') playChime();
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
  const index = channels.indexOf(channel);
  channelBack.hidden = channelNext.hidden = index < 0;
  channelBack.disabled = index <= 0;
  channelNext.disabled = index < 0 || index === channels.length - 1;
  preview.hidden = false;
  channelBody.hidden = true;
  dialog.scrollTop = 0;
}

function animateZoom(from, closing = false) {
  if (!from || reducedMotion.matches) return;
  zoom?.cancel();
  const to = dialog.getBoundingClientRect();
  const tile = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
  const small = { transform: tile, opacity: .55 };
  const large = { transform: 'none', opacity: 1 };
  zoom = dialog.animate(closing ? [large, small] : [small, large], {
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
  playChime();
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
  playChime();
}

function browseChannel(direction) {
  const index = channels.indexOf(activeChannel);
  const channel = channels[index + direction];
  if (index < 0 || !channel || closingPreview) return;
  showPreview(channel);
  opener = grid.querySelector(`[data-channel="${channel.id}"]`);
  if (document.activeElement === document.body) preview.querySelector('[data-close]').focus();
  playChime();
}

function closeChannel() {
  if (closingPreview) return;
  closingPreview = true;
  const animation = channelBody.hidden && animateZoom(opener?.getBoundingClientRect(), true);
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
}

grid.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-channel]');
  if (trigger) openChannel(channels.find((channel) => channel.id === trigger.dataset.channel), trigger);
});

channelBack.addEventListener('click', () => browseChannel(-1));
channelNext.addEventListener('click', () => browseChannel(1));
byId('back-to-preview').addEventListener('click', () => {
  showPreview(activeChannel);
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
    openChannel(channel, button);
    if (channel === systemChannels.menu) enterChannel();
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
  if (dialog.open) return;
  zoom?.cancel();
  closingPreview = false;
  opener?.focus({ preventScroll: true });
  if (channels.some((channel) => `#${channel.id}` === location.hash)) {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  }
  playChime(true);
});

function buildAlbum(library, dock) {
  const covers = document.querySelector('.reading-shelf');
  const catalog = byId('read-list');
  const books = [...catalog.querySelectorAll('.catalog a')];
  const viewer = document.createElement('dialog');
  viewer.className = 'book-viewer';
  viewer.setAttribute('aria-label', 'Book details');
  library.append(covers, catalog, viewer);
  for (const card of covers.children) {
    const detail = card.cloneNode(true);
    const button = document.createElement('button');
    button.className = 'album-cover';
    button.append(card.querySelector('img'), card.querySelector('.book-title'));
    button.querySelector('img').alt = '';
    card.replaceChildren(button);
    button.onclick = () => {
      const back = document.createElement('button');
      back.className = 'action-button';
      back.textContent = '‹ Back to shelf';
      back.onclick = () => viewer.close();
      viewer.replaceChildren(detail, back);
      viewer.showModal();
      back.focus();
    };
  }
  const controls = document.createElement('div');
  controls.className = 'album-controls';
  controls.innerHTML = '<button class="action-button">‹ Previous</button><span role="status"></span><button class="action-button">Next ›</button>';
  dock.append(controls);
  const [prev, next] = controls.querySelectorAll('button');
  let sheet = 0;
  function turn(index) {
    sheet = index;
    covers.hidden = sheet !== 0;
    catalog.hidden = sheet === 0;
    books.forEach((book, i) => { book.hidden = Math.floor(i / 8) + 1 !== sheet; });
    prev.disabled = sheet === 0;
    next.disabled = sheet === Math.ceil(books.length / 8);
    controls.querySelector('span').textContent = (sheet + 1) + ' / ' + (1 + Math.ceil(books.length / 8));
  }
  prev.onclick = () => turn(sheet - 1);
  next.onclick = () => turn(sheet + 1);
  turn(0);
}

renderChannels();
updateClock();
setInterval(updateClock, 1000);
byId('portfolio-content').hidden = true;
const route = new URLSearchParams(location.search).get('channel');
const destination = channels.find(channel => channel.id === route && !channel.launch)
  || (route === 'contact' ? systemChannels.contact : route === 'menu' ? systemChannels.menu : null);
if (destination) {
  document.title = destination.title + ' · Jacob Sutton';
  const page = document.createElement('main');
  page.className = 'channel-page ' + route;
  page.innerHTML = '<header><span class="channel-monogram" aria-hidden="true">JS</span><h1></h1></header><article><p class="lead"></p><div class="channel-library"></div></article><footer class="interior-dock"><a class="action-button" href="/">‹ Channel Menu</a></footer>';
  page.querySelector('h1').textContent = destination.title;
  page.querySelector('.lead').textContent = destination.description;
  const library = page.querySelector('.channel-library');
  if (route === 'reading') buildAlbum(library, page.querySelector('footer'));
  if (route === 'writing') library.append(document.querySelector('.writing-stack'));
  if (route === 'about') {
    const portrait = document.createElement('img');
    portrait.className = 'profile-photo';
    portrait.src = destination.media.src;
    portrait.alt = '';
    library.append(portrait, byId('about').querySelector('p'));
  }
  if (route === 'menu') renderSettings(library);
  for (const [label, href] of destination.links ?? []) {
    const link = document.createElement('a');
    link.className = 'action-button';
    link.textContent = label;
    link.href = href;
    library.append(link);
  }
  document.body.append(page);
  if (!reducedMotion.matches) {
    const boot = document.createElement('div');
    boot.className = 'channel-boot';
    boot.setAttribute('role', 'status');
    boot.textContent = 'Opening ' + destination.title;
    page.inert = true;
    document.body.append(boot);
    setTimeout(() => { boot.remove(); page.inert = false; }, 850);
  }
} else {
  consoleMenu.hidden = false;
  window.addEventListener('hashchange', openLinkedChannel);
  openLinkedChannel();
}
