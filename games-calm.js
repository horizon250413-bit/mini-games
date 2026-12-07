(function () {
  "use strict";
  window.GameModules = window.GameModules || {};
  const Games = window.GameModules;

  Games.cookie = {
    mount(root, api) {
      const upgrades = [
        { id: "spoon", icon: "🥄", title: "Золотая ложка", desc: "+1 печенька за клик", base: 25, growth: 1.7 },
        { id: "oven", icon: "🔥", title: "Мини-печь", desc: "+2 печеньки в секунду", base: 80, growth: 1.65 },
        { id: "factory", icon: "🏭", title: "Пекарня-фабрика", desc: "+10 печенек в секунду", base: 450, growth: 1.75 }
      ];
      const defaults = { cookies: 0, total: 0, levels: { spoon: 0, oven: 0, factory: 0 } };
      let state = api.storage.get("cookieState", defaults);
      state = Object.assign({}, defaults, state || {});
      state.levels = Object.assign({}, defaults.levels, state.levels || {});

      root.innerHTML = `
        <div class="g-shell cookie-shell">
          <div class="cookie-layout">
            <section class="cookie-play">
              <div class="cookie-topline">
                <div class="cookie-balance"><strong data-cookies>0</strong><span>печенек сейчас</span></div>
                <div class="cookie-total">Всего испечено: <strong data-total>0</strong></div>
              </div>
              <div class="cookie-stage">
                <span class="cookie-spark spark-a" aria-hidden="true">✦</span>
                <span class="cookie-spark spark-b" aria-hidden="true">✧</span>
                <span class="cookie-spark spark-c" aria-hidden="true">✦</span>
                <button class="big-cookie" type="button" data-cookie aria-label="Испечь печеньку">
                  <span aria-hidden="true">🍪</span>
                </button>
                <span class="cookie-click-hint">кликай сюда!</span>
                <div class="cookie-float-layer" data-float-layer aria-hidden="true"></div>
              </div>
              <div class="cookie-rate">
                <span><strong data-per-click>1</strong> за клик</span>
                <i aria-hidden="true">·</i>
                <span><strong data-per-sec>0</strong> в секунду</span>
              </div>
              <p class="g-hint">Прогресс сохраняется в этом браузере. Печеньки не портятся.</p>
            </section>
            <aside class="cookie-shop">
              <div class="cookie-shop-head">
                <div><p class="g-eyebrow">твоя пекарня</p><h3>Улучшения</h3></div>
                <span class="cookie-shop-emoji" aria-hidden="true">🧑‍🍳</span>
              </div>
              <div class="cookie-upgrades" data-shop></div>
              <p class="cookie-shop-note">Покупай улучшения за печеньки. Чем больше пекарня — тем больше печенек.</p>
            </aside>
          </div>
        </div>`;

      const cookieButton = root.querySelector("[data-cookie]");
      const stage = root.querySelector(".cookie-stage");
      const floatLayer = root.querySelector("[data-float-layer]");
      const cookiesEl = root.querySelector("[data-cookies]");
      const totalEl = root.querySelector("[data-total]");
      const perClickEl = root.querySelector("[data-per-click]");
      const perSecEl = root.querySelector("[data-per-sec]");
      const shopEl = root.querySelector("[data-shop]");
      let tickTimer = null;

      function costOf(upgrade) {
        return Math.ceil(upgrade.base * Math.pow(upgrade.growth, state.levels[upgrade.id] || 0));
      }

      function stats() {
        return {
          perClick: 1 + (state.levels.spoon || 0),
          perSec: (state.levels.oven || 0) * 2 + (state.levels.factory || 0) * 10
        };
      }

      function save() {
        api.storage.set("cookieState", state);
      }

      function numberText(value) {
        return api.formatNumber(Math.max(0, Math.floor(value)));
      }

      function renderShop() {
        shopEl.innerHTML = upgrades.map(upgrade => {
          const cost = costOf(upgrade);
          const level = state.levels[upgrade.id] || 0;
          const affordable = state.cookies >= cost;
          return `<button class="cookie-upgrade${affordable ? "" : " unaffordable"}" type="button" data-upgrade="${upgrade.id}" ${affordable ? "" : "aria-disabled=\"true\""}>
            <span class="upgrade-icon" aria-hidden="true">${upgrade.icon}</span>
            <span class="upgrade-copy"><strong>${upgrade.title}</strong><small>${upgrade.desc}</small></span>
            <span class="upgrade-buy"><span>${numberText(cost)}</span><small>ур. ${level}</small></span>
          </button>`;
        }).join("");
      }

      function renderNumbers() {
        const { perClick, perSec } = stats();
        cookiesEl.textContent = numberText(state.cookies);
        totalEl.textContent = numberText(state.total);
        perClickEl.textContent = perClick;
        perSecEl.textContent = perSec;
      }

      function render() {
        renderNumbers();
        renderShop();
      }

      function addCookies(amount) {
        state.cookies += amount;
        state.total += amount;
      }

      function floatText(amount, event) {
        const text = document.createElement("span");
        text.className = "cookie-float";
        text.textContent = `+${amount}`;
        const stageRect = stage.getBoundingClientRect();
        let x = stageRect.width / 2;
        let y = stageRect.height * .38;
        if (event && event.clientX) {
          x = event.clientX - stageRect.left;
          y = event.clientY - stageRect.top;
        }
        text.style.left = `${x + (Math.random() * 42 - 21)}px`;
        text.style.top = `${y}px`;
        floatLayer.appendChild(text);
        window.setTimeout(() => text.remove(), 850);
      }

      function bake(event) {
        const { perClick } = stats();
        addCookies(perClick);
        save();
        render();
        floatText(perClick, event);
        cookieButton.classList.remove("pressed");
        void cookieButton.offsetWidth;
        cookieButton.classList.add("pressed");
        api.sound.play("pop");
      }

      shopEl.addEventListener("click", event => {
        const button = event.target.closest("[data-upgrade]");
        if (!button) return;
        const upgrade = upgrades.find(item => item.id === button.dataset.upgrade);
        if (!upgrade) return;
        const cost = costOf(upgrade);
        if (state.cookies < cost) {
          button.classList.add("shake");
          window.setTimeout(() => button.classList.remove("shake"), 300);
          api.sound.play("wrong");
          return;
        }
        state.cookies -= cost;
        state.levels[upgrade.id] = (state.levels[upgrade.id] || 0) + 1;
        save();
        render();
        api.sound.play("coin");
        const { perSec } = stats();
        if (perSec > 0) startTicker();
      });

      cookieButton.addEventListener("click", bake);

      function startTicker() {
        if (tickTimer) return;
        tickTimer = window.setInterval(() => {
          const { perSec } = stats();
          if (perSec > 0) {
            addCookies(perSec);
            save();
            render();
          }
        }, 1000);
      }

      api.onCleanup(() => {
        clearInterval(tickTimer);
      });
      render();
      startTicker();
    }
  };

  Games.bubbles = {
    mount(root, api) {
      const TOTAL = 70;
      let popped = 0;
      let sheets = 0;
      let completed = false;
      root.innerHTML = `
        <div class="g-shell bubbles-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Лопнуто</span><strong data-popped>0 / ${TOTAL}</strong></div>
            <div class="g-stat"><span>Листов</span><strong data-sheets>0</strong></div>
            <button class="g-btn soft small" type="button" data-new>Новый лист</button>
          </div>
          <div class="bubbles-intro">
            <p class="g-eyebrow">антистресс без правил</p>
            <h3>Один клик — одно маленькое удовольствие.</h3>
            <p>Здесь не нужно побеждать. Просто лопай. Когда лист закончится, появится новый.</p>
          </div>
          <div class="bubble-complete" data-complete hidden>
            <span aria-hidden="true">✨</span>
            <div><strong>Идеально!</strong><p>Весь лист лопнут. Минус одна единица напряжения.</p></div>
            <button class="g-btn primary small" type="button" data-next-sheet>Ещё лист</button>
          </div>
          <div class="bubble-sheet" data-sheet aria-label="Лист пузырчатой плёнки"></div>
          <div class="mini-progress bubble-progress"><span data-progress></span></div>
          <p class="g-hint center">Совет: лопать по одному приятнее, чем по десять. Но никто не запрещает.</p>
        </div>`;

      const sheetEl = root.querySelector("[data-sheet]");
      const poppedEl = root.querySelector("[data-popped]");
      const sheetsEl = root.querySelector("[data-sheets]");
      const progressEl = root.querySelector("[data-progress]");
      const completeEl = root.querySelector("[data-complete]");

      function renderSheet() {
        popped = 0;
        completed = false;
        completeEl.hidden = true;
        poppedEl.textContent = `0 / ${TOTAL}`;
        progressEl.style.width = "0%";
        sheetEl.innerHTML = Array.from({ length: TOTAL }, (_, index) => `
          <button class="bubble" type="button" data-bubble="${index}" aria-label="Лопнуть пузырёк ${index + 1}">
            <span class="bubble-shine" aria-hidden="true"></span>
            <span class="bubble-word" aria-hidden="true">поп!</span>
          </button>`).join("");
      }

      function newSheet() {
        renderSheet();
        api.sound.play("open");
      }

      function completeSheet() {
        completed = true;
        sheets += 1;
        sheetsEl.textContent = sheets;
        completeEl.hidden = false;
        api.achievement("bubbles");
        api.addXp(5);
        api.sound.play("win");
      }

      sheetEl.addEventListener("click", event => {
        const bubble = event.target.closest("[data-bubble]");
        if (!bubble || bubble.classList.contains("popped")) return;
        bubble.classList.add("popped");
        bubble.setAttribute("aria-label", "Пузырёк лопнут");
        popped += 1;
        poppedEl.textContent = `${popped} / ${TOTAL}`;
        progressEl.style.width = `${(popped / TOTAL) * 100}%`;
        const index = Number(bubble.dataset.bubble);
        api.sound.tone(430 + (index % 10) * 38, 0.065, "triangle", 0.025);
        if (popped === TOTAL && !completed) completeSheet();
      });

      root.querySelector("[data-new]").addEventListener("click", newSheet);
      root.querySelector("[data-next-sheet]").addEventListener("click", newSheet);
      api.onCleanup(() => {});
      renderSheet();
    }
  };

  Games.draw = {
    mount(root, api) {
      const prompts = window.DRAW_PROMPTS || ["Нарисуй что-нибудь"];
      const colors = ["#211e1b", "#dd5845", "#3c7fc4", "#46975e", "#8d63cf", "#e15b91", "#e6b52d"];
      const sizes = [3, 9, 22];
      let currentColor = colors[0];
      let currentSize = sizes[1];
      let erasing = false;
      let drawing = false;
      let lastPoint = null;
      let promptIndex = Math.floor(Math.random() * prompts.length);
      let clearArmed = false;
      let clearTimer = null;

      root.innerHTML = `
        <div class="g-shell draw-shell">
          <div class="draw-topbar">
            <div class="draw-prompt">
              <span class="draw-prompt-label">Подсказка</span>
              <strong data-prompt>${prompts[promptIndex]}</strong>
              <button type="button" class="draw-prompt-button" data-new-prompt>Другая идея ↻</button>
            </div>
            <div class="draw-actions">
              <button class="g-btn soft small" type="button" data-download>Скачать ↗</button>
              <button class="g-btn soft small draw-clear" type="button" data-clear>Очистить</button>
            </div>
          </div>
          <div class="draw-canvas-wrap">
            <canvas class="draw-canvas" width="1200" height="720" aria-label="Холст для рисования"></canvas>
            <span class="draw-canvas-note" aria-hidden="true"> твоё пространство без правил </span>
          </div>
          <div class="draw-controls">
            <div class="draw-palette" role="group" aria-label="Цвета">
              ${colors.map((color, index) => `<button class="color-swatch${index === 0 ? " active" : ""}" type="button" data-color="${color}" style="--swatch:${color}" aria-label="Цвет ${index + 1}" aria-pressed="${index === 0}"></button>`).join("")}
              <button class="draw-eraser" type="button" data-eraser aria-label="Ластик" aria-pressed="false">⌫</button>
            </div>
            <div class="draw-sizes" role="group" aria-label="Толщина кисти">
              ${sizes.map((size, index) => `<button class="size-swatch${index === 1 ? " active" : ""}" type="button" data-size="${size}" aria-label="Толщина ${size}" aria-pressed="${index === 1}"><span style="width:${Math.min(size + 4, 20)}px;height:${Math.min(size + 4, 20)}px"></span></button>`).join("")}
            </div>
          </div>
        </div>`;

      const canvas = root.querySelector(".draw-canvas");
      const ctx = canvas.getContext("2d");
      const promptEl = root.querySelector("[data-prompt]");
      const clearButton = root.querySelector("[data-clear]");
      ctx.fillStyle = "#fffdf8";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      function pointFrom(event) {
        const rect = canvas.getBoundingClientRect();
        return {
          x: (event.clientX - rect.left) * (canvas.width / rect.width),
          y: (event.clientY - rect.top) * (canvas.height / rect.height)
        };
      }

      function applyBrush() {
        ctx.strokeStyle = erasing ? "#fffdf8" : currentColor;
        ctx.fillStyle = erasing ? "#fffdf8" : currentColor;
        ctx.lineWidth = currentSize;
      }

      function startDrawing(event) {
        event.preventDefault();
        drawing = true;
        lastPoint = pointFrom(event);
        applyBrush();
        ctx.beginPath();
        ctx.arc(lastPoint.x, lastPoint.y, currentSize / 2, 0, Math.PI * 2);
        ctx.fill();
        try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* noop */ }
      }

      function draw(event) {
        if (!drawing || !lastPoint) return;
        event.preventDefault();
        const point = pointFrom(event);
        applyBrush();
        ctx.beginPath();
        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
        lastPoint = point;
      }

      function stopDrawing() {
        drawing = false;
        lastPoint = null;
      }

      canvas.addEventListener("pointerdown", startDrawing);
      canvas.addEventListener("pointermove", draw);
      canvas.addEventListener("pointerup", stopDrawing);
      canvas.addEventListener("pointercancel", stopDrawing);
      canvas.addEventListener("pointerleave", stopDrawing);
      canvas.addEventListener("contextmenu", event => event.preventDefault());

      root.querySelector(".draw-palette").addEventListener("click", event => {
        const swatch = event.target.closest("[data-color]");
        if (swatch) {
          currentColor = swatch.dataset.color;
          erasing = false;
          root.querySelectorAll(".color-swatch").forEach(item => {
            item.classList.toggle("active", item === swatch);
            item.setAttribute("aria-pressed", String(item === swatch));
          });
          root.querySelector("[data-eraser]").classList.remove("active");
          root.querySelector("[data-eraser]").setAttribute("aria-pressed", "false");
          api.sound.play("click");
          return;
        }
        const eraser = event.target.closest("[data-eraser]");
        if (eraser) {
          erasing = true;
          root.querySelectorAll(".color-swatch").forEach(item => {
            item.classList.remove("active");
            item.setAttribute("aria-pressed", "false");
          });
          eraser.classList.add("active");
          eraser.setAttribute("aria-pressed", "true");
          api.sound.play("click");
        }
      });

      root.querySelector(".draw-sizes").addEventListener("click", event => {
        const sizeButton = event.target.closest("[data-size]");
        if (!sizeButton) return;
        currentSize = Number(sizeButton.dataset.size);
        root.querySelectorAll(".size-swatch").forEach(item => {
          item.classList.toggle("active", item === sizeButton);
          item.setAttribute("aria-pressed", String(item === sizeButton));
        });
      });

      root.querySelector("[data-new-prompt]").addEventListener("click", () => {
        let next = promptIndex;
        while (next === promptIndex && prompts.length > 1) next = Math.floor(Math.random() * prompts.length);
        promptIndex = next;
        promptEl.classList.add("changing");
        window.setTimeout(() => {
          promptEl.textContent = prompts[promptIndex];
          promptEl.classList.remove("changing");
        }, 130);
        api.sound.play("click");
      });

      root.querySelector("[data-download]").addEventListener("click", () => {
        const exportCanvas = document.createElement("canvas");
        exportCanvas.width = canvas.width;
        exportCanvas.height = canvas.height;
        const exportCtx = exportCanvas.getContext("2d");
        exportCtx.fillStyle = "#fffdf8";
        exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
        exportCtx.drawImage(canvas, 0, 0);
        const link = document.createElement("a");
        link.download = `neskuchno-drawing-${Date.now()}.png`;
        link.href = exportCanvas.toDataURL("image/png");
        link.click();
        api.toast("Картина сохранена", "PNG уже скачивается. Можно гордиться.", "🖼️");
        api.sound.play("win");
      });

      clearButton.addEventListener("click", () => {
        if (!clearArmed) {
          clearArmed = true;
          clearButton.textContent = "Точно очистить?";
          clearButton.classList.add("armed");
          clearTimer = window.setTimeout(() => {
            clearArmed = false;
            clearButton.textContent = "Очистить";
            clearButton.classList.remove("armed");
          }, 2600);
          return;
        }
        clearTimeout(clearTimer);
        clearArmed = false;
        clearButton.textContent = "Очистить";
        clearButton.classList.remove("armed");
        ctx.fillStyle = "#fffdf8";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        api.sound.play("pop");
      });

      api.onCleanup(() => {
        clearTimeout(clearTimer);
      });
    }
  };
})();
