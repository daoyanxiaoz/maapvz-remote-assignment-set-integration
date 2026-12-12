// 页面跳转和数据加载各自反馈，不接管链接或延长等待时间。
(function () {
  "use strict";
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function canMove() {
    if (reduced.matches || root.classList.contains("motion-off")) return false;
    // 没有场景的页面也沿用用户的暂停选择。
    try { return localStorage.getItem("maapvz-pause") !== "1"; }
    catch (_) { return true; }
  }

  let pending, timeout;
  function clearLink() {
    clearTimeout(timeout);
    if (pending) pending.classList.remove("nav-pending");
    pending = null;
    delete root.dataset.navLoading;
  }
  window.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href]:not([download])");
    if (!link || (link.target && link.target.toLowerCase() !== "_self")) return;
    if (!link.getAttribute("href").trim() || link.origin !== location.origin ||
        !/^https?:$/.test(link.protocol) || !/(?:\/|\.html?)$/i.test(link.pathname)) return;
    if (link.href.includes("#") && link.pathname === location.pathname && link.search === location.search) return;

    clearLink();
    pending = link;
    pending.classList.add("nav-pending");
    root.dataset.navLoading = canMove() ? "moving" : "still";
    timeout = setTimeout(clearLink, 8000); // 导航被取消时也能恢复
  });
  window.addEventListener("keydown", event => { if (event.key === "Escape") clearLink(); });
  window.addEventListener("pagehide", clearLink);
  window.addEventListener("pageshow", event => { if (event.persisted) clearLink(); });

  const state = document.getElementById("state-loading");
  if (!state || state.hidden) return;
  state.setAttribute("role", "status");
  const stage = document.createElement("div");
  stage.className = "load-stage";
  stage.setAttribute("aria-hidden", "true");
  const mouse = window.PixelMouse;
  const runner = mouse && mouse.create("run");
  if (runner) stage.appendChild(runner);
  const cells = document.createElement("div");
  cells.className = "load-cells";
  stage.appendChild(cells);
  state.prepend(stage);

  let inView = !window.IntersectionObserver;
  let timer, seconds = 0;
  function sync() {
    const active = !state.hidden && !document.hidden && inView && canMove();
    stage.classList.toggle("running", active);
    if (!active) {
      clearInterval(timer);
      timer = null;
    } else if (runner && !timer) {
      timer = setInterval(() => {
        seconds += 0.1;
        mouse.paint(runner, "run", seconds);
      }, 100);
    }
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(state);
  }
  const observer = new MutationObserver(sync);
  observer.observe(state, { attributeFilter: ["hidden"] });
  observer.observe(root, { attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("storage", event => { if (event.key === "maapvz-pause") sync(); });
  if (reduced.addEventListener) reduced.addEventListener("change", sync);
  else reduced.addListener(sync);
  sync();
})();
