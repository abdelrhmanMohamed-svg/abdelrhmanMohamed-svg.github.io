/* Media download hardening.
   Stops casual saving of the work: no download control on the players, no
   right-click or drag-to-save on media, films play in a player we control.
   It is not copy protection: anyone who opens devtools can still read the
   file URL. Everything here only touches media elements, so the page's
   navigation, language toggle, playing and full screen keep working. */
(function () {
  if (window.__mediaGuardInstalled) return;
  window.__mediaGuardInstalled = true;

  var STYLE_ID = 'media-guard-style';
  var OVERLAY_ID = 'media-guard-player';

  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      'video, img { -webkit-user-drag: none; -webkit-user-select: none; user-select: none; }',
      'video::-webkit-media-controls-download-button,',
      'video::-internal-media-controls-download-button { display: none !important; }',
      'video::-webkit-media-controls-enclosure { overflow: hidden !important; }',
      '#media-guard-player { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; background: rgba(8, 6, 14, 0.94); }',
      '#media-guard-player video { max-width: min(96vw, 1400px); max-height: 88vh; width: auto; height: auto; border-radius: 10px; background: #000; }',
      '#media-guard-player button { position: absolute; top: 18px; inset-inline-end: 22px; width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.35); background: rgba(20, 16, 31, 0.85); color: #fff; font-size: 22px; line-height: 1; cursor: pointer; }',
      '#media-guard-player button:hover { background: rgba(40, 32, 60, 0.95); }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function guardVideo(video) {
    video.setAttribute('controlsList', 'nodownload noremoteplayback');
    video.disablePictureInPicture = true;
    try { video.disableRemotePlayback = true; } catch (e) {}
    video.removeAttribute('download');
    video.setAttribute('draggable', 'false');
    if (!video.__mediaGuarded) {
      video.__mediaGuarded = true;
      video.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    }
  }

  function guardImage(img) {
    img.setAttribute('draggable', 'false');
    img.style.webkitUserSelect = 'none';
    img.style.userSelect = 'none';
    if (!img.__mediaGuarded) {
      img.__mediaGuarded = true;
      img.addEventListener('contextmenu', function (event) { event.preventDefault(); });
      img.addEventListener('dragstart', function (event) { event.preventDefault(); });
    }
  }

  function drivePreview(href) {
    var match = href.match(/drive\.google\.com\/file\/d\/([^/]+)\/(?:view|edit)/);
    return match ? 'https://drive.google.com/file/d/' + match[1] + '/preview' : null;
  }

  function closePlayer() {
    var overlay = document.getElementById(OVERLAY_ID);
    if (!overlay) return;
    var video = overlay.querySelector('video');
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    overlay.remove();
    document.removeEventListener('keydown', onKey, true);
  }

  function onKey(event) {
    if (event.key === 'Escape') closePlayer();
  }

  function openPlayer(src) {
    closePlayer();
    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    var video = document.createElement('video');
    video.src = src;
    video.controls = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute('controlsList', 'nodownload noremoteplayback');
    video.disablePictureInPicture = true;
    video.addEventListener('contextmenu', function (event) { event.preventDefault(); });

    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '\u00d7';
    close.addEventListener('click', closePlayer);

    overlay.addEventListener('click', function (event) { if (event.target === overlay) closePlayer(); });
    overlay.appendChild(video);
    overlay.appendChild(close);
    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKey, true);
    var play = video.play();
    if (play && play.catch) play.catch(function () {});
  }

  function guardFilmLink(link) {
    if (link.__mediaGuarded) return;
    link.__mediaGuarded = true;
    var href = link.getAttribute('href') || '';
    var direct = /\.mp4(\?|$)/i.test(href);
    var drive = drivePreview(href);
    if (!direct && !drive) return;
    if (drive) link.setAttribute('href', drive);
    link.addEventListener('click', function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      if (direct) openPlayer(href);
      else window.open(drive, '_blank', 'noopener');
    });
  }

  function scan(root) {
    if (!root || root.nodeType !== 1 && root.nodeType !== 9) return;
    var scope = root.nodeType === 9 ? document : root;
    if (scope.querySelectorAll) {
      Array.prototype.forEach.call(scope.querySelectorAll('video'), guardVideo);
      Array.prototype.forEach.call(scope.querySelectorAll('img'), guardImage);
      Array.prototype.forEach.call(scope.querySelectorAll('a[href]'), guardFilmLink);
    }
    if (scope.tagName === 'VIDEO') guardVideo(scope);
    if (scope.tagName === 'IMG') guardImage(scope);
    if (scope.tagName === 'A') guardFilmLink(scope);
  }

  function start() {
    addStyle();
    scan(document);
    var observer = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes;
        for (var j = 0; j < added.length; j++) scan(added[j]);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
