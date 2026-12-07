"use strict";

function connectModeMenu(selectMode) {
  const theme = getComputedStyle(document.documentElement);
  const rust = theme.getPropertyValue("--arcade-rust").trim();
  const amber = theme.getPropertyValue("--arcade-amber").trim();
  const jade = theme.getPropertyValue("--arcade-jade").trim();
  const blue = theme.getPropertyValue("--arcade-blue").trim();
  const sprites = {
    easy: [
      [12, 3, 3, 2, rust], [13, 5, 1, 2, rust], [13, 3, 1, 1, amber],
      [7, 7, 13, 11, rust], [6, 9, 15, 7, rust], [8, 8, 11, 8, jade], [7, 10, 13, 5, jade],
      [9, 9, 9, 5, amber], [10, 10, 2, 2, rust], [15, 10, 2, 2, rust], [12, 13, 3, 1, rust],
      [9, 16, 9, 1, blue], [8, 18, 3, 2, rust], [16, 18, 3, 2, rust],
      [20, 11, 5, 3, rust], [21, 12, 4, 1, jade], [23, 13, 5, 2, rust], [24, 13, 3, 1, amber],
      [25, 14, 7, 6, rust], [24, 15, 9, 4, rust], [25, 15, 7, 4, blue], [26, 14, 5, 4, jade],
      [26, 16, 5, 1, blue], [29, 15, 1, 1, blue], [29, 17, 1, 1, blue],
    ],
    type: [
      [13, 2, 14, 7, rust], [14, 3, 12, 5, blue],
      [16, 4, 1, 1, amber], [17, 5, 1, 1, amber], [16, 6, 1, 1, amber], [19, 6, 4, 1, jade],
      [6, 9, 24, 11, rust], [5, 10, 26, 9, rust], [7, 10, 22, 8, jade], [6, 11, 24, 6, jade],
      ...[11, 14].flatMap(y => [8, 12, 16, 20, 24].map(x => [x, y, 3, 2, amber])),
      [12, 17, 12, 1, amber], [24, 14, 3, 2, rust],
    ],
    exam: [
      [10, 4, 18, 17, rust], [9, 5, 20, 15, rust],
      [11, 5, 16, 14, jade], [12, 6, 14, 12, amber], [14, 3, 10, 4, rust], [15, 3, 8, 2, jade],
      ...[8, 11, 14].flatMap(y => [[14, y, 2, 2, rust], [18, y, 6, 1, rust]]),
      [23, 12, 7, 8, rust], [22, 13, 9, 6, rust], [24, 13, 5, 6, jade], [23, 14, 7, 4, jade],
      [24, 16, 1, 1, blue], [25, 17, 1, 1, blue], [26, 16, 1, 1, blue], [27, 15, 1, 1, blue], [28, 14, 1, 1, blue],
    ],
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let choosing = false;

  for (const card of document.querySelectorAll("[data-mode-choice]")) {
    const mode = card.dataset.modeChoice;
    const art = card.querySelector(".mode-art");
    const pixels = art.querySelector("canvas").getContext("2d");
    for (const [x, y, width, height, color] of sprites[mode]) {
      pixels.fillStyle = color;
      pixels.fillRect(x, y, width, height);
    }

    card.addEventListener("click", async () => {
      if (choosing) return;
      choosing = true;
      try {
        if (!reducedMotion.matches && card.animate) {
          card.animate([{ transform: "translateY(4px)" }, { transform: "translateY(0)" }], {
            duration: 180, easing: "ease-out",
          });
          const end = `translateY(${art.clientHeight}px)`;
          const scan = art.querySelector("i").animate([
            { transform: "translateY(0)", opacity: .9 },
            { transform: end, opacity: .65, offset: .86 },
            { transform: end, opacity: 0 },
          ], { duration: 300, easing: "steps(10, end)" });
          await scan.finished.catch(() => {});
        }
        selectMode(mode, card);
      } finally {
        choosing = false;
      }
    });
  }
}
