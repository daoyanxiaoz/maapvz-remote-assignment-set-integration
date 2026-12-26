// 尽早恢复用户选择的配色，避免切换页面时闪烁。
(function () {
  "use strict";
  var root = document.documentElement;
  var key = "maapvz-appearance";
  function apply(value) {
    root.dataset.theme = value === "dark" ? "dark" : "light";
    var control = document.getElementById("theme-switch");
    if (control) {
      control.title = root.dataset.theme === "light" ? "切换到深色" : "切换到浅色";
      control.setAttribute("aria-label", control.title);
    }
  }
  var saved;
  try { saved = localStorage.getItem(key); } catch (_) {}
  apply(saved);
  document.addEventListener("DOMContentLoaded", function () {
    var control = document.getElementById("theme-switch");
    apply(root.dataset.theme);
    if (!control) return;
    control.addEventListener("click", function () {
      apply(root.dataset.theme === "light" ? "dark" : "light");
      try { localStorage.setItem(key, root.dataset.theme); } catch (_) {}
    });
    window.addEventListener("storage", function (ev) { if (ev.key === key) apply(ev.newValue); });
    window.addEventListener("pageshow", function (ev) {
      if (ev.persisted) {
        try { apply(localStorage.getItem(key)); } catch (_) {}
      }
    });
  });
})();
