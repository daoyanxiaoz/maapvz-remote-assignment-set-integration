// 与 MaaPVZ 手册同一套交互。链接、片段、下载和历史记录都交给浏览器。
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canMove = () => !reduced.matches && !!Element.prototype.animate;
  const key = "maapvz.jobs.motion";
  const ease = "cubic-bezier(.22,.75,.22,1)";
  const running = new Set();
  const bar = document.querySelector(".topbar");
  let layer, viewport, outgoing, incoming, frame, holdTimer;
  const links = document.querySelectorAll(".guide-nav a");

  for (const link of document.querySelectorAll(".nav-link")) {
    const label = document.createElement("span");
    label.className = "link-label";
    label.textContent = link.textContent.trim();
    link.replaceChildren(label);
  }

  function currentSection() {
    const topic = [...document.querySelectorAll(".topics a")].find(a => a.hash === location.hash);
    const direct = [...links].some(a => a.hash === location.hash);
    const hash = topic && !direct ? "#" + topic.closest("section").id : location.hash;
    for (const link of links) {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  currentSection();
  window.addEventListener("hashchange", currentSection);

  function animate(el, frames, duration, delay = 0, easing = ease) {
    const anim = el.animate(frames, { duration, delay, easing, fill: "backwards" });
    running.add(anim);
    anim.onfinish = anim.oncancel = () => running.delete(anim);
    return anim;
  }
  function clear() {
    cancelAnimationFrame(frame);
    clearTimeout(holdTimer);
    incoming = null;
    for (const anim of running) anim.cancel();
    running.clear();
    layer?.remove();
    layer = null;
  }

  // 只量文字所在的独立标签，排除图标、说明和控制按钮。保留亚像素坐标。
  function measure(label) {
    if (!label || !label.textContent.trim()) return;
    const range = document.createRange();
    range.selectNodeContents(label);
    const lines = range.getClientRects();
    if (!lines.length || !lines[0].width) return;
    const rect = label.getBoundingClientRect();
    const type = getComputedStyle(label);
    const mark = getComputedStyle(label, "::before");
    return {
      text: label.textContent.trim(), x: rect.left, y: rect.top + rect.height / 2,
      width: rect.width, height: rect.height, wraps: lines.length > 1,
      size: parseFloat(type.fontSize), weight: type.fontWeight, family: type.fontFamily,
      spacing: type.letterSpacing, color: type.color, nav: !!label.closest(".topbar"),
      mark: { opacity: mark.opacity, transform: mark.transform, color: mark.backgroundColor,
        inset: [mark.top, mark.right, mark.bottom, mark.left].join(" ") }
    };
  }

  function destination(hash) {
    if (!hash) return document.querySelector("[data-job-title], [data-nav-title]");
    let section;
    try { section = document.getElementById(decodeURIComponent(hash.slice(1))); }
    catch { return; }
    return section?.querySelector("h2 > span");
  }

  function makeLayer() {
    viewport = { width: innerWidth, height: innerHeight, x: scrollX, y: scrollY };
    layer = document.createElement("div");
    layer.className = "reading-motion";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
  }
  function makeWord(from) {
    const word = document.createElement("span");
    word.textContent = from.text;
    Object.assign(word.style, {
      fontFamily: from.family, fontWeight: from.weight, fontSize: from.size + "px",
      letterSpacing: from.spacing, lineHeight: from.height + "px", color: from.color,
      width: from.width + "px"
    });
    word.style.setProperty("--mark-inset", from.mark.inset);
    word.style.setProperty("--mark-color", from.mark.color);
    word.style.setProperty("--mark-transform", from.mark.transform);
    word.style.setProperty("--mark-opacity", from.mark.opacity);
    return word;
  }

  // 详情页要异步读取版本文件。短暂保留原标签，避免快请求也闪一下加载文字。
  function hold(source) {
    if (layer || source.wraps || source.y <= bar.getBoundingClientRect().bottom || source.y >= innerHeight) return;
    makeLayer();
    const word = makeWord(source);
    word.className = "held-word";
    word.style.left = source.x + "px";
    word.style.top = source.y - source.height / 2 + "px";
    layer.append(word);
    // 慢请求让位给正常的加载提示，不在读者开始操作后补播。
    holdTimer = setTimeout(clear, 500);
  }

  // 飞字和笔迹在同一条二次曲线上等距采点，使用同一时间函数。
  function trace(from, to, duration) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    const bend = Math.min(100, distance * .24);
    const turn = dx < 0 ? -1 : 1;
    const cx = from.nav ? from.x : (from.x + to.x) / 2 + turn * bend * dy / distance;
    const cy = from.nav ? to.y : Math.max(20, (from.y + to.y) / 2 - bend * Math.abs(dx) / distance);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", "M" + from.x + " " + from.y + " Q" + cx + " " + cy + " " + to.x + " " + to.y);
    path.setAttribute("pathLength", "1");
    svg.append(path);

    const word = makeWord(from);
    word.className = "moving-word";
    word.style.setProperty("--release", (duration - 94) + "ms");
    layer.append(svg, word);
    const length = path.getTotalLength();
    const frames = [], ink = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const point = path.getPointAtLength(length * t);
      const wave = Math.sin(t * Math.PI);
      const progress = from.nav ? t * t * (3 - 2 * t) : t;
      // 标题和入口可能有不同的字距，分别匹配宽度与字号。
      const sx = 1 + (to.width / from.width - 1) * progress + .04 * wave;
      const sy = 1 + (to.size / from.size - 1) * progress + .04 * wave;
      const y = point.y - from.height / 2;
      frames.push({ transform: "translate(" + point.x + "px," + y + "px) scale(" + sx + "," + sy + ")" });
      const tail = Math.min(.27, 130 / length) * wave;
      ink.push({ strokeDasharray: tail + " 2", strokeDashoffset: tail - t, opacity: .65 * wave });
    }
    const arc = "cubic-bezier(.45,.03,.16,1)";
    animate(word, frames, duration, 0, arc);
    animate(path, ink, duration, 0, arc);
    animate(word, [{color: from.color, fontWeight: from.weight}, {color: to.color, fontWeight: to.weight}], duration);
    // 保持字形清晰直到交接帧。仅让底片淡出，不让两层文字交叉淡化。
    animate(word, [{opacity: 1}, {opacity: 1}], duration);
  }

  function visible(el) {
    const rect = el.getBoundingClientRect();
    return rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
  }

  // 标题的落点始终不动。只编排首屏，长作业下方的章节保持原样。
  function revealJob(duration) {
    const intro = document.querySelectorAll(".job-hero [data-reveal], #j-ov-card .job-section-head, #j-ov-detail > :not(.plant-grid,.table-details)");
    const plants = document.querySelectorAll("#j-ov-detail .plant-cell");
    const rise = [{opacity:0, transform:"translateY(16px)"}, {opacity:1, transform:"none"}];
    const draw = [{clipPath:"inset(0 100% 0 0)"}, {clipPath:"inset(0)"}];
    const start = duration * .4;
    [...intro].filter(visible).forEach((el, i) => {
      animate(el, rise, 320, start + 28 * i);
    });
    for (const line of document.querySelectorAll("#hero-meter, #j-ov-card h2 i")) {
      if (visible(line)) animate(line, draw, 380, start + (line.id ? 120 : 175));
    }
    [...plants].filter(visible).forEach((el, i) => {
      animate(el, rise, 280, start + 160 + 13 * Math.min(i, 14));
    });
    const below = document.querySelectorAll("#j-ov-detail .table-details, #j-ov-card ~ section");
    [...below].filter(visible).forEach((el, i) => {
      animate(el, [{opacity:0}, {opacity:1}], 250, start + 300 + 20 * i);
    });
  }

  function land(source, label, origin) {
    if (!canMove() || !label || !visible(label)) return;
    const to = measure(label);
    if (!to || source.text !== to.text || to.y <= bar.getBoundingClientRect().bottom) return;
    const distance = Math.hypot(to.x - source.x, to.y - source.y);
    const travel = distance > 24 && !source.wraps && !to.wraps &&
      (source.nav || source.y > bar.getBoundingClientRect().bottom) && source.y < innerHeight;
    const duration = Math.min(460, Math.round(300 + distance * .19));
    const delay = travel ? duration - 76 : 0;
    makeLayer();

    if (travel) {
      // 二级目录可能仍在视口中。先让出这份文字，飞出后再恢复入口。
      if (source.nav) origin = bar?.querySelector(".active .link-label");
      if (origin && visible(origin)) animate(origin, [{opacity: 0}, {opacity: 1}], 140, duration * .42);
      trace(source, to, duration);
      animate(label, [{opacity: 0}, {opacity: 0}], duration);
    }

    const rule = document.createElement("i");
    rule.className = "reading-rule";
    Object.assign(rule.style, {
      left: to.x + "px", width: to.width + "px", top: to.y + to.height / 2 + 2 + "px"
    });
    layer.append(rule);
    const line = animate(rule, [
      {clipPath: "inset(0 100% 0 0)", opacity: 0},
      {clipPath: "inset(0)", opacity: 1, offset: .45},
      {clipPath: "inset(0)", opacity: 1, offset: .66},
      {clipPath: "inset(0 0 0 100%)", opacity: 0}
    ], 400, delay, "cubic-bezier(.42,0,.33,1)");
    const current = layer;
    line.addEventListener("finish", () => {
      current.remove();
      if (layer === current) layer = null;
    }, {once:true});

    if (label.hasAttribute("data-job-title")) {
      revealJob(travel ? duration : 0);
      return;
    }
    const section = label.closest("section[id]");
    const blocks = section && !label.closest("h1")
      ? section.querySelectorAll(":scope > :not(h2,.job-section-head)")
      : document.querySelectorAll("[data-reveal], .job-section-head");
    [...blocks].filter(el => !el.contains(label) && visible(el)).forEach((el, i) => {
      const start = travel ? duration * .45 : 0;
      animate(el, [{opacity:travel ? 0 : .6}, {opacity:1}], 240, start + Math.min(i, 4) * 18);
    });
  }

  // 跨页只传递本标签页、目标网址完全一致的一次点击。后退、前进、刷新均不重放。
  function save(link, source) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ url:link.href, time:Date.now(), source }));
      return true;
    } catch { return false; }
  }
  function read() {
    try {
      const value = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      const entry = JSON.parse(value);
      if (entry?.source?.mark && entry.url === location.href && Date.now() - entry.time < 4500 &&
          performance.getEntriesByType("navigation")[0]?.type === "navigate") return entry;
    } catch { /* 无存储权限时保留原生导航。 */ }
  }
  function arrive() {
    if (!incoming || !canMove()) return;
    const label = destination(location.hash);
    // 详情标题需要等待异步的清单和版本内容。
    if (!label?.textContent.trim() || !label.getClientRects().length) {
      if (label?.hasAttribute("data-job-title") && document.querySelector("#state-loading:not([hidden])")) hold(incoming.source);
      return;
    }
    const {source, time} = incoming;
    clear();
    if (Date.now() - time > 4500) return;
    if (location.hash) label.closest("section")?.scrollIntoView({behavior:"instant"});
    land(source, label);
  }
  incoming = read();
  if (incoming && !location.hash && document.querySelector("[data-job-title]")) {
    document.documentElement.classList.add("opening-job");
  }
  window.addEventListener("pagereveal", arrive);
  window.addEventListener("pageshow", event => {
    if (event.persisted) document.documentElement.classList.remove("opening-job");
    outgoing?.label.classList.remove("picking");
    outgoing = null;
    if (!event.persisted) arrive();
  });
  window.addEventListener("pageswap", event => {
    if (!outgoing || !event.viewTransition || event.activation?.entry?.url !== outgoing.link.href) return;
    const {link, label} = outgoing;
    const source = measure(label);
    if (source && save(link, source)) label.classList.add("picking");
  });
  window.addEventListener("pagehide", clear);

  window.addEventListener("click", event => {
    if (!canMove() || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href]:not([download])");
    if (!link || link.target || link.origin !== location.origin || !/^https?:$/.test(link.protocol)) return;
    const label = link.matches(".enter-job") ? link.closest(".card").querySelector(".name .link-label")
      : link.querySelector(".link-label");
    if (!label) return;
    clear();
    const source = measure(label);
    if (!source) return;
    if (link.hash && link.pathname === location.pathname && link.search === location.search) {
      // 让原生锚点先处理 URL、焦点和滚动，再在同一绘制帧内接手。
      frame = requestAnimationFrame(() => {
        if (location.hash === link.hash) land(source, destination(link.hash), label);
      });
    } else if (save(link, source)) {
      outgoing = {link, label};
    }
  });

  for (const action of ["wheel","touchmove","pointerdown","keydown"]) {
    window.addEventListener(action, clear, { passive:true, capture:true });
  }
  window.addEventListener("resize", () => {
    if (layer && (innerWidth !== viewport.width || innerHeight !== viewport.height)) clear();
  });
  window.addEventListener("scroll", () => {
    if (layer && (scrollX !== viewport.x || scrollY !== viewport.y)) clear();
  }, {passive:true});
  reduced.addEventListener?.("change", clear);
  function refresh(grid) {
    if (!canMove()) return;
    clear();
    // 只刷新第一屏可见的卡片，连续输入不会积累动画。
    for (const card of grid.children) {
      const rect = card.getBoundingClientRect();
      if (rect.top >= innerHeight) break;
      if (rect.bottom > 0) animate(card, [{opacity: .6}, {opacity: 1}], 180);
    }
  }
  window.SiteMotion = { arrive, refresh, clear };
})();
