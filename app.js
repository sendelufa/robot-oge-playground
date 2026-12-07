"use strict";

(() => {
  const { sets, makeField } = Fields;
  const byId = id => document.getElementById(id);
  const editor = byId("program");
  const lines = byId("line-numbers");
  const canvas = byId("board");
  const runButton = byId("run");
  const setSelect = byId("set-select");
  const fieldProgress = byId("field-progress");
  const fieldProgressCount = byId("field-progress-count");
  const suiteProgressTrack = byId("suite-progress-track");
  const suiteStatus = byId("suite-status");
  const menu = byId("mode-picker");
  const trainer = byId("trainer");
  const gallery = byId("gallery");
  const galleryGrid = byId("gallery-grid");
  const galleryMode = byId("gallery-mode");
  const heroPage = byId("hero");
  const secondaryPages = new Map([["#gallery", gallery], ["#hero", heroPage]]);
  const modeNav = byId("mode-nav");
  const modeCards = new Map(Array.from(document.querySelectorAll("[data-mode-choice]"), card => [card.dataset.modeChoice, card]));
  const practiceControls = document.querySelectorAll("[data-practice-only]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const paintEffects = new Map();
  const galleryCards = [];
  let visiblePage = "";
  let returnLink;
  let gallerySelection = false;
  let movement = null;
  let animationFrame = null;
  let mode = "menu";
  let lastModeCard;
  let activeSet = sets[0];
  let variant = 0;
  let field;
  let execution = null;
  let timer = null;
  let highlighted = null;
  let camera = null;

  function setStatus(title, detail, tone = "") {
    byId("result").dataset.tone = tone;
    if (byId("status-title").textContent !== title) byId("status-title").textContent = title;
    byId("status-detail").textContent = detail;
  }

  function updateFieldProgress() {
    const total = field.targets.size;
    let matched = 0;
    for (const target of field.targets) {
      if (execution?.painted.has(target)) matched++;
    }

    const status = execution?.status;
    const passed = status === "passed";
    const failed = status && status !== "running" && !passed;
    fieldProgress.dataset.state = passed ? "passed" : failed ? "failed" : "pending";
    fieldProgress.style.setProperty("--completion", matched / Math.max(1, total));
    const count = `${matched} из ${total} клеток`;
    fieldProgress.setAttribute("aria-valuemax", total);
    fieldProgress.setAttribute("aria-valuenow", matched);
    const outcome = passed ? "Вариант пройден. " : failed ? "Вариант не пройден. " : "";
    fieldProgress.setAttribute("aria-valuetext", outcome + count);
    fieldProgressCount.textContent = passed ? "✓ Пройден" : count;
  }

  function showSuiteProgress(results) {
    const total = activeSet.layouts.length;
    let passed = 0;
    const segments = Array.from({ length: total }, (_, index) => {
      const segment = document.createElement("span");
      if (results) {
        const success = results[index];
        if (success) passed++;
        segment.dataset.state = success ? "passed" : "failed";
        segment.style.setProperty("--reveal-delay", `${index * 30}ms`);
        segment.title = `Вариант ${index + 1} · ${success ? "Пройден" : "Не пройден"}`;
      }
      return segment;
    });
    suiteProgressTrack.replaceChildren(...segments);
    suiteProgressTrack.setAttribute("aria-valuemax", total);
    suiteProgressTrack.setAttribute("aria-valuenow", passed);
    suiteProgressTrack.setAttribute("aria-valuetext", results ? `Пройдено ${passed} из ${total} вариантов` : "Ещё не проверены");
    if (!results) {
      suiteStatus.textContent = "Ещё не проверены";
      suiteStatus.removeAttribute("data-state");
    } else {
      suiteStatus.textContent = passed === total ? "✓ Все варианты пройдены" : `Пройдено ${passed} из ${total} вариантов`;
      suiteStatus.dataset.state = passed === total ? "passed" : "failed";
    }
  }

  function highlight(line, error = false) {
    highlighted?.classList.remove("active", "error");
    highlighted = line ? lines.children[Math.min(lines.children.length, line) - 1] : null;
    if (!highlighted) return;
    highlighted.classList.add(error ? "error" : "active");
  }

  function updateLines() {
    const count = editor.value.split("\n").length;
    if (lines.children.length !== count) {
      lines.replaceChildren(...Array.from({ length: count }, (_, index) => {
        const row = document.createElement("span");
        row.className = "line-number";
        row.textContent = index + 1;
        return row;
      }));
      editor.parentElement.style.setProperty("--program-lines", count);
    }
  }

  function setTimer() {
    timer = setTimeout(tick, Number(byId("speed").value));
  }

  function updateRunButton() {
    runButton.firstElementChild.textContent = timer === null ? "▶" : "‖";
    runButton.lastChild.textContent = timer === null ? " Запустить" : " Пауза";
  }

  function pause() {
    clearTimeout(timer);
    timer = null;
    updateRunButton();
  }

  function draw(time = performance.now()) {
    if (!camera || trainer.hidden) return;
    if (movement && time >= movement.start + movement.duration) movement = null;
    const sprays = [];
    for (const [key, spray] of paintEffects) {
      const progress = (time - spray.start) / spray.duration;
      if (progress >= 1) paintEffects.delete(key);
      else sprays.push({ ...spray, progress: Math.max(0, progress) });
    }
    const position = execution ? [execution.x, execution.y] : field.start;
    if (movement) {
      const progress = Math.max(0, (time - movement.start) / movement.duration);
      const eased = 1 - (1 - progress) ** 2;
      position[0] = movement.x + (position[0] - movement.x) * eased;
      position[1] = movement.y + (position[1] - movement.y) * eased;
    }
    BoardView.draw(canvas, field, camera, { position, painted: execution?.painted, hit: execution?.hit, sprays });
    if ((movement || paintEffects.size) && animationFrame === null) {
      animationFrame = requestAnimationFrame(timestamp => {
        animationFrame = null;
        draw(timestamp);
      });
    }
  }

  function stopEffects() {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
    movement = null;
    paintEffects.clear();
  }

  function updateBoard() {
    draw();
    const [rx, ry] = execution ? [execution.x, execution.y] : field.start;
    const painted = execution?.painted;
    const offscreen = rx < camera.x || rx >= camera.x + camera.cols || ry < camera.y || ry >= camera.y + camera.rows;
    const positionAndGoal = `Робот (${rx}, ${ry}). Нужно закрасить клеток: ${field.targets.size}.`;
    canvas.setAttribute("aria-label", mode === "exam"
      ? `Стартовое поле. ${positionAndGoal}`
      : `Поле, вариант ${variant + 1} из ${activeSet.layouts.length}. ${positionAndGoal} Закрашено клеток: ${painted?.size ?? 0}.`);
    byId("step-count").textContent = `Шагов: ${execution?.count ?? 0}${offscreen ? " · Робот вне видимой области" : ""}`;
    if (mode !== "exam") updateFieldProgress();
  }

  function reset() {
    pause();
    execution = null;
    stopEffects();
    camera = BoardView.cameraFor(field);
    highlight(null);
    if (mode === "exam") {
      byId("exam-status").textContent = "";
    } else {
      setStatus("Готов к запуску", editor.value.trim()
        ? "Запустите программу или выполните её по шагам."
        : "Начните с команды движения или закраски.");
    }
    updateBoard();
  }

  function showField(nextVariant) {
    variant = nextVariant;
    field = makeField(mode === "exam" ? 0 : variant, activeSet);
    byId("variant-label").textContent = `Вариант ${variant + 1} из ${activeSet.layouts.length}`;
    reset();
  }

  function showSet(set) {
    activeSet = set;
    TrainingProgress.selectTask(mode, set.id);
    const draft = TrainingProgress.load(mode, set.id);
    editor.value = typeof draft.source === "string" ? draft.source.slice(0, editor.maxLength) : "";
    editor.setSelectionRange(editor.value.length, editor.value.length);
    editor.scrollLeft = 0;
    updateLines();
    const outcomes = draft.outcomes;
    showSuiteProgress(Array.isArray(outcomes) && outcomes.length === set.layouts.length ? outcomes : null);
    const savedVariant = draft.variant;
    showField(Number.isInteger(savedVariant) && savedVariant >= 0 && savedVariant < set.layouts.length ? savedVariant : 0);

    byId("task-title").textContent = set.title ?? set.label;
    byId("task-target").textContent = set.target;
    byId("task-detail").textContent = set.detail;
    setSelect.selectedIndex = sets.indexOf(set);
  }

  function showMode(selected, card, task) {
    const savedTask = TrainingProgress.lastTask(selected);
    mode = selected;
    lastModeCard = card;
    const exam = mode === "exam";
    document.body.dataset.mode = mode;
    renderView();
    byId("mode-name").textContent = card.querySelector("strong").textContent;
    for (const control of practiceControls) control.hidden = exam;
    byId("palette").hidden = mode !== "easy";
    byId("command-reference").hidden = mode !== "type";
    byId("exam-controls").hidden = !exam;
    editor.placeholder = "Напишите программу";
    if (mode === "easy") editor.setAttribute("aria-describedby", "editor-hint");
    else editor.removeAttribute("aria-describedby");
    showSet(task ?? sets.find(set => set.id === savedTask) ?? activeSet);
    if (!trainer.hidden) focusTop(byId("task-title"));
  }

  function showMenu() {
    pause();
    stopEffects();
    mode = "menu";
    document.body.dataset.mode = mode;
    renderView();
    focusTop(lastModeCard);
  }

  function focusTop(element) {
    element?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderView() {
    for (const [hash, page] of secondaryPages) page.hidden = location.hash !== hash;
    const onSecondaryPage = secondaryPages.has(location.hash);
    menu.hidden = onSecondaryPage || mode !== "menu";
    trainer.hidden = onSecondaryPage || mode === "menu";
    modeNav.hidden = trainer.hidden;
  }

  function syncRoute() {
    const nextPage = secondaryPages.has(location.hash) ? location.hash : "";
    if (nextPage === visiblePage) return;
    if (nextPage) {
      if (timer !== null) toggleRun();
      stopEffects();
    }
    if (nextPage === "#gallery") {
      if (mode !== "menu" && visiblePage !== "#hero") galleryMode.value = mode;
      renderGalleryProgress();
    }
    if (nextPage === "#hero") Hero.render();
    visiblePage = nextPage;
    renderView();
    if (nextPage) {
      focusTop(byId(nextPage === "#hero" ? "hero-title" : "gallery-title"));
      return;
    }
    draw();
    const fallback = byId(mode === "menu" ? "menu-gallery" : "trainer-gallery");
    focusTop(gallerySelection ? byId("task-title") : returnLink ?? fallback);
    gallerySelection = false;
    returnLink = undefined;
  }

  function openSecondaryPage(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const link = event.currentTarget;
    const dialog = link.closest("dialog");
    if (dialog?.open) dialog.close();
    if (!visiblePage) returnLink = dialog ? byId(mode === "exam" ? "exam-check" : "check-all") : link;
    history.pushState({ secondaryPage: true }, "", link.hash);
    syncRoute();
  }

  function closeSecondaryPage() {
    if (history.state?.secondaryPage || history.state?.openedGallery) {
      history.back();
    } else {
      history.replaceState(null, "", location.pathname + location.search);
      syncRoute();
    }
  }

  function renderGalleryProgress() {
    let passed = 0;
    for (const { card, set, badge } of galleryCards) {
      const { verdict } = TrainingProgress.load(galleryMode.value, set.id);
      if (verdict === "passed") passed++;
      badge.dataset.state = verdict === "passed" || verdict === "failed" ? verdict : "unchecked";
      badge.textContent = verdict === "passed" ? "✓ Пройдено" : verdict === "failed" ? "× Не пройдено" : "Не проверено";
      if (galleryMode.value === mode && set === activeSet) card.setAttribute("aria-current", "true");
      else card.removeAttribute("aria-current");
    }
    byId("gallery-summary").textContent = `Пройдено ${passed} из ${sets.length} заданий`;
  }

  function createGallery() {
    const previews = new Map();
    const previewObserver = new ResizeObserver(entries => {
      for (const { target } of entries) {
        const { field: preview, camera: framing } = previews.get(target);
        BoardView.draw(target, preview, framing);
      }
    });
    sets.forEach((set, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "gallery-card";
      const preview = document.createElement("span");
      preview.className = "gallery-preview";
      const thumbnail = document.createElement("canvas");
      thumbnail.setAttribute("aria-hidden", "true");
      const number = document.createElement("span");
      number.className = "gallery-number";
      number.textContent = `№ ${index + 1}`;
      const name = document.createElement("span");
      name.className = "gallery-name";
      name.textContent = set.label;
      const badge = document.createElement("span");
      badge.className = "gallery-status";
      preview.append(thumbnail, number);
      card.append(preview, name, badge, Victory.createMedal());
      galleryGrid.append(card);
      galleryCards.push({ card, set, badge });

      const firstField = makeField(0, set);
      previews.set(thumbnail, { field: firstField, camera: BoardView.cameraFor(firstField, 7) });
      previewObserver.observe(thumbnail);
      card.addEventListener("click", () => {
        const selected = galleryMode.value;
        if (mode !== selected) showMode(selected, modeCards.get(selected), set);
        else if (activeSet !== set) showSet(set);
        gallerySelection = true;
        closeSecondaryPage();
      });
    });
  }

  function parsedProgram() {
    try {
      return Robot.compile(editor.value);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      if (mode !== "exam") {
        highlight(error.line, true);
        setStatus("Ошибка в программе", `Строка ${error.line}. ${error.message}`, "error");
      }
      return null;
    }
  }

  function ready() {
    if (execution?.status === "running") return true;
    reset();
    const program = parsedProgram();
    if (!program) return false;
    execution = Robot.createRun(program, field);
    return true;
  }

  function failureDetail(state) {
    if (state.status === "collision") return `Строка ${state.last.line} · «${state.last.word}». На пути стена.`;
    if (state.status === "limit") return `Достигнут предел в ${Robot.limit.toLocaleString("ru-RU")} шагов. Проверьте условия циклов.`;
    return `Не закрашено: ${state.missing}. Лишних клеток: ${state.extra}.`;
  }

  function advance() {
    const { x, y, count, painted } = execution;
    const key = `${x},${y}`;
    const fresh = !painted.has(key);
    const current = Robot.step(execution);
    if (!reducedMotion.matches && execution.count !== count) {
      const start = performance.now();
      if (x !== execution.x || y !== execution.y) {
        const duration = timer === null ? 145 : Math.min(145, Number(byId("speed").value) * .85);
        movement = { x, y, start, duration };
      }
      if (current.word === "закрасить") {
        paintEffects.set(key, { x, y, start, duration: 310, fresh });
      }
    }
    updateBoard();
    highlight(current.line, ["collision", "limit"].includes(execution.status));
    switch (execution.status) {
      case "running": {
        const action = current.condition === undefined ? current.word : `условие ${current.condition ? "выполнено" : "ложно"}`;
        setStatus(timer === null ? "Пошаговое выполнение" : "Программа выполняется", `Строка ${current.line} · ${action}.`);
        break;
      }
      case "passed":
        setStatus("Вариант пройден", "Алгоритм завершился и закрасил все нужные клетки.", "success");
        break;
      case "collision":
        setStatus("Робот столкнулся со стеной", failureDetail(execution), "error");
        break;
      case "limit":
        setStatus("Выполнение остановлено", failureDetail(execution), "error");
        break;
      default:
        setStatus("Условие пока не выполнено", failureDetail(execution), "error");
    }
  }

  function tick() {
    advance();
    if (execution.status === "running") setTimer();
    else pause();
  }

  function toggleRun() {
    if (timer !== null) {
      pause();
      setStatus("Выполнение на паузе", byId("status-detail").textContent);
    } else if (ready()) {
      setTimer();
      updateRunButton();
    }
  }

  function checkAll() {
    if (mode !== "exam") reset();
    const program = parsedProgram();
    const results = program ? activeSet.layouts.map((_, index) =>
      Robot.finish(Robot.createRun(program, makeField(index, activeSet))),
    ) : [];
    const outcomes = program ? results.map(result => result.status === "passed") : null;
    const passed = outcomes?.every(Boolean) ?? false;
    const previous = TrainingProgress.load(mode, activeSet.id);
    TrainingProgress.save(mode, activeSet.id, {
      source: editor.value,
      verdict: passed ? "passed" : "failed",
      outcomes: mode === "exam" ? null : outcomes,
    });
    if (mode === "exam") {
      byId("exam-status").textContent = passed ? "Пройдено" : "Не пройдено";
    } else if (!program) {
      suiteStatus.textContent = "Исправьте программу и проверьте снова";
      suiteStatus.dataset.state = "error";
    } else {
      const firstFailure = outcomes.indexOf(false);
      if (firstFailure >= 0) showField(firstFailure);
      execution = results[variant];
      highlight(execution.last.line, ["collision", "limit"].includes(execution.status));
      updateBoard();
      showSuiteProgress(outcomes);
      if (passed) {
        setStatus("Вариант пройден", "Алгоритм завершился и закрасил все нужные клетки.", "success");
      } else {
        setStatus(`Вариант ${variant + 1} не пройден`, failureDetail(execution), "error");
      }
    }
    const unlock = passed ? Hero.unlock(activeSet.id) : null;
    if (passed && (previous.verdict !== "passed" || unlock)) {
      Victory.show({
        modeName: byId("mode-name").textContent,
        taskName: activeSet.label,
        complete: sets.every(set => TrainingProgress.load(mode, set.id).verdict === "passed"),
        unlock,
      });
    }
  }

  function changed() {
    const previous = TrainingProgress.load(mode, activeSet.id);
    if (previous.source !== editor.value) {
      TrainingProgress.save(mode, activeSet.id, { source: editor.value, outcomes: null });
    }
    updateLines();
    if (suiteStatus.hasAttribute("data-state")) showSuiteProgress();
    reset();
  }

  function insert(text, start, end, selectStart = text.length, selectEnd = selectStart) {
    if (editor.value.length - (end - start) + text.length > editor.maxLength) return;
    editor.focus();
    editor.setRangeText(text, start, end, "end");
    editor.setSelectionRange(start + selectStart, start + selectEnd);
    changed();
  }

  function insertCommand(button) {
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const before = editor.value.slice(0, start);
    const after = editor.value.slice(end);
    const indent = before.slice(before.lastIndexOf("\n") + 1).match(/^ */)[0];
    const { command, block, part } = button.dataset;
    if (part === "()") {
      const selected = editor.value.slice(start, end);
      insert(`(${selected})`, start, end, selected.length ? selected.length + 2 : 1);
    } else if (part) {
      const left = before && /[^\s(]$/u.test(before) ? " " : "";
      const right = after && /^[^\s)]/u.test(after) ? " " : "";
      insert(left + part + right, start, end);
    } else {
      const prefix = /\S/u.test(before.slice(before.lastIndexOf("\n") + 1)) ? "\n" + indent : "";
      const suffix = after.startsWith("\n") ? "" : "\n" + indent;
      if (command) {
        insert(prefix + command + suffix, start, end);
      } else {
        const opening = block === "если" ? "если " : "нц пока ";
        const header = prefix + opening + "справа свободно" + (block === "если" ? " то" : "");
        const body = `${header}\n${indent}  `;
        const closing = block === "если" ? "все" : "кц";
        insert(`${body}\n${indent}${closing}${suffix}`, start, end, body.length);
      }
    }
  }

  setSelect.append(...sets.map((set, index) => new Option(`${index + 1}. ${set.label}`)));
  connectModeMenu(showMode);
  byId("mode-back").addEventListener("click", showMenu);
  for (const link of document.querySelectorAll("[data-page-link]")) link.addEventListener("click", openSecondaryPage);
  for (const back of document.querySelectorAll("[data-page-back]")) back.addEventListener("click", closeSecondaryPage);
  galleryMode.addEventListener("change", renderGalleryProgress);
  window.addEventListener("storage", () => {
    if (!gallery.hidden) renderGalleryProgress();
    if (!heroPage.hidden) Hero.render();
  });
  window.addEventListener("hashchange", syncRoute);
  reducedMotion.addEventListener("change", () => {
    stopEffects();
    draw();
  });
  setSelect.addEventListener("change", () => showSet(sets[setSelect.selectedIndex]));
  byId("next-field").addEventListener("click", () => {
    showField((variant + 1) % activeSet.layouts.length);
    TrainingProgress.save(mode, activeSet.id, { variant });
  });
  byId("step").addEventListener("click", () => {
    pause();
    if (ready()) advance();
  });
  byId("reset").addEventListener("click", reset);
  byId("check-all").addEventListener("click", checkAll);
  byId("exam-check").addEventListener("click", checkAll);
  runButton.addEventListener("click", toggleRun);
  editor.addEventListener("input", changed);
  editor.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (mode === "exam") checkAll();
      else toggleRun();
    }
  });
  byId("palette").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (button) insertCommand(button);
  });
  createGallery();
  Hero.setup();
  syncRoute();
  new ResizeObserver(() => draw()).observe(canvas);
})();
