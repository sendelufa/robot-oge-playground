"use strict";

const BoardView = (() => {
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

  function cameraFor(field, minimum = 10) {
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
    const cols = Math.max(minimum, maxX - minX + 3);
    const rows = Math.max(minimum, maxY - minY + 2);
    return { x: Math.floor((maxX + minX - cols) / 2), y: Math.floor((maxY + minY - rows) / 2), cols, rows };
  }

  function wallCoordinates(wall) {
    const [axis, x, y] = wall.split(",");
    return [axis, Number(x), Number(y)];
  }

  const droplets = [
    [-.56, -.21, .080, "jade"], [-.35, -.59, .095, "wall"],
    [-.12, -.77, .100, "jade"], [.18, -.62, .118, "jade"],
    [.49, -.48, .073, "amber"], [.71, -.31, .092, "jade"],
    [.56, .06, .095, "wall"], [-.65, .12, .077, "amber"],
  ];

  function drawSpray(ctx, centerX, centerY, cell, progress) {
    ctx.save();
    const travel = 1 - (1 - progress) ** 2;
    const originY = centerY - cell * .25;
    for (const [dx, dy, size, shade] of droplets) {
      const x = centerX + dx * cell * travel;
      const y = originY + cell * (dy * travel + .25 * progress ** 2);
      const side = Math.max(1.2, cell * size * (1 - progress * .45));
      ctx.globalAlpha = (1 - progress) ** 1.3;
      ctx.fillStyle = fieldColors[shade];
      ctx.fillRect(x - side / 2, y - side / 2, side, side);
    }
    ctx.restore();
  }

  function draw(canvas, field, camera, { position = field.start, painted, hit, sprays = [] } = {}) {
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
    const [rx, ry] = position;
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
    ctx.fillStyle = fieldColors.jade;
    for (const value of painted ?? []) {
      const [x, y] = value.split(",").map(Number);
      if (!onBoard(x, y)) continue;
      const spray = sprays.find(effect => effect.fresh && effect.x === x && effect.y === y);
      ctx.globalAlpha = spray ? Math.min(1, .35 + spray.progress * 1.8) : 1;
      ctx.fillRect(pointX(x), pointY(y), cell, cell);
    }

    ctx.globalAlpha = 1;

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
    if (hit) {
      const [axis, x, y] = wallCoordinates(hit);
      ctx.strokeStyle = fieldColors.error;
      ctx.beginPath();
      segment(x, y, x + Number(axis === "h"), y + Number(axis === "v"));
      ctx.stroke();
    }

    for (const spray of sprays) {
      drawSpray(ctx, pointX(spray.x + .5), pointY(spray.y + .5), cell, spray.progress);
    }

    const idealPixel = cell * .76 * pixelRatio / 15;
    const pixel = (Math.floor(idealPixel) || idealPixel) / pixelRatio;
    const spriteX = Math.round((pointX(rx + .5) - 7.5 * pixel) * pixelRatio) / pixelRatio;
    const spriteY = Math.round((pointY(ry + .5) - 7.5 * pixel) * pixelRatio) / pixelRatio;
    for (const [x, y, w, h, shade] of robotPixels) {
      ctx.fillStyle = hit && shade === "jade" ? fieldColors.error : fieldColors[shade];
      ctx.fillRect(spriteX + x * pixel, spriteY + y * pixel, w * pixel, h * pixel);
    }
    ctx.restore();
  }

  return { cameraFor, draw };
})();
