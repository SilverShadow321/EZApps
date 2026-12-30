"use strict";

(() => {
  const icon = document.getElementById("tab-icon");
  const light = icon.href;
  const dark = new URL("favicon-dark.png?v=theme-1", light).href;
  const theme = window.matchMedia("(prefers-color-scheme: dark)");

  function updateIcon() {
    icon.href = theme.matches ? dark : light;
  }

  updateIcon();
  theme.addEventListener("change", updateIcon);
})();
