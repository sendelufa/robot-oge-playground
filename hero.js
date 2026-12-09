"use strict";

const Hero = (() => {
  const spritePath = "assets/ice-cartographer-sprites";
  const spriteSize = 1152;
  const sceneWidth = 1480;
  const spriteGap = 24;
  // Widths of the visible artwork inside the square PNGs, in sprite pixels.
  const heroineWidths = {
    9: 620, 10: 584, 11: 661, 12: 663, 13: 794, 14: 515,
    15: 406, 16: 596, 17: 379, 18: 633, 19: 518, 20: 603,
  };
  const foxes = {
    9: { name: "Песец-малыш", width: 280 },
    11: { name: "Песец-проводник", width: 328 },
    13: { name: "Песец-хранитель", width: 421 },
  };
  const phases = [
    { title: "Следопыт", outfits: [
      ["Первый выход"],
      ["Зимняя куртка"],
      ["Шарф следопыта"],
      ["Снегоступы"],
    ] },
    { title: "Механик", outfits: [
      ["Плащ механика"],
      ["Ледяные перчатки"],
      ["Кристальный ранец"],
      ["Морозная кисть"],
    ] },
    { title: "Хранительница льда", outfits: [
      ["Снежная мантия"],
      ["Ледяные доспехи"],
      ["Корона и ледяная лента"],
      ["Кристальный веер"],
      ["Хранительница льда"],
    ] },
    { title: "Полярная серия", bonus: true, outfits: [
      ["Небесный мост", "polar-upper-gap"],
      ["Береговой дозор", "polar-lower-gap-right"],
      ["Снежный проводник", "polar-lower-gap-left"],
      ["Северный чертёж", "polar-parallel-walls"],
      ["Ступени метели", "polar-stairs"],
      ["Ледяной отвес", "polar-outside-corner"],
      ["Полярное сияние", "polar-room-corners"],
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

  function foxRankFor(stage, mainEarned) {
    const rank = stage.taskId ? mainEarned : stage.rank;
    if (rank >= 13) return 13;
    if (rank >= 11) return 11;
    if (rank >= 9) return 9;
    return 0;
  }

  function lock() {
    const icon = document.createElement("span");
    icon.className = "hero-lock";
    icon.setAttribute("aria-hidden", "true");
    return icon;
  }

  function art(stage, foxRank = foxRankFor(stage, earnedMainCount())) {
    const rank = String(stage.rank).padStart(2, "0");
    const frame = document.createElement("span");
    frame.className = "hero-art";
    frame.dataset.foxRank = foxRank;
    frame.style.setProperty("--art-ratio", sceneWidth / spriteSize);
    const heroine = new Image();
    heroine.className = "hero-art-cartographer";
    heroine.width = heroine.height = spriteSize;
    heroine.alt = "";
    heroine.decoding = "async";
    heroine.src = `${spritePath}/heroines/${rank}.png`;
    frame.append(heroine);
    if (foxRank) {
      const { name, width } = foxes[foxRank];
      const heroineOffset = (width + spriteGap) * 50 / sceneWidth;
      const foxOffset = (heroineWidths[stage.rank] + spriteGap) * 50 / sceneWidth;
      heroine.style.left = `${50 - heroineOffset}%`;
      const fox = new Image();
      fox.className = "hero-art-fox";
      fox.width = fox.height = spriteSize;
      fox.style.left = `${50 + foxOffset}%`;
      fox.alt = name;
      fox.decoding = "async";
      fox.src = `${spritePath}/foxes/${String(foxRank).padStart(2, "0")}.png`;
      frame.append(fox);
    }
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
      const illustration = card.querySelector(".hero-stage-illustration");
      const foxRank = foxRankFor(stage, mainEarned);
      if (card.disabled === locked && (locked || illustration.firstElementChild.dataset.foxRank === String(foxRank))) continue;
      card.disabled = locked;
      illustration.replaceChildren(locked ? lock() : art(stage, foxRank));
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
      for (const [title, taskId] of phase.outfits) {
        const rank = stages.length + 1;
        const stage = { rank, title, phase: phase.title, taskId };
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
