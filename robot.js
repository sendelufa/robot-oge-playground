"use strict";

const Robot = (() => {
  const directions = new Map([
    ["вверх", [0, -1]], ["вниз", [0, 1]], ["влево", [-1, 0]], ["вправо", [1, 0]],
  ]);
  const checks = new Map([
    ["сверху", "вверх"], ["снизу", "вниз"], ["слева", "влево"], ["справа", "вправо"],
  ]);
  const limit = 2000;

  function compile(source) {
    const tokens = source.split(/\r\n?|\n/).flatMap((line, index) =>
      (line.toLowerCase().match(/[а-яё]+|[^\s]/gu) ?? [])
        .map(word => ({ word, line: index + 1 })),
    );
    const eof = { word: "", line: source.split(/\r\n?|\n/).length + 1 };
    const program = [];
    let index = 0;
    let depth = 0;
    const peek = () => tokens[index] ?? eof;

    function fail(message, token = peek()) {
      throw Object.assign(new SyntaxError(message), { line: token.line });
    }

    function take(word) {
      if (peek().word !== word) return false;
      index++;
      return true;
    }

    function expect(word) {
      if (!take(word)) fail(`Ожидалось «${word}».`);
    }

    function nested(parse) {
      depth++;
      if (depth > 64) fail("Слишком много вложенных блоков или скобок.");
      const result = parse();
      depth--;
      return result;
    }

    function atom() {
      if (take("не")) {
        const inner = nested(atom);
        return isFree => !inner(isFree);
      }
      if (take("(")) {
        const inner = nested(expression);
        expect(")");
        return inner;
      }
      const direction = checks.get(peek().word);
      if (!direction) fail("Укажите условие, например «справа свободно».");
      index++;
      expect("свободно");
      return isFree => isFree(direction);
    }

    function conjunction() {
      const terms = [atom()];
      while (take("и")) terms.push(atom());
      return isFree => terms.every(term => term(isFree));
    }

    function expression() {
      const terms = [conjunction()];
      while (take("или")) terms.push(conjunction());
      return isFree => terms.some(term => term(isFree));
    }

    function block(end) {
      const first = index;
      while (peek().word && peek().word !== end) statement();
      if (end) {
        if (index === first && peek().word === end) fail("Добавьте команду внутрь блока.");
        expect(end);
      }
    }

    function statement() {
      const { word, line } = peek();
      index++;
      if (directions.has(word) || word === "закрасить") {
        program.push({ word, line });
        return;
      }
      if (word !== "если" && word !== "нц") {
        fail(`Команда «${word}» здесь недопустима.`, { line });
      }
      const start = program.length;
      const loop = word === "нц";
      if (loop) expect("пока");
      const condition = expression();
      if (!loop) expect("то");
      const instruction = { word, line, condition };
      program.push(instruction);
      nested(() => block(loop ? "кц" : "все"));
      if (loop) program.push({ jump: start });
      instruction.skip = program.length;
    }

    if (!tokens.length) fail("Добавьте хотя бы одну команду.", { line: 1 });
    block();
    return program;
  }

  function createRun(program, field) {
    const [x, y] = field.start;
    return { program, field, x, y, pc: 0, count: 0, painted: new Set(), status: "running" };
  }

  function wallIn(state, direction) {
    const { x, y, field } = state;
    const [dx, dy] = directions.get(direction);
    const wallY = y + Math.max(dy, 0);
    const wall = `${dx ? "v" : "h"},${x + Math.max(dx, 0)},${wallY}`;
    if (field.walls.has(wall)) return wall;
    const extension = field.leftwardWall;
    return dy && extension && x < extension.x && wallY === extension.y ? wall : null;
  }

  function step(state) {
    if (state.status !== "running") return state.last;
    const instruction = state.program[state.pc];
    const { word, line, condition, skip } = instruction;
    const feedback = { word, line };
    state.last = feedback;
    if (state.count >= limit) {
      state.status = "limit";
      return feedback;
    }
    state.count++;
    state.pc++;
    if (condition) {
      feedback.condition = condition(direction => !wallIn(state, direction));
      if (!feedback.condition) state.pc = skip;
    } else if (word === "закрасить") {
      state.painted.add(`${state.x},${state.y}`);
    } else {
      const wall = wallIn(state, word);
      if (wall) {
        state.status = "collision";
        state.hit = wall;
        return feedback;
      }
      const [dx, dy] = directions.get(word);
      state.x += dx;
      state.y += dy;
    }

    while (state.program[state.pc]?.jump !== undefined) state.pc = state.program[state.pc].jump;
    if (state.pc === state.program.length) {
      const { targets } = state.field;
      let matched = 0;
      for (const cell of state.painted) {
        if (targets.has(cell)) matched++;
      }
      state.missing = targets.size - matched;
      state.extra = state.painted.size - matched;
      state.status = state.missing || state.extra ? "mismatch" : "passed";
    }
    return feedback;
  }

  function finish(state) {
    while (state.status === "running") step(state);
    return state;
  }

  return { compile, createRun, step, finish, limit };
})();

if (typeof module !== "undefined") module.exports = Robot;
