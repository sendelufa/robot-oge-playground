"use strict";

const Victory = (() => {
  const dialog = document.getElementById("victory");
  const particles = dialog.querySelector(".victory-particles");
  const pixelArt = dialog.querySelector(".victory-trophy").getContext("2d");
  const theme = getComputedStyle(document.documentElement);
  const colors = ["arcade-amber", "arcade-jade", "arcade-rust", "console-text"];
  const trophy = [
    [6, 5, 18, 12, 2], [3, 5, 24, 7, 2], [3, 5, 24, 2, 0],
    [3, 7, 2, 4, 0], [25, 7, 2, 4, 0], [5, 11, 3, 2, 0], [22, 11, 3, 2, 0],
    [7, 3, 16, 11, 0], [9, 14, 12, 2, 0], [11, 16, 8, 2, 2],
    [13, 17, 4, 4, 0], [10, 21, 10, 2, 0], [8, 23, 14, 2, 2],
    [9, 5, 2, 5, 3], [11, 5, 4, 2, 3], [12, 9, 6, 3, 2],
    [14, 7, 2, 7, 2], [1, 0, 3, 1, 1], [2, 0, 1, 3, 1],
    [26, 15, 3, 1, 1], [27, 14, 1, 3, 1], [1, 18, 2, 2, 0], [27, 1, 2, 2, 3],
  ];
  for (const [x, y, width, height, color] of trophy) {
    pixelArt.fillStyle = theme.getPropertyValue(`--${colors[color]}`).trim();
    pixelArt.fillRect(x, y, width, height);
  }

  function burst() {
    particles.replaceChildren(...Array.from({ length: 64 }, (_, index) => {
      const piece = document.createElement("i");
      const side = index < 32 ? 1 : -1;
      const arc = Math.random();
      piece.style.setProperty("--origin", side > 0 ? "4%" : "96%");
      piece.style.setProperty("--dx", `${side * (9 + arc * 49)}vw`);
      piece.style.setProperty("--dy", `${-22 - Math.random() * 62}vh`);
      piece.style.setProperty("--spin", `${side * (90 + Math.random() * 540)}deg`);
      piece.style.setProperty("--delay", `${Math.random() * .28 + (index % 2) * .17}s`);
      piece.style.setProperty("--flight", `${1.5 + Math.random() * 1.15}s`);
      piece.style.setProperty("--size", `${4 + Math.random() * 8}px`);
      piece.style.setProperty("--color", `var(--${colors[index % colors.length]})`);
      return piece;
    }));
  }

  function show({ modeName, taskName, complete }) {
    if (dialog.open) return;
    dialog.dataset.complete = String(complete);
    document.getElementById("victory-mode").textContent = modeName;
    document.getElementById("victory-title").textContent = complete ? "Вся галерея пройдена!" : "Круто сработано!";
    document.getElementById("victory-description").textContent = complete
      ? "Ты решил все задания в этом режиме. Вот это результат!"
      : `Все варианты задания «${taskName}» пройдены.`;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) burst();
    dialog.showModal();
  }

  dialog.addEventListener("close", () => particles.replaceChildren());
  return { show };
})();
