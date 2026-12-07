"use strict";

const Hero = (() => {
  const imagePath = "assets/ice-cartographer.webp";
  const sheets = new Map();
  const portraitCrop = [0, 0, 640, 960];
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
    { title: "Полярная серия", bonus: true, outfits: [
      ["Небесный мост", portraitCrop, null, "polar-upper-gap"],
      ["Береговой дозор", portraitCrop, null, "polar-lower-gap-right"],
      ["Снежный проводник", portraitCrop, null, "polar-lower-gap-left"],
      ["Северный чертёж", portraitCrop, null, "polar-parallel-walls"],
      ["Ступени метели", portraitCrop, null, "polar-stairs"],
      ["Ледяной отвес", portraitCrop, null, "polar-outside-corner"],
      ["Полярное сияние", portraitCrop, null, "polar-room-corners"],
    ] },
  ];
  const { sets } = Fields;
  const mainTasks = sets.filter(set => set.rewardGroup !== "polar");
  const bonusTasks = sets.filter(set => set.rewardGroup === "polar");
  const earnedMainCount = () => mainTasks.filter(set => TrainingProgress.hasHeroReward(set.id)).length;
  const earnedBonusCount = () => bonusTasks.filter(set => TrainingProgress.hasHeroReward(set.id)).length;
  const stages = [];
  const cards = [];
  const phaseTitles = [];
  const portrait = document.getElementById("hero-portrait");
  const progress = document.getElementById("hero-progress");
  const phaseList = document.getElementById("hero-phases");
  const track = [];

  function loadSheet(path) {
    const image = new Image();
    image.src = path;
    return image.decode().then(() => image).catch(() => {
      sheets.delete(path);
    });
  }

  function lock() {
    const icon = document.createElement("span");
    icon.className = "hero-lock";
    icon.setAttribute("aria-hidden", "true");
    return icon;
  }

  function art(stage) {
    const [x, y, width, height] = stage.crop;
    const frame = document.createElement("span");
    frame.className = "hero-art";
    frame.style.setProperty("--art-ratio", width / height);
    if (stage.mask) frame.style.clipPath = stage.mask;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute("aria-hidden", "true");
    frame.append(canvas);
    const path = stage.taskId ? `assets/${stage.taskId}.webp` : imagePath;
    if (!sheets.has(path)) sheets.set(path, loadSheet(path));
    sheets.get(path).then(image => {
      if (image) canvas.getContext("2d").drawImage(image, x, y, width, height, 0, 0, width, height);
    });
    return frame;
  }

  function inspect(stage) {
    const title = document.getElementById("hero-outfit-name");
    const phase = document.getElementById("hero-outfit-phase");
    portrait.replaceChildren(stage ? art(stage) : lock());
    portrait.dataset.locked = !stage;
    title.textContent = stage ? stage.title : "Первый образ ещё впереди";
    phase.textContent = stage
      ? `${stage.taskId ? "Задание" : "Ступень"} ${stage.rank} · ${stage.phase}`
      : "Пройди все варианты любого задания, чтобы открыть образ.";
    for (const [index, card] of cards.entries()) card.setAttribute("aria-pressed", String(index + 1 === stage?.rank));
  }

  function render() {
    const mainEarned = earnedMainCount();
    const completedBonus = new Set(bonusTasks.filter(set => TrainingProgress.hasHeroReward(set.id)).map(set => set.id));
    const earned = mainEarned + completedBonus.size;
    const total = stages.length;
    progress.setAttribute("aria-valuemax", total);
    progress.setAttribute("aria-valuenow", earned);
    document.getElementById("hero-summary").textContent = `${earned} из ${total} образов`;
    for (const [index, { heading, title, firstRank, bonus }] of phaseTitles.entries()) {
      heading.textContent = bonus
        ? `${title} · ${completedBonus.size} из ${bonusTasks.length} образов`
        : mainEarned >= firstRank ? title : `Фаза ${index + 1}`;
    }
    let latest;
    for (const [index, card] of cards.entries()) {
      const stage = stages[index];
      const locked = stage.taskId ? !completedBonus.has(stage.taskId) : index >= mainEarned;
      if (!locked) latest = stage;
      if (card.disabled === locked) continue;
      card.disabled = locked;
      card.querySelector(".hero-stage-illustration").replaceChildren(locked ? lock() : art(stage));
      card.querySelector(".hero-stage-name").textContent = locked
        ? `${stage.taskId ? "Задание" : "Ступень"} ${stage.rank}`
        : `${stage.rank}. ${stage.title}`;
      card.querySelector(".hero-stage-state").textContent = locked ? "Закрыто" : "Открыто";
      track[index].classList.toggle("earned", !locked);
    }
    inspect(latest);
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
      section.classList.toggle("hero-phase-bonus", Boolean(phase.bonus));
      const heading = document.createElement("h2");
      phaseTitles.push({ heading, title: phase.title, firstRank: stages.length + 1, bonus: phase.bonus });
      const row = document.createElement("div");
      row.className = "hero-stages";
      for (const [title, crop, mask, taskId] of phase.outfits) {
        const rank = stages.length + 1;
        const stage = { rank, title, crop, mask, phase: phase.title, taskId };
        stages.push(stage);
        const card = document.createElement("button");
        card.className = "hero-stage";
        card.type = "button";
        card.disabled = true;
        const state = document.createElement("span");
        state.className = "hero-stage-state";
        state.textContent = "Закрыто";
        const label = document.createElement("span");
        label.className = "hero-stage-name";
        label.textContent = `${taskId ? "Задание" : "Ступень"} ${rank}`;
        const illustration = document.createElement("span");
        illustration.className = "hero-stage-illustration";
        illustration.append(lock());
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
      section.append(heading);
      if (phase.bonus) {
        const note = document.createElement("p");
        note.className = "hero-bonus-note";
        note.textContent = "Каждое задание 14–20 открывает свой образ.";
        section.append(note);
      }
      section.append(row);
      phaseList.append(section);
    }
  }

  function unlock(taskId) {
    if (!TrainingProgress.grantHeroReward(taskId)) return null;
    const mainEarned = earnedMainCount();
    const stage = stages.find(candidate => candidate.taskId === taskId) ?? stages[mainEarned - 1];
    const earned = mainEarned + earnedBonusCount();
    return { ...stage, final: earned === stages.length };
  }

  return { art, setup, render, unlock };
})();
