"use strict";

const Hero = (() => {
  const imagePath = "assets/ice-cartographer.webp";
  const imageWidth = 1536;
  const imageHeight = 1024;
  const phases = [
    { title: "Следопыт", outfits: [
      ["Первый выход", [216, 0, 157, 309]],
      ["Зимняя куртка", [526, 0, 182, 309]],
      ["Шарф следопыта", [749, 0, 393, 309]],
      ["Снегоступы", [1184, 0, 303, 309]],
    ] },
    { title: "Механик", outfits: [
      ["Плащ механика", [202, 312, 181, 320]],
      ["Ледяные перчатки", [492, 312, 215, 320], "polygon(0 0, 100% 0, 100% 100%, 12% 100%, 12% 83%, 0 83%)"],
      ["Кристальный ранец", [811, 312, 196, 320], "polygon(0 0, 100% 0, 100% 100%, 10% 100%, 10% 83%, 0 83%)"],
      ["Морозная кисть", [1097, 312, 310, 320]],
    ] },
    { title: "Хранитель льда", outfits: [
      ["Снежная мантия", [13, 682, 280, 320]],
      ["Ледяные доспехи", [302, 668, 253, 334]],
      ["Корона и ледяная лента", [553, 655, 270, 347]],
      ["Кристальный веер", [817, 639, 269, 363]],
      ["Хранительница льда", [1044, 639, 488, 370], "polygon(16% 0, 100% 0, 100% 100%, 0 100%, 0 90%, 4% 86%, 4% 58%, 13% 49%)"],
    ] },
  ];
  const { sets } = Fields;
  const earnedCount = () => sets.filter(set => TrainingProgress.hasHeroReward(set.id)).length;
  const stages = [];
  const cards = [];
  const portrait = document.getElementById("hero-portrait");
  const progress = document.getElementById("hero-progress");
  const phaseList = document.getElementById("hero-phases");
  const track = [];

  function art(stage) {
    const [x, y, width, height] = stage.crop;
    const frame = document.createElement("span");
    frame.className = "hero-art";
    frame.style.setProperty("--art-ratio", width / height);
    if (stage.mask) frame.style.clipPath = stage.mask;
    const image = document.createElement("img");
    image.alt = "";
    image.decoding = "async";
    image.draggable = false;
    image.style.width = `${100 * imageWidth / width}%`;
    image.style.left = `${-100 * x / width}%`;
    image.style.top = `${-100 * y / height}%`;
    image.src = imagePath;
    frame.append(image);
    return frame;
  }

  function inspect(stage, locked = false) {
    const title = document.getElementById("hero-outfit-name");
    const phase = document.getElementById("hero-outfit-phase");
    portrait.replaceChildren(art(stage));
    portrait.dataset.locked = locked;
    title.textContent = locked ? "Первый образ ещё впереди" : stage.title;
    phase.textContent = locked
      ? "Пройди все варианты любого задания, чтобы открыть первый образ."
      : `Ступень ${stage.rank} · ${stage.phase}`;
    for (const [index, card] of cards.entries()) card.setAttribute("aria-pressed", String(!locked && index + 1 === stage.rank));
  }

  function render() {
    const earned = earnedCount();
    const total = stages.length;
    progress.setAttribute("aria-valuemax", total);
    progress.setAttribute("aria-valuenow", earned);
    document.getElementById("hero-summary").textContent = `${earned} из ${total} образов`;
    for (const [index, card] of cards.entries()) {
      const unlocked = index < earned;
      card.disabled = !unlocked;
      card.querySelector(".hero-stage-state").textContent = unlocked ? "Открыто" : "Закрыто";
      track[index].classList.toggle("earned", unlocked);
    }
    inspect(stages[Math.max(0, earned - 1)], earned === 0);
  }

  function setup() {
    // Include successful checks made before the character was introduced.
    for (const set of sets) {
      if (["easy", "type", "exam"].some(mode => TrainingProgress.load(mode, set.id).verdict === "passed")) {
        TrainingProgress.grantHeroReward(set.id);
      }
    }

    for (const phase of phases) {
      const section = document.createElement("section");
      section.className = "hero-phase";
      const heading = document.createElement("h2");
      heading.textContent = phase.title;
      const row = document.createElement("div");
      row.className = "hero-stages";
      for (const [title, crop, mask] of phase.outfits) {
        const rank = stages.length + 1;
        const stage = { rank, title, crop, mask, phase: phase.title };
        stages.push(stage);
        const card = document.createElement("button");
        card.className = "hero-stage";
        card.type = "button";
        card.disabled = true;
        const state = document.createElement("span");
        state.className = "hero-stage-state";
        const label = document.createElement("span");
        label.className = "hero-stage-name";
        label.textContent = `${rank}. ${title}`;
        const illustration = document.createElement("span");
        illustration.className = "hero-stage-illustration";
        illustration.append(art(stage));
        card.append(illustration, label, state);
        card.addEventListener("click", () => {
          inspect(stage);
          portrait.closest(".hero-profile").scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
            block: "nearest",
          });
        });
        row.append(card);
        cards.push(card);

        const segment = document.createElement("span");
        track.push(segment);
        progress.append(segment);
      }
      section.append(heading, row);
      phaseList.append(section);
    }
  }

  function unlock(taskId) {
    if (!TrainingProgress.grantHeroReward(taskId)) return null;
    const rank = earnedCount();
    return { ...stages[rank - 1], final: rank === stages.length };
  }

  return { art, setup, render, unlock };
})();
