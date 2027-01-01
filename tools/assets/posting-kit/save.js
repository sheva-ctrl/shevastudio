/* Sheva Studio: save a video or image to a phone's Photos app.
   Used by posting-schedule.html, posting-november.html, youtube-queue.html and tiktok-queue.html.
   A phone only opens the share sheet right after a tap, so a big file takes two taps:
   the first gets the file and shows a percent, the second opens the sheet. */
(function () {
  var TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  var touch = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  var held = null;

  function typeOf(src) { return TYPES[src.split('?')[0].split('.').pop().toLowerCase()] || 'application/octet-stream'; }
  function canSave(type) {
    try {
      var ext = type === 'video/mp4' ? 'mp4' : 'jpg';
      return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(1)], 'a.' + ext, { type: type })] }));
    } catch (e) { return false; }
  }
  function help(el, msg) {
    var p = el.nextElementSibling;
    if (!p || !p.classList.contains('savehelp')) {
      p = document.createElement('p');
      p.className = 'savehelp';
      p.setAttribute('role', 'status');
      el.parentNode.insertBefore(p, el.nextSibling);
    }
    p.textContent = msg;
  }
  function getFile(src, type, onPart) {
    return fetch(src).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      var total = +r.headers.get('content-length') || 0;
      if (!r.body || !r.body.getReader || !total) return r.blob();
      var reader = r.body.getReader(), parts = [], got = 0;
      return (function next() {
        return reader.read().then(function (x) {
          if (x.done) return new Blob(parts, { type: type });
          parts.push(x.value); got += x.value.length;
          onPart(Math.min(99, Math.round(got / total * 100)));
          return next();
        });
      })();
    }).then(function (b) { return new File([b], src.split('?')[0].split('/').pop(), { type: type }); });
  }

  function attach(el, src) {
    if (el.dataset.saveOn) return;
    el.dataset.saveOn = '1';
    var type = typeOf(src), video = type.indexOf('video') === 0, name = video ? 'Save Video' : 'Save Image';
    var first = el.firstChild, label = first.nodeValue, sub = el.querySelector('span'), subText = sub ? sub.textContent : '';
    var me = { file: null, reset: function () { me.file = null; set(label, subText); el.classList.remove('ready'); } }, busy = false;

    function set(t, s) { first.nodeValue = t; if (sub && s != null) sub.textContent = s; }
    function ready() { el.classList.add('ready'); set('Ready. Tap to save', 'then tap ' + name); }
    function share() {
      navigator.share({ files: [me.file] }).then(function () {
        el.classList.remove('ready');
        set('Done', 'check your Photos, or tap to save again');
      }, ready);
    }
    el.addEventListener('click', function (e) {
      e.preventDefault();
      if (busy) return;
      if (me.file) { share(); return; }
      if (!canSave(type)) {
        help(el, "This browser can't save to Photos. Open this page in Safari, then tap this button again.");
        return;
      }
      if (held && held !== me) held.reset();
      held = me; busy = true;
      set('Getting it… 0%', 'keep this page open');
      getFile(src, type, function (n) { if (busy) set('Getting it… ' + n + '%'); }).then(function (f) {
        busy = false;
        if (held !== me) { me.reset(); return; }
        me.file = f; share();
      }, function () {
        busy = false; me.file = null;
        set("Didn't load. Tap to try again", subText);
      });
    });
  }

  function scan(root) {
    root.querySelectorAll('.savep').forEach(function (b) { attach(b, b.getAttribute('data-src')); });
    if (!touch) return;
    /* On a phone, plain file links land in Files or Drive, where TikTok can't see them. */
    root.querySelectorAll('.dl').forEach(function (d) {
      var save = d.querySelector('.savep[data-src$=".mp4"]');
      if (save && canSave('video/mp4')) {
        d.classList.add('phone');
        d.querySelectorAll('a.btn[href$=".mp4"]').forEach(function (a) { if (a.getAttribute('href') === save.getAttribute('data-src')) a.hidden = true; });
        var pic = d.parentNode.querySelector(':scope > a[href$=".mp4"]');
        if (pic) pic.addEventListener('click', function (e) { e.preventDefault(); save.click(); });
      }
      if (canSave('image/jpeg')) d.querySelectorAll('a.btn[href$=".jpg"]').forEach(function (a) { attach(a, a.getAttribute('href')); });
    });
  }
  window.ShevaSave = { scan: scan, canSave: canSave };
  scan(document);
})();
