(function () {
  "use strict";
  window.GameModules = window.GameModules || {};
  const Games = window.GameModules;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  Games.reaction = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell reaction-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Попытка</span><strong data-round>1 / 5</strong></div>
            <div class="g-stat"><span>Среднее</span><strong data-average>— мс</strong></div>
            <button class="g-btn soft small" type="button" data-reset>Заново</button>
          </div>
          <button class="reaction-zone" type="button" data-state="idle" aria-live="polite">
            <span class="reaction-icon" aria-hidden="true">⚡</span>
            <strong class="reaction-headline">Готов проверить реакцию?</strong>
            <span class="reaction-copy">Нажми, чтобы начать. Потом жми только на зелёный.</span>
          </button>
          <div class="reaction-footer">
            <div class="reaction-dots" aria-label="Пройдено попыток: 0 из 5">
              <span></span><span></span><span></span><span></span><span></span>
            </div>
            <p class="g-hint">5 попыток. Ранний клик не считается, но терпение придётся включить.</p>
          </div>
        </div>`;

      const zone = root.querySelector(".reaction-zone");
      const roundLabel = root.querySelector("[data-round]");
      const averageLabel = root.querySelector("[data-average]");
      const dots = Array.from(root.querySelectorAll(".reaction-dots span"));
      const dotsWrap = root.querySelector(".reaction-dots");
      const resetButton = root.querySelector("[data-reset]");
      let times = [];
      let state = "idle";
      let timer = null;
      let startedAt = 0;
      let disposed = false;

      function setState(next, icon, title, copy) {
        state = next;
        zone.dataset.state = next;
        zone.innerHTML = `<span class="reaction-icon" aria-hidden="true">${icon}</span>
          <strong class="reaction-headline">${title}</strong>
          <span class="reaction-copy">${copy}</span>`;
      }

      function updateProgress() {
        dots.forEach((dot, index) => dot.classList.toggle("done", index < times.length));
        dotsWrap.setAttribute("aria-label", `Пройдено попыток: ${times.length} из 5`);
        roundLabel.textContent = `${Math.min(times.length + 1, 5)} / 5`;
        averageLabel.textContent = times.length
          ? `${Math.round(times.reduce((sum, time) => sum + time, 0) / times.length)} мс`
          : "— мс";
      }

      function armRound() {
        if (disposed) return;
        if (times.length >= 5) {
          finish();
          return;
        }
        updateProgress();
        setState("waiting", "👀", "Жди зелёного…", "Не спеши. Самое интересное впереди.");
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (disposed) return;
          state = "ready";
          zone.dataset.state = "ready";
          zone.innerHTML = `<span class="reaction-icon" aria-hidden="true">⚡</span>
            <strong class="reaction-headline">ЖМИ!</strong>
            <span class="reaction-copy">Сейчас или никогда</span>`;
          startedAt = performance.now();
          api.sound.play("click");
        }, 1200 + Math.random() * 2100);
      }

      function finish() {
        state = "done";
        clearTimeout(timer);
        const average = Math.round(times.reduce((sum, time) => sum + time, 0) / times.length);
        let rank = "Не спеши — зато точно попал!";
        if (average < 220) rank = "Космическая скорость. Ты вообще человек?";
        else if (average < 280) rank = "Реакция снайпера. Очень впечатляет.";
        else if (average < 360) rank = "Отличный результат. Пальцы натренированы.";
        else if (average < 450) rank = "Хорошая реакция. Есть куда расти.";
        api.saveBest(average);
        api.addXp(10);
        if (average < 250) api.achievement("lightning");
        api.sound.play("win");
        dots.forEach(dot => dot.classList.add("done"));
        roundLabel.textContent = "5 / 5";
        averageLabel.textContent = `${average} мс`;
        zone.innerHTML = `<span class="reaction-medal" aria-hidden="true">🏁</span>
          <strong class="reaction-score">${average} <small>мс</small></strong>
          <span class="reaction-headline">${rank}</span>
          <span class="reaction-copy">Нажми, чтобы попробовать ещё раз</span>`;
        zone.dataset.state = "done";
      }

      zone.addEventListener("click", () => {
        if (state === "idle") {
          times = [];
          armRound();
          return;
        }
        if (state === "done") {
          times = [];
          updateProgress();
          armRound();
          return;
        }
        if (state === "waiting") {
          clearTimeout(timer);
          setState("early", "🫣", "Рано!", "Зелёного ещё не было. Сейчас начнём снова…");
          api.sound.play("wrong");
          timer = window.setTimeout(armRound, 1000);
          return;
        }
        if (state === "ready") {
          const reaction = Math.round(performance.now() - startedAt);
          times.push(reaction);
          state = "got";
          api.sound.play("pop");
          setState("got", "⚡", `${reaction} мс`, times.length === 5 ? "Готово!" : "Есть! Готовим следующий сигнал…");
          updateProgress();
          timer = window.setTimeout(armRound, 780);
        }
      });

      resetButton.addEventListener("click", () => {
        clearTimeout(timer);
        times = [];
        setState("idle", "⚡", "Готов проверить реакцию?", "Нажми, чтобы начать. Потом жми только на зелёный.");
        updateProgress();
      });

      api.onCleanup(() => {
        disposed = true;
        clearTimeout(timer);
      });
      updateProgress();
    }
  };

  Games.snake = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell snake-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Счёт</span><strong data-score>0</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.snake ?? "—"}</strong></div>
            <button class="g-btn soft small" type="button" data-pause disabled>Пауза</button>
          </div>
          <div class="snake-layout">
            <div class="snake-board-wrap">
              <canvas class="snake-canvas" width="560" height="560" aria-label="Игровое поле змейки"></canvas>
              <div class="snake-overlay" data-overlay>
                <span class="snake-overlay-emoji" aria-hidden="true">🐍</span>
                <h3>Классика с характером</h3>
                <p>Собирай яблоки и не кусай себя за хвост.</p>
                <button class="g-btn primary" type="button" data-overlay-action>Играть</button>
                <span class="snake-overlay-hint">стрелки / WASD / свайп</span>
              </div>
            </div>
            <div class="snake-side">
              <div class="snake-dpad" aria-label="Управление змейкой">
                <button type="button" class="dpad-btn up" data-dir="up" aria-label="Вверх">↑</button>
                <button type="button" class="dpad-btn left" data-dir="left" aria-label="Влево">←</button>
                <button type="button" class="dpad-btn down" data-dir="down" aria-label="Вниз">↓</button>
                <button type="button" class="dpad-btn right" data-dir="right" aria-label="Вправо">→</button>
              </div>
              <p class="snake-tip">Одно яблоко = 10 очков.<br>Каждые 50 очков змейка ускоряется.</p>
            </div>
          </div>
          <p class="g-hint center">На телефоне можно свайпать прямо по полю.</p>
        </div>`;

      const canvas = root.querySelector(".snake-canvas");
      const ctx = canvas.getContext("2d");
      const scoreLabel = root.querySelector("[data-score]");
      const bestLabel = root.querySelector("[data-best]");
      const pauseButton = root.querySelector("[data-pause]");
      const overlay = root.querySelector("[data-overlay]");
      const overlayAction = root.querySelector("[data-overlay-action]");
      const dpad = root.querySelector(".snake-dpad");
      const SIZE = 20;
      const CELL = canvas.width / SIZE;
      let snake = [];
      let food = { x: 14, y: 10 };
      let direction = { x: 1, y: 0 };
      let queued = { x: 1, y: 0 };
      let score = 0;
      let running = false;
      let paused = false;
      let over = false;
      let timer = null;
      let speed = 145;
      let overlayMode = "start";
      let swipeStart = null;
      let disposed = false;

      const directions = {
        up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
        left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
      };

      function roundRect(x, y, width, height, radius) {
        const r = Math.min(radius, width / 2, height / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + width, y, x + width, y + height, r);
        ctx.arcTo(x + width, y + height, x, y + height, r);
        ctx.arcTo(x, y + height, x, y, r);
        ctx.arcTo(x, y, x + width, y, r);
        ctx.closePath();
      }

      function randomFood() {
        let next;
        do {
          next = {
            x: Math.floor(Math.random() * SIZE),
            y: Math.floor(Math.random() * SIZE)
          };
        } while (snake.some(part => part.x === next.x && part.y === next.y));
        food = next;
      }

      function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#f1eadf";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (let y = 0; y < SIZE; y += 1) {
          for (let x = 0; x < SIZE; x += 1) {
            if ((x + y) % 2 === 0) {
              ctx.fillStyle = "rgba(33,30,27,.028)";
              ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
            }
          }
        }

        const foodX = food.x * CELL + CELL / 2;
        const foodY = food.y * CELL + CELL / 2;
        ctx.save();
        ctx.shadowColor = "rgba(208,71,49,.3)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#e65a40";
        ctx.beginPath();
        ctx.arc(foodX, foodY, CELL * .33, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = "#3f8644";
        ctx.beginPath();
        ctx.ellipse(foodX + 4, foodY - CELL * .37, CELL * .16, CELL * .09, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#4c3f32";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(foodX, foodY - CELL * .34);
        ctx.lineTo(foodX, foodY - CELL * .47);
        ctx.stroke();

        for (let index = snake.length - 1; index >= 0; index -= 1) {
          const part = snake[index];
          const inset = index === 0 ? 2.3 : 3.4;
          ctx.fillStyle = index === 0 ? "#d8ef66" : (index % 2 ? "#83b95d" : "#73aa51");
          if (index === 0) {
            ctx.save();
            ctx.shadowColor = "rgba(33,30,27,.2)";
            ctx.shadowBlur = 7;
            ctx.shadowOffsetY = 3;
          }
          roundRect(part.x * CELL + inset, part.y * CELL + inset, CELL - inset * 2, CELL - inset * 2, index === 0 ? 9 : 7);
          ctx.fill();
          if (index === 0) ctx.restore();
          if (index === 0) {
            const eye = 2.7;
            const cx = part.x * CELL + CELL / 2;
            const cy = part.y * CELL + CELL / 2;
            const offsetX = direction.y !== 0 ? 5.5 : direction.x * 3.5;
            const offsetY = direction.x !== 0 ? 5.5 : direction.y * 3.5;
            ctx.fillStyle = "#211e1b";
            ctx.beginPath();
            ctx.arc(cx + offsetX, cy + offsetY - 2.5, eye, 0, Math.PI * 2);
            ctx.arc(cx + offsetX, cy + offsetY + 2.5, eye, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      function showOverlay(mode) {
        overlayMode = mode;
        overlay.hidden = false;
        if (mode === "paused") {
          overlay.innerHTML = `<span class="snake-overlay-emoji" aria-hidden="true">⏸️</span>
            <h3>Пауза</h3><p>Змейка терпеливо ждёт. Яблоко никуда не денется.</p>
            <button class="g-btn primary" type="button" data-overlay-action>Продолжить</button>
            <span class="snake-overlay-hint">пробел — тоже пауза</span>`;
        } else if (mode === "over") {
          overlay.innerHTML = `<span class="snake-overlay-emoji" aria-hidden="true">🙃</span>
            <h3>Хвост подвёл</h3>
            <p>Твой счёт: <strong>${score}</strong> ${api.plural(score, ["очко", "очка", "очков"])}. Рекорд: ${api.profile.bests.snake ?? 0}.</p>
            <button class="g-btn primary" type="button" data-overlay-action>Ещё попытка</button>
            <span class="snake-overlay-hint">не сдавайся, яблоки ждут</span>`;
        }
        const action = overlay.querySelector("[data-overlay-action]");
        if (action) action.focus({ preventScroll: true });
      }

      function hideOverlay() {
        overlay.hidden = true;
      }

      function setPaused(next) {
        if (!running || over) return;
        paused = next;
        pauseButton.textContent = paused ? "Продолжить" : "Пауза";
        if (paused) showOverlay("paused");
        else hideOverlay();
      }

      function endGame() {
        running = false;
        over = true;
        clearInterval(timer);
        pauseButton.disabled = true;
        api.saveBest(score);
        api.addXp(6);
        api.sound.play("lose");
        bestLabel.textContent = api.profile.bests.snake ?? score;
        showOverlay("over");
      }

      function resetInterval() {
        clearInterval(timer);
        timer = window.setInterval(tick, speed);
      }

      function tick() {
        if (!running || paused) return;
        direction = queued;
        const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
        const hittingWall = head.x < 0 || head.y < 0 || head.x >= SIZE || head.y >= SIZE;
        const hitsTail = snake.some((part, index) => index !== snake.length - 1 && part.x === head.x && part.y === head.y);
        if (hittingWall || hitsTail) {
          endGame();
          return;
        }
        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          score += 10;
          scoreLabel.textContent = score;
          api.sound.play("coin");
          randomFood();
          if (score % 50 === 0 && speed > 82) {
            speed = Math.max(82, speed - 9);
            resetInterval();
          }
        } else {
          snake.pop();
        }
        draw();
      }

      function startGame() {
        clearInterval(timer);
        snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
        direction = { x: 1, y: 0 };
        queued = { x: 1, y: 0 };
        score = 0;
        speed = 145;
        running = true;
        paused = false;
        over = false;
        scoreLabel.textContent = "0";
        pauseButton.disabled = false;
        pauseButton.textContent = "Пауза";
        randomFood();
        hideOverlay();
        resetInterval();
        draw();
        api.sound.play("open");
      }

      function queueDirection(next) {
        if (!running || paused || !next) return;
        if (next.x === -direction.x && next.y === -direction.y) return;
        queued = next;
      }

      overlay.addEventListener("click", event => {
        const button = event.target.closest("[data-overlay-action]");
        if (!button) return;
        if (overlayMode === "paused") setPaused(false);
        else startGame();
      });

      pauseButton.addEventListener("click", () => setPaused(!paused));

      dpad.addEventListener("click", event => {
        const button = event.target.closest("[data-dir]");
        if (!button) return;
        queueDirection(directions[button.dataset.dir]);
      });

      canvas.addEventListener("pointerdown", event => {
        swipeStart = { x: event.clientX, y: event.clientY };
      });
      canvas.addEventListener("pointerup", event => {
        if (!swipeStart) return;
        const dx = event.clientX - swipeStart.x;
        const dy = event.clientY - swipeStart.y;
        swipeStart = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) queueDirection(dx > 0 ? directions.right : directions.left);
        else queueDirection(dy > 0 ? directions.down : directions.up);
      });

      api.setKeyHandler(event => {
        const key = event.key.toLowerCase();
        const keyDirections = {
          arrowup: "up", w: "up", ц: "up",
          arrowdown: "down", s: "down", ы: "down",
          arrowleft: "left", a: "left", ф: "left",
          arrowright: "right", d: "right", в: "right"
        };
        if (keyDirections[key]) {
          event.preventDefault();
          queueDirection(directions[keyDirections[key]]);
          return;
        }
        if (key === " " || key === "spacebar") {
          event.preventDefault();
          if (!running || over) startGame();
          else setPaused(!paused);
        }
      });

      randomFood();
      draw();
      api.onCleanup(() => {
        disposed = true;
        clearInterval(timer);
        timer = null;
      });
      showOverlay("start");
      void disposed;
    }
  };

  Games.moles = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell moles-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Время</span><strong data-time>30.0</strong></div>
            <div class="g-stat"><span>Счёт</span><strong data-score>0</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.moles ?? "—"}</strong></div>
          </div>
          <div class="moles-board-wrap">
            <div class="moles-board" aria-label="Поле с девятью норами">
              ${Array.from({ length: 9 }, (_, index) => `
                <button class="mole-hole" type="button" data-hole="${index}" aria-label="Нора ${index + 1}">
                  <span class="hole-back"></span>
                  <span class="mole" aria-hidden="true">🐹</span>
                  <span class="hole-front"></span>
                </button>`).join("")}
            </div>
            <div class="moles-overlay" data-overlay>
              <span class="moles-overlay-icon" aria-hidden="true">🔨</span>
              <h3>Охота начинается</h3>
              <p>Успей стукнуть по кроту за 30 секунд. Золотой крот приносит 3 очка.</p>
              <button class="g-btn primary" type="button" data-start>Начать охоту</button>
            </div>
          </div>
          <div class="mini-progress"><span data-progress></span></div>
          <p class="g-hint center">Кликай или тапай по норам. Обычный крот — 1 очко, золотой — 3.</p>
        </div>`;

      const holes = Array.from(root.querySelectorAll(".mole-hole"));
      const overlay = root.querySelector("[data-overlay]");
      const scoreLabel = root.querySelector("[data-score]");
      const timeLabel = root.querySelector("[data-time]");
      const bestLabel = root.querySelector("[data-best]");
      const progress = root.querySelector("[data-progress]");
      const startButton = overlay.querySelector("[data-start]");
      let running = false;
      let score = 0;
      let remaining = 30000;
      let endsAt = 0;
      let nextSpawnAt = 0;
      let hideAt = 0;
      let activeIndex = -1;
      let activeGolden = false;
      let loopTimer = null;
      let previousTime = 30;

      function hideActive() {
        if (activeIndex === -1) return;
        const hole = holes[activeIndex];
        hole.classList.remove("up", "golden");
        activeIndex = -1;
        activeGolden = false;
      }

      function spawn() {
        const candidates = holes.map((_, index) => index).filter(index => index !== activeIndex);
        const index = candidates[Math.floor(Math.random() * candidates.length)];
        activeIndex = index;
        activeGolden = Math.random() < 0.16;
        const hole = holes[index];
        hole.classList.toggle("golden", activeGolden);
        hole.classList.add("up");
        const now = performance.now();
        const lifetime = activeGolden ? 620 : 720 - Math.min(250, (30000 - remaining) * 0.012);
        hideAt = now + Math.max(410, lifetime);
        nextSpawnAt = hideAt + 240 + Math.random() * 330;
      }

      function updateTimer() {
        const seconds = Math.ceil(remaining / 1000);
        timeLabel.textContent = `${(Math.max(0, remaining) / 1000).toFixed(1)}`;
        progress.style.width = `${Math.max(0, remaining / 30000) * 100}%`;
        if (running && seconds !== previousTime && seconds <= 5) api.sound.play("tick");
        previousTime = seconds;
      }

      function finish() {
        running = false;
        clearInterval(loopTimer);
        hideActive();
        api.sound.play(score >= 20 ? "win" : "lose");
        api.saveBest(score);
        if (score >= 20) api.achievement("mole");
        api.addXp(8);
        bestLabel.textContent = api.profile.bests.moles ?? score;
        timeLabel.textContent = "0.0";
        overlay.hidden = false;
        overlay.innerHTML = `<span class="moles-overlay-icon" aria-hidden="true">${score >= 20 ? "🏆" : "🐹"}</span>
          <h3>${score >= 20 ? "Кроты в восторге!" : "Охота окончена"}</h3>
          <p>Твой счёт: <strong>${score}</strong> ${api.plural(score, ["очко", "очка", "очков"])}. ${score >= 20 ? "Отличная реакция!" : "Кроты оказались проворнее. Ещё разок?"}</p>
          <button class="g-btn primary" type="button" data-start>Ещё охота</button>`;
        overlay.querySelector("[data-start]").addEventListener("click", start);
      }

      function tick() {
        if (!running) return;
        const now = performance.now();
        remaining = endsAt - now;
        if (remaining <= 0) {
          updateTimer();
          finish();
          return;
        }
        updateTimer();
        if (activeIndex !== -1 && now >= hideAt) {
          hideActive();
        }
        if (activeIndex === -1 && now >= nextSpawnAt) spawn();
      }

      function start() {
        clearInterval(loopTimer);
        running = true;
        score = 0;
        remaining = 30000;
        endsAt = performance.now() + remaining;
        nextSpawnAt = performance.now() + 300;
        hideAt = 0;
        previousTime = 30;
        scoreLabel.textContent = "0";
        timeLabel.textContent = "30.0";
        progress.style.width = "100%";
        overlay.hidden = true;
        holes.forEach(hole => hole.classList.remove("up", "golden"));
        activeIndex = -1;
        api.sound.play("open");
        updateTimer();
        loopTimer = window.setInterval(tick, 80);
      }

      holes.forEach(hole => {
        hole.addEventListener("click", () => {
          if (!running || activeIndex === -1) return;
          if (Number(hole.dataset.hole) !== activeIndex) {
            api.sound.play("pop");
            return;
          }
          score += activeGolden ? 3 : 1;
          scoreLabel.textContent = score;
          api.sound.play(activeGolden ? "coin" : "pop");
          hole.classList.remove("up", "golden");
          activeIndex = -1;
          nextSpawnAt = performance.now() + 220;
        });
      });

      startButton.addEventListener("click", start);
      api.onCleanup(() => {
        running = false;
        clearInterval(loopTimer);
      });
    }
  };

  Games.stroop = {
    mount(root, api) {
      const palette = [
        { id: "red", label: "красный", hex: "#df5047" },
        { id: "blue", label: "синий", hex: "#3f7bd3" },
        { id: "green", label: "зелёный", hex: "#419764" },
        { id: "yellow", label: "жёлтый", hex: "#e4b937" },
        { id: "purple", label: "фиолетовый", hex: "#9464d5" }
      ];
      const bestScore = api.profile.bests.stroop;
      let running = false;
      let score = 0;
      let endsAt = 0;
      let timer = null;
      let options = [];
      let correctId = "";
      let wordEl = null;
      let scoreEl = null;
      let timeEl = null;
      let progressEl = null;
      let liveEl = null;

      function startScreen() {
        root.innerHTML = `
          <div class="g-start stroop-start">
            <span class="g-start-icon" aria-hidden="true">🎨</span>
            <p class="g-eyebrow">30 секунд цветного хаоса</p>
            <h3>Читай глазами. Отвечай цветом.</h3>
            <p>Перед тобой появится слово. Тебе нужно выбрать <strong>цвет чернил</strong>, а не то, что написано. Звучит просто. Выглядит коварно.</p>
            ${bestScore !== undefined ? `<div class="g-start-record">Твой лучший результат: <strong>${bestScore}</strong></div>` : ""}
            <button class="g-btn primary large" type="button" data-start>Поехали</button>
            <p class="g-mini-hint">Можно кликать или нажимать 1–4</p>
          </div>`;
        root.querySelector("[data-start]").addEventListener("click", start);
      }

      function start() {
        running = true;
        score = 0;
        options = palette.slice(0, 4).sort(() => Math.random() - 0.5);
        root.innerHTML = `
          <div class="g-shell stroop-shell">
            <div class="g-toolbar">
              <div class="g-stat"><span>Очки</span><strong data-score>0</strong></div>
              <div class="g-stat"><span>Осталось</span><strong data-time>30</strong></div>
              <div class="g-stat"><span>Рекорд</span><strong>${bestScore ?? "—"}</strong></div>
            </div>
            <div class="mini-progress stroop-progress"><span data-progress></span></div>
            <div class="stroop-stage">
              <p class="g-eyebrow">цвет чернил, а не слово</p>
              <div class="stroop-word" data-word aria-live="polite">КРАСНЫЙ</div>
              <div class="stroop-options">
                ${options.map((color, index) => `
                  <button class="stroop-option" type="button" data-color="${color.id}" style="--swatch:${color.hex}">
                    <span class="stroop-swatch"></span>${color.label}<kbd>${index + 1}</kbd>
                  </button>`).join("")}
              </div>
              <p class="stroop-live" data-live aria-live="polite"></p>
            </div>
          </div>`;
        wordEl = root.querySelector("[data-word]");
        scoreEl = root.querySelector("[data-score]");
        timeEl = root.querySelector("[data-time]");
        progressEl = root.querySelector("[data-progress]");
        liveEl = root.querySelector("[data-live]");
        endsAt = performance.now() + 30000;
        newTrial();
        updateClock();
        timer = window.setInterval(updateClock, 100);
        root.querySelector(".stroop-options").addEventListener("click", event => {
          const button = event.target.closest("[data-color]");
          if (!button) return;
          answer(button.dataset.color, button);
        });
        api.setKeyHandler(event => {
          if (!running) return;
          const number = Number(event.key);
          if (number >= 1 && number <= options.length) {
            event.preventDefault();
            const button = root.querySelectorAll("[data-color]")[number - 1];
            if (button) answer(button.dataset.color, button);
          }
        });
      }

      function newTrial() {
        const word = palette[Math.floor(Math.random() * palette.length)];
        let ink = palette[Math.floor(Math.random() * palette.length)];
        if (Math.random() < 0.78) {
          const alternatives = palette.filter(color => color.id !== word.id);
          ink = alternatives[Math.floor(Math.random() * alternatives.length)];
        }
        correctId = ink.id;
        wordEl.textContent = word.label.toUpperCase();
        wordEl.style.color = ink.hex;
        wordEl.classList.remove("trial-pop");
        void wordEl.offsetWidth;
        wordEl.classList.add("trial-pop");
      }

      function answer(colorId, button) {
        if (!running) return;
        if (colorId === correctId) {
          score += 1;
          scoreEl.textContent = score;
          liveEl.textContent = "Верно!";
          api.sound.play("correct");
          button.classList.add("hit");
          window.setTimeout(() => button.classList.remove("hit"), 180);
          newTrial();
        } else {
          liveEl.textContent = "Это цвет слова, а не чернил. Попробуй ещё!";
          api.sound.play("wrong");
          button.classList.add("miss");
          window.setTimeout(() => button.classList.remove("miss"), 230);
        }
      }

      function updateClock() {
        if (!running) return;
        const remaining = Math.max(0, endsAt - performance.now());
        timeEl.textContent = Math.ceil(remaining / 1000);
        progressEl.style.width = `${(remaining / 30000) * 100}%`;
        if (remaining <= 0) finish();
      }

      function finish() {
        running = false;
        clearInterval(timer);
        api.saveBest(score);
        api.addXp(8);
        api.sound.play(score >= 8 ? "win" : "lose");
        root.innerHTML = `
          <div class="g-result-card">
            <span class="g-result-icon" aria-hidden="true">${score >= 15 ? "🌟" : score >= 8 ? "🎨" : "🫠"}</span>
            <p class="g-eyebrow">время вышло</p>
            <h3>${score} ${api.plural(score, ["очко", "очка", "очков"])}</h3>
            <p>${score >= 15 ? "Цвета тебя боятся. Блестящий результат!" : score >= 8 ? "Очень достойно. Мозг и глаза на связи." : "Цвета оказались хитрее. Но это только разминка."}</p>
            <div class="g-result-stats"><span>Рекорд: <strong>${api.profile.bests.stroop ?? score}</strong></span><span>Попыток: <strong>∞</strong></span></div>
            <button class="g-btn primary large" type="button" data-again>Ещё раз</button>
          </div>`;
        root.querySelector("[data-again]").addEventListener("click", start);
      }

      api.onCleanup(() => {
        running = false;
        clearInterval(timer);
      });
      startScreen();
    }
  };
})();
