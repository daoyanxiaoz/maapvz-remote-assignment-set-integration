// 原作业内容的图片映射。站点导航、图标和世界筛选使用 design/ 中的独立图形。
(function () {
  "use strict";
  const plants = new Map();

  function register(rows) {
    plants.clear();
    if (!Array.isArray(rows)) return;
    for (const item of rows) {
      if (item && item.name) plants.set(item.name, item);
    }
  }

  function plant(name) {
    const entry = plants.get(name);
    if (!entry || !entry.en) return null;
    const img = document.createElement("img");
    img.className = "plant-art";
    img.alt = String(name);
    img.loading = "lazy";
    img.decoding = "async";
    img.src = "img/plants/" + encodeURIComponent(entry.en) + ".webp";
    return img;
  }

  function frame(name) {
    const entry = plants.get(name);
    return entry && Number.isInteger(entry.rare) && entry.rare >= 0 && entry.rare <= 4
      ? "img/card_bg/rare_" + entry.rare + ".webp" : "";
  }

  window.JobMedia = { register, plant, frame };
})();
