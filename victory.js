"use strict";

const Victory = (() => {
  const dialog = document.getElementById("victory");
  const particles = dialog.querySelector(".victory-particles");
  const theme = getComputedStyle(document.documentElement);
  const colors = ["arcade-amber", "arcade-jade", "arcade-rust", "console-text", "arcade-blue"];
  const trophy = [
    [6, 5, 18, 12, 2], [3, 5, 24, 7, 2], [3, 5, 24, 2, 0],
    [3, 7, 2, 4, 0], [25, 7, 2, 4, 0], [5, 11, 3, 2, 0], [22, 11, 3, 2, 0],
    [7, 3, 16, 11, 0], [9, 14, 12, 2, 0], [11, 16, 8, 2, 2],
    [13, 17, 4, 4, 0], [10, 21, 10, 2, 0], [8, 23, 14, 2, 2],
    [9, 5, 2, 5, 3], [11, 5, 4, 2, 3], [12, 9, 6, 3, 2],
    [14, 7, 2, 7, 2], [1, 0, 3, 1, 1], [2, 0, 1, 3, 1],
    [26, 15, 3, 1, 1], [27, 14, 1, 3, 1], [1, 18, 2, 2, 0], [27, 1, 2, 2, 3],
  ];
  const ribbon = [
    [2, 0, 7, 11, 1], [0, 2, 9, 7, 1], [9, 2, 4, 9, 1], [13, 5, 4, 7, 1],
    [2, 3, 7, 3, 4], [7, 5, 6, 2, 4], [10, 7, 5, 2, 4], [3, 1, 5, 1, 3],
    [4, 10, 5, 8, 1], [2, 14, 6, 6, 1], [0, 17, 5, 5, 1], [0, 20, 2, 3, 1], [5, 18, 3, 3, 1],
    [5, 11, 3, 5, 4], [3, 15, 2, 4, 4],
  ];
  const medallion = [
    [15, 8, 4, 7, 2], [16, 8, 2, 5, 0],
    [12, 12, 10, 21, 2], [9, 15, 16, 15, 2], [7, 18, 20, 9, 2],
    [12, 13, 10, 18, 0], [9, 16, 16, 12, 0], [8, 19, 18, 6, 0],
    [13, 14, 7, 1, 3], [11, 16, 3, 2, 3], [10, 18, 2, 3, 3],
    [16, 17, 2, 10, 2], [12, 20, 10, 2, 2], [14, 22, 6, 3, 2], [13, 25, 2, 2, 2], [19, 25, 2, 2, 2],
  ];

  function drawPixels(canvas, sprite) {
    const ctx = canvas.getContext("2d");
    const palette = colors.map(color => theme.getPropertyValue(`--${color}`).trim());
    for (const [x, y, width, height, color] of sprite) {
      ctx.fillStyle = palette[color];
      ctx.fillRect(x, y, width, height);
    }
  }

  drawPixels(dialog.querySelector(".victory-trophy"), trophy);

  function createMedal() {
    const medal = document.createElement("canvas");
    medal.className = "gallery-medal";
    medal.width = medal.height = 34;
    medal.setAttribute("aria-hidden", "true");
    const rightRibbon = ribbon.map(([x, y, width, height, color]) => [34 - x - width, y, width, height, color]);
    drawPixels(medal, [...ribbon, ...rightRibbon, ...medallion]);
    return medal;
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
      piece.style.setProperty("--color", `var(--${colors[index % 4]})`);
      return piece;
    }));
  }

  function show({ modeName, taskName, complete, unlock }) {
    if (dialog.open) return;
    dialog.dataset.complete = String(complete || unlock?.final === true);
    dialog.dataset.unlock = String(Boolean(unlock));
    const outfit = document.getElementById("victory-outfit");
    outfit.hidden = !unlock;
    dialog.querySelector(".victory-trophy").hidden = Boolean(unlock);
    document.getElementById("victory-hero-link").hidden = !unlock;
    if (unlock) {
      outfit.querySelector(".victory-outfit-art").replaceChildren(Hero.art(unlock));
      outfit.querySelector(".victory-outfit-name").textContent = `${unlock.taskId ? "Задание" : "Ступень"} ${unlock.rank} · ${unlock.title}`;
    }
    document.getElementById("victory-mode").textContent = modeName;
    let title = "Круто сработано!";
    if (unlock) title = unlock.final ? "Коллекция собрана!" : "Новый образ открыт!";
    if (complete) title = "Вся галерея пройдена!";
    document.getElementById("victory-title").textContent = title;
    document.getElementById("victory-description").textContent = complete
      ? "Ты решил все задания в этом режиме. Вот это результат!"
      : `Все варианты задания «${taskName}» пройдены.`;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) burst();
    dialog.showModal();
  }

  dialog.addEventListener("close", () => particles.replaceChildren());
  return { show, createMedal };
})();
