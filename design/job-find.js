// 直接使用当前版本的配置和关卡，不再请求作业文件。
(() => {
  "use strict";
  const trigger = document.getElementById("job-find");
  const root = document.getElementById("job-root");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>';
  const clean = value => value.normalize("NFKC").toLowerCase().replace(/\s/g, "");

  function init() {
    if (!trigger || !trigger.hidden || !root || root.hidden || !window.HTMLDialogElement?.prototype.showModal) return;
    const plants = [...root.querySelectorAll("#j-ov-detail .plant-cell")];
    const tables = [...root.querySelectorAll('#j-tables [id^="j-table-"]')];
    const levels = [...root.querySelectorAll("#j-cov-board .lz-cell")];
    const dialog = document.createElement("dialog");
    dialog.className = "job-finder";
    dialog.id = "job-finder";
    dialog.setAttribute("aria-label", "在当前作业中查找");
    dialog.innerHTML = '<div class="finder-row">' + icon +
      '<input type="search" autofocus autocomplete="off" aria-label="查找植物、关卡或策略表" placeholder="输入植物名、关卡号或表号">' +
      '<button type="button">关闭</button></div>' +
      '<div class="finder-results"></div><div class="finder-meta"><span role="status"></span><span>↑ ↓ 选择　Enter 打开　Esc 关闭</span></div>';
    document.body.append(dialog);
    const input = dialog.querySelector("input");
    const results = dialog.querySelector(".finder-results");
    const status = dialog.querySelector('[role="status"]');
    let animation;

    function stopMotion() {
      animation?.cancel();
      animation = null;
      dialog.classList.remove("is-closing");
    }

    function dismiss() {
      stopMotion();
      dialog.close();
    }

    function move(closing) {
      if (reduce.matches || !dialog.animate) {
        if (closing) dismiss();
        return;
      }
      dialog.classList.toggle("is-closing", closing);
      // 快速按 Esc 或再次按 Ctrl K，让面板从当前帧折返。
      if (animation) {
        animation.playbackRate = closing ? -1.8 : 1;
        return;
      }
      const from = trigger.getBoundingClientRect();
      const to = dialog.getBoundingClientRect();
      const dx = from.left - to.left, dy = from.top - to.top;
      const row = input.parentElement.offsetHeight;
      const scale = from.height / row;
      const clip = (right, bottom) => `inset(0 ${right}px ${bottom}px 0 round 16px)`;
      // 先把查找框移入，再展开下方的结果，避免非等比缩放文字。
      const duration = 350;
      animation = dialog.animate([
        { transform: `translate(${dx}px,${dy}px) scale(${scale})`, opacity: .45,
          clipPath: clip(Math.max(0, to.width - from.width / scale), to.height - row) },
        { transform: `translate(${dx * .07}px,${dy * .07}px) scale(.97)`, opacity: 1,
          clipPath: clip(0, (to.height - row) * .78), offset: .6 },
        { transform: "none", opacity: 1, clipPath: clip(0, 0) }
      ], {
        duration, easing: "cubic-bezier(.24,.68,.26,1)"
      });
      if (closing) {
        animation.currentTime = duration;
        animation.playbackRate = -1.8;
      }
      animation.onfinish = () => animation?.playbackRate < 0 ? dismiss() : stopMotion();
    }

    function finishMotion() {
      if (animation?.playbackRate < 0) dismiss();
      else if (animation) stopMotion();
    }
    reduce.addEventListener("change", finishMotion);
    window.addEventListener("resize", finishMotion);

    function render() {
      const query = clean(input.value);
      const level = query.match(/^(?:第|关卡?)?(\d+)关?$/);
      const table = query.match(/^(?:策略)?表(\d+)$/);
      const fragment = document.createDocumentFragment();
      let count = 0;

      function group(title, matches, label) {
        if (!matches.length) return;
        const heading = document.createElement("h2");
        heading.textContent = title;
        fragment.append(heading);
        for (const target of matches) {
          const plant = target.classList.contains("plant-cell");
          const entry = document.createElement(plant ? "button" : "a");
          if (plant) {
            entry.type = "button";
            const img = target.querySelector(".plant-art")?.cloneNode();
            if (img) { img.alt = ""; entry.append(img); }
          } else entry.href = "#" + target.id;
          entry.append(label(target));
          entry.addEventListener("click", event => {
            // 关卡和表号用原生片段链接，保留历史记录、分享和新标签页。
            if (!plant && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
            dismiss();
            if (target.hidden) document.querySelector("#j-layer-list .on")?.click();
            if (plant) {
              target.scrollIntoView({block:"center"});
              target.click();
            } else {
              if (target.dataset.level) target.click();
              target.focus({preventScroll:true});
            }
          });
          fragment.append(entry);
          count++;
        }
      }

      const picks = query ? [levels[level ? Number(level[1]) - 1 : -1]].filter(Boolean)
        : [...new Set([levels[0], levels[4], levels.at(-1)])].filter(Boolean);
      group("关卡", picks, el => "第 " + el.dataset.level + " 关" + (el.classList.contains("lz-boss") ? " · Boss" : ""));
      const plantName = el => el.querySelector(".plant-name").textContent;
      group("植物配置", plants.filter(el => clean(plantName(el)).includes(query)), plantName);
      group("策略表", tables.filter((el, i) => {
        if (table) return i + 1 === +table[1];
        return ("策略表" + (i + 1)).includes(query) || clean(el.querySelector(".table-sub")?.textContent || "").includes(query);
      }), el => el.querySelector(".strategy-id").textContent);
      if (!count) fragment.append("本作业中没有匹配项。试试植物名、关卡号或「表 1」。");
      status.textContent = query ? "找到 " + count + " 项" : "当前作业 · 可输入关卡号";
      results.replaceChildren(fragment);
      results.scrollTop = 0;
    }

    trigger.innerHTML = icon + '<span>查找植物、关卡或表号</span><kbd>Ctrl K</kbd>';
    trigger.setAttribute("aria-controls", dialog.id);
    trigger.setAttribute("aria-keyshortcuts", "Control+K Meta+K");
    trigger.addEventListener("click", () => {
      input.value = "";
      render();
      dialog.showModal();
      move(false);
    });
    input.addEventListener("input", () => {
      stopMotion();
      render();
    });
    dialog.querySelector("button").addEventListener("click", () => move(true));
    dialog.addEventListener("click", e => { if (e.target === dialog) move(true); });
    dialog.addEventListener("cancel", e => { e.preventDefault(); move(true); });
    dialog.addEventListener("keydown", e => {
      if (e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        move(true);
        return;
      }
      if (e.key !== "Enter" && !e.key.startsWith("Arrow")) return;
      const entries = [...results.querySelectorAll("a, button")];
      if (!entries.length) return;
      if (e.key === "Enter" && e.target === input) {
        e.preventDefault();
        entries[0].click();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const next = entries.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1);
        (entries[next] || input).focus();
      }
    });
    window.addEventListener("keydown", e => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "k" || e.isComposing) return;
      if (!dialog.open && document.querySelector("dialog[open]")) return;
      e.preventDefault();
      if (dialog.open) {
        if (animation?.playbackRate < 0) move(false);
        input.select();
      } else trigger.click();
    });
    trigger.hidden = false;
  }

  if (root.hidden) document.addEventListener("jobready", init, {once:true});
  else init();
})();
