"use strict";

const TrainingProgress = (() => {
  const prefix = "robot-oge:v1";
  const unsaved = new Map();
  const keyFor = (mode, task) => `${prefix}:${mode}:${task}`;

  function read(key) {
    if (unsaved.has(key)) return unsaved.get(key);
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      unsaved.delete(key);
    } catch {
      unsaved.set(key, value);
    }
  }

  function load(mode, task) {
    const value = read(keyFor(mode, task));
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function save(mode, task, patch) {
    write(keyFor(mode, task), { ...load(mode, task), ...patch });
  }

  function lastTask(mode) {
    return read(keyFor(mode, "last-task"));
  }

  function selectTask(mode, task) {
    if (lastTask(mode) !== task) write(keyFor(mode, "last-task"), task);
  }

  function hasHeroReward(task) {
    return read(keyFor("hero", task)) === true;
  }

  function grantHeroReward(task) {
    if (hasHeroReward(task)) return false;
    write(keyFor("hero", task), true);
    return true;
  }

  return { load, save, lastTask, selectTask, hasHeroReward, grantHeroReward };
})();
