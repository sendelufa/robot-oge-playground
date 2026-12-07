"use strict";

const Fields = (() => {
  const sets = [
    {
      id: "gap-corner-lower-left",
      label: "Угол снизу слева",
      title: "Стена с одним поворотом",
      target: "Закрасьте клетки вплотную над горизонтальной частью стены и справа от вертикальной. Клетки напротив разрывов оставьте пустыми.",
      detail: "Робот начинает у правого конца стены. В каждой части стены есть один разрыв.",
      build: cornerWithGaps,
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
      id: "gap-corner-upper-right",
      label: "Угол сверху справа",
      title: "Стена с одним поворотом",
      target: "Закрасьте клетки вплотную под горизонтальной частью стены и слева от вертикальной. Клетки напротив разрывов оставьте пустыми.",
      detail: "Робот начинает у левого конца стены. В каждой части стены есть один разрыв.",
      build: layout => cornerWithGaps(layout, true),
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
    {
      id: "two-vertical-walls",
      label: "Две вертикальные стены",
      target: "Закрасьте клетки, примыкающие слева к обоим вертикальным участкам стены.",
      detail: "Горизонтальный участок соединяет низ левой стены с верхом правой. Робот стоит справа у верхнего конца левой стены.",
      build: joinedVerticalWalls,
      layouts: [[4, 5, 4], [2, 4, 6], [6, 2, 3], [3, 7, 2], [1, 1, 1]],
    },
    {
      id: "two-turns-upper",
      label: "Стена с двумя поворотами",
      target: "Закрасьте клетки над верхним горизонтальным участком и справа от вертикального. Закрасьте также клетку снаружи верхнего угла.",
      detail: "Стена идёт вправо, вниз, затем снова вправо. Робот начинает над левым краем верхнего участка.",
      build: outsideCorner,
      layouts: [[3, 5, 3], [5, 2, 4], [2, 7, 1], [6, 4, 2], [1, 1, 5]],
    },
    {
      id: "solid-corner-horizontal",
      label: "Сплошной угол · старт у горизонтали",
      title: "Сплошной угол",
      target: "Закрасьте клетки над горизонтальной стеной, справа от вертикальной и снаружи угла.",
      detail: "Робот начинает над левым краем горизонтальной стены. Длины участков меняются от варианта к варианту.",
      build: outsideCorner,
      layouts: [[4, 3], [2, 6], [7, 2], [5, 5], [1, 1]],
    },
    {
      id: "staircase",
      label: "Лестница вверх",
      target: "Закрасьте клетки непосредственно над ступенями. Клетки над участком стены до первой ступени оставьте пустыми.",
      detail: "Робот стоит перед подъёмом. Стена продолжается влево без конца. Ширина ступени — 3 клетки, высота — 1.",
      build: staircase,
      layouts: [[4, 4, 1], [3, 2, -1], [5, 3, 3], [3, 1, 1], [4, 5, 0]],
    },
    {
      id: "solid-corner-vertical",
      label: "Сплошной угол · старт у вертикали",
      title: "Сплошной угол",
      target: "Закрасьте клетки над горизонтальной стеной, справа от вертикальной и снаружи угла.",
      detail: "Робот начинает справа у нижнего края вертикальной стены. Длины участков меняются от варианта к варианту.",
      build: layout => outsideCorner(layout, true),
      layouts: [[4, 6], [6, 3], [2, 8], [5, 4], [1, 1]],
    },
    {
      id: "rectangle-outside-bottom",
      label: "Прямоугольник · снаружи снизу",
      target: "Закрасьте клетки снаружи под нижней стеной и клетку по диагонали от правого нижнего угла.",
      detail: "Робот стартует справа от прямоугольника, на уровне одной из его строк.",
      build: outsideRectangle,
      layouts: [[4, 6, 1, 3], [2, 4, 0, 0], [7, 3, 0, 2], [5, 7, 2, 6], [1, 1, 0, 0]],
    },
    {
      id: "two-turns-lower",
      label: "Стена с двумя поворотами · снизу",
      target: "Закрасьте клетки справа от вертикального участка и над нижним горизонтальным участком.",
      detail: "Стена идёт вправо, вниз, затем снова вправо. Робот начинает над левым краем первого участка.",
      build: lowerOffsetWall,
      layouts: [[3, 5, 3], [5, 2, 4], [2, 7, 1], [6, 4, 2], [1, 1, 5]],
    },
    {
      id: "rectangle-right-bottom",
      label: "Прямоугольник · справа и снизу",
      target: "Закрасьте клетки внутри прямоугольника вдоль правой и нижней стен.",
      detail: "Робот начинает в верхней левой клетке прямоугольника.",
      build: ([width, height]) => rectangle(width, height, [0, 0], { right: "left", bottom: "above" }),
      layouts: [[4, 6], [2, 3], [6, 2], [3, 8], [1, 4]],
    },
    {
      id: "rectangle-top-bottom",
      label: "Прямоугольник · сверху и снизу",
      target: "Закрасьте клетки внутри прямоугольника вдоль верхней и нижней стен.",
      detail: "Робот начинает в верхней левой клетке прямоугольника.",
      build: ([width, height]) => rectangle(width, height, [0, 0], { top: "below", bottom: "above" }),
      layouts: [[4, 6], [2, 5], [7, 2], [5, 1], [1, 3]],
    },
    {
      id: "vertical-snake",
      label: "Вертикальная змейка",
      target: "Закрасьте клетки под первым и пятым участками и слева от второго и четвёртого. Закрасьте также клетку X.",
      detail: "Стена идёт вправо, вниз, влево, вниз и вправо. Робот начинает под левым краем верхнего участка.",
      build: verticalSnake,
      layouts: [[3, 3, 3, 3, 3], [5, 2, 2, 4, 4], [2, 4, 5, 2, 3], [4, 5, 4, 1, 5], [1, 1, 1, 1, 1]],
    },
    {
      id: "horizontal-snake",
      label: "Горизонтальная змейка",
      target: "Закрасьте клетки слева от первого и пятого участков и под вторым и четвёртым. Закрасьте также клетку X.",
      detail: "Стена идёт вниз, вправо, вверх, вправо и вниз. Робот начинает слева у верхнего края первого участка.",
      build: horizontalSnake,
      layouts: [[3, 3, 3, 3, 3], [5, 2, 2, 4, 4], [2, 4, 5, 2, 3], [4, 5, 4, 1, 5], [1, 1, 1, 1, 1]],
    },
  ];

  function makeField(variant, set = sets[0]) {
    return set.build(set.layouts[variant]);
  }

  function cornerWithGaps(layout, turned = false) {
    const [width, height, horizontalGap, horizontalGapWidth, verticalGap, verticalGapHeight] = layout;
    const walls = new Set();
    const targets = new Set();

    // A half-turn fixes the corner grid lines and maps cell index n to -n - 1.
    const cell = turned ? index => -index - 1 : index => index;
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

  function addSegment(field, axis, x, y, length, paintSide) {
    for (let offset = 0; offset < length; offset++) {
      const edgeX = axis === "h" ? x + offset : x;
      const edgeY = axis === "v" ? y + offset : y;
      field.walls.add(`${axis},${edgeX},${edgeY}`);
      if (paintSide) {
        const paintX = edgeX - Number(paintSide === "left");
        const paintY = edgeY - Number(paintSide === "above");
        field.targets.add(`${paintX},${paintY}`);
      }
    }
  }

  function joinedVerticalWalls([leftHeight, width, rightHeight]) {
    const field = { walls: new Set(), targets: new Set(), start: [0, -leftHeight] };
    addSegment(field, "v", 0, -leftHeight, leftHeight, "left");
    addSegment(field, "h", 0, 0, width);
    addSegment(field, "v", width, 0, rightHeight, "left");
    return field;
  }

  function outsideCorner([width, height, lowerWidth = 0], startAtBottom = false) {
    const start = startAtBottom ? [0, height - 1] : [-width, -1];
    const field = { walls: new Set(), targets: new Set(["0,-1"]), start };
    addSegment(field, "h", -width, 0, width, "above");
    addSegment(field, "v", 0, 0, height, "right");
    addSegment(field, "h", 0, height, lowerWidth);
    return field;
  }

  function staircase([approach, steps, startX]) {
    const field = {
      walls: new Set(),
      targets: new Set(),
      start: [startX, -1],
      leftwardWall: { x: 0, y: 0 },
    };
    const treadWidth = 3;
    addSegment(field, "h", 0, 0, approach);
    for (let step = 0; step < steps; step++) {
      const x = approach + step * treadWidth;
      const y = -step - 1;
      addSegment(field, "v", x, y, 1);
      addSegment(field, "h", x, y, treadWidth, "above");
    }
    return field;
  }

  function rectangle(width, height, start, paint) {
    const field = { walls: new Set(), targets: new Set(), start };
    addSegment(field, "h", 0, 0, width, paint.top);
    addSegment(field, "h", 0, height, width, paint.bottom);
    addSegment(field, "v", 0, 0, height);
    addSegment(field, "v", width, 0, height, paint.right);
    return field;
  }

  function outsideRectangle([width, height, distance, row]) {
    const field = rectangle(width, height, [width + distance, row], { bottom: "below" });
    field.targets.add(`${width},${height}`);
    return field;
  }

  function lowerOffsetWall([upperWidth, height, lowerWidth]) {
    const field = { walls: new Set(), targets: new Set(), start: [-upperWidth, -1] };
    addSegment(field, "h", -upperWidth, 0, upperWidth);
    addSegment(field, "v", 0, 0, height, "right");
    addSegment(field, "h", 0, height, lowerWidth, "above");
    return field;
  }

  function verticalSnake([topWidth, upperHeight, middleWidth, lowerHeight, bottomWidth]) {
    const left = topWidth - middleWidth;
    const bottom = upperHeight + lowerHeight;
    const field = { walls: new Set(), targets: new Set(), start: [0, 0], markedTarget: [left - 1, bottom] };
    addSegment(field, "h", 0, 0, topWidth, "below");
    addSegment(field, "v", topWidth, 0, upperHeight, "left");
    addSegment(field, "h", left, upperHeight, middleWidth);
    addSegment(field, "v", left, upperHeight, lowerHeight, "left");
    addSegment(field, "h", left, bottom, bottomWidth, "below");
    field.targets.add(field.markedTarget.join(","));
    return field;
  }

  function horizontalSnake([leftHeight, bottomWidth, middleHeight, topWidth, rightHeight]) {
    const top = leftHeight - middleHeight;
    const right = bottomWidth + topWidth;
    const field = { walls: new Set(), targets: new Set(), start: [-1, 0], markedTarget: [-1, leftHeight] };
    addSegment(field, "v", 0, 0, leftHeight, "left");
    addSegment(field, "h", 0, leftHeight, bottomWidth, "below");
    addSegment(field, "v", bottomWidth, top, middleHeight);
    addSegment(field, "h", bottomWidth, top, topWidth, "below");
    addSegment(field, "v", right, top, rightHeight, "left");
    field.targets.add(field.markedTarget.join(","));
    return field;
  }

  return { sets, makeField };
})();

if (typeof module !== "undefined") module.exports = Fields;
