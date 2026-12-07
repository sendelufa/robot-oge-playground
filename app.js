"use strict";

(() => {
  const { sets, makeField } = Fields;
  const byId = id => document.getElementById(id);
  const editor = byId("program");
  const lines = byId("line-numbers");
  const canvas = byId("board");
  const runButton = byId("run");
  const setSelect = byId("set-select");
  const menu = byId("mode-picker");
  const trainer = byId("trainer");
  const modeNav = byId("mode-nav");
  const practiceControls = document.querySelectorAll("[data-practice-only]");
  const theme = getComputedStyle(document.documentElement);
  const color = name => theme.getPropertyValue(`--${name}`).trim();
  const fieldColors = {
    cell: color("field-cell"),
    grid: color("field-grid"),
    target: color("field-target"),
    wall: color("console-text"),
    error: color("field-error"),
    amber: color("arcade-amber"),
    jade: color("arcade-jade"),
    rust: color("arcade-rust"),
    blue: color("arcade-blue"),
  };
  const robotPixels = [
    [6, 0, 3, 2, "rust"], [7, 2, 1, 2, "rust"],
    [1, 4, 13, 9, "rust"], [0, 6, 15, 5, "rust"],
    [2, 5, 11, 7, "jade"], [1, 7, 13, 4, "jade"],
    [3, 6, 9, 5, "amber"], [4, 7, 2, 2, "blue"], [9, 7, 2, 2, "blue"],
    [6, 10, 3, 1, "rust"], [2, 13, 3, 2, "rust"], [10, 13, 3, 2, "rust"],
  ];
  const drafts = new Map();
  let mode = "menu";
  let lastModeCard;
  let activeSet;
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

  function highlight(line, error = false) {
    highlighted?.classList.remove("active", "error");
    highlighted = line ? lines.children[Math.min(lines.children.length, line) - 1] : null;
    if (!highlighted) return;
    highlighted.classList.add(error ? "error" : "active");
    const position = highlighted.offsetTop;
    if (position < editor.scrollTop || position + 25 > editor.scrollTop + editor.clientHeight) {
      editor.scrollTop = Math.max(0, position - editor.clientHeight / 2);
      syncGutter();
    }
  }

  function syncGutter() {
    lines.style.transform = `translateY(${-editor.scrollTop}px)`;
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
    }
    syncGutter();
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

  function cameraFor(field) {
    let [minX, minY] = field.start;
    let maxX = minX + 1;
    let maxY = minY + 1;
    function include(x, y, width, height) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + width);
      maxY = Math.max(maxY, y + height);
    }
    for (const wall of field.walls) {
      const [axis, x, y] = wallCoordinates(wall);
      include(x, y, Number(axis === "h"), Number(axis === "v"));
    }
    for (const target of field.targets) {
      const [x, y] = target.split(",").map(Number);
      include(x, y, 1, 1);
    }
    const cols = Math.max(10, maxX - minX + 3);
    const rows = Math.max(10, maxY - minY + 2);
    return { x: Math.floor((maxX + minX - cols) / 2), y: Math.floor((maxY + minY - rows) / 2), cols, rows };
  }

  function wallCoordinates(wall) {
    const [axis, x, y] = wall.split(",");
    return [axis, Number(x), Number(y)];
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || !camera) return;
    const pixelRatio = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const [rx, ry] = execution ? [execution.x, execution.y] : field.start;
    const { cols, rows } = camera;
    const cell = Math.min((width - 20) / cols, (height - 20) / rows);
    const left = (width - cell * cols) / 2;
    const top = (height - cell * rows) / 2;
    const pointX = x => left + (x - camera.x) * cell;
    const pointY = y => top + (y - camera.y) * cell;
    const onBoard = (x, y) => x >= camera.x && x < camera.x + cols && y >= camera.y && y < camera.y + rows;
    const segment = (x, y, endX, endY) => {
      ctx.moveTo(pointX(x), pointY(y));
      ctx.lineTo(pointX(endX), pointY(endY));
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, cell * cols, cell * rows);
    ctx.clip();
    ctx.fillStyle = fieldColors.cell;
    ctx.fillRect(left, top, cell * cols, cell * rows);
    const painted = execution?.painted;
    ctx.fillStyle = fieldColors.jade;
    for (const value of painted ?? []) {
      const [x, y] = value.split(",").map(Number);
      if (onBoard(x, y)) ctx.fillRect(pointX(x), pointY(y), cell, cell);
    }

    const inset = Math.min(3, cell * .15);
    ctx.fillStyle = fieldColors.target;
    ctx.strokeStyle = fieldColors.amber;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const value of field.targets) {
      const [x, y] = value.split(",").map(Number);
      if (!onBoard(x, y)) continue;
      const px = pointX(x);
      const py = pointY(y);
      if (painted?.has(value)) continue;
      ctx.fillRect(px, py, cell, cell);
      ctx.strokeRect(px + inset, py + inset, cell - inset * 2, cell - inset * 2);
    }
    ctx.setLineDash([]);

    if (field.markedTarget) {
      const [x, y] = field.markedTarget;
      ctx.fillStyle = painted?.has(`${x},${y}`) ? fieldColors.blue : fieldColors.amber;
      ctx.font = `700 ${Math.round(cell * .49)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("X", pointX(x + .5), pointY(y + .5));
    }

    ctx.strokeStyle = fieldColors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = camera.x; x <= camera.x + cols; x++) segment(x, camera.y, x, camera.y + rows);
    for (let y = camera.y; y <= camera.y + rows; y++) segment(camera.x, y, camera.x + cols, y);
    ctx.stroke();
    ctx.lineWidth = Math.max(2.4, cell * .12);
    ctx.lineCap = "square";
    ctx.strokeStyle = fieldColors.wall;
    ctx.beginPath();
    for (const wall of field.walls) {
      const [axis, x, y] = wallCoordinates(wall);
      segment(x, y, x + Number(axis === "h"), y + Number(axis === "v"));
    }
    if (field.leftwardWall && camera.x < field.leftwardWall.x) {
      const { x, y } = field.leftwardWall;
      segment(camera.x, y, x, y);
    }
    ctx.stroke();
    if (execution?.hit) {
      const [axis, x, y] = wallCoordinates(execution.hit);
      ctx.strokeStyle = fieldColors.error;
      ctx.beginPath();
      segment(x, y, x + Number(axis === "h"), y + Number(axis === "v"));
      ctx.stroke();
    }

    const idealPixel = cell * .76 * pixelRatio / 15;
    const pixel = (Math.floor(idealPixel) || idealPixel) / pixelRatio;
    const spriteX = Math.round((pointX(rx + .5) - 7.5 * pixel) * pixelRatio) / pixelRatio;
    const spriteY = Math.round((pointY(ry + .5) - 7.5 * pixel) * pixelRatio) / pixelRatio;
    for (const [x, y, w, h, shade] of robotPixels) {
      ctx.fillStyle = execution?.hit && shade === "jade" ? fieldColors.error : fieldColors[shade];
      ctx.fillRect(spriteX + x * pixel, spriteY + y * pixel, w * pixel, h * pixel);
    }
    ctx.restore();

    const offscreen = !onBoard(rx, ry);
    const positionAndGoal = `Робот (${rx}, ${ry}). Нужно закрасить клеток: ${field.targets.size}.`;
    canvas.setAttribute("aria-label", mode === "exam"
      ? `Стартовое поле. ${positionAndGoal}`
      : `Поле, вариант ${variant + 1} из ${activeSet.layouts.length}. ${positionAndGoal} Закрашено клеток: ${painted?.size ?? 0}.`);
    byId("step-count").textContent = `Шагов: ${execution?.count ?? 0}${offscreen ? " · Робот вне видимой области" : ""}`;
  }

  function reset() {
    pause();
    execution = null;
    camera = cameraFor(field);
    highlight(null);
    if (mode === "exam") {
      byId("exam-status").textContent = "";
    } else {
      setStatus("Готов к запуску", editor.value.trim()
        ? "Запустите программу или выполните её по шагам."
        : "Начните с команды движения или закраски.");
    }
    draw();
  }

  function showField(nextVariant) {
    variant = nextVariant;
    field = makeField(mode === "exam" ? 0 : variant, activeSet);
    byId("variant-label").textContent = `Вариант ${variant + 1} из ${activeSet.layouts.length}`;
    reset();
  }

  function showSet(set) {
    if (set === activeSet) return;
    if (activeSet) drafts.set(activeSet, { source: editor.value, variant });
    activeSet = set;
    const draft = drafts.get(set);
    editor.value = draft?.source ?? "";
    editor.setSelectionRange(editor.value.length, editor.value.length);
    editor.scrollTop = 0;
    updateLines();
    showField(draft?.variant ?? 0);

    byId("task-title").textContent = set.title ?? set.label;
    byId("task-target").textContent = set.target;
    byId("task-detail").textContent = set.detail;
    setSelect.selectedIndex = sets.indexOf(set);
  }

  function showMode(selected, card) {
    mode = selected;
    lastModeCard = card;
    const exam = mode === "exam";
    document.body.dataset.mode = mode;
    menu.hidden = true;
    trainer.hidden = false;
    modeNav.hidden = false;
    byId("mode-name").textContent = card.querySelector("strong").textContent;
    for (const control of practiceControls) control.hidden = exam;
    byId("palette").hidden = mode !== "easy";
    byId("command-reference").hidden = mode !== "type";
    byId("exam-controls").hidden = !exam;
    editor.placeholder = "Напишите программу";
    if (mode === "easy") editor.setAttribute("aria-describedby", "editor-hint");
    else editor.removeAttribute("aria-describedby");
    showField(variant);
    byId("task-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function showMenu() {
    pause();
    mode = "menu";
    document.body.dataset.mode = mode;
    trainer.hidden = true;
    modeNav.hidden = true;
    menu.hidden = false;
    lastModeCard?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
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
    const current = Robot.step(execution);
    draw();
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
    if (mode === "exam") {
      const passed = program !== null && results.every(result => result.status === "passed");
      byId("exam-status").textContent = passed ? "Пройдено" : "Не пройдено";
      return;
    }
    if (!program) return;
    const passed = results.filter(result => result.status === "passed").length;
    const firstFailure = results.findIndex(result => result.status !== "passed");
    if (firstFailure >= 0) showField(firstFailure);
    execution = results[variant];
    highlight(execution.last.line, ["collision", "limit"].includes(execution.status));
    draw();
    if (firstFailure < 0) {
      setStatus("Все варианты пройдены", `Успешно: ${passed} из ${results.length}.`, "success");
    } else {
      setStatus(`Пройдено ${passed} из ${results.length} вариантов`, `Вариант ${variant + 1}. ${failureDetail(execution)}`, "error");
    }
  }

  function changed() {
    updateLines();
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
  setSelect.addEventListener("change", () => showSet(sets[setSelect.selectedIndex]));
  byId("next-field").addEventListener("click", () => showField((variant + 1) % activeSet.layouts.length));
  byId("step").addEventListener("click", () => {
    pause();
    if (ready()) advance();
  });
  byId("reset").addEventListener("click", reset);
  byId("check-all").addEventListener("click", checkAll);
  byId("exam-check").addEventListener("click", checkAll);
  runButton.addEventListener("click", toggleRun);
  editor.addEventListener("scroll", syncGutter);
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
  showSet(sets[0]);
  new ResizeObserver(draw).observe(canvas);
})();
