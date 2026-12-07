(function () {
  "use strict";

  const GAMES = window.GAME_CATALOG || [];
  const CATEGORIES = window.CATEGORIES || [];
  const ACHIEVEMENTS = window.ACHIEVEMENTS || [];
  const STORAGE_KEY = "neskuchno.profile.v1";
  const SOUND_KEY = "neskuchno.sound.v1";
  const GAME_STORE_PREFIX = "neskuchno.game.";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const byId = id => document.getElementById(id);

  const refs = {
    header: $(".site-header"),
    streakPill: byId("streakPill"),
    streakCount: byId("streakCount"),
    streakLabel: byId("streakLabel"),
    soundBtn: byId("soundBtn"),
    statsBtn: byId("statsBtn"),
    levelValue: byId("levelValue"),
    heroGameCount: byId("heroGameCount"),
    heroRecordCount: byId("heroRecordCount"),
    luckyBtn: byId("luckyBtn"),
    shuffleBtn: byId("shuffleBtn"),
    manifestoBtn: byId("manifestoBtn"),
    filters: byId("filters"),
    gamesGrid: byId("gamesGrid"),
    filterCount: byId("filterCount"),
    emptyState: byId("emptyState"),
    resetFilter: byId("resetFilter"),
    dailyEmoji: byId("dailyEmoji"),
    dailyTitle: byId("dailyTitle"),
    dailyDesc: byId("dailyDesc"),
    dailyBtn: byId("dailyBtn"),
    ticketNumber: byId("ticketNumber"),
    ticketDate: byId("ticketDate"),
    gameModal: byId("gameModal"),
    gameModalHead: byId("gameModalHead"),
    gameModalPanel: $(".game-modal"),
    modalEmoji: byId("modalEmoji"),
    modalKicker: byId("modalKicker"),
    modalTitle: byId("modalTitle"),
    modalClose: byId("modalClose"),
    gameMount: byId("gameMount"),
    statsModal: byId("statsModal"),
    statsPanel: $(".stats-panel"),
    statsClose: byId("statsClose"),
    statsBody: byId("statsBody"),
    toastStack: byId("toastStack")
  };

  const DEFAULT_PROFILE = {
    xp: 0,
    played: 0,
    uniqueGames: [],
    bests: {},
    achievements: [],
    recordCount: 0,
    days: []
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function loadProfile() {
    const saved = readJSON(STORAGE_KEY, {});
    const merged = Object.assign({}, DEFAULT_PROFILE, saved || {});
    if (!Array.isArray(merged.uniqueGames)) merged.uniqueGames = [];
    if (!Array.isArray(merged.achievements)) merged.achievements = [];
    if (!Array.isArray(merged.days)) merged.days = [];
    if (!merged.bests || typeof merged.bests !== "object") merged.bests = {};
    return merged;
  }

  let profile = loadProfile();
  let activeFilter = "all";
  let dailyGame = GAMES[0];
  const gameModules = window.GameModules || {};
  let activeGame = null;
  let lastFocusElement = null;
  let statsWasOpen = false;

  function saveProfile() {
    writeJSON(STORAGE_KEY, profile);
  }

  function plural(number, forms) {
    const n = Math.abs(Number(number)) % 100;
    const last = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (last > 1 && last < 5) return forms[1];
    if (last === 1) return forms[0];
    return forms[2];
  }

  function levelFor(xp) {
    return 1 + Math.floor(Math.max(0, xp) / 100);
  }

  const LEVEL_NAMES = ["Новичок", "Искатель", "Ловкач", "Игрок", "Мастер перерывов", "Гуру скуки"];
  function levelName(level) {
    return LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)];
  }

  const compactFormatter = new Intl.NumberFormat("ru-RU", {
    notation: "compact",
    maximumFractionDigits: 1
  });

  function formatNumber(value) {
    return compactFormatter.format(value).replace("\u00a0", " ");
  }

  function formatBest(game, value) {
    if (!game || !game.best || value === undefined || value === null) return "";
    switch (game.best.format) {
      case "ms": return `${Math.round(value)} мс`;
      case "moves": return `${value} ${plural(value, ["ход", "хода", "ходов"])}`;
      case "seconds": return `${value} сек`;
      case "score": return `${formatNumber(value)} ${plural(value, ["очко", "очка", "очков"])}`;
      case "streak": return `${value} ${plural(value, ["победа", "победы", "побед"])} подряд`;
      case "attempts": return `${value} ${plural(value, ["попытка", "попытки", "попыток"])}`;
      case "level": return `${value} ${plural(value, ["уровень", "уровня", "уровней"])}`;
      case "quiz": return `${value}/10`;
      default: return String(value);
    }
  }

  function getGame(id) {
    return GAMES.find(game => game.id === id);
  }

  function categoryLabel(id) {
    const category = CATEGORIES.find(item => item.id === id);
    return category ? category.label : id;
  }

  function recordBest(gameId, value) {
    const game = getGame(gameId);
    if (!game || !game.best || !Number.isFinite(Number(value))) return false;
    const numericValue = Number(value);
    const previous = profile.bests[gameId];
    const isBetter = previous === undefined ||
      (game.best.type === "min" ? numericValue < previous : numericValue > previous);
    if (!isBetter) return false;

    profile.bests[gameId] = numericValue;
    profile.recordCount += 1;
    profile.xp += 12;
    saveProfile();
    updateHeader();
    if (activeGame) activeGame.needsGridRefresh = true;
    toast("Новый личный рекорд!", `${game.emoji} ${game.title}: ${formatBest(game, numericValue)}`, "🏆");
    playSound("win");
    if (profile.recordCount >= 10) unlockAchievement("collector");
    if (statsWasOpen) renderStats();
    return true;
  }

  function addXp(amount) {
    const safeAmount = Math.max(0, Number(amount) || 0);
    if (!safeAmount) return;
    const before = levelFor(profile.xp);
    profile.xp += safeAmount;
    const after = levelFor(profile.xp);
    saveProfile();
    updateHeader();
    if (after > before) {
      toast("Новый уровень!", `${levelName(after)}. Так держать!`, "⭐");
      playSound("win");
    }
  }

  function unlockAchievement(id) {
    const achievement = ACHIEVEMENTS.find(item => item.id === id);
    if (!achievement || profile.achievements.includes(id)) return;
    profile.achievements.push(id);
    profile.xp += 25;
    saveProfile();
    updateHeader();
    toast("Достижение получено", `${achievement.icon} ${achievement.title}`, achievement.icon);
    playSound("win");
    if (statsWasOpen) renderStats();
  }

  function checkVisitStreak() {
    const dayKey = date => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };
    const today = new Date();
    const todayKey = dayKey(today);
    if (!profile.days.includes(todayKey)) {
      profile.days.push(todayKey);
      if (profile.days.length > 370) profile.days = profile.days.slice(-370);
      saveProfile();
    }
    const knownDays = new Set(profile.days);
    let streak = 0;
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    while (knownDays.has(dayKey(cursor)) && streak < 3700) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak || 1;
  }

  function updateHeader() {
    const level = levelFor(profile.xp);
    refs.levelValue.textContent = level;
    const streak = checkVisitStreak();
    refs.streakCount.textContent = streak;
    refs.streakLabel.textContent = plural(streak, ["день", "дня", "дней"]);
    refs.streakPill.title = `${streak} ${plural(streak, ["день", "дня", "дней"])} подряд с играми`;
    const recordTotal = Object.keys(profile.bests).length;
    if (refs.heroRecordCount) refs.heroRecordCount.textContent = recordTotal;
  }

  let audioContext = null;
  let soundEnabled = readJSON(SOUND_KEY, true);
  if (typeof soundEnabled !== "boolean") soundEnabled = true;

  function getAudioContext() {
    if (!soundEnabled) return null;
    try {
      if (!audioContext) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        audioContext = new AudioCtx();
      }
      if (audioContext.state === "suspended") audioContext.resume();
      return audioContext;
    } catch (error) {
      return null;
    }
  }

  function beep(options = {}) {
    if (!soundEnabled) return;
    const context = getAudioContext();
    if (!context) return;
    const {
      freq = 440,
      to = null,
      duration = 0.12,
      volume = 0.035,
      type = "sine",
      delay = 0
    } = options;
    try {
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(30, freq), start);
      if (to) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    } catch (error) {
      // Audio is an enhancement; the games never depend on it.
    }
  }

  function playSound(name) {
    if (!soundEnabled) return;
    switch (name) {
      case "click":
        beep({ freq: 620, to: 470, duration: 0.055, volume: 0.025 });
        break;
      case "pop":
        beep({ freq: 520, to: 180, duration: 0.09, volume: 0.04, type: "triangle" });
        break;
      case "open":
        beep({ freq: 392, to: 587, duration: 0.13, volume: 0.03 });
        break;
      case "correct":
        beep({ freq: 523.25, duration: 0.1, volume: 0.035 });
        beep({ freq: 783.99, duration: 0.16, volume: 0.035, delay: 0.09 });
        break;
      case "wrong":
        beep({ freq: 196, to: 130, duration: 0.24, volume: 0.04, type: "sawtooth" });
        break;
      case "win":
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
          beep({ freq, duration: 0.2, volume: 0.035, delay: index * 0.09 });
        });
        break;
      case "lose":
        [392, 329.63, 261.63].forEach((freq, index) => {
          beep({ freq, duration: 0.2, volume: 0.03, delay: index * 0.11 });
        });
        break;
      case "coin":
        beep({ freq: 880, duration: 0.08, volume: 0.025, type: "square" });
        beep({ freq: 1318.5, duration: 0.12, volume: 0.02, type: "square", delay: 0.07 });
        break;
      case "tick":
        beep({ freq: 900, duration: 0.045, volume: 0.018 });
        break;
      default:
        beep();
    }
  }

  function updateSoundButton() {
    refs.soundBtn.classList.toggle("muted", !soundEnabled);
    refs.soundBtn.setAttribute("aria-pressed", String(soundEnabled));
    refs.soundBtn.setAttribute("aria-label", soundEnabled ? "Выключить звук" : "Включить звук");
  }

  refs.soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    writeJSON(SOUND_KEY, soundEnabled);
    updateSoundButton();
    if (soundEnabled) playSound("click");
  });

  function toast(title, text, icon = "✦") {
    if (!refs.toastStack) return;
    const element = document.createElement("div");
    element.className = "toast";
    const iconElement = document.createElement("span");
    iconElement.className = "toast-icon";
    iconElement.setAttribute("aria-hidden", "true");
    iconElement.textContent = icon;
    const copy = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = title;
    copy.appendChild(heading);
    if (text) {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      copy.appendChild(paragraph);
    }
    element.appendChild(iconElement);
    element.appendChild(copy);
    refs.toastStack.appendChild(element);
    while (refs.toastStack.children.length > 3) {
      refs.toastStack.removeChild(refs.toastStack.firstElementChild);
    }
    window.setTimeout(() => {
      element.classList.add("leaving");
      window.setTimeout(() => element.remove(), 280);
    }, 3300);
  }

  function renderFilters() {
    refs.filters.innerHTML = CATEGORIES.map(category => {
      const count = category.id === "all" ? GAMES.length : GAMES.filter(game => game.category === category.id).length;
      return `<button class="filter-btn${activeFilter === category.id ? " active" : ""}" type="button"
        role="tab" aria-selected="${activeFilter === category.id}" data-filter="${category.id}">
        ${category.label}<span class="filter-count">${count}</span>
      </button>`;
    }).join("");
  }

  function updateFilterState() {
    $$(".filter-btn", refs.filters).forEach(button => {
      const active = button.dataset.filter === activeFilter;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
  }

  function bestMarkup(game) {
    const value = profile.bests[game.id];
    if (!game.best) {
      return `<span class="best-line"><span aria-hidden="true" style="font-size:11px">○</span> без рекордов — и это ок</span>`;
    }
    if (value === undefined) {
      return `<span class="best-line"><span aria-hidden="true" style="font-size:11px">☆</span> рекорда пока нет</span>`;
    }
    return `<span class="best-line has-record"><span aria-hidden="true" style="font-size:11px">★</span> рекорд: ${formatBest(game, value)}</span>`;
  }

  function renderCards() {
    const filtered = activeFilter === "all"
      ? GAMES
      : GAMES.filter(game => game.category === activeFilter);

    refs.gamesGrid.innerHTML = filtered.map((game, index) => `
      <button class="game-card" type="button" data-game="${game.id}" aria-label="Играть: ${game.title}. ${game.desc}"
        style="--card-accent:${game.accent}; --i:${index}">
        <span class="game-art" aria-hidden="true">
          <span class="art-tag">${game.tag}</span>
          <span class="art-time">${game.duration}</span>
          <span class="art-shape one"></span>
          <span class="art-shape two"></span>
          <span class="game-emoji">${game.emoji}</span>
        </span>
        <span class="game-body">
          <span class="game-heading-row"><span class="game-category">${categoryLabel(game.category)}</span></span>
          <span class="game-title">${game.title}</span>
          <span class="game-desc">${game.desc}</span>
          <span class="game-footer">
            ${bestMarkup(game)}
            <span class="play-dot" aria-hidden="true">↗</span>
          </span>
        </span>
      </button>
    `).join("");

    refs.filterCount.textContent = `${filtered.length} ${plural(filtered.length, ["игра", "игры", "игр"])}`;
    refs.emptyState.hidden = filtered.length > 0;
    updateFilterState();
  }

  function getDailyGame() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayIndex = Math.floor((now - start) / 86400000);
    const eligible = GAMES.filter(game => game.id !== "draw");
    return eligible[Math.abs(dayIndex) % eligible.length] || GAMES[0];
  }

  function renderDaily() {
    dailyGame = getDailyGame();
    if (!dailyGame) return;
    refs.dailyEmoji.textContent = dailyGame.emoji;
    refs.dailyTitle.textContent = dailyGame.title;
    refs.dailyDesc.textContent = dailyGame.desc;
    refs.ticketNumber.textContent = `№ ${String(GAMES.indexOf(dailyGame) + 1).padStart(3, "0")}`;
    const now = new Date();
    refs.ticketDate.textContent = `${String(now.getDate()).padStart(2, "0")}.${String(now.getMonth() + 1).padStart(2, "0")}`;
    refs.heroGameCount.textContent = GAMES.length;
  }

  function recordPlay(gameId) {
    profile.played += 1;
    if (!profile.uniqueGames.includes(gameId)) profile.uniqueGames.push(gameId);
    profile.xp += 5;
    saveProfile();
    updateHeader();
    if (profile.played >= 1) unlockAchievement("first_game");
    if (profile.played >= 5) unlockAchievement("five_plays");
    if (profile.uniqueGames.length >= 8) unlockAchievement("explorer");
  }

  function randomGame(excludedId) {
    const choices = GAMES.filter(game => game.id !== excludedId);
    return choices[Math.floor(Math.random() * choices.length)] || GAMES[0];
  }

  function openRandom() {
    if (!GAMES.length) return;
    const game = randomGame(activeGame ? activeGame.id : null);
    openGame(game.id);
  }

  function openGame(id) {
    const game = getGame(id);
    if (!game || !refs.gameModal) return;
    if (statsWasOpen) closeStats(false);
    if (activeGame) {
      runCleanup(activeGame);
      activeGame = null;
    }

    lastFocusElement = document.activeElement;
    const module = gameModules[id];
    activeGame = {
      id,
      cleanups: [],
      keyHandler: null,
      needsGridRefresh: false,
      module
    };

    refs.modalEmoji.textContent = game.emoji;
    refs.modalKicker.textContent = `${categoryLabel(game.category)} · ${game.duration}`;
    refs.modalTitle.textContent = game.title;
    refs.gameModalHead.style.background = game.accent;
    refs.gameModalHead.style.setProperty("--modal-accent", game.accent);
    refs.gameMount.innerHTML = "";
    refs.gameModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");

    if (!module || typeof module.mount !== "function") {
      refs.gameMount.innerHTML = `<div class="game-fallback"><p>Эта игра немного задерживается. Попробуй другую!</p><button class="g-btn primary" id="fallbackClose" type="button">Вернуться к играм</button></div>`;
      const fallbackClose = byId("fallbackClose");
      if (fallbackClose) fallbackClose.addEventListener("click", closeGame);
    } else {
      const api = buildGameApi(game);
      try {
        module.mount(refs.gameMount, api);
      } catch (error) {
        console.error(`Не удалось запустить игру ${id}`, error);
        refs.gameMount.innerHTML = `<div class="game-fallback"><p>Ой, что-то пошло не так. Но остальные игры точно в порядке.</p><button class="g-btn primary" type="button" data-retry>Попробовать ещё раз</button><button class="g-btn soft" type="button" data-close-game>К списку игр</button></div>`;
        const retry = $("[data-retry]", refs.gameMount);
        if (retry) retry.addEventListener("click", () => { closeGame(); openGame(id); });
        const fallbackBack = $("[data-close-game]", refs.gameMount);
        if (fallbackBack) fallbackBack.addEventListener("click", () => closeGame());
      }
    }

    recordPlay(id);
    playSound("open");
    window.requestAnimationFrame(() => {
      if (refs.gameModalPanel) refs.gameModalPanel.focus();
    });
  }

  function buildGameApi(game) {
    return {
      gameId: game.id,
      game,
      profile,
      saveBest: (value) => recordBest(game.id, value),
      addXp,
      achievement: unlockAchievement,
      toast,
      sound: {
        play: playSound,
        tone: (freq, duration = 0.15, type = "sine", volume = 0.03) =>
          beep({ freq, duration, type, volume })
      },
      storage: {
        get: (key, fallback) => readJSON(GAME_STORE_PREFIX + key, fallback),
        set: (key, value) => writeJSON(GAME_STORE_PREFIX + key, value)
      },
      formatNumber,
      plural,
      onCleanup: (cleanup) => {
        if (typeof cleanup === "function" && activeGame) activeGame.cleanups.push(cleanup);
      },
      setKeyHandler: (handler) => {
        if (activeGame) activeGame.keyHandler = handler;
      }
    };
  }

  function runCleanup(gameState) {
    if (!gameState) return;
    gameState.cleanups.forEach(cleanup => {
      try { cleanup(); } catch (error) { console.error(error); }
    });
    gameState.cleanups = [];
  }

  function closeGame(restoreFocus = true) {
    if (!activeGame) return;
    const gameId = activeGame.id;
    const needsRefresh = activeGame.needsGridRefresh;
    runCleanup(activeGame);
    activeGame = null;
    refs.gameMount.innerHTML = "";
    refs.gameModal.setAttribute("aria-hidden", "true");
    refreshBodyLock();
    if (needsRefresh) renderCards();
    updateHeader();
    if (restoreFocus) {
      const card = $(`[data-game="${gameId}"]`);
      if (lastFocusElement && document.contains(lastFocusElement) && lastFocusElement !== document.body) {
        lastFocusElement.focus();
      } else if (card) {
        card.focus();
      }
    }
    lastFocusElement = null;
  }

  function renderStats() {
    if (!refs.statsBody) return;
    const level = levelFor(profile.xp);
    const xpInLevel = profile.xp % 100;
    const recordEntries = GAMES.filter(game => game.best);
    const records = recordEntries.filter(game => profile.bests[game.id] !== undefined).length;
    const achievements = profile.achievements.length;

    refs.statsBody.innerHTML = `
      <div class="stats-hero">
        <div class="stats-avatar" aria-hidden="true">😎</div>
        <div class="stats-level">
          <div class="stats-level-top">
            <div><span class="stats-level-label">Уровень ${level}</span><strong>${levelName(level)}</strong></div>
            <span class="stats-xp">${xpInLevel}/100 XP</span>
          </div>
          <div class="xp-bar" aria-label="Опыт до следующего уровня: ${xpInLevel} из 100">
            <span style="width:${Math.max(2, xpInLevel)}%"></span>
          </div>
        </div>
      </div>
      <div class="stats-numbers">
        <div class="stats-number"><strong>${profile.uniqueGames.length}</strong><span>${plural(profile.uniqueGames.length, ["игра попробована", "игры попробованы", "игр попробовано"])}</span></div>
        <div class="stats-number"><strong>${recordEntries.length - records}</strong><span>${plural(recordEntries.length - records, ["рекорд", "рекорда", "рекордов"])} впереди</span></div>
        <div class="stats-number"><strong>${achievements}/${ACHIEVEMENTS.length}</strong><span>достижений</span></div>
      </div>
      <section class="stats-section">
        <div class="stats-section-head"><h3>Личные рекорды</h3><span>${recordEntries.length} дисциплин</span></div>
        <div class="records-grid">
          ${recordEntries.map(game => {
            const value = profile.bests[game.id];
            return `<div class="record-row${value !== undefined ? " has-value" : ""}">
              <span class="record-emoji" aria-hidden="true">${game.emoji}</span>
              <span class="record-title">${game.title}</span>
              <strong>${value !== undefined ? formatBest(game, value) : "—"}</strong>
            </div>`;
          }).join("")}
        </div>
      </section>
      <section class="stats-section">
        <div class="stats-section-head"><h3>Достижения</h3><span>${achievements}/${ACHIEVEMENTS.length} собрано</span></div>
        <div class="achievements-grid">
          ${ACHIEVEMENTS.map(item => {
            const unlocked = profile.achievements.includes(item.id);
            return `<div class="achievement${unlocked ? " unlocked" : ""}">
              <span class="achievement-icon" aria-hidden="true">${unlocked ? item.icon : "🔒"}</span>
              <div><strong>${item.title}</strong><p>${item.desc}</p></div>
            </div>`;
          }).join("")}
        </div>
      </section>
      <p class="stats-note">Прогресс хранится только в этом браузере. Никаких аккаунтов и лишних писем.</p>
    `;
  }

  function openStats() {
    if (activeGame) return;
    lastFocusElement = document.activeElement;
    statsWasOpen = true;
    renderStats();
    refs.statsModal.setAttribute("aria-hidden", "false");
    refreshBodyLock();
    playSound("open");
    window.requestAnimationFrame(() => refs.statsPanel.focus());
  }

  function closeStats(restoreFocus = true) {
    if (!statsWasOpen) return;
    statsWasOpen = false;
    refs.statsModal.setAttribute("aria-hidden", "true");
    refreshBodyLock();
    if (restoreFocus && lastFocusElement && document.contains(lastFocusElement)) {
      lastFocusElement.focus();
    }
    lastFocusElement = null;
  }

  function refreshBodyLock() {
    const modalOpen = activeGame || statsWasOpen;
    document.body.classList.toggle("no-scroll", Boolean(modalOpen));
  }

  function trapFocus(container, event) {
    if (!container) return;
    const focusable = $$('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])', container)
      .filter(element => element.offsetWidth > 0 || element.offsetHeight > 0);
    if (!focusable.length) {
      event.preventDefault();
      container.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  document.addEventListener("keydown", event => {
    if (activeGame) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeGame();
        return;
      }
      if (event.key === "Tab") trapFocus(refs.gameModalPanel, event);
      if (activeGame && typeof activeGame.keyHandler === "function") {
        activeGame.keyHandler(event);
      }
      return;
    }
    if (statsWasOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeStats();
        return;
      }
      if (event.key === "Tab") trapFocus(refs.statsPanel, event);
    }
  });

  refs.gamesGrid.addEventListener("click", event => {
    const card = event.target.closest("[data-game]");
    if (!card) return;
    openGame(card.dataset.game);
  });

  refs.filters.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    activeFilter = button.dataset.filter;
    renderCards();
    playSound("click");
  });

  refs.resetFilter.addEventListener("click", () => {
    activeFilter = "all";
    renderCards();
  });

  [refs.luckyBtn, refs.shuffleBtn, refs.manifestoBtn].forEach(button => {
    if (button) button.addEventListener("click", openRandom);
  });

  refs.dailyBtn.addEventListener("click", () => {
    if (dailyGame) openGame(dailyGame.id);
  });

  refs.modalClose.addEventListener("click", () => closeGame());
  refs.statsBtn.addEventListener("click", openStats);
  refs.statsClose.addEventListener("click", () => closeStats());

  $("[data-close-game]").addEventListener("click", () => closeGame());
  $("[data-close-stats]").addEventListener("click", () => closeStats());

  window.addEventListener("beforeunload", () => {
    if (activeGame) runCleanup(activeGame);
  });

  updateSoundButton();
  updateHeader();
  renderDaily();
  renderCards();
  renderFilters();

  window.Neskuchno = {
    openGame,
    openRandom,
    closeGame,
    addXp,
    saveBest: recordBest,
    toast
  };
})();
