/**
 * Procedural pixel twilight extracted from the original Mnemos door-arcade.
 *
 * The renderer deliberately works at a low internal resolution and lets the
 * browser upscale the canvas with hard edges. It owns no page content or UI.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {{
 *   pixelScale?: number,
 *   reducedMotion?: boolean,
 *   getViewport?: () => { width: number, height: number }
 * }} [options]
 */
export function createProceduralSunset(canvas, options = {}) {
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new TypeError("createProceduralSunset requires a canvas element");
  }

  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    throw new Error("The procedural sunset requires a 2D canvas context");
  }

  const pixelScale = options.pixelScale ?? 3.2;
  const viewport = options.getViewport ?? (() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
  const followsSystemMotion = typeof options.reducedMotion !== "boolean";

  let reducedMotion = followsSystemMotion
    ? Boolean(reducedMotionQuery?.matches)
    : options.reducedMotion;
  let width = 0;
  let height = 0;
  let internalWidth = 0;
  let internalHeight = 0;
  let horizon = 0;
  let portrait = false;
  let sky = null;
  let stars = [];
  let motes = [];
  let constellations = [];
  let mouseX = 0;
  let mouseY = 0;
  let currentMouseX = 0;
  let currentMouseY = 0;
  let shootingStar = null;
  let animationFrame = 0;
  let started = false;
  let destroyed = false;

  const STOPS = [
    [0.00, [10, 10, 30]],
    [0.32, [22, 18, 52]],
    [0.56, [44, 30, 76]],
    [0.72, [104, 56, 84]],
    [0.83, [182, 96, 62]],
    [0.90, [236, 160, 82]],
    [1.00, [58, 32, 46]],
  ];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const LEVELS = 6;

  const auroras = [
    { y: 0.22, amp: [9, 4], f: [0.016, 0.041], sp: [0.00020, -0.00034], h: 20, col: [134, 230, 164], a: 0.30, sprite: null },
    { y: 0.34, amp: [12, 3.5], f: [0.011, 0.048], sp: [-0.00015, 0.00036], h: 26, col: [104, 206, 198], a: 0.21, sprite: null },
    { y: 0.15, amp: [6, 2.5], f: [0.026, 0.060], sp: [0.00029, -0.00022], h: 14, col: [150, 140, 214], a: 0.13, sprite: null },
  ];

  canvas.setAttribute("aria-hidden", "true");
  canvas.style.imageRendering = "pixelated";
  canvas.style.display = "block";
  context.imageSmoothingEnabled = false;

  function gradientAt(t) {
    if (t <= 0) return STOPS[0][1];
    for (let index = 1; index < STOPS.length; index += 1) {
      if (t <= STOPS[index][0]) {
        const before = STOPS[index - 1];
        const after = STOPS[index];
        const fraction = (t - before[0]) / (after[0] - before[0]);
        return [
          before[1][0] + (after[1][0] - before[1][0]) * fraction,
          before[1][1] + (after[1][1] - before[1][1]) * fraction,
          before[1][2] + (after[1][2] - before[1][2]) * fraction,
        ];
      }
    }
    return STOPS[STOPS.length - 1][1];
  }

  function ditherChannel(channel, x, y) {
    const normalized = channel / 255 * (LEVELS - 1);
    const lower = Math.floor(normalized);
    const fraction = normalized - lower;
    const threshold = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    const quantized = fraction > threshold ? lower + 1 : lower;
    return Math.round(quantized / (LEVELS - 1) * 255);
  }

  function buildSky() {
    sky = document.createElement("canvas");
    sky.width = internalWidth;
    sky.height = internalHeight;
    const skyContext = sky.getContext("2d");
    const image = skyContext.createImageData(internalWidth, internalHeight);
    const data = image.data;
    let pointer = 0;

    for (let y = 0; y < internalHeight; y += 1) {
      const base = gradientAt(y / internalHeight);
      for (let x = 0; x < internalWidth; x += 1) {
        data[pointer] = ditherChannel(base[0], x, y);
        data[pointer + 1] = ditherChannel(base[1], x, y);
        data[pointer + 2] = ditherChannel(base[2], x, y);
        data[pointer + 3] = 255;
        pointer += 4;
      }
    }
    skyContext.putImageData(image, 0, 0);
  }

  function randomBetween(minimum, maximum) {
    return minimum + Math.random() * (maximum - minimum);
  }

  function seedField() {
    horizon = Math.floor(internalHeight * 0.82);
    stars = [];
    const starCount = Math.floor(internalWidth * internalHeight / 360);
    for (let index = 0; index < starCount; index += 1) {
      stars.push({
        x: Math.random() * internalWidth,
        y: Math.random() * horizon * 0.98,
        depth: randomBetween(0.25, 1),
        big: Math.random() < 0.05,
        alpha: randomBetween(0.25, 0.9),
        twinkle: Math.random() * 6.28,
        twinkleSpeed: randomBetween(0.6, 1.8),
        warm: Math.random() < 0.16,
      });
    }

    motes = [];
    const moteCount = Math.floor(internalWidth / 16);
    for (let index = 0; index < moteCount; index += 1) {
      motes.push({
        x: Math.random() * internalWidth,
        y: Math.random() * horizon,
        velocityY: randomBetween(0.03, 0.12),
        velocityX: randomBetween(-0.04, 0.04),
        radius: Math.random() < 0.3 ? 2 : 1,
        phase: Math.random() * 6.28,
        phaseSpeed: randomBetween(0.4, 1.1),
        warm: Math.random() < 0.4,
      });
    }

    constellations = [];
    const brightStars = [];
    for (let index = 0; index < stars.length; index += 1) {
      if (stars[index].big) brightStars.push(index);
    }
    const maximumDistance = (internalWidth * 0.15) ** 2;
    for (let index = 0; index < brightStars.length; index += 1) {
      const start = stars[brightStars[index]];
      let nearest = -1;
      let nearestDistance = Number.POSITIVE_INFINITY;
      for (let candidate = 0; candidate < brightStars.length; candidate += 1) {
        if (candidate === index) continue;
        const end = stars[brightStars[candidate]];
        const deltaX = start.x - end.x;
        const deltaY = start.y - end.y;
        const distance = deltaX * deltaX + deltaY * deltaY;
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = brightStars[candidate];
        }
      }
      if (nearest >= 0 && nearestDistance < maximumDistance) {
        constellations.push([brightStars[index], nearest]);
      }
    }
  }

  function pixel(x, y, pixelWidth = 1, pixelHeight = 1) {
    context.fillRect(x | 0, y | 0, pixelWidth, pixelHeight);
  }

  function disc(centerX, centerY, radius) {
    const x = centerX | 0;
    const y = centerY | 0;
    const roundedRadius = Math.round(radius);
    for (let row = -roundedRadius; row <= roundedRadius; row += 1) {
      const span = Math.floor(Math.sqrt(roundedRadius * roundedRadius - row * row));
      context.fillRect(x - span, y + row, span * 2 + 1, 1);
    }
  }

  function drawMoon() {
    const moonX = Math.round(internalWidth * 0.74 + currentMouseX * 3);
    const moonY = Math.round(internalHeight * 0.22 + currentMouseY * 2);
    const radius = Math.max(7, Math.round(internalHeight * 0.05));

    context.globalCompositeOperation = "lighter";
    for (let glow = 6; glow >= 1; glow -= 1) {
      context.fillStyle = `rgba(236,230,202,${(0.055 * glow / 6).toFixed(3)})`;
      disc(moonX, moonY, radius + glow * 3);
    }
    context.globalCompositeOperation = "source-over";
    context.fillStyle = "#efe9d2";
    disc(moonX, moonY, radius);
    context.fillStyle = "rgba(198,190,158,.5)";
    pixel(moonX - radius * 0.32, moonY - radius * 0.14, 2, 2);
    pixel(moonX + radius * 0.26, moonY + radius * 0.22);
    pixel(moonX - radius * 0.04, moonY + radius * 0.42);
    pixel(moonX + radius * 0.12, moonY - radius * 0.36);
  }

  function drawPine(x, base, pineHeight) {
    context.fillStyle = "#06050d";
    for (let index = 0; index < pineHeight; index += 1) {
      const pineWidth = Math.round((index / pineHeight) * pineHeight * 0.6) + 1;
      context.fillRect(x - pineWidth, base - pineHeight + index, pineWidth * 2 + 1, 1);
    }
    context.fillRect(x - 1, base, 2, 3);
  }

  function drawHorizon(time) {
    const horizonY = horizon | 0;

    context.fillStyle = "#0a0817";
    for (let x = 0; x < internalWidth; x += 1) {
      const ridge = horizonY - (2 + Math.sin(x * 0.02 + 1) * 2 + Math.sin(x * 0.006) * 2.4);
      context.fillRect(x, ridge | 0, 1, horizonY - (ridge | 0) + 1);
    }
    context.fillStyle = "rgba(242,179,94,.16)";
    for (let x = 0; x < internalWidth; x += 1) {
      const ridge = horizonY - (2 + Math.sin(x * 0.02 + 1) * 2 + Math.sin(x * 0.006) * 2.4);
      context.fillRect(x, ridge | 0, 1, 1);
    }

    let windowGladeX = 0;
    let windowGladeAlpha = 0;
    if (!portrait) {
      const buildingWidth = Math.round(internalHeight * 0.072);
      const buildingHeight = Math.round(internalHeight * 0.060);
      const buildingX = Math.floor(internalWidth * 0.295);
      const buildingY = horizonY - buildingHeight;
      context.fillStyle = "#080614";
      context.fillRect(buildingX, buildingY, buildingWidth, buildingHeight);

      const roofHeight = Math.round(buildingWidth * 0.46);
      const roofApex = buildingX + Math.round(buildingWidth / 2);
      context.fillStyle = "#060410";
      for (let roofY = 0; roofY <= roofHeight; roofY += 1) {
        const halfWidth = Math.round((1 - roofY / roofHeight) * (buildingWidth / 2 + 2));
        context.fillRect(roofApex - halfWidth, buildingY - roofY, halfWidth * 2 + 1, 1);
      }

      context.globalCompositeOperation = "lighter";
      context.fillStyle = "rgba(150,162,212,.13)";
      for (let roofY = 0; roofY <= roofHeight; roofY += 1) {
        const halfWidth = Math.round((1 - roofY / roofHeight) * (buildingWidth / 2 + 2));
        context.fillRect(roofApex + halfWidth, buildingY - roofY, 1, 1);
      }
      context.fillRect(buildingX + buildingWidth - 1, buildingY, 1, buildingHeight);
      context.globalCompositeOperation = "source-over";

      const windowWidth = Math.max(4, Math.round(buildingWidth * 0.40));
      const windowX = buildingX + Math.round((buildingWidth - windowWidth) / 2);
      const windowY = buildingY + Math.round(buildingHeight * 0.30);
      const windowAlpha = reducedMotion
        ? 0.9
        : 0.66 + 0.34 * (0.5 + 0.5 * Math.sin(time * 0.0019));
      context.globalCompositeOperation = "lighter";
      context.fillStyle = `rgba(244,188,104,${(0.11 * windowAlpha).toFixed(3)})`;
      context.fillRect(windowX - 2, windowY - 2, windowWidth + 4, windowWidth + 4);
      context.fillStyle = `rgba(244,188,104,${(0.06 * windowAlpha).toFixed(3)})`;
      context.fillRect(windowX - 3, windowY - 3, windowWidth + 6, windowWidth + 6);
      context.globalCompositeOperation = "source-over";
      context.fillStyle = "#05030b";
      context.fillRect(windowX - 1, windowY - 1, windowWidth + 2, windowWidth + 2);
      context.fillStyle = `rgba(247,201,120,${windowAlpha.toFixed(3)})`;
      context.fillRect(windowX, windowY, windowWidth, windowWidth);
      context.fillStyle = "rgba(18,11,7,.8)";
      context.fillRect(windowX + Math.floor(windowWidth / 2), windowY, 1, windowWidth);
      context.fillRect(windowX, windowY + Math.floor(windowWidth / 2), windowWidth, 1);
      windowGladeX = windowX + windowWidth / 2;
      windowGladeAlpha = windowAlpha;

      drawPine(Math.floor(internalWidth * 0.62), horizonY, Math.round(internalHeight * 0.055));
      drawPine(Math.floor(internalWidth * 0.68), horizonY, Math.round(internalHeight * 0.042));
    }

    const waterHeight = internalHeight - horizonY;
    if (portrait || waterHeight < 6) {
      context.fillStyle = "#06040e";
      context.fillRect(0, horizonY, internalWidth, waterHeight + 1);
      return;
    }

    for (let waterY = 0; waterY < waterHeight; waterY += 1) {
      const offset = reducedMotion
        ? 0
        : Math.round(Math.sin(waterY * 0.6 + time * 0.0022) * (0.6 + waterY * 0.14));
      const sourceY = Math.max(0, horizonY - 1 - Math.round(waterY * 0.92));
      context.drawImage(canvas, 0, sourceY, internalWidth, 1, offset, horizonY + waterY, internalWidth, 1);
    }

    const waterGradient = context.createLinearGradient(0, horizonY, 0, internalHeight);
    waterGradient.addColorStop(0, "rgba(9,9,28,.40)");
    waterGradient.addColorStop(0.45, "rgba(7,7,20,.66)");
    waterGradient.addColorStop(1, "rgba(4,4,12,.94)");
    context.fillStyle = waterGradient;
    context.fillRect(0, horizonY, internalWidth, waterHeight);

    context.globalCompositeOperation = "lighter";
    context.fillStyle = "rgba(242,179,94,.12)";
    context.fillRect(0, horizonY, internalWidth, 1);
    const moonX = Math.round(internalWidth * 0.74 + currentMouseX * 3);
    for (let glintY = 0; glintY < waterHeight; glintY += 1) {
      if (Math.sin(glintY * 0.9 + time * 0.004) > -0.15) {
        const glintWidth = 3 + glintY * 0.22;
        const sway = Math.sin(glintY * 0.5 + time * 0.003) * 2;
        context.fillStyle = `rgba(238,232,205,${((1 - glintY / waterHeight) * 0.15).toFixed(3)})`;
        context.fillRect(
          Math.round(moonX - glintWidth / 2 + sway),
          horizonY + glintY,
          Math.max(1, Math.round(glintWidth)),
          1,
        );
      }
    }

    if (windowGladeAlpha > 0) {
      for (let gladeY = 0; gladeY < waterHeight; gladeY += 1) {
        if (Math.sin(gladeY * 1.05 + time * 0.005) > 0.05) {
          const sway = Math.sin(gladeY * 0.6 + time * 0.0035) * 1.4;
          context.fillStyle = `rgba(245,196,110,${((1 - gladeY / waterHeight) * 0.16 * windowGladeAlpha).toFixed(3)})`;
          context.fillRect(Math.round(windowGladeX - 1 + sway), horizonY + gladeY, 2, 1);
        }
      }
    }
    context.globalCompositeOperation = "source-over";
  }

  function makeCurtain(color, curtainHeight) {
    const curtain = document.createElement("canvas");
    curtain.width = 1;
    curtain.height = curtainHeight * 2;
    const curtainContext = curtain.getContext("2d");
    const curtainGradient = curtainContext.createLinearGradient(0, 0, 0, curtainHeight * 2);
    curtainGradient.addColorStop(0, `rgba(${color[0]},${color[1]},${color[2]},0)`);
    curtainGradient.addColorStop(0.5, `rgba(${color[0]},${color[1]},${color[2]},1)`);
    curtainGradient.addColorStop(1, `rgba(${color[0]},${color[1]},${color[2]},0)`);
    curtainContext.fillStyle = curtainGradient;
    curtainContext.fillRect(0, 0, 1, curtainHeight * 2);
    return curtain;
  }

  function drawAurora(time) {
    context.globalCompositeOperation = "lighter";
    for (let row = 0; row < auroras.length; row += 1) {
      const aurora = auroras[row];
      if (!aurora.sprite) aurora.sprite = makeCurtain(aurora.col, aurora.h);
      const base = aurora.y * horizon;
      for (let x = 0; x < internalWidth; x += 1) {
        const center = base
          + aurora.amp[0] * Math.sin(x * aurora.f[0] + time * aurora.sp[0])
          + aurora.amp[1] * Math.sin(x * aurora.f[1] + time * aurora.sp[1]);
        const shimmer = aurora.a * (0.5 + 0.5 * Math.sin(x * 0.06 + time * 0.0009 + row * 2));
        if (shimmer <= 0.002) continue;
        context.globalAlpha = shimmer;
        context.drawImage(aurora.sprite, x | 0, (center - aurora.h) | 0);
      }
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
  }

  function maybeDrawShootingStar() {
    if (reducedMotion) return;
    if (!shootingStar && Math.random() < 0.0026) {
      shootingStar = {
        x: randomBetween(internalWidth * 0.12, internalWidth * 0.88),
        y: randomBetween(internalWidth * 0.02, horizon * 0.42),
        velocityX: randomBetween(1.7, 2.7) * (Math.random() < 0.5 ? -1 : 1),
        velocityY: randomBetween(0.7, 1.4),
        life: 0,
        maximumLife: Math.round(randomBetween(20, 36)),
      };
    }
    if (!shootingStar) return;

    shootingStar.life += 1;
    context.globalCompositeOperation = "lighter";
    for (let index = 0; index < 9; index += 1) {
      const alpha = (1 - index / 9)
        * Math.min(1, shootingStar.life / 4)
        * (1 - shootingStar.life / shootingStar.maximumLife);
      if (alpha <= 0) continue;
      context.fillStyle = `rgba(222,232,255,${(alpha * 0.95).toFixed(3)})`;
      context.fillRect(
        (shootingStar.x - shootingStar.velocityX * index) | 0,
        (shootingStar.y - shootingStar.velocityY * index) | 0,
        1,
        1,
      );
    }
    context.globalCompositeOperation = "source-over";
    shootingStar.x += shootingStar.velocityX;
    shootingStar.y += shootingStar.velocityY;
    if (shootingStar.life > shootingStar.maximumLife || shootingStar.y > horizon) {
      shootingStar = null;
    }
  }

  function draw(time = 0) {
    if (!sky || destroyed) return;

    context.drawImage(sky, 0, 0);
    drawAurora(time);
    drawMoon();

    if (constellations.length) {
      context.strokeStyle = `rgba(168,180,224,${(0.09 + 0.05 * Math.sin(time * 0.0011)).toFixed(3)})`;
      context.lineWidth = 1;
      context.beginPath();
      for (const [startIndex, endIndex] of constellations) {
        const start = stars[startIndex];
        const end = stars[endIndex];
        context.moveTo(
          start.x + currentMouseX * start.depth * 2.4 + 0.5,
          start.y + currentMouseY * start.depth * 1.6 + 0.5,
        );
        context.lineTo(
          end.x + currentMouseX * end.depth * 2.4 + 0.5,
          end.y + currentMouseY * end.depth * 1.6 + 0.5,
        );
      }
      context.stroke();
    }

    for (const star of stars) {
      const twinkle = reducedMotion
        ? 1
        : 0.55 + 0.45 * Math.sin(time * 0.001 * star.twinkleSpeed + star.twinkle);
      const alpha = star.alpha * twinkle;
      const offsetX = currentMouseX * star.depth * 2.4;
      const offsetY = currentMouseY * star.depth * 1.6;
      const color = star.warm ? "255,214,150" : "213,222,255";
      const x = star.x + offsetX;
      const y = star.y + offsetY;
      context.fillStyle = `rgba(${color},${alpha.toFixed(3)})`;
      pixel(x, y, star.big ? 2 : 1, star.big ? 2 : 1);
      if (star.big) {
        context.fillStyle = `rgba(${color},${(alpha * 0.4).toFixed(3)})`;
        pixel(x - 1, y);
        pixel(x + 2, y);
        pixel(x, y - 1);
        pixel(x, y + 2);
      }
    }

    maybeDrawShootingStar();

    for (const mote of motes) {
      if (!reducedMotion) {
        mote.y -= mote.velocityY;
        mote.x += mote.velocityX;
        mote.phase += 0.01 * mote.phaseSpeed;
        if (mote.y < -2) {
          mote.y = horizon + 2;
          mote.x = Math.random() * internalWidth;
        }
      }
      const alpha = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(mote.phase));
      const color = mote.warm ? "245,196,110" : "134,230,164";
      context.fillStyle = `rgba(${color},${alpha.toFixed(3)})`;
      pixel(mote.x, mote.y, mote.radius, mote.radius);
      context.fillStyle = `rgba(${color},${(alpha * 0.22).toFixed(3)})`;
      pixel(mote.x - 1, mote.y);
      pixel(mote.x + mote.radius, mote.y);
      pixel(mote.x, mote.y - 1);
      context.fillStyle = `rgba(${color},${(alpha * 0.15).toFixed(3)})`;
      pixel(mote.x, mote.y + 2);
      context.fillStyle = `rgba(${color},${(alpha * 0.07).toFixed(3)})`;
      pixel(mote.x, mote.y + 4);
    }

    drawHorizon(time);
  }

  function resize(nextWidth, nextHeight) {
    if (destroyed) return api;
    const nextViewport = viewport();
    width = Math.max(1, Math.round(nextWidth ?? nextViewport.width));
    height = Math.max(1, Math.round(nextHeight ?? nextViewport.height));
    portrait = width < 820;
    internalWidth = Math.max(160, Math.ceil(width / pixelScale));
    internalHeight = Math.max(120, Math.ceil(height / pixelScale));
    canvas.width = internalWidth;
    canvas.height = internalHeight;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.imageSmoothingEnabled = false;
    buildSky();
    seedField();
    draw(reducedMotion ? 0 : performance.now());
    return api;
  }

  function animationLoop(time) {
    animationFrame = 0;
    if (!started || destroyed || reducedMotion) return;
    currentMouseX += (mouseX - currentMouseX) * 0.05;
    currentMouseY += (mouseY - currentMouseY) * 0.05;
    draw(time);
    animationFrame = window.requestAnimationFrame(animationLoop);
  }

  function scheduleAnimation() {
    if (!animationFrame && started && !destroyed && !reducedMotion) {
      animationFrame = window.requestAnimationFrame(animationLoop);
    }
  }

  function cancelAnimation() {
    if (!animationFrame) return;
    window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  function handlePointerMove(event) {
    if (reducedMotion || !width || !height) return;
    mouseX = (event.clientX / width - 0.5) * 2;
    mouseY = (event.clientY / height - 0.5) * 2;
  }

  function handleMotionPreference(event) {
    if (!followsSystemMotion) return;
    setReducedMotion(event.matches);
  }

  function setReducedMotion(value) {
    reducedMotion = Boolean(value);
    if (reducedMotion) {
      cancelAnimation();
      mouseX = 0;
      mouseY = 0;
      currentMouseX = 0;
      currentMouseY = 0;
      shootingStar = null;
      draw(0);
    } else {
      draw(performance.now());
      scheduleAnimation();
    }
    return api;
  }

  function start() {
    if (destroyed) {
      throw new Error("A destroyed procedural sunset cannot be restarted");
    }
    if (started) return api;
    started = true;
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("mousemove", handlePointerMove, { passive: true });
    if (followsSystemMotion) {
      reducedMotionQuery?.addEventListener?.("change", handleMotionPreference);
    }
    resize();
    scheduleAnimation();
    return api;
  }

  function handleResize() {
    resize();
  }

  function stop() {
    if (!started) return api;
    started = false;
    cancelAnimation();
    window.removeEventListener("resize", handleResize);
    window.removeEventListener("mousemove", handlePointerMove);
    if (followsSystemMotion) {
      reducedMotionQuery?.removeEventListener?.("change", handleMotionPreference);
    }
    return api;
  }

  function destroy() {
    if (destroyed) return;
    stop();
    destroyed = true;
    shootingStar = null;
    stars = [];
    motes = [];
    constellations = [];
    sky = null;
    context.clearRect(0, 0, canvas.width, canvas.height);
    canvas.width = 1;
    canvas.height = 1;
  }

  const api = {
    start,
    stop,
    resize,
    draw,
    destroy,
    setReducedMotion,
    get isRunning() {
      return started && !destroyed;
    },
    get prefersReducedMotion() {
      return reducedMotion;
    },
  };

  return api;
}

export default createProceduralSunset;
