/**
 * 个人作品 — 样机展台（轮播 / 倾斜跟随）+ 「拿起」查看器（iframe 完整原型）
 */
(() => {
  const showcase = document.querySelector(".pw-showcase");
  const viewer = document.getElementById("pwViewer");
  if (!showcase || !viewer) return;

  const stage = showcase.querySelector(".pw-stage");
  const device = showcase.querySelector(".pw-device");
  const phone = device.querySelector(".pw-phone");
  const shots = [...showcase.querySelectorAll(".pw-shot")];
  const tabs = [...showcase.querySelectorAll(".pw-screen-tab")];
  const frame = viewer.querySelector("iframe");
  const body = viewer.querySelector(".pw-viewer-body");
  const fly = viewer.querySelector(".pw-fly");
  const closeBtn = viewer.querySelector("[data-pw-close]");
  const qrBtn = viewer.querySelector("[data-pw-qr]");
  const qrPop = viewer.querySelector(".pw-qr-pop");
  const qrBox = viewer.querySelector(".pw-qr-box");
  const retryBtn = viewer.querySelector("[data-pw-retry]");
  const src = showcase.dataset.pwSrc;
  const LOAD_TIMEOUT = 15000;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const isNarrow = () => innerWidth < 760;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

  let current = 0;
  let inView = false;
  let state = "idle";
  let lastFocus = null;
  let frameReady = null;

  /* ── 屏幕轮播 ── */
  const screen = device.querySelector(".pw-screen");

  function show(i, dir = 1) {
    const next = (i + shots.length) % shots.length;
    if (next === current) return;
    const prev = current;
    current = next;
    screen.dataset.dir = dir < 0 ? "back" : "forward";
    shots.forEach((s, k) => {
      s.classList.remove("is-still");
      s.classList.toggle("is-active", k === current);
      s.classList.toggle("is-leaving", k === prev);
    });
    tabs.forEach((t, k) => {
      const on = k === current;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
  }

  /* 进度条与切换共用同一计时；离开视口 / 标签页隐藏 / 查看器打开时暂停 */
  const CYCLE = 3400;
  const HOLD = 9000;
  const tablist = showcase.querySelector(".pw-screens");
  let cycleTimer = 0;

  const canCycle = () => !reduce.matches && inView && !document.hidden && state === "idle";

  function schedule(delay = CYCLE) {
    clearTimeout(cycleTimer);
    tabs.forEach((t) => t.classList.remove("is-progress"));
    tablist.classList.remove("is-paused");
    if (!canCycle()) return;
    const tab = tabs[current];
    void tab.offsetWidth;
    tab.style.setProperty("--pw-cycle", `${delay}ms`);
    tab.classList.add("is-progress");
    cycleTimer = setTimeout(() => {
      show(current + 1);
      schedule();
    }, delay);
  }

  function pauseCycle() {
    clearTimeout(cycleTimer);
    tablist.classList.add("is-paused");
  }

  function syncCycle() {
    if (canCycle()) schedule();
    else pauseCycle();
  }

  tabs.forEach((t, k) => {
    t.addEventListener("click", () => {
      show(k, k < current ? -1 : 1);
      schedule(HOLD);
    });
    t.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      show(current + step, step);
      schedule(HOLD);
      tabs[current].focus();
    });
  });

  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    syncCycle();
  }, { threshold: 0.3 }).observe(showcase);
  document.addEventListener("visibilitychange", syncCycle);

  /* ── 倾斜跟随 ── */
  function resetTilt() {
    device.classList.remove("is-tracking");
    ["--rx", "--ry", "--gx"].forEach((p) => device.style.removeProperty(p));
  }

  if (finePointer.matches) {
    stage.addEventListener("pointermove", (e) => {
      if (reduce.matches || state !== "idle") return;
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      device.classList.add("is-tracking");
      device.style.setProperty("--ry", `${(x * 14).toFixed(2)}deg`);
      device.style.setProperty("--rx", `${(-y * 7 + 1).toFixed(2)}deg`);
      device.style.setProperty("--gx", `${(30 + x * 70).toFixed(1)}%`);
    });
    stage.addEventListener("pointerleave", resetTilt);
  }

  /* ── iframe 预热 / 加载 ── */
  function frameUrl() {
    return src + (isNarrow() ? "?mobile=1" : "");
  }

  function loadFrame() {
    const url = frameUrl();
    if (frameReady && frame.dataset.url === url) return frameReady;
    frame.dataset.url = url;
    frame.dataset.loaded = "";
    viewer.classList.remove("is-failed");
    frameReady = new Promise((resolve) => {
      /* 弱网 / 网络受限（如微信内置浏览器）时兜底：超时或页面不是原型，则显示重试 */
      const timer = setTimeout(() => {
        if (frame.dataset.url !== url || frame.dataset.loaded) return;
        viewer.classList.add("is-failed");
        resolve();
      }, LOAD_TIMEOUT);
      frame.addEventListener("load", () => {
        clearTimeout(timer);
        if (frame.dataset.url !== url) return resolve();
        frame.dataset.loaded = "1";
        let ok = false;
        try {
          ok = !!frame.contentDocument.querySelector(".phone");
          frame.contentWindow.addEventListener("keydown", (e) => {
            if (e.key === "Escape") close();
          });
        } catch (err) { ok = true; /* 跨域时无法检查，按已加载处理 */ }
        viewer.classList.toggle("is-failed", !ok);
        resolve();
      }, { once: true });
    });
    frame.src = url;
    return frameReady;
  }

  function unloadFrame() {
    frameReady = null;
    frame.dataset.url = "";
    frame.dataset.loaded = "";
    viewer.classList.remove("is-failed");
    frame.removeAttribute("src");
  }

  /* 重试：重新加载原型并重走启动页 */
  function retryFrame() {
    unloadFrame();
    loadFrame();
  }
  retryBtn?.addEventListener("click", retryFrame);

  /* 悬停预载可能已播完启动页，交接时重播，保证每次都是「加载页 → 首页」 */
  function replayBoot() {
    try {
      const doc = frame.contentDocument;
      if (!doc || doc.documentElement.dataset.booting === "1") return;
      doc.querySelector('[data-demo-act="boot"]')?.click();
    } catch (err) { /* ignore */ }
  }

  device.addEventListener("pointerenter", () => { if (state === "idle") loadFrame(); });
  device.addEventListener("focus", () => { if (state === "idle") loadFrame(); });

  /* ── 几何：展台手机 → 原型内手机 ── */
  function startGeom() {
    const r = phone.getBoundingClientRect();
    const cs = getComputedStyle(device);
    return {
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
      w: phone.offsetWidth,
      h: phone.offsetHeight,
      rx: cs.getPropertyValue("--rx").trim() || "0deg",
      ry: cs.getPropertyValue("--ry").trim() || "0deg",
    };
  }

  function targetGeom(g) {
    const b = body.getBoundingClientRect();
    if (frame.dataset.loaded) {
      try {
        const inner = frame.contentDocument.querySelector(".phone");
        const pr = inner && inner.getBoundingClientRect();
        if (pr && pr.width > 40 && pr.height > 80) {
          return {
            cx: b.left + pr.left + pr.width / 2,
            cy: b.top + pr.top + pr.height / 2,
            s: Math.min(pr.width / g.w, pr.height / g.h),
          };
        }
      } catch (err) { /* fall through */ }
    }
    const pad = isNarrow() ? 1 : 0.9;
    return {
      cx: b.left + b.width / 2,
      cy: b.top + b.height / 2,
      s: Math.min((b.width * pad) / g.w, (b.height * pad) / g.h),
    };
  }

  function placeFly(g) {
    Object.assign(fly.style, {
      left: `${g.cx - g.w / 2}px`,
      top: `${g.cy - g.h / 2}px`,
      width: `${g.w}px`,
      height: `${g.h}px`,
    });
  }

  function animateFly(g, t, reverse) {
    const dx = t.cx - g.cx;
    const dy = t.cy - g.cy;
    const p = "perspective(1600px)";
    const frames = [
      { offset: 0, transform: `${p} translate3d(0,0,0) scale(1) rotateX(${g.rx}) rotateY(${g.ry})` },
      { offset: 0.42, transform: `${p} translate3d(${dx * 0.38}px, ${dy * 0.38 - 70}px, 0) scale(${1 + (t.s - 1) * 0.32}) rotateX(-9deg) rotateY(0deg)` },
      { offset: 1, transform: `${p} translate3d(${dx}px, ${dy}px, 0) scale(${t.s}) rotateX(0deg) rotateY(0deg)` },
    ];
    if (reverse) frames.reverse().forEach((f) => { f.offset = 1 - f.offset; });
    return fly.animate(frames, { duration: reverse ? 620 : 780, easing: EASE, fill: "forwards" });
  }

  /* ── 滚动锁 ── */
  function lockScroll(on) {
    const de = document.documentElement;
    if (on) {
      const sw = innerWidth - de.clientWidth;
      de.style.overflow = "hidden";
      if (sw > 0) document.body.style.paddingRight = `${sw}px`;
    } else {
      de.style.overflow = "";
      document.body.style.paddingRight = "";
    }
  }

  /* ── 打开 / 放回 ── */
  async function open() {
    if (state !== "idle") return;
    state = "opening";
    pauseCycle();
    lastFocus = document.activeElement;
    const ready = loadFrame();

    resetTilt();
    const g = startGeom();
    lockScroll(true);
    viewer.classList.remove("is-live");
    viewer.classList.add("is-shown");
    viewer.setAttribute("aria-hidden", "false");
    viewer.inert = false;
    void viewer.offsetWidth;
    viewer.classList.add("is-open");

    device.classList.add("is-lifted");

    if (reduce.matches) {
      await ready;
    } else {
      fly.replaceChildren(phone.cloneNode(true));
      fly.getAnimations().forEach((a) => a.cancel());
      placeFly(g);
      fly.classList.add("is-loading");
      const anim = animateFly(g, targetGeom(g), false);
      await Promise.all([anim.finished.catch(() => {}), ready]);
    }
    if (state !== "opening") return;
    replayBoot();

    await wait(reduce.matches ? 0 : 120);
    if (state !== "opening") return;
    fly.classList.remove("is-loading");
    viewer.classList.add("is-live");
    state = "open";
    closeBtn.focus({ preventScroll: true });
  }

  async function close() {
    if (state !== "open" && state !== "opening") return;
    state = "closing";
    hideQr();
    viewer.classList.remove("is-live");

    if (!reduce.matches) {
      const g = startGeom();
      const t = targetGeom(g);
      fly.getAnimations().forEach((a) => a.cancel());
      fly.style.transform = "";
      placeFly(g);
      const anim = animateFly(g, t, true);
      anim.pause();
      anim.currentTime = 0;
      await wait(200);
      viewer.classList.remove("is-open");
      anim.play();
      await anim.finished.catch(() => {});
    } else {
      viewer.classList.remove("is-open");
      await wait(260);
    }

    device.classList.remove("is-lifted");
    viewer.classList.remove("is-shown");
    viewer.setAttribute("aria-hidden", "true");
    viewer.inert = true;
    fly.getAnimations().forEach((a) => a.cancel());
    fly.replaceChildren();
    fly.style.transform = "";
    unloadFrame();
    lockScroll(false);
    state = "idle";
    syncCycle();
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }

  showcase.querySelectorAll("[data-pw-open]").forEach((el) => el.addEventListener("click", open));
  closeBtn.addEventListener("click", close);

  /* ── 扫码 ── */
  function loadQrLib() {
    if (typeof QRCode === "function") return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "js/qrcode.min.js";
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function hideQr() {
    qrPop.hidden = true;
    qrBtn.setAttribute("aria-expanded", "false");
  }

  qrBtn.addEventListener("click", async () => {
    if (!qrPop.hidden) { hideQr(); return; }
    qrPop.hidden = false;
    qrBtn.setAttribute("aria-expanded", "true");
    if (qrBox.childElementCount) return;
    if (location.protocol === "file:") {
      qrBox.textContent = "部署后可扫码";
      return;
    }
    const url = new URL(`${src}?mobile=1`, location.href).href;
    try {
      await loadQrLib();
      // eslint-disable-next-line no-new
      new QRCode(qrBox, {
        text: url,
        width: 128,
        height: 128,
        colorDark: "#0a0a0a",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M,
      });
    } catch (err) {
      qrBox.textContent = url;
    }
  });

  /* ── 键盘：Esc 放回、Tab 圈在查看器内 ── */
  document.addEventListener("keydown", (e) => {
    if (state === "idle" || state === "closing") return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (!qrPop.hidden) hideQr();
      else close();
      return;
    }
    if (e.key !== "Tab") return;
    const items = [...viewer.querySelectorAll(".pw-viewer-bar button, .pw-viewer-bar a[href], iframe")]
      .filter((el) => el.getClientRects().length);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
})();
