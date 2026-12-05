// The end of the recording is mixed with its first three seconds in the asset.
// Native looping carries that overlap straight into the next phrase.
(() => {
  function soundtrack() {
    return new URLSearchParams(location.search).get('channel') === 'reading' ? 'reading' : 'menu';
  }
  const tracks = new Map();
  function loadTrack(name) {
    if (!tracks.has(name)) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.loop = true;
      audio.src = '/assets/audio/' + name + '-loop.webm';
      tracks.set(name, audio);
    }
    return tracks.get(name);
  }
  let name = soundtrack();
  let track = loadTrack(name);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'music-toggle';
  button.setAttribute('aria-label', 'Mute audio');
  button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="waves" d="M15 8q4 4 0 8m3-11q7 7 0 14"/><path class="silent" d="m16 9 5 6m0-6-5 6"/></svg>';

  let muted = false;
  function play() {
    if (!muted && track.paused) track.play().catch(() => {});
  }
  function applyMute(value) {
    muted = value;
    button.setAttribute('aria-pressed', String(muted));
    button.title = muted ? 'Unmute audio' : 'Mute audio';
    document.documentElement.toggleAttribute('data-muted', muted);
    if (muted) track.pause();
    else play();
  }

  // Keep the control inside the active modal so it stays keyboard accessible.
  function placeButton() {
    const dialog = document.querySelector('dialog[open]');
    const header = dialog?.querySelector('.channel-topline') || dialog ||
      document.querySelector('.channel-page header, .reader-bar') || document.querySelector('.console-header');
    if (header && button.parentNode !== header) header.append(button);
  }
  placeButton();
  new MutationObserver(placeButton).observe(document.body, {subtree:true, attributes:true, attributeFilter:['open']});

  button.onclick = () => {
    applyMute(!muted);
    try { localStorage.setItem('portfolio-muted', String(muted)); } catch {}
  };
  window.addEventListener('storage', event => {
    if (event.key === 'portfolio-muted') applyMute(event.newValue === 'true');
  });
  for (const event of ['click','keydown']) {
    document.addEventListener(event, e => {
      if (!button.contains(e.target)) play();
    });
  }
  function restorePlayback() {
    try {
      const position = Number(sessionStorage.getItem(positionKey()));
      if (Number.isFinite(position) && position >= 0) track.currentTime = position;
      muted = localStorage.getItem('portfolio-muted') === 'true';
    } catch {}
    applyMute(muted);
  }
  window.addEventListener('readingpreview', () => loadTrack('reading'));
  window.addEventListener('channelchange', () => {
    const next = soundtrack();
    if (next !== name) {
      track.pause();
      try { sessionStorage.setItem(positionKey(), String(track.currentTime)); } catch {}
      name = next;
      track = loadTrack(name);
      restorePlayback();
    }
    placeButton();
  });
  function positionKey() {
    return name === 'menu' ? 'portfolio-music-time' : 'portfolio-reading-time';
  }
  restorePlayback();
  window.addEventListener('pageshow', event => { if (event.persisted) restorePlayback(); });
  window.addEventListener('pagehide', () => {
    track.pause();
    try { sessionStorage.setItem(positionKey(), String(track.currentTime)); } catch {}
  });
})();
