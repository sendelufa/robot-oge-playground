const test = require("node:test");
const assert = require("node:assert/strict");
const { compile, createRun, step, finish } = require("./robot.js");
const { sets, makeField } = require("./fields.js");

function run(source, variant = 0, set = sets[0]) {
  const field = makeField(variant, set);
  return finish(createRun(compile(source), field));
}

test("the same algorithm follows the corner and skips gaps on every field", () => {
  const source = `нц пока слева свободно
  если не снизу свободно то
    закрасить
  все
  влево
кц
нц пока не слева свободно
  закрасить
  вверх
кц
нц пока слева свободно
  вверх
кц
нц пока не слева свободно
  закрасить
  вверх
кц`;
  assert.ok(sets[0].layouts.length > 1);
  for (let variant = 0; variant < sets[0].layouts.length; variant++) {
    const result = run(source, variant);
    assert.equal(result.status, "passed");
    assert.deepEqual(result.painted, result.field.targets);
  }
});

test("conditions use the current position and honor parentheses and logical precedence", () => {
  const result = run(`если справа свободно или слева свободно и снизу свободно то
  влево
  если не (слева свободно и (снизу свободно или не сверху свободно)) то
    закрасить
  все
все`);
  assert.deepEqual([...result.painted], ["5,-1"]);
  assert.equal(result.status, "mismatch");
});

test("a step executes one command or condition and reports the source line", () => {
  const state = createRun(compile("если справа свободно то\nвправо\nвсе"), makeField(0));
  assert.equal(step(state).line, 1);
  assert.equal(state.x, 6);
  assert.equal(step(state).line, 2);
  assert.equal(state.x, 7);
  assert.equal(state.status, "mismatch");
});

test("invalid or unsupported input is rejected before anything runs", () => {
  for (const [source, line] of [
    ["вправо\nalert(1)", 2],
    ["вправо\nсправа свободно", 2],
    ["нц пока справа свободно\n  вправо", 3],
    ["если справа свободно\n  вправо\nвсе", 2],
    ["если влево то вправо все", 1],
    ["вниз\nкц", 2],
    ["нц пока справа свободно кц", 1],
  ]) {
    assert.throws(() => compile(source), { line });
  }
});

test("a wall blocks movement in both directions", () => {
  const state = run("вниз");
  assert.equal(state.status, "collision");
  assert.deepEqual([state.x, state.y], [6, -1]);
  const otherSide = run("влево влево влево вниз вправо вверх");
  assert.equal(otherSide.status, "collision");
  assert.deepEqual([otherSide.x, otherSide.y], [4, 0]);
});

test("an infinite walk halts at the execution limit", () => {
  const state = run("нц пока справа свободно вправо кц");
  assert.equal(state.status, "limit");
  assert.ok(state.x > 100);
});

test("the check distinguishes missing and extra paint", () => {
  const state = run("закрасить влево влево влево закрасить");
  assert.equal(state.status, "mismatch");
  assert.equal(state.extra, 1);
  assert.equal(state.missing, state.field.targets.size - 1);
});

test("the first field matches the screenshot down to each wall edge", () => {
  const field = makeField(0);
  assert.deepEqual(field.start, [6, -1]);
  assert.deepEqual(field.walls, new Set([
    "h,0,0", "h,1,0", "h,4,0", "h,5,0", "h,6,0",
    "v,0,-1", "v,0,-2", "v,0,-3", "v,0,-6", "v,0,-7", "v,0,-8",
  ]));
  assert.deepEqual(field.targets, new Set([
    "0,-1", "1,-1", "4,-1", "5,-1", "6,-1", "0,-2", "0,-3", "0,-6", "0,-7", "0,-8",
  ]));
});

test("the robot can cross both gaps and move freely away from the wall", () => {
  const horizontal = run("влево влево влево вниз");
  assert.deepEqual([horizontal.x, horizontal.y], [3, 0]);
  const vertical = run("влево влево влево влево влево влево вверх вверх вверх влево");
  assert.deepEqual([vertical.x, vertical.y], [-1, -4]);
  const openSpace = run("вверх вправо");
  assert.deepEqual([openSpace.x, openSpace.y], [7, -2]);
});

test("the upper-right set starts with the new diagram", () => {
  const field = makeField(0, sets[1]);
  assert.deepEqual(field.start, [-7, 0]);
  assert.deepEqual(field.walls, new Set([
    "h,-7,0", "h,-6,0", "h,-5,0", "h,-4,0", "h,-2,0", "h,-1,0",
    "v,0,0", "v,0,1", "v,0,2", "v,0,5", "v,0,6",
  ]));
  assert.deepEqual(field.targets, new Set([
    "-7,0", "-6,0", "-5,0", "-4,0", "-2,0", "-1,0", "-1,1", "-1,2", "-1,5", "-1,6",
  ]));
});

test("the second set has an independent set of solvable variants", () => {
  const source = `нц пока справа свободно
  если не сверху свободно то
    закрасить
  все
  вправо
кц
нц пока не справа свободно
  закрасить
  вниз
кц
нц пока справа свободно
  вниз
кц
нц пока не справа свободно
  закрасить
  вниз
кц`;
  const set = sets[1];
  assert.ok(set.layouts.length > 1);
  for (let variant = 0; variant < set.layouts.length; variant++) {
    const result = run(source, variant, set);
    assert.equal(result.status, "passed");
    assert.deepEqual(result.painted, result.field.targets);
  }
});

const addedExamples = [
  {
    start: [0, -4],
    walls: "v,0,-4 v,0,-3 v,0,-2 v,0,-1 h,0,0 h,1,0 h,2,0 h,3,0 h,4,0 v,5,0 v,5,1 v,5,2 v,5,3",
    targets: "-1,-4 -1,-3 -1,-2 -1,-1 4,0 4,1 4,2 4,3",
    program: `вверх влево вниз
нц пока не справа свободно закрасить вниз кц
вправо
нц пока справа свободно вправо кц
нц пока не справа свободно закрасить вниз кц`,
  },
  {
    start: [-3, -1],
    walls: "h,-3,0 h,-2,0 h,-1,0 v,0,0 v,0,1 v,0,2 v,0,3 v,0,4 h,0,5 h,1,5 h,2,5",
    targets: "-3,-1 -2,-1 -1,-1 0,-1 0,0 0,1 0,2 0,3 0,4",
    program: `нц пока не снизу свободно закрасить вправо кц
закрасить вниз
нц пока не слева свободно и снизу свободно закрасить вниз кц
если не слева свободно то закрасить все`,
  },
  {
    start: [-4, -1],
    walls: "h,-4,0 h,-3,0 h,-2,0 h,-1,0 v,0,0 v,0,1 v,0,2",
    targets: "-4,-1 -3,-1 -2,-1 -1,-1 0,-1 0,0 0,1 0,2",
    program: `нц пока не снизу свободно закрасить вправо кц
закрасить вниз
нц пока не слева свободно закрасить вниз кц`,
  },
  {
    start: [1, -1],
    walls: "h,0,0 h,1,0 h,2,0 h,3,0 v,4,-1 h,4,-1 h,5,-1 h,6,-1 v,7,-2 h,7,-2 h,8,-2 h,9,-2 v,10,-3 h,10,-3 h,11,-3 h,12,-3 v,13,-4 h,13,-4 h,14,-4 h,15,-4",
    targets: "4,-2 5,-2 6,-2 7,-3 8,-3 9,-3 10,-4 11,-4 12,-4 13,-5 14,-5 15,-5",
    program: `нц пока справа свободно вправо кц
нц пока не справа свободно
  вверх вправо
  нц пока не снизу свободно и справа свободно закрасить вправо кц
  если не справа свободно то закрасить все
кц`,
  },
  {
    start: [0, 5],
    walls: "h,-4,0 h,-3,0 h,-2,0 h,-1,0 v,0,0 v,0,1 v,0,2 v,0,3 v,0,4 v,0,5",
    targets: "-4,-1 -3,-1 -2,-1 -1,-1 0,-1 0,0 0,1 0,2 0,3 0,4 0,5",
    program: `нц пока не слева свободно закрасить вверх кц
закрасить влево
нц пока не снизу свободно закрасить влево кц`,
  },
];

test("the first variant in each new set matches its diagram and expected paint", () => {
  addedExamples.forEach(({ start, walls, targets }, index) => {
    const set = sets[index + 2];
    const field = makeField(0, set);
    assert.deepEqual(field.start, start, set.label);
    assert.deepEqual(field.walls, new Set(walls.split(" ")), set.label);
    assert.deepEqual(field.targets, new Set(targets.split(" ")), set.label);
  });
});

test("a single program per new set solves all its variants", () => {
  addedExamples.forEach(({ program }, index) => {
    const set = sets[index + 2];
    assert.ok(set.layouts.length > 1, set.label);
    set.layouts.forEach((_, variant) => {
      assert.equal(run(program, variant, set).status, "passed", `${set.label}, field ${variant + 1}`);
    });
  });
});

test("the staircase approach remains a wall beyond the initial viewport", () => {
  const set = sets[5];
  const result = run("влево влево влево если не снизу свободно то вниз все", 0, set);
  assert.equal(result.status, "collision");
  assert.equal(result.hit, "h,-2,0");
  assert.deepEqual([result.x, result.y], [-2, -1]);
});

const latestExamples = [
  {
    start: [5, 3], edges: 20, targets: "0,6 1,6 2,6 3,6 4,6",
    program: `нц пока слева свободно влево кц
нц пока не слева свободно вниз кц
закрасить влево
нц пока не сверху свободно закрасить влево кц`,
  },
  {
    start: [-3, -1], edges: 11, targets: "0,0 0,1 0,2 0,3 0,4 1,4 2,4",
    program: `нц пока не снизу свободно вправо кц
вниз
нц пока снизу свободно закрасить вниз кц
нц пока не снизу свободно закрасить вправо кц`,
  },
  {
    start: [0, 0], edges: 20, targets: "3,0 3,1 3,2 3,3 3,4 3,5 0,5 1,5 2,5",
    program: `нц пока справа свободно вправо кц
нц пока снизу свободно закрасить вниз кц
нц пока слева свободно закрасить влево кц
закрасить`,
  },
  {
    start: [0, 0], edges: 20, targets: "0,0 1,0 2,0 3,0 0,5 1,5 2,5 3,5",
    program: `закрасить
нц пока справа свободно вправо закрасить кц
нц пока снизу свободно вниз кц
закрасить
нц пока слева свободно влево закрасить кц`,
  },
  {
    start: [0, 0], edges: 15, targets: "0,0 1,0 2,0 2,1 2,2 -1,3 -1,4 -1,5 -1,6 0,6 1,6 2,6", marked: [-1, 6],
    program: `нц пока справа свободно закрасить вправо кц
нц пока снизу свободно закрасить вниз кц
закрасить
нц пока не снизу свободно влево кц
вниз закрасить
нц пока не справа свободно вниз закрасить кц
вправо
нц пока не сверху свободно закрасить вправо кц`,
  },
  {
    start: [-1, 0], edges: 15, targets: "-1,0 -1,1 -1,2 -1,3 0,3 1,3 2,3 3,0 4,0 5,0 5,1 5,2", marked: [-1, 3],
    program: `закрасить
нц пока не справа свободно вниз закрасить кц
вправо
нц пока не сверху свободно закрасить вправо кц
нц пока сверху свободно вверх кц
нц пока справа свободно закрасить вправо кц
нц пока не справа свободно закрасить вниз кц`,
  },
];

test("the six new starter fields match the reference diagrams", () => {
  assert.equal(sets.length, 13);
  latestExamples.forEach(({ start, edges, targets, marked }, index) => {
    const set = sets[index + 7];
    const field = makeField(0, set);
    assert.deepEqual(field.start, start, set.label);
    assert.equal(field.walls.size, edges, set.label);
    assert.deepEqual(field.targets, new Set(targets.split(" ")), set.label);
    assert.deepEqual(field.markedTarget, marked, set.label);
  });
});

test("reference programs solve every layout for each of the six new tasks", () => {
  latestExamples.forEach(({ program }, index) => {
    const set = sets[index + 7];
    set.layouts.forEach((_, variant) => {
      assert.equal(run(program, variant, set).status, "passed", `${set.label}, field ${variant + 1}`);
    });
  });
});
