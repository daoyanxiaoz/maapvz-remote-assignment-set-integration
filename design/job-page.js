// 作业集的章节导航和植物配置。片段定位、历史记录和对话框焦点由浏览器负责。
(() => {
  "use strict";
  const compact = matchMedia("(max-width: 920px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const index = document.querySelector(".job-index");
  const toggle = index.querySelector(".index-toggle");
  const search = document.getElementById("job-find");
  const narrow = matchMedia("(max-width: 560px)");
  function placeSearch() {
    if (narrow.matches) index.append(search);
    else document.querySelector(".nav-tools").prepend(search);
  }
  placeSearch();
  narrow.addEventListener("change", placeSearch);
  const current = index.querySelector("#index-current");
  const entries = [...index.querySelectorAll("#job-contents a")].map(link => ({
    link, section: document.getElementById(link.hash.slice(1))
  }));
  let active, frame;
  function updateIndex() {
    frame = 0;
    const available = entries.filter(({section}) => !section.hidden);
    if (!available.length) return;
    const atBottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const limit = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 30;
    let next = available.filter(({section}) => section.getBoundingClientRect().top <= limit).pop() || available[0];
    if (atBottom) {
      // 筛选后策略表与版本历史可能只占一屏。此时优先标出刚跳到的可见标题。
      const target = document.getElementById(location.hash.slice(1));
      const position = target?.getBoundingClientRect();
      const inView = position && position.top >= limit - 50 && position.top < innerHeight;
      next = (inView && available.find(({section}) => section.contains(target))) || available.at(-1);
    }
    if (active === next) return;
    active = next;
    for (const {link} of entries) {
      if (link === next.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    current.textContent = next.link.textContent;
  }
  function refresh() {
    if (!frame) frame = requestAnimationFrame(updateIndex);
  }
  function ready() {
    for (const {section, link} of entries) link.hidden = section.hidden;
    toggle.hidden = false;
    updateIndex();
    window.addEventListener("scroll", refresh, {passive:true});
    window.addEventListener("hashchange", refresh);
    window.addEventListener("resize", refresh);
    window.addEventListener("pageshow", refresh);
    if (window.ResizeObserver) new ResizeObserver(refresh).observe(document.querySelector(".job-page"));
  }
  if (document.querySelector("#job-root").hidden) document.addEventListener("jobready", ready, {once:true});
  else ready();

  const expanded = () => toggle.getAttribute("aria-expanded") === "true";
  function collapse() { toggle.setAttribute("aria-expanded", "false"); }
  toggle.addEventListener("click", () => toggle.setAttribute("aria-expanded", String(!expanded())));
  compact.addEventListener("change", collapse);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !expanded()) return;
    collapse();
    toggle.focus({preventScroll:true});
  });
  function outside(event) {
    if (expanded() && !index.contains(event.target)) collapse();
  }
  document.addEventListener("pointerdown", outside);
  document.addEventListener("focusin", outside);
  search.addEventListener("click", collapse);
  // 等导航脚本量完入口文字后再收起目录。修饰键或新标签页不改变本页状态。
  window.addEventListener("click", event => {
    if (expanded() && !event.defaultPrevented && !event.ctrlKey && !event.metaKey &&
        !event.altKey && !event.shiftKey && event.target.closest("#job-contents a")) collapse();
  });

  const dialog = document.getElementById("pcfg-mask");
  let figure, motion, closing = false;
  function finish() {
    motion?.cancel();
    motion = null;
    if (closing) dialog.close();
    closing = false;
    dialog.classList.remove("is-closing");
  }
  function play(reverse) {
    closing = reverse;
    if (reduced.matches || !dialog.animate) return finish();
    // 快速按 Esc 时从正在展示的那一帧折回，不先跳到完整尺寸。
    if (reverse && motion) {
      motion.playbackRate = -1.65;
      return;
    }
    const from = figure.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    if (!from.width || !to.width || from.bottom < 0 || from.top > innerHeight) return finish();
    const x = from.left + (from.width - to.width) / 2;
    const y = from.top + (from.height - to.height) / 2;
    // 保持等比缩放，把长面板裁成与入口卡面相同的方形。
    const scale = Math.max(from.width / to.width, from.height / to.height);
    const insetY = Math.max(0, (to.height - from.height / scale) / 2);
    const insetX = Math.max(0, (to.width - from.width / scale) / 2);
    const thumb = {
      transform: "translate(" + x + "px," + y + "px) scale(" + scale + ")",
      clipPath: "inset(" + insetY + "px " + insetX + "px round 18px)", opacity: .18
    };
    const full = { transform:"none", clipPath:"inset(0px 0px round 14px)", opacity:1 };
    motion = dialog.animate(reverse ? [full, thumb] : [thumb, full], {
      duration: reverse ? 205 : 365,
      easing: reverse ? "cubic-bezier(.45,0,.7,.4)" : "cubic-bezier(.2,.78,.15,1)",
      fill:"both"
    });
    motion.onfinish = finish;
  }
  function openConfig(trigger) {
    figure = trigger.querySelector(".plant-fig");
    dialog.showModal();
    dialog.querySelector(".pcfg-panel").scrollTop = 0;
    play(false);
  }
  function closeConfig() {
    if (!dialog.open || closing) return;
    dialog.classList.add("is-closing");
    play(true);
  }
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeConfig();
  });
  // 切换窗口大小时让布局立即接管。
  window.addEventListener("resize", () => { if (motion) finish(); });
  reduced.addEventListener("change", finish);
  window.JobPage = { openConfig, closeConfig };
})();
