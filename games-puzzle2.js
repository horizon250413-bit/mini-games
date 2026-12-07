(function () {
  "use strict";
  window.GameModules = window.GameModules || {};
  const Games = window.GameModules;

  Games.word = {
    mount(root, api) {
      const targets = window.WORD_TARGETS || ["слово"];
      const alphabetRows = ["йцукенгшщзхъ", "фывапролджэ", "ячсмитьбю"];
      const qwertyMap = {
        KeyQ: "й", KeyW: "ц", KeyE: "у", KeyR: "к", KeyT: "е", KeyY: "н", KeyU: "г", KeyI: "ш", KeyO: "щ", KeyP: "з", BracketLeft: "х", BracketRight: "ъ",
        KeyA: "ф", KeyS: "ы", KeyD: "в", KeyF: "а", KeyG: "п", KeyH: "р", KeyJ: "о", KeyK: "л", KeyL: "д", Semicolon: "ж", Quote: "э",
        KeyZ: "я", KeyX: "ч", KeyC: "с", KeyV: "м", KeyB: "и", KeyN: "т", KeyM: "ь", Comma: "б", Period: "ю"
      };
      root.innerHTML = `
        <div class="g-shell word-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Попытка</span><strong data-attempt>1 / 6</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.word !== undefined ? api.profile.bests.word + " попыт." : "—"}</strong></div>
            <button class="g-btn soft small" type="button" data-reset>Новое слово</button>
          </div>
          <div class="word-playfield">
            <div class="word-board-wrap">
              <div class="word-board" data-board role="grid" aria-label="Шесть попыток по пять букв"></div>
              <div class="word-overlay" data-overlay hidden></div>
            </div>
            <div class="word-message" data-message aria-live="polite">Введи слово из пяти букв</div>
            <div class="word-keyboard" data-keyboard>
              ${alphabetRows.map(row => `<div class="word-key-row">${[...row].map(letter => `<button class="word-key" type="button" data-key="${letter}">${letter}</button>`).join("")}</div>`).join("")}
              <div class="word-key-row word-key-actions">
                <button class="word-key wide" type="button" data-key="enter">Ввод <span>↵</span></button>
                <button class="word-key wide" type="button" data-key="backspace">Стереть <span>⌫</span></button>
              </div>
            </div>
          </div>
          <p class="g-hint center">Зелёный — буква на своём месте. Жёлтый — есть в слове, но не там.</p>
        </div>`;

      const boardEl = root.querySelector("[data-board]");
      const keyboardEl = root.querySelector("[data-keyboard]");
      const messageEl = root.querySelector("[data-message]");
      const attemptEl = root.querySelector("[data-attempt]");
      const bestEl = root.querySelector("[data-best]");
      const overlay = root.querySelector("[data-overlay]");
      let target = "";
      let guesses = [];
      let current = "";
      let finished = false;
      let keyStatus = {};

      const allKeys = Array.from(keyboardEl.querySelectorAll("[data-key]"));

      function normalizeLetter(letter) {
        return letter.toLowerCase().replace("ё", "е");
      }

      function chooseTarget() {
        const validTargets = targets
          .map(word => normalizeLetter(word))
          .filter(word => /^[а-я]{5}$/.test(word));
        target = validTargets[Math.floor(Math.random() * validTargets.length)] || "слово";
      }

      function evaluate(guess) {
        const marks = Array(5).fill("absent");
        const remaining = [...target];
        [...guess].forEach((letter, index) => {
          if (letter === target[index]) {
            marks[index] = "correct";
            remaining[index] = null;
          }
        });
        [...guess].forEach((letter, index) => {
          if (marks[index] === "correct") return;
          const found = remaining.indexOf(letter);
          if (found !== -1) {
            marks[index] = "present";
            remaining[found] = null;
          }
        });
        return marks;
      }

      function renderBoard() {
        boardEl.innerHTML = Array.from({ length: 6 }, (_, row) => {
          const guess = guesses[row];
          const letters = guess ? guess.word : (row === guesses.length ? current : "");
          return `<div class="word-row" role="row" data-row="${row}">${Array.from({ length: 5 }, (_, col) => {
            const letter = letters[col] || "";
            const mark = guess ? guess.marks[col] : "";
            return `<span class="word-cell${mark ? " " + mark : ""}${letter ? " filled" : ""}" role="gridcell" aria-label="${letter || "пусто"}${mark === "correct" ? ", на своём месте" : mark === "present" ? ", есть в слове" : mark === "absent" ? ", нет в слове" : ""}">${letter.toUpperCase()}</span>`;
          }).join("")}</div>`;
        }).join("");
      }

      function updateKeyboard() {
        allKeys.forEach(key => {
          const letter = key.dataset.key;
          if (!letter || letter.length !== 1) return;
          key.classList.remove("correct", "present", "absent");
          if (keyStatus[letter]) key.classList.add(keyStatus[letter]);
        });
      }

      function updateAttempt() {
        attemptEl.textContent = `${Math.min(guesses.length + 1, 6)} / 6`;
      }

      function setMessage(text, tone = "") {
        messageEl.textContent = text;
        messageEl.dataset.tone = tone;
      }

      function addLetter(letter) {
        if (finished || current.length >= 5) return;
        current += normalizeLetter(letter);
        setMessage("");
        renderBoard();
        api.sound.tick ? api.sound.tick() : api.sound.play("click");
      }

      function removeLetter() {
        if (finished) return;
        current = current.slice(0, -1);
        renderBoard();
      }

      function shakeRow() {
        const row = boardEl.querySelector(`[data-row="${guesses.length}"]`);
        if (!row) return;
        row.classList.remove("shake");
        void row.offsetWidth;
        row.classList.add("shake");
      }

      function submit() {
        if (finished) return;
        if (current.length !== 5) {
          setMessage("Нужно ровно пять букв.", "error");
          shakeRow();
          api.sound.play("wrong");
          return;
        }
        const guess = current;
        const marks = evaluate(guess);
        guesses.push({ word: guess, marks });
        marks.forEach((mark, index) => {
          const letter = guess[index];
          const rank = { absent: 1, present: 2, correct: 3 };
          if (!keyStatus[letter] || rank[mark] > rank[keyStatus[letter]]) keyStatus[letter] = mark;
        });
        current = "";
        renderBoard();
        updateKeyboard();
        updateAttempt();

        if (guess === target) {
          finish(true);
          return;
        }
        if (guesses.length >= 6) {
          finish(false);
          return;
        }
        const left = 6 - guesses.length;
        setMessage(`${left === 1 ? "Осталась последняя попытка." : `Осталось попыток: ${left}.`} ${guess === target ? "" : "Продолжай."}`);
        api.sound.play("click");
      }

      function finish(won) {
        finished = true;
        const attempts = guesses.length;
        if (won) {
          api.saveBest(attempts);
          api.addXp(10);
          if (attempts === 1) api.achievement("wordace");
          api.sound.play("win");
          bestEl.textContent = `${api.profile.bests.word ?? attempts} попыт.`;
          setMessage("Слово угадано!", "success");
          overlay.innerHTML = `<div class="word-result">
            <span class="g-result-icon" aria-hidden="true">🎉</span>
            <h3>Слово угадано!</h3>
            <p>Это было <strong>${target.toUpperCase()}</strong>. ${attempts === 1 ? "С первой попытки. Впечатляет!" : `Тебе понадобилось ${attempts} ${api.plural(attempts, ["попытка", "попытки", "попыток"])}.`}</p>
            <button class="g-btn primary" type="button" data-again>Ещё слово</button>
          </div>`;
        } else {
          api.addXp(4);
          api.sound.play("lose");
          setMessage("Попытки закончились.", "error");
          overlay.innerHTML = `<div class="word-result">
            <span class="g-result-icon" aria-hidden="true">🙈</span>
            <h3>Почти получилось</h3>
            <p>Загаданное слово — <strong>${target.toUpperCase()}</strong>. Следующее точно покорится.</p>
            <button class="g-btn primary" type="button" data-again>Новое слово</button>
          </div>`;
        }
        overlay.hidden = false;
        overlay.querySelector("[data-again]").addEventListener("click", newGame);
        keyboardEl.classList.add("disabled");
      }

      function newGame() {
        chooseTarget();
        guesses = [];
        current = "";
        finished = false;
        keyStatus = {};
        overlay.hidden = true;
        keyboardEl.classList.remove("disabled");
        setMessage("Введи слово из пяти букв");
        renderBoard();
        updateKeyboard();
        updateAttempt();
        bestEl.textContent = api.profile.bests.word !== undefined ? `${api.profile.bests.word} попыт.` : "—";
      }

      keyboardEl.addEventListener("click", event => {
        const key = event.target.closest("[data-key]");
        if (!key) return;
        const value = key.dataset.key;
        if (value === "enter") submit();
        else if (value === "backspace") removeLetter();
        else addLetter(value);
      });

      api.setKeyHandler(event => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === "Enter") {
          event.preventDefault();
          submit();
          return;
        }
        if (event.key === "Backspace") {
          event.preventDefault();
          removeLetter();
          return;
        }
        if (/^[а-яё]$/i.test(event.key)) {
          event.preventDefault();
          addLetter(event.key);
          return;
        }
        if (qwertyMap[event.code]) {
          event.preventDefault();
          addLetter(qwertyMap[event.code]);
        }
      });

      root.querySelector("[data-reset]").addEventListener("click", newGame);
      api.onCleanup(() => {});
      newGame();
    }
  };

  Games.slide = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell slide-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Ходы</span><strong data-moves>0</strong></div>
            <div class="g-stat"><span>Время</span><strong data-time>00:00</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.slide !== undefined ? api.profile.bests.slide + " ход." : "—"}</strong></div>
            <button class="g-btn soft small" type="button" data-reset>Перемешать</button>
          </div>
          <div class="slide-layout">
            <div class="slide-board-wrap">
              <div class="slide-board" data-board aria-label="Пятнашки"></div>
              <div class="slide-overlay" data-overlay hidden></div>
            </div>
            <div class="slide-side">
              <p class="g-eyebrow">цель</p>
              <p class="slide-rules">Расставь числа от <strong>1 до 8</strong> по порядку. Свободная клетка должна остаться в правом нижнем углу.</p>
              <div class="slide-arrows-note">
                <span aria-hidden="true">↖</span>
                <p>Можно кликать по плиткам или двигать их стрелками.</p>
              </div>
              <button class="g-btn soft small" type="button" data-reset-bottom>Новая головоломка</button>
            </div>
          </div>
        </div>`;

      const boardEl = root.querySelector("[data-board]");
      const overlay = root.querySelector("[data-overlay]");
      const movesEl = root.querySelector("[data-moves]");
      const timeEl = root.querySelector("[data-time]");
      const bestEl = root.querySelector("[data-best]");
      let tiles = [];
      let moves = 0;
      let seconds = 0;
      let started = false;
      let finished = false;
      let timer = null;

      function isAdjacent(a, b) {
        const rowA = Math.floor(a / 3);
        const colA = a % 3;
        const rowB = Math.floor(b / 3);
        const colB = b % 3;
        return Math.abs(rowA - rowB) + Math.abs(colA - colB) === 1;
      }

      function solved() {
        return tiles.every((value, index) => index === 8 ? value === 0 : value === index + 1);
      }

      function formatTime(value) {
        return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
      }

      function render() {
        boardEl.innerHTML = tiles.map((value, index) => value
          ? `<button class="slide-tile" type="button" data-tile="${index}" aria-label="Плитка ${value}">${value}</button>`
          : `<span class="slide-empty" aria-hidden="true"></span>`).join("");
      }

      function startTimer() {
        if (started) return;
        started = true;
        timer = window.setInterval(() => {
          seconds += 1;
          timeEl.textContent = formatTime(seconds);
        }, 1000);
      }

      function moveTile(index) {
        if (finished) return;
        const blank = tiles.indexOf(0);
        if (!isAdjacent(index, blank)) return;
        [tiles[blank], tiles[index]] = [tiles[index], tiles[blank]];
        moves += 1;
        movesEl.textContent = moves;
        startTimer();
        api.sound.play("click");
        render();
        if (solved()) win();
      }

      function win() {
        finished = true;
        clearInterval(timer);
        api.saveBest(moves);
        api.addXp(9);
        api.sound.play("win");
        bestEl.textContent = `${api.profile.bests.slide ?? moves} ход.`;
        overlay.hidden = false;
        overlay.innerHTML = `<div class="slide-result">
          <span class="g-result-icon" aria-hidden="true">🧩</span>
          <h3>Собрано!</h3>
          <p><strong>${moves} ${api.plural(moves, ["ход", "хода", "ходов"])}</strong> и <strong>${formatTime(seconds)}</strong>. Красота.</p>
          <button class="g-btn primary" type="button" data-again>Ещё раз</button>
        </div>`;
        overlay.querySelector("[data-again]").addEventListener("click", newGame);
      }

      function shuffleBoard() {
        tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
        let blank = 8;
        let previous = -1;
        do {
          for (let i = 0; i < 180; i += 1) {
            const neighbors = [];
            const row = Math.floor(blank / 3);
            const col = blank % 3;
            if (row > 0) neighbors.push(blank - 3);
            if (row < 2) neighbors.push(blank + 3);
            if (col > 0) neighbors.push(blank - 1);
            if (col < 2) neighbors.push(blank + 1);
            const options = neighbors.filter(index => index !== previous);
            const next = options[Math.floor(Math.random() * options.length)];
            [tiles[blank], tiles[next]] = [tiles[next], tiles[blank]];
            previous = blank;
            blank = next;
          }
        } while (solved());
      }

      function newGame() {
        clearInterval(timer);
        tiles = [];
        shuffleBoard();
        moves = 0;
        seconds = 0;
        started = false;
        finished = false;
        overlay.hidden = true;
        movesEl.textContent = "0";
        timeEl.textContent = "00:00";
        bestEl.textContent = api.profile.bests.slide !== undefined ? `${api.profile.bests.slide} ход.` : "—";
        render();
      }

      boardEl.addEventListener("click", event => {
        const tile = event.target.closest("[data-tile]");
        if (tile) moveTile(Number(tile.dataset.tile));
      });

      api.setKeyHandler(event => {
        if (finished) return;
        const blank = tiles.indexOf(0);
        if (blank === -1) return;
        let tileIndex = -1;
        if (event.key === "ArrowUp" && blank < 6) tileIndex = blank + 3;
        if (event.key === "ArrowDown" && blank > 2) tileIndex = blank - 3;
        if (event.key === "ArrowLeft" && blank % 3 < 2) tileIndex = blank + 1;
        if (event.key === "ArrowRight" && blank % 3 > 0) tileIndex = blank - 1;
        if (tileIndex === -1) return;
        event.preventDefault();
        moveTile(tileIndex);
      });

      root.querySelector("[data-reset]").addEventListener("click", newGame);
      root.querySelector("[data-reset-bottom]").addEventListener("click", newGame);
      api.onCleanup(() => clearInterval(timer));
      newGame();
    }
  };

  Games.quiz = {
    mount(root, api) {
      const allQuestions = window.QUIZ_QUESTIONS || [];
      let deck = [];
      let index = 0;
      let score = 0;
      let answered = false;
      let finished = false;

      function shuffle(list) {
        const copy = list.slice();
        for (let i = copy.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      }

      function progressMarkup() {
        return Array.from({ length: 10 }, (_, i) =>
          `<span class="${i < index ? "passed" : i === index ? "current" : ""}"></span>`).join("");
      }

      function renderQuestion() {
        const question = deck[index];
        answered = false;
        root.innerHTML = `
          <div class="g-shell quiz-shell">
            <div class="g-toolbar quiz-toolbar">
              <div class="g-stat"><span>Вопрос</span><strong>${index + 1} / 10</strong></div>
              <div class="g-stat"><span>Правильно</span><strong data-score>${score}</strong></div>
              <div class="quiz-dots" aria-hidden="true">${progressMarkup()}</div>
            </div>
            <div class="quiz-progress"><span style="width:${(index / 10) * 100}%"></span></div>
            <div class="quiz-card">
              <p class="quiz-label">правда или миф?</p>
              <h3 class="quiz-statement">${question.statement}</h3>
              <div class="quiz-choices">
                <button type="button" class="quiz-choice truth" data-answer="true"><span aria-hidden="true">👍</span> Правда</button>
                <button type="button" class="quiz-choice myth" data-answer="false"><span aria-hidden="true">🙃</span> Миф</button>
              </div>
              <div class="quiz-feedback" data-feedback hidden>
                <div class="quiz-feedback-top"><span class="quiz-feedback-icon" data-feedback-icon aria-hidden="true"></span><strong data-feedback-title></strong></div>
                <p data-fact></p>
                <button class="g-btn primary small" type="button" data-next>${index === 9 ? "К результатам" : "Следующий вопрос"} →</button>
              </div>
            </div>
          </div>`;

        root.querySelector(".quiz-choices").addEventListener("click", event => {
          const button = event.target.closest("[data-answer]");
          if (!button) return;
          choose(button);
        });
        root.querySelector("[data-next]").addEventListener("click", next);
      }

      function choose(button) {
        if (answered) return;
        answered = true;
        const question = deck[index];
        const chosen = button.dataset.answer === "true";
        const correct = chosen === question.answer;
        if (correct) {
          score += 1;
          api.sound.play("correct");
        } else {
          api.sound.play("wrong");
        }
        root.querySelectorAll(".quiz-choice").forEach(choice => {
          choice.disabled = true;
          const value = choice.dataset.answer === "true";
          if (value === question.answer) choice.classList.add("is-correct");
          else if (choice === button) choice.classList.add("is-wrong");
        });
        const feedback = root.querySelector("[data-feedback]");
        feedback.hidden = false;
        feedback.classList.toggle("success", correct);
        root.querySelector("[data-feedback-icon]").textContent = correct ? "✓" : "×";
        root.querySelector("[data-feedback-title]").textContent = correct ? "Точно в цель!" : `Не совсем. Правильный ответ: ${question.answer ? "правда" : "миф"}.`;
        root.querySelector("[data-fact]").textContent = question.fact;
        const scoreEl = root.querySelector("[data-score]");
        if (scoreEl) scoreEl.textContent = score;
        const nextButton = root.querySelector("[data-next]");
        if (nextButton) nextButton.focus({ preventScroll: true });
      }

      function next() {
        if (!answered) return;
        index += 1;
        if (index >= 10) finish();
        else renderQuestion();
      }

      function finish() {
        finished = true;
        api.saveBest(score);
        if (score === 10) api.achievement("quizperfect");
        api.addXp(8);
        api.sound.play(score >= 7 ? "win" : "lose");
        const title = score === 10 ? "Абсолютный эрудит" : score >= 7 ? "Отличный результат" : score >= 4 ? "Неплохо!" : "Мир полон сюрпризов";
        const emoji = score === 10 ? "🧠" : score >= 7 ? "🏆" : score >= 4 ? "🤔" : "🌍";
        root.innerHTML = `
          <div class="g-result-card quiz-result">
            <span class="g-result-icon" aria-hidden="true">${emoji}</span>
            <p class="g-eyebrow">раунд завершён</p>
            <h3>${score} из 10</h3>
            <p>${title}. ${score === 10 ? "Кажется, ты знаешь о мире больше, чем интернет." : score >= 7 ? "Большая часть мифов тебя не обманула." : "Теперь ты знаешь чуть больше. Это и есть главная победа."}</p>
            <div class="g-result-stats"><span>Рекорд: <strong>${api.profile.bests.quiz ?? score}/10</strong></span><span>Достижения: <strong>${api.profile.achievements.length}</strong></span></div>
            <button class="g-btn primary large" type="button" data-again>Ещё раунд</button>
          </div>`;
        root.querySelector("[data-again]").addEventListener("click", start);
      }

      function start() {
        deck = shuffle(allQuestions).slice(0, 10);
        index = 0;
        score = 0;
        answered = false;
        finished = false;
        renderQuestion();
      }

      api.onCleanup(() => {});
      start();
      void finished;
    }
  };

  Games.simon = {
    mount(root, api) {
      const padColors = [
        { name: "зелёный", emoji: "●", freq: 329.63 },
        { name: "красный", emoji: "◆", freq: 261.63 },
        { name: "жёлтый", emoji: "▲", freq: 392.0 },
        { name: "синий", emoji: "■", freq: 523.25 }
      ];
      root.innerHTML = `
        <div class="g-shell simon-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Раунд</span><strong data-round>0</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.simon ?? "—"}</strong></div>
            <button class="g-btn soft small" type="button" data-restart>Сначала</button>
          </div>
          <div class="simon-stage">
            <div class="simon-board" data-board>
              ${padColors.map((color, index) => `<button class="simon-pad pad-${index}" type="button" data-pad="${index}" aria-label="${color.name} кнопка"><span aria-hidden="true">${color.emoji}</span></button>`).join("")}
              <div class="simon-center" aria-hidden="true"><span data-center-label>Эхо</span><strong data-center-round>Готов?</strong></div>
            </div>
            <div class="simon-overlay" data-overlay>
              <span class="against-icon" aria-hidden="true">🎵</span>
              <h3>Повтори мелодию</h3>
              <p>Смотри, какие цвета загораются, и нажимай их в том же порядке. Каждый раунд — на один шаг длиннее.</p>
              <button class="g-btn primary" type="button" data-start>Начать</button>
            </div>
          </div>
          <p class="g-hint center">Не спеши: последовательность проигрывается ещё раз, если запутаешься.</p>
        </div>`;

      const boardEl = root.querySelector("[data-board]");
      const overlay = root.querySelector(".simon-overlay");
      const roundEl = root.querySelector("[data-round]");
      const bestEl = root.querySelector("[data-best]");
      const centerLabel = root.querySelector("[data-center-label]");
      const centerRound = root.querySelector("[data-center-round]");
      const pads = Array.from(root.querySelectorAll("[data-pad]"));
      let sequence = [];
      let round = 0;
      let inputIndex = 0;
      let accepting = false;
      let running = false;
      let timers = [];

      function schedule(callback, delay) {
        const id = window.setTimeout(callback, delay);
        timers.push(id);
        return id;
      }

      function clearTimers() {
        timers.forEach(clearTimeout);
        timers = [];
      }

      function flash(index, duration = 330) {
        const pad = pads[index];
        pad.classList.add("lit");
        api.sound.tone(padColors[index].freq, duration / 1000, "sine", 0.035);
        schedule(() => pad.classList.remove("lit"), duration);
      }

      function updateCenter() {
        roundEl.textContent = round;
        centerRound.textContent = round ? `Раунд ${round}` : "Готов?";
      }

      function playSequence() {
        accepting = false;
        boardEl.classList.add("locked");
        centerLabel.textContent = "Смотри";
        centerRound.textContent = `Раунд ${round}`;
        sequence.forEach((padIndex, order) => {
          schedule(() => flash(padIndex, 360), 520 + order * 650);
        });
        schedule(() => {
          centerLabel.textContent = "Повтори";
          accepting = true;
          boardEl.classList.remove("locked");
        }, 520 + sequence.length * 650);
      }

      function nextRound() {
        round += 1;
        sequence.push(Math.floor(Math.random() * 4));
        inputIndex = 0;
        updateCenter();
        updateBest();
        playSequence();
      }

      function updateBest() {
        bestEl.textContent = api.profile.bests.simon !== undefined ? `${api.profile.bests.simon} ур.` : "—";
      }

      function fail() {
        running = false;
        accepting = false;
        clearTimers();
        const completed = Math.max(0, round - 1);
        api.saveBest(completed);
        api.addXp(4);
        api.sound.play("lose");
        bestEl.textContent = api.profile.bests.simon !== undefined ? `${api.profile.bests.simon} ур.` : "—";
        boardEl.classList.add("locked");
        centerLabel.textContent = "Финиш";
        centerRound.textContent = `Раунд ${round}`;
        overlay.hidden = false;
        overlay.innerHTML = `<span class="against-icon" aria-hidden="true">🎶</span>
          <h3>Мелодия оборвалась</h3>
          <p>Ты повторил(а) ${completed} ${api.plural(completed, ["раунд", "раунда", "раундов"])} подряд. В следующий раз — ещё больше!</p>
          <button class="g-btn primary" type="button" data-start>Ещё раз</button>`;
        overlay.querySelector("[data-start]").addEventListener("click", start);
      }

      function handlePad(index) {
        if (!running || !accepting) return;
        flash(index, 230);
        if (sequence[inputIndex] !== index) {
          fail();
          return;
        }
        inputIndex += 1;
        if (inputIndex === sequence.length) {
          accepting = false;
          boardEl.classList.add("locked");
          api.sound.play("correct");
          centerLabel.textContent = "Отлично";
          schedule(nextRound, 800);
        }
      }

      function start() {
        clearTimers();
        sequence = [];
        round = 0;
        inputIndex = 0;
        accepting = false;
        running = true;
        overlay.hidden = true;
        pads.forEach(pad => pad.classList.remove("lit"));
        boardEl.classList.remove("locked");
        updateCenter();
        updateBest();
        api.sound.play("open");
        schedule(nextRound, 500);
      }

      pads.forEach((pad, index) => pad.addEventListener("click", () => handlePad(index)));
      overlay.addEventListener("click", event => {
        if (event.target.closest("[data-start]")) start();
      });
      root.querySelector("[data-restart]").addEventListener("click", start);
      api.onCleanup(() => {
        running = false;
        clearTimers();
      });
    }
  };
})();
