/**
 * 个人作品 — 多样机展台（轮播 / 倾斜跟随）+ 共用「拿起」查看器
 */
(() => {
  const viewer = document.getElementById("pwViewer");
  const showcases = [...document.querySelectorAll(".pw-showcase")];
  if (!viewer || !showcases.length) return;

  const frame = viewer.querySelector("iframe");
  const body = viewer.querySelector(".pw-viewer-body");
  const fly = viewer.querySelector(".pw-fly");
  const closeBtn = viewer.querySelector("[data-pw-close]");
  const qrBtn = viewer.querySelector("[data-pw-qr]");
  const qrPop = viewer.querySelector(".pw-qr-pop");
  const qrBox = viewer.querySelector(".pw-qr-box");
  const retryBtn = viewer.querySelector("[data-pw-retry]");
  const titleNo = viewer.querySelector(".pw-viewer-title .pw-no");
  const titleMain = viewer.querySelector(".pw-viewer-title b");
  const newtabLinks = [...viewer.querySelectorAll("[data-track='personal_newtab'], .pw-fail-actions a")];
  const LOAD_TIMEOUT = 20000;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const isNarrow = () => innerWidth < 760;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

  let active = null;
  let state = "idle";
  let lastFocus = null;
  let frameReady = null;

  function pauseAllCycles() {
    showcases.forEach((sc) => sc._pw?.pauseCycle?.());
  }

  function resumeActiveCycle() {
    showcases.forEach((sc) => sc._pw?.syncCycle?.());
  }

  function bindViewerChrome(sc) {
    const no = sc.dataset.pwNo || "No.01";
    const name = sc.dataset.pwName || "交互原型";
    const label = sc.dataset.pwLabel || name;
    const src = sc.dataset.pwSrc || "";
    viewer.setAttribute("aria-label", label);
    viewer.classList.toggle("is-wealth", sc.classList.contains("pw-showcase--wealth"));
    if (titleNo) titleNo.textContent = no;
    if (titleMain) titleMain.textContent = name;
    frame.title = label;
    newtabLinks.forEach((a) => { a.href = src; });
  }

  function frameUrl(src) {
    return src + (isNarrow() ? "?mobile=1" : "");
  }

  function loadFrame(src) {
    const url = frameUrl(src);
    if (frameReady && frame.dataset.url === url) return frameReady;
    frame.dataset.url = url;
    frame.dataset.loaded = "";
    viewer.classList.remove("is-failed");
    frameReady = new Promise((resolve) => {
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
        } catch (err) { ok = true; }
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

  function retryFrame() {
    if (!active) return;
    unloadFrame();
    loadFrame(active.dataset.pwSrc);
  }
  retryBtn?.addEventListener("click", retryFrame);

  function replayBoot() {
    try {
      const doc = frame.contentDocument;
      if (!doc || doc.documentElement.dataset.booting === "1") return;
      doc.querySelector('[data-demo-act="boot"]')?.click()
        || doc.querySelector('[data-route="__boot"]')?.click();
    } catch (err) { /* ignore */ }
  }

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

  function startGeom(phone, device) {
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
    qrBox.replaceChildren();
    if (location.protocol === "file:") {
      qrBox.textContent = "部署后可扫码";
      return;
    }
    const src = active?.dataset.pwSrc || showcases[0].dataset.pwSrc;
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

  async function open(sc) {
    if (state !== "idle") return;
    active = sc;
    const device = sc.querySelector(".pw-device");
    const phone = device.querySelector(".pw-phone");
    const src = sc.dataset.pwSrc;
    bindViewerChrome(sc);
    state = "opening";
    pauseAllCycles();
    lastFocus = document.activeElement;
    const ready = loadFrame(src);

    device.classList.remove("is-tracking");
    ["--rx", "--ry", "--gx"].forEach((p) => device.style.removeProperty(p));
    const g = startGeom(phone, device);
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
    if (!active) return;
    const device = active.querySelector(".pw-device");
    const phone = device.querySelector(".pw-phone");
    state = "closing";
    hideQr();
    viewer.classList.remove("is-live");

    if (!reduce.matches) {
      const g = startGeom(phone, device);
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
    viewer.classList.remove("is-shown", "is-wealth");
    viewer.setAttribute("aria-hidden", "true");
    viewer.inert = true;
    fly.getAnimations().forEach((a) => a.cancel());
    fly.replaceChildren();
    fly.style.transform = "";
    unloadFrame();
    lockScroll(false);
    state = "idle";
    active = null;
    resumeActiveCycle();
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }

  closeBtn.addEventListener("click", close);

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

  function mountShowcase(showcase) {
    const stage = showcase.querySelector(".pw-stage");
    const device = showcase.querySelector(".pw-device");
    const phone = device.querySelector(".pw-phone");
    const shots = [...showcase.querySelectorAll(".pw-shot")];
    const tabs = [...showcase.querySelectorAll(".pw-screen-tab")];
    const screen = device.querySelector(".pw-screen");
    const tablist = showcase.querySelector(".pw-screens");
    const src = showcase.dataset.pwSrc;

    let current = 0;
    let inView = false;
    let cycleTimer = 0;
    const CYCLE = 3400;
    const HOLD = 9000;

    function show(i, dir = 1) {
      if (!shots.length) return;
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

    const canCycle = () => !reduce.matches && inView && !document.hidden && state === "idle";

    function schedule(delay = CYCLE) {
      clearTimeout(cycleTimer);
      tabs.forEach((t) => t.classList.remove("is-progress"));
      tablist?.classList.remove("is-paused");
      if (!canCycle() || !tabs.length) return;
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
      tablist?.classList.add("is-paused");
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
      stage.addEventListener("pointerleave", () => {
        device.classList.remove("is-tracking");
        ["--rx", "--ry", "--gx"].forEach((p) => device.style.removeProperty(p));
      });
    }

    device.addEventListener("pointerenter", () => { if (state === "idle") loadFrame(src); });
    device.addEventListener("focus", () => { if (state === "idle") loadFrame(src); });
    showcase.querySelectorAll("[data-pw-open]").forEach((el) => {
      el.addEventListener("click", () => open(showcase));
    });

    showcase._pw = { pauseCycle, syncCycle, phone };
  }

  showcases.forEach(mountShowcase);
})();
