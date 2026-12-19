(function () {
  var CONFIG = {
    logicalWidth: 390,
    logicalHeightFallback: 844,
    minLogicalHeight: 500,
    frameSelector: '#frame',
    stageSelector: '.stage',
    navSelector: '#siteNav',
    scrimSelector: '#siteNavScrim',
    edge: 24,
    openDx: 56,
    closeDx: -48,
    kbJitterPx: 80
  };

  var root = document.documentElement;
  var nav = document.querySelector(CONFIG.navSelector);
  var scrim = document.querySelector(CONFIG.scrimSelector);
  var stage = document.querySelector(CONFIG.stageSelector);

  function queryForce() {
    try {
      var q = new URLSearchParams(location.search).get('mobile');
      if (q === '1' || q === 'true') return true;
      if (q === '0' || q === 'false') return false;
    } catch (e) {}
    return null;
  }

  function isRealPhone() {
    var ua = navigator.userAgent || '';
    if (/Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
      if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return false;
      return true;
    }
    if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
    return false;
  }

  function shouldMobile() {
    var force = queryForce();
    if (force !== null) return force;
    return isRealPhone();
  }

  function isNavOpen() {
    return root.classList.contains('is-nav-open');
  }

  function openSiteNav() {
    if (!root.classList.contains('is-mobile')) return;
    root.classList.add('is-nav-open');
    if (scrim) scrim.setAttribute('aria-hidden', 'false');
  }

  function closeSiteNav() {
    root.classList.remove('is-nav-open');
    if (scrim) scrim.setAttribute('aria-hidden', 'true');
  }

  window.openSiteNav = openSiteNav;
  window.closeSiteNav = closeSiteNav;

  function updateScale() {
    if (!root.classList.contains('is-mobile') || !stage) return;
    var w = stage.clientWidth || window.innerWidth;
    var h = stage.clientHeight || window.innerHeight;
    var lw = CONFIG.logicalWidth;
    var lh0 = CONFIG.logicalHeightFallback;
    var scale = w / lw;
    var logicalH = scale > 0 ? h / scale : h;
    if (!isFinite(logicalH) || logicalH < CONFIG.minLogicalHeight) {
      scale = Math.min(w / lw, h / lh0);
      logicalH = lh0;
    }
    if (!isFinite(scale) || scale <= 0) scale = 1;
    root.style.setProperty('--mobile-scale', String(Math.round(scale * 1000) / 1000));
    root.style.setProperty('--mobile-h', Math.round(logicalH) + 'px');
  }

  function updateKeyboardInset() {
    if (!root.classList.contains('is-mobile')) return;
    var vv = window.visualViewport;
    if (!vv) {
      root.style.setProperty('--kb-h', '0px');
      return;
    }
    var overlap = window.innerHeight - vv.height - (vv.offsetTop || 0);
    if (!isFinite(overlap) || overlap < 0) overlap = 0;
    var scale = parseFloat(root.style.getPropertyValue('--mobile-scale')) || 1;
    if (!isFinite(scale) || scale <= 0) scale = 1;
    var logical = overlap > CONFIG.kbJitterPx ? overlap / scale : 0;
    root.style.setProperty('--kb-h', Math.round(logical) + 'px');
  }

  function applyMode() {
    var on = shouldMobile();
    root.classList.toggle('is-mobile', on);
    if (!on) {
      closeSiteNav();
      root.style.removeProperty('--mobile-scale');
      root.style.removeProperty('--mobile-h');
      root.style.removeProperty('--kb-h');
      fitDesktop();
      return;
    }
    updateScale();
    updateKeyboardInset();
  }

  function fitDesktop() {
    var wrap = document.querySelector('.phone-wrap');
    var phone = document.querySelector('#frame');
    if (!wrap || !phone || root.classList.contains('is-mobile')) return;
    var s = Math.min(1, (window.innerHeight - 72) / 868);
    wrap.style.transform = 'scale(' + s.toFixed(3) + ')';
    wrap.style.transformOrigin = 'center center';
  }

  if (scrim) scrim.addEventListener('click', closeSiteNav);

  var track = null;
  document.addEventListener('touchstart', function (e) {
    if (!root.classList.contains('is-mobile') || !nav || e.touches.length !== 1) return;
    var t = e.touches[0];
    var open = isNavOpen();
    if (!open && t.clientX > CONFIG.edge) return;
    track = { x0: t.clientX, y0: t.clientY, open: open, locked: false, axis: null };
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', function (e) {
    if (!track) return;
    var t = e.touches[0];
    var dx = t.clientX - track.x0;
    var dy = t.clientY - track.y0;
    if (!track.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      track.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      track.locked = true;
      if (track.axis === 'y') { track = null; return; }
    }
    if (track.axis === 'x' && e.cancelable) e.preventDefault();
  }, { passive: false, capture: true });
  document.addEventListener('touchend', function (e) {
    if (!track) return;
    var t = (e.changedTouches && e.changedTouches[0]) || null;
    var dx = t ? t.clientX - track.x0 : 0;
    var open = track.open;
    var axis = track.axis;
    track = null;
    if (axis !== 'x') return;
    if (!open && dx >= CONFIG.openDx) openSiteNav();
    else if (open && dx <= CONFIG.closeDx) closeSiteNav();
  }, { passive: true, capture: true });

  applyMode();
  window.addEventListener('resize', function () {
    if (root.classList.contains('is-mobile')) {
      updateScale();
      updateKeyboardInset();
    } else fitDesktop();
  }, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      updateScale();
      updateKeyboardInset();
    }, { passive: true });
    window.visualViewport.addEventListener('scroll', updateKeyboardInset, { passive: true });
  }
})();
