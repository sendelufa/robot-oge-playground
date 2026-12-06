"use strict";

const Fields = (() => {
  const sets = [
    {
      label: "Угол снизу слева",
      horizontalSide: "над",
      verticalSide: "справа",
      startEnd: "правого",
      turned: false,
      layouts: [
        [7, 8, 2, 2, 3, 2],
        [5, 6, 1, 2, 1, 1],
        [9, 5, 1, 4, 2, 2],
        [6, 8, 4, 1, 1, 4],
        [4, 4, 1, 2, 1, 2],
        [10, 7, 6, 3, 4, 2],
        [3, 3, 1, 1, 1, 1],
        [8, 10, 3, 2, 7, 2],
      ],
    },
    {
      label: "Угол сверху справа",
      horizontalSide: "под",
      verticalSide: "слева",
      startEnd: "левого",
      turned: true,
      layouts: [
        [7, 7, 2, 1, 3, 2],
        [6, 9, 1, 3, 4, 2],
        [8, 6, 4, 2, 1, 3],
        [5, 4, 2, 2, 1, 1],
        [9, 7, 1, 5, 5, 1],
        [4, 8, 2, 1, 3, 3],
        [3, 5, 1, 1, 1, 3],
        [10, 5, 6, 2, 2, 2],
      ],
    },
  ];

  function makeField(variant, set = sets[0]) {
    const [width, height, horizontalGap, horizontalGapWidth, verticalGap, verticalGapHeight] = set.layouts[variant];
    const walls = new Set();
    const targets = new Set();

    // A half-turn fixes the corner grid lines and maps cell index n to -n - 1.
    const cell = set.turned ? index => -index - 1 : index => index;
    for (let distance = 0; distance < width; distance++) {
      if (distance >= horizontalGap && distance < horizontalGap + horizontalGapWidth) continue;
      const x = cell(distance);
      walls.add(`h,${x},0`);
      targets.add(`${x},${cell(-1)}`);
    }
    for (let distance = 0; distance < height; distance++) {
      if (distance >= verticalGap && distance < verticalGap + verticalGapHeight) continue;
      const y = cell(-distance - 1);
      walls.add(`v,0,${y}`);
      targets.add(`${cell(0)},${y}`);
    }
    return { walls, targets, start: [cell(width - 1), cell(-1)] };
  }

  return { sets, makeField };
})();

if (typeof module !== "undefined") module.exports = Fields;
