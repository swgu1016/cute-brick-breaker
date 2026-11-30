(() => {
  const canvas = document.querySelector("#gameCanvas");
  const ctx = canvas.getContext("2d");
  const overlay = document.querySelector("#gameOverlay");
  const playButton = document.querySelector("#playButton");
  const pauseButton = document.querySelector("#pauseButton");
  const scoreValue = document.querySelector("#scoreValue");
  const livesValue = document.querySelector("#livesValue");
  const bestValue = document.querySelector("#bestValue");
  const levelLabel = document.querySelector("#levelLabel");
  const overlayMascot = document.querySelector("#overlayMascot");
  const overlayKicker = document.querySelector("#overlayKicker");
  const overlayTitle = document.querySelector("#overlayTitle");
  const overlayCopy = document.querySelector("#overlayCopy");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const BRICK_COLORS = ["#ff9cae", "#ffc27d", "#ffe17e", "#9fd8bb", "#a9d8ee"];
  const DROP_TYPES = ["wide", "slow", "multi", "life"];
  const DROP_ICONS = { wide: "↔", slow: "❄", multi: "✦", life: "♥" };
  const DROP_COLORS = { wide: "#f6c55f", slow: "#8ccce5", multi: "#ae94df", life: "#f18ba4" };
  const BRICK_COLUMNS = 8;
  const BRICK_ROWS = 5;
  const BRICK_WIDTH = 76;
  const BRICK_HEIGHT = 23;
  const BRICK_GAP = 10;
  const BRICK_LEFT = 43;
  const BRICK_TOP = 68;

  let state = "ready";
  let score = 0;
  let best = Number(localStorage.getItem("cozyBrickBest") || 0);
  let lives = 3;
  let level = 1;
  let paddle;
  let balls = [];
  let bricks = [];
  let drops = [];
  let particles = [];
  let effects = { wide: 0, slow: 0 };
  let pointerX = WIDTH / 2;
  let lastFrame = 0;
  let animationId = 0;
  let shake = 0;
  let stars = Array.from({ length: 42 }, (_, index) => ({
    x: (index * 197 + 31) % WIDTH,
    y: (index * 113 + 22) % HEIGHT,
    size: index % 4 === 0 ? 2 : 1,
    phase: index * 0.7,
  }));

  function makePaddle() {
    return { x: WIDTH / 2, y: HEIGHT - 39, width: 104, height: 15 };
  }

  function makeBall(x, y, vx, vy) {
    return { x, y, vx, vy, radius: 8, trail: [] };
  }

  function createBricks() {
    bricks = [];
    for (let row = 0; row < BRICK_ROWS; row += 1) {
      for (let column = 0; column < BRICK_COLUMNS; column += 1) {
        bricks.push({
          x: BRICK_LEFT + column * (BRICK_WIDTH + BRICK_GAP),
          y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP),
          width: BRICK_WIDTH,
          height: BRICK_HEIGHT,
          color: BRICK_COLORS[(row + level - 1) % BRICK_COLORS.length],
          hp: level === 3 && row < 2 ? 2 : 1,
          sparkle: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  function resetGame() {
    score = 0;
    lives = 3;
    level = 1;
    effects = { wide: 0, slow: 0 };
    drops = [];
    particles = [];
    paddle = makePaddle();
    balls = [makeBall(paddle.x, paddle.y - 20, 0, 0)];
    createBricks();
    updateHud();
  }

  function updateHud() {
    scoreValue.textContent = String(score).padStart(5, "0");
    bestValue.textContent = String(best).padStart(5, "0");
    livesValue.textContent = lives > 0 ? `${"♥ ".repeat(lives).trim()}` : "♡";
    levelLabel.textContent = `STAGE ${level}`;
  }

  function showOverlay(kind) {
    const messages = {
      ready: ["🐱", "구름 마을에 온 걸 환영해!", "블록팡 준비 완료!", "공을 튕겨 알록달록 블록을 모두 깨보자.", "게임 시작"],
      serve: ["🐰", "괜찮아, 다시 해보자!", "공이 잠깐 쉬고 있어", "패들 위의 공을 다시 톡 쳐서 보내줘.", "다시 시작"],
      next: ["🐻", "반짝반짝 잘했어!", `STAGE ${level} 도착!`, "새로운 블록 친구들이 기다리고 있어.", "계속하기"],
      paused: ["🐼", "잠깐 쉬어가도 좋아", "일시정지", "준비되면 다시 이어서 플레이해줘.", "계속하기"],
      won: ["🐸", "구름 마을의 영웅!", "모든 블록을 깼어!", `최종 점수 ${score.toLocaleString()}점 · 정말 멋져!`, "한 번 더"],
      lost: ["🐹", "아깝다! 다음엔 더 잘할 거야", "게임 끝!", `최종 점수 ${score.toLocaleString()}점 · 다시 도전해볼까?`, "다시 도전"],
    };
    const [mascot, kicker, title, copy, button] = messages[kind];
    overlayMascot.textContent = mascot;
    overlayKicker.textContent = kicker;
    overlayTitle.textContent = title;
    overlayCopy.textContent = copy;
    playButton.innerHTML = `${button} <span aria-hidden="true">→</span>`;
    overlay.classList.remove("is-hidden");
  }

  function launchBall() {
    for (const ball of balls) {
      if (ball.vx === 0 && ball.vy === 0) {
        const direction = Math.random() < 0.5 ? -1 : 1;
        ball.vx = direction * (190 + level * 14);
        ball.vy = -(280 + level * 18);
      }
    }
    state = "playing";
    overlay.classList.add("is-hidden");
    lastFrame = performance.now();
    pauseButton.setAttribute("aria-label", "게임 일시정지");
  }

  function startOrResume() {
    if (state === "won" || state === "lost") {
      resetGame();
    } else if (state === "paused") {
      state = "playing";
      overlay.classList.add("is-hidden");
      lastFrame = performance.now();
      return;
    }
    launchBall();
  }

  function pauseGame() {
    if (state === "playing") {
      state = "paused";
      showOverlay("paused");
      pauseButton.setAttribute("aria-label", "게임 이어하기");
    } else if (state === "paused") {
      startOrResume();
    }
  }

  function setPaddleX(x) {
    pointerX = Math.max(paddle.width / 2 + 9, Math.min(WIDTH - paddle.width / 2 - 9, x));
    paddle.x = pointerX;
    if (state !== "playing") {
      for (const ball of balls) {
        if (ball.vx === 0 && ball.vy === 0) {
          ball.x = paddle.x;
          ball.y = paddle.y - 18;
        }
      }
    }
  }

  function pointerPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    return (event.clientX - bounds.left) * (WIDTH / bounds.width);
  }

  function addParticles(x, y, color, amount = 8) {
    for (let index = 0; index < amount; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 130;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.4,
        maxLife: 0.75,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function dropItem(x, y) {
    if (Math.random() > 0.19) return;
    const type = DROP_TYPES[Math.floor(Math.random() * DROP_TYPES.length)];
    drops.push({ x, y, type, speed: 105 });
  }

  function catchDrop(type) {
    if (type === "wide") {
      effects.wide = 12;
    } else if (type === "slow") {
      effects.slow = 8;
      for (const ball of balls) {
        ball.vx *= 0.78;
        ball.vy *= 0.78;
      }
    } else if (type === "multi") {
      const extras = [];
      for (const ball of balls) {
        if (ball.vx !== 0 || ball.vy !== 0) {
          extras.push(makeBall(ball.x, ball.y, -ball.vx * 0.88, ball.vy));
          extras.push(makeBall(ball.x, ball.y, ball.vx * 0.88, ball.vy));
        }
      }
      balls.push(...extras);
    } else if (type === "life" && lives < 5) {
      lives += 1;
      updateHud();
    }
    addParticles(paddle.x, paddle.y, DROP_COLORS[type], 12);
  }

  function hitBrick(ball, brick) {
    const nearestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
    const nearestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
    const dx = ball.x - nearestX;
    const dy = ball.y - nearestY;
    if (dx * dx + dy * dy > ball.radius * ball.radius) return false;

    if (Math.abs(dx) > Math.abs(dy)) {
      ball.vx *= -1;
    } else {
      ball.vy *= -1;
    }

    brick.hp -= 1;
    if (brick.hp <= 0) {
      bricks.splice(bricks.indexOf(brick), 1);
      score += 100 * level;
      dropItem(brick.x + brick.width / 2, brick.y + brick.height / 2);
      addParticles(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.color, 7);
    } else {
      score += 40;
      addParticles(ball.x, ball.y, "#fff5db", 4);
    }
    shake = 0.08;
    updateHud();
    updateBest();
    return true;
  }

  function loseLife() {
    lives -= 1;
    updateHud();
    addParticles(paddle.x, HEIGHT - 10, "#f18ba4", 14);
    if (lives <= 0) {
      state = "lost";
      showOverlay("lost");
      return;
    }
    balls = [makeBall(paddle.x, paddle.y - 19, 0, 0)];
    drops = [];
    state = "ready";
    showOverlay("serve");
  }

  function update(dt) {
    if (effects.wide > 0) effects.wide = Math.max(0, effects.wide - dt);
    if (effects.slow > 0 && (effects.slow = Math.max(0, effects.slow - dt)) === 0) {
      for (const ball of balls) {
        if (ball.vx !== 0 || ball.vy !== 0) {
          ball.vx /= 0.78;
          ball.vy /= 0.78;
        }
      }
    }

    const targetWidth = effects.wide > 0 ? 150 : 104;
    paddle.width += (targetWidth - paddle.width) * Math.min(1, dt * 8);
    paddle.x = Math.max(paddle.width / 2 + 9, Math.min(WIDTH - paddle.width / 2 - 9, paddle.x));

    for (const ball of balls) {
      if (ball.vx === 0 && ball.vy === 0) {
        ball.x = paddle.x;
        ball.y = paddle.y - 19;
        continue;
      }
      const speed = Math.hypot(ball.vx, ball.vy);
      const maxStep = 7;
      const steps = Math.max(1, Math.ceil((speed * dt) / maxStep));
      const stepDt = dt / steps;
      for (let step = 0; step < steps; step += 1) {
        ball.x += ball.vx * stepDt;
        ball.y += ball.vy * stepDt;
        if (ball.x - ball.radius < 9) {
          ball.x = 9 + ball.radius;
          ball.vx = Math.abs(ball.vx);
        } else if (ball.x + ball.radius > WIDTH - 9) {
          ball.x = WIDTH - 9 - ball.radius;
          ball.vx = -Math.abs(ball.vx);
        }
        if (ball.y - ball.radius < 10) {
          ball.y = 10 + ball.radius;
          ball.vy = Math.abs(ball.vy);
        }

        const paddleTop = paddle.y - paddle.height / 2;
        if (ball.vy > 0
          && ball.y + ball.radius >= paddleTop
          && ball.y - ball.radius <= paddle.y + paddle.height / 2
          && ball.x >= paddle.x - paddle.width / 2 - ball.radius
          && ball.x <= paddle.x + paddle.width / 2 + ball.radius) {
          const hit = (ball.x - paddle.x) / (paddle.width / 2);
          const speedNow = Math.min(590, Math.hypot(ball.vx, ball.vy) * 1.025);
          const angle = hit * (Math.PI / 3);
          ball.vx = speedNow * Math.sin(angle);
          ball.vy = -Math.max(170, speedNow * Math.cos(angle));
          ball.y = paddleTop - ball.radius;
          addParticles(ball.x, paddleTop, "#fff1bd", 3);
        }

        for (const brick of [...bricks]) {
          if (hitBrick(ball, brick)) break;
        }
      }
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 5) ball.trail.shift();
    }

    balls = balls.filter((ball) => ball.y - ball.radius < HEIGHT + 3);
    if (balls.length === 0) {
      loseLife();
    }

    for (const drop of drops) {
      drop.y += drop.speed * dt;
      if (drop.y + 13 >= paddle.y - paddle.height / 2
        && drop.y - 13 <= paddle.y + paddle.height / 2
        && Math.abs(drop.x - paddle.x) < paddle.width / 2 + 12) {
        catchDrop(drop.type);
        drop.caught = true;
      }
    }
    drops = drops.filter((drop) => !drop.caught && drop.y < HEIGHT + 20);

    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 150 * dt;
      particle.life -= dt;
    }
    particles = particles.filter((particle) => particle.life > 0);
    shake = Math.max(0, shake - dt);

    if (state === "playing" && bricks.length === 0) {
      if (level >= 3) {
        state = "won";
        showOverlay("won");
      } else {
        level += 1;
        createBricks();
        drops = [];
        balls = [makeBall(paddle.x, paddle.y - 19, 0, 0)];
        state = "ready";
        updateHud();
        showOverlay("next");
      }
    }
  }

  function roundedRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    gradient.addColorStop(0, "#fff9f6");
    gradient.addColorStop(1, "#fff4f3");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    for (const star of stars) {
      const alpha = 0.22 + (Math.sin(time * 0.0015 + star.phase) + 1) * 0.16;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.phase % 2 < 1 ? "#e9c5c6" : "#c5d5ec";
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.beginPath();
    ctx.ellipse(82, HEIGHT - 23, 112, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(732, HEIGHT - 22, 130, 23, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBricks(time) {
    for (const brick of bricks) {
      ctx.save();
      ctx.shadowColor = `${brick.color}66`;
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 3;
      roundedRect(brick.x, brick.y, brick.width, brick.height, 8);
      ctx.fillStyle = brick.color;
      ctx.fill();
      ctx.restore();

      roundedRect(brick.x + 5, brick.y + 3, brick.width - 10, 4, 3);
      ctx.fillStyle = "rgba(255,255,255,.32)";
      ctx.fill();
      if (brick.hp > 1) {
        ctx.fillStyle = "rgba(112, 86, 102, .55)";
        ctx.font = "700 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("✦", brick.x + brick.width / 2, brick.y + 17);
      } else if (Math.sin(time * 0.002 + brick.sparkle) > 0.96) {
        ctx.fillStyle = "rgba(255,255,255,.9)";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("✦", brick.x + brick.width / 2, brick.y + 16);
      }
    }
  }

  function drawPaddle() {
    const width = paddle.width;
    const x = paddle.x - width / 2;
    const y = paddle.y - paddle.height / 2;
    ctx.save();
    ctx.shadowColor = "rgba(218, 112, 145, .3)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    const gradient = ctx.createLinearGradient(x, y, x, y + paddle.height);
    gradient.addColorStop(0, "#ffb5c2");
    gradient.addColorStop(1, "#ee819f");
    roundedRect(x, y, width, paddle.height, 8);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.65)";
    roundedRect(x + 13, y + 3, width - 26, 3, 2);
    ctx.fill();
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("♡", paddle.x, y + 12);
  }

  function drawBalls() {
    for (const ball of balls) {
      ball.trail.forEach((point, index) => {
        ctx.globalAlpha = ((index + 1) / ball.trail.length) * 0.16;
        ctx.fillStyle = "#f3a5b6";
        ctx.beginPath();
        ctx.arc(point.x, point.y, ball.radius * (0.45 + index * 0.07), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.shadowColor = "rgba(235, 167, 107, .55)";
      ctx.shadowBlur = 14;
      const gradient = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, ball.radius + 3);
      gradient.addColorStop(0, "#fffef2");
      gradient.addColorStop(1, "#ffd274");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.beginPath();
      ctx.arc(ball.x - 2.5, ball.y - 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDrops() {
    for (const drop of drops) {
      ctx.save();
      ctx.shadowColor = `${DROP_COLORS[drop.type]}88`;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = DROP_COLORS[drop.type];
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(DROP_ICONS[drop.type], drop.x, drop.y + 0.5);
      ctx.textBaseline = "alphabetic";
    }
  }

  function drawParticles() {
    for (const particle of particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(time) {
    ctx.save();
    if (shake > 0) {
      const amount = shake * 18;
      ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
    }
    drawBackground(time);
    drawBricks(time);
    drawDrops();
    drawParticles();
    drawPaddle();
    drawBalls();
    ctx.restore();
  }

  function frame(time) {
    const dt = Math.min((time - lastFrame) / 1000, 0.032);
    lastFrame = time;
    if (state === "playing") update(dt);
    draw(time);
    animationId = requestAnimationFrame(frame);
  }

  function updateBest() {
    if (score > best) {
      best = score;
      localStorage.setItem("cozyBrickBest", String(best));
      updateHud();
    }
  }

  canvas.addEventListener("pointermove", (event) => {
    setPaddleX(pointerPosition(event));
  });
  canvas.addEventListener("pointerdown", (event) => {
    setPaddleX(pointerPosition(event));
    if (state === "ready") launchBall();
  });
  playButton.addEventListener("click", startOrResume);
  pauseButton.addEventListener("click", pauseGame);

  window.addEventListener("keydown", (event) => {
    if (event.code === "ArrowLeft" || event.code === "ArrowRight" || event.code === "Space") {
      event.preventDefault();
    }
    if (event.code === "ArrowLeft") setPaddleX(paddle.x - 34);
    if (event.code === "ArrowRight") setPaddleX(paddle.x + 34);
    if (event.code === "Space") {
      if (state === "playing") pauseGame();
      else if (state === "ready" || state === "paused") startOrResume();
    }
    if (event.code === "Escape" && state === "playing") pauseGame();
  });

  const storageBest = Number(localStorage.getItem("cozyBrickBest") || 0);
  best = Number.isFinite(storageBest) ? storageBest : 0;
  resetGame();
  updateBest();
  showOverlay("ready");
  if (!animationId) {
    lastFrame = performance.now();
    animationId = requestAnimationFrame(frame);
  }
})();
