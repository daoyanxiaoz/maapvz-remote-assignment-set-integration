// 按作业集的目录 ID 收藏，查看旧版本时仍对应同一套作业。
(function () {
  "use strict";

  const key = "maapvz-favorites";
  const controls = new Map();

  function read() {
    try {
      const ids = JSON.parse(localStorage.getItem(key));
      return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === "string") : []);
    } catch (_) {
      return new Set();
    }
  }
  let saved = read();

  function update(button, id) {
    const active = saved.has(id);
    button.setAttribute("aria-pressed", String(active));
    button.title = active ? "取消收藏" : "收藏到此浏览器";
  }

  function sync(ids) {
    saved = ids;
    controls.forEach(update);
    window.dispatchEvent(new Event("favoriteschange"));
  }

  function button(id, name, notify) {
    const control = document.createElement("button");
    control.className = "favorite";
    control.type = "button";
    control.setAttribute("aria-label", "收藏作业集「" + name + "」");
    control.innerHTML = '<svg class="ui-icon" aria-hidden="true"><use href="design/pixel-icons.svg#heart-outline"/></svg>' +
      '<svg class="ui-icon" aria-hidden="true"><use href="design/pixel-icons.svg#heart"/></svg>';
    controls.set(id, control);
    update(control, id);
    control.addEventListener("click", () => {
      const next = read();
      const add = !next.has(id);
      if (add) next.add(id);
      else next.delete(id);
      try {
        localStorage.setItem(key, JSON.stringify([...next]));
      } catch (_) {
        notify("浏览器无法保存收藏，请检查网站存储设置");
        return;
      }
      sync(next);
      notify(add ? "已收藏到此浏览器" : "已取消收藏");
    });
    return control;
  }

  window.addEventListener("storage", e => { if (e.key === key || e.key === null) sync(read()); });
  window.addEventListener("pageshow", e => { if (e.persisted) sync(read()); });
  window.Favorites = { button, has: id => saved.has(id) };
})();
