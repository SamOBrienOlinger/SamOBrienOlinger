(() => {
  const film = document.querySelector('#film');
  const cover = document.querySelector('.play');
  const fallback = document.querySelector('.error');
  const controls = () => {
    cover.hidden = true;
    film.controls = true;
  };
  const failed = () => {
    controls();
    fallback.hidden = false;
  };
  const poster = () => {
    film.controls = false;
    cover.hidden = false;
  };
  // The standard video URL works directly on Apple devices and without
  // JavaScript in browsers with native HLS. Other browsers use local MSE.
  const source = film.src;
  const nativeHls = film.canPlayType('application/vnd.apple.mpegurl') ||
                    film.canPlayType('application/x-mpegURL');
  const apple = /iP(ad|hone|od)|Macintosh/.test(navigator.userAgent) &&
                /AppleWebKit/.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent);
  let stream;
  let requested = false;
  let parsed = false;
  let ready = Boolean(nativeHls);
  if (!(apple && nativeHls) && window.Hls && Hls.isSupported()) {
    film.removeAttribute('src');
    film.load();
    stream = new Hls({
      autoStartLoad: false,
      enableWorker: false,
      maxBufferLength: 18,
      maxMaxBufferLength: 30,
      backBufferLength: 24
    });
    stream.on(Hls.Events.MANIFEST_PARSED, () => {
      parsed = true;
      if (requested) stream.startLoad();
    });
    stream.on(Hls.Events.ERROR, (event, data) => {
      if (data.fatal) failed();
    });
    stream.loadSource(source);
    stream.attachMedia(film);
    ready = true;
  }
  cover.addEventListener('click', () => {
    controls();
    requested = true;
    if (stream && parsed) stream.startLoad();
    // Keep this synchronous with the tap for unmuted iPhone playback.
    const action = film.play();
    if (action) action.catch(error => {
      if (error.name !== 'AbortError') failed();
    });
    film.focus({preventScroll:true});
  });
  film.addEventListener('play', controls);
  film.addEventListener('playing', () => { fallback.hidden = true; });
  film.addEventListener('error', failed);
  if (!ready || film.error) failed();
  else if (film.paused && !film.currentTime) poster();

  const share = document.querySelector('.share');
  const label = share.querySelector('span');
  const link = document.querySelector('#link');
  const status = document.querySelector('#status');
  const url = document.querySelector('[rel="canonical"]').href;
  const title = document.querySelector('[property="og:title"]').content;
  let timer;
  share.hidden = false;
  if (!navigator.share) label.textContent = 'Copy link';
  share.addEventListener('click', async () => {
    clearTimeout(timer);
    link.hidden = true;
    status.textContent = '';
    if (navigator.share) {
      try {
        await navigator.share({title, url});
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      const oldLabel = navigator.share ? 'Share film' : 'Copy link';
      label.textContent = 'Copied';
      status.textContent = 'Film link copied';
      timer = setTimeout(() => {
        status.textContent = '';
        label.textContent = oldLabel;
      }, 3000);
    } catch {
      link.hidden = false;
      status.textContent = 'Select and copy this film link.';
      link.focus();
      link.select();
    }
  });
})();
