(function () {
  "use strict";
  window.GameModules = window.GameModules || {};
  const Games = window.GameModules;

  Games.memory = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell memory-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Ходы</span><strong data-moves>0</strong></div>
            <div class="g-stat"><span>Время</span><strong data-time>00:00</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.memory !== undefined ? api.profile.bests.memory + " ход." : "—"}</strong></div>
            <button class="g-btn soft small" type="button" data-reset>Новая игра</button>
          </div>
          <div class="memory-board-wrap">
            <div class="memory-board" data-board aria-label="Игровое поле с карточками"></div>
            <div class="memory-win" data-win hidden>
              <span class="g-result-icon" aria-hidden="true">🎉</span>
              <h3>Все пары найдены!</h3>
              <p data-win-copy></p>
              <button class="g-btn primary" type="button" data-again>Ещё раз</button>
            </div>
          </div>
          <p class="g-hint center">Открывай по две карточки. Постарайся найти все пары за минимум ходов.</p>
        </div>`;

      const boardEl = root.querySelector("[data-board]");
      const movesEl = root.querySelector("[data-moves]");
      const timeEl = root.querySelector("[data-time]");
      const winEl = root.querySelector("[data-win]");
      const winCopy = root.querySelector("[data-win-copy]");
      const emojis = ["🍋", "🌵", "🪐", "🍄", "🎧", "🦄", "🍕", "🛸"];
      let deck = [];
      let opened = [];
      let matched = 0;
      let moves = 0;
      let seconds = 0;
      let lock = false;
      let timer = null;
      let mismatchTimer = null;
      let finished = false;

      function shuffle(list) {
        const copy = list.slice();
        for (let i = copy.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      }

      function formatTime(value) {
        return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
      }

      function render() {
        boardEl.innerHTML = deck.map((card, index) => `
          <button class="memory-card${card.flipped ? " flipped" : ""}${card.matched ? " matched" : ""}"
            type="button" data-card="${index}" aria-label="${card.matched ? "Найдена пара" : card.flipped ? "Открыта" : "Закрытая карточка"} ${index + 1}">
            <span class="memory-inner">
              <span class="memory-face memory-front"><span aria-hidden="true">?</span></span>
              <span class="memory-face memory-back" aria-hidden="true">${card.emoji}</span>
            </span>
          </button>`).join("");
      }

      function startTimer() {
        clearInterval(timer);
        timer = window.setInterval(() => {
          if (finished) return;
          seconds += 1;
          timeEl.textContent = formatTime(seconds);
        }, 1000);
      }

      function newGame() {
        clearInterval(timer);
        clearTimeout(mismatchTimer);
        deck = shuffle(emojis.concat(emojis)).map(emoji => ({ emoji, flipped: false, matched: false }));
        opened = [];
        matched = 0;
        moves = 0;
        seconds = 0;
        lock = false;
        finished = false;
        movesEl.textContent = "0";
        timeEl.textContent = "00:00";
        winEl.hidden = true;
        render();
        startTimer();
      }

      function finishGame() {
        finished = true;
        clearInterval(timer);
        api.saveBest(moves);
        api.addXp(8);
        api.sound.play("win");
        winCopy.innerHTML = `Ты нашёл все пары за <strong>${moves} ${api.plural(moves, ["ход", "хода", "ходов"])}</strong> и <strong>${formatTime(seconds)}</strong>.`;
        winEl.hidden = false;
      }

      function flip(index) {
        const card = deck[index];
        if (lock || finished || !card || card.flipped || card.matched) return;
        card.flipped = true;
        opened.push(index);
        api.sound.play("click");
        render();
        if (opened.length < 2) return;

        moves += 1;
        movesEl.textContent = moves;
        const [first, second] = opened;
        if (deck[first].emoji === deck[second].emoji) {
          deck[first].matched = true;
          deck[second].matched = true;
          matched += 1;
          opened = [];
          api.sound.play("correct");
          render();
          if (matched === 8) finishGame();
        } else {
          lock = true;
          mismatchTimer = window.setTimeout(() => {
            deck[first].flipped = false;
            deck[second].flipped = false;
            opened = [];
            lock = false;
            render();
          }, 700);
        }
      }

      boardEl.addEventListener("click", event => {
        const button = event.target.closest("[data-card]");
        if (button) flip(Number(button.dataset.card));
      });

      root.querySelector("[data-reset]").addEventListener("click", newGame);
      root.querySelector("[data-again]").addEventListener("click", newGame);
      api.onCleanup(() => {
        clearInterval(timer);
        clearTimeout(mismatchTimer);
      });
      newGame();
    }
  };

  Games.g2048 = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell game2048-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Счёт</span><strong data-score>0</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.g2048 ?? "—"}</strong></div>
            <button class="g-btn soft small" type="button" data-reset>Новая игра</button>
          </div>
          <div class="game2048-layout">
            <div class="board2048-wrap">
              <div class="board2048" data-board role="grid" aria-label="Поле 2048"></div>
              <div class="board2048-overlay" data-overlay hidden></div>
            </div>
            <div class="game2048-side">
              <p class="g-eyebrow">как играть</p>
              <p class="game2048-rules">Двигай плитки стрелками или свайпами. Одинаковые числа сливаются в одно, а счёт растёт.</p>
              <div class="snake-dpad" aria-label="Управление плитками">
                <button type="button" class="dpad-btn up" data-move="up" aria-label="Вверх">↑</button>
                <button type="button" class="dpad-btn left" data-move="left" aria-label="Влево">←</button>
                <button type="button" class="dpad-btn down" data-move="down" aria-label="Вниз">↓</button>
                <button type="button" class="dpad-btn right" data-move="right" aria-label="Вправо">→</button>
              </div>
              <p class="game2048-goal">Цель: добраться до <strong>2048</strong>. Но остановиться будет сложно.</p>
            </div>
          </div>
        </div>`;

      const boardEl = root.querySelector("[data-board]");
      const overlay = root.querySelector("[data-overlay]");
      const scoreEl = root.querySelector("[data-score]");
      const bestEl = root.querySelector("[data-best]");
      const dpad = root.querySelector(".snake-dpad");
      let board = [];
      let score = 0;
      let won = false;
      let over = false;
      let pointerStart = null;
      let newTile = null;

      function emptyCells(current = board) {
        const cells = [];
        current.forEach((row, rowIndex) => row.forEach((value, colIndex) => {
          if (!value) cells.push({ row: rowIndex, col: colIndex });
        }));
        return cells;
      }

      function addRandomTile() {
        const cells = emptyCells();
        if (!cells.length) return;
        const cell = cells[Math.floor(Math.random() * cells.length)];
        board[cell.row][cell.col] = Math.random() < 0.9 ? 2 : 4;
        newTile = `${cell.row}-${cell.col}`;
      }

      function render() {
        boardEl.innerHTML = board.map((row, rowIndex) => row.map((value, colIndex) => {
          const isNew = newTile === `${rowIndex}-${colIndex}`;
          const tileClass = value > 2048 ? "tile-super" : `tile-${value}`;
          const lengthClass = value >= 1000 ? " long" : value >= 100 ? " medium" : "";
          return `<div class="b2048-cell" role="gridcell">${value ? `<div class="b2048-tile ${tileClass}${lengthClass}${isNew ? " is-new" : ""}">${value}</div>` : ""}</div>`;
        }).join("")).join("");
        scoreEl.textContent = score;
        newTile = null;
      }

      function showOverlay(type) {
        overlay.hidden = false;
        if (type === "win") {
          overlay.innerHTML = `<div class="board2048-dialog">
            <span class="g-result-icon" aria-hidden="true">🌟</span>
            <h3>2048!</h3>
            <p>Ты собрал заветную плитку. Можно остановиться. Но зачем?</p>
            <button class="g-btn primary" type="button" data-continue>Продолжить</button>
            <button class="g-btn soft" type="button" data-again>Начать заново</button>
          </div>`;
        } else {
          overlay.innerHTML = `<div class="board2048-dialog">
            <span class="g-result-icon" aria-hidden="true">🧩</span>
            <h3>Ходов больше нет</h3>
            <p>Счёт: <strong>${score}</strong>. Плитки сказали «достаточно».</p>
            <button class="g-btn primary" type="button" data-again>Ещё партию</button>
          </div>`;
        }
      }

      function checkMoves() {
        if (emptyCells().length) return true;
        for (let row = 0; row < 4; row += 1) {
          for (let col = 0; col < 4; col += 1) {
            const value = board[row][col];
            if (col < 3 && board[row][col + 1] === value) return true;
            if (row < 3 && board[row + 1][col] === value) return true;
          }
        }
        return false;
      }

      function finishGame() {
        over = true;
        api.saveBest(score);
        api.addXp(10);
        api.sound.play("lose");
        bestEl.textContent = api.profile.bests.g2048 ?? score;
        showOverlay("over");
      }

      function mergeLine(line) {
        const numbers = line.filter(Boolean);
        const merged = [];
        let gain = 0;
        for (let i = 0; i < numbers.length; i += 1) {
          if (numbers[i] === numbers[i + 1]) {
            const value = numbers[i] * 2;
            merged.push(value);
            gain += value;
            i += 1;
            if (value >= 2048 && !won) {
              won = true;
              window.setTimeout(() => {
                if (!over) {
                  api.saveBest(score);
                  api.sound.play("win");
                  showOverlay("win");
                }
              }, 160);
            }
          } else {
            merged.push(numbers[i]);
          }
        }
        while (merged.length < 4) merged.push(0);
        return { line: merged, gain };
      }

      function transpose(matrix) {
        return matrix[0].map((_, col) => matrix.map(row => row[col]));
      }

      function move(direction) {
        if (over || !overlay.hidden) return;
        const before = JSON.stringify(board);
        let gained = 0;

        if (direction === "left" || direction === "right") {
          board = board.map(row => {
            const line = direction === "right" ? row.slice().reverse() : row.slice();
            const result = mergeLine(line);
            gained += result.gain;
            return direction === "right" ? result.line.reverse() : result.line;
          });
        } else {
          let matrix = transpose(board);
          matrix = matrix.map(row => {
            const line = direction === "down" ? row.slice().reverse() : row.slice();
            const result = mergeLine(line);
            gained += result.gain;
            return direction === "down" ? result.line.reverse() : result.line;
          });
          board = transpose(matrix);
        }

        if (JSON.stringify(board) === before) return;
        score += gained;
        scoreEl.textContent = score;
        if (score > Number(bestEl.textContent.replace(/\D/g, "") || 0)) {
          // The actual record is committed at the end of the game.
        }
        addRandomTile();
        render();
        if (board.flat().includes(128)) api.achievement("powers");
        if (!checkMoves()) finishGame();
        else if (gained) api.sound.play("click");
      }

      function newGame() {
        board = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
        score = 0;
        won = false;
        over = false;
        overlay.hidden = true;
        addRandomTile();
        addRandomTile();
        scoreEl.textContent = "0";
        bestEl.textContent = api.profile.bests.g2048 ?? "—";
        render();
      }

      boardEl.addEventListener("pointerdown", event => {
        pointerStart = { x: event.clientX, y: event.clientY };
      });
      boardEl.addEventListener("pointerup", event => {
        if (!pointerStart) return;
        const dx = event.clientX - pointerStart.x;
        const dy = event.clientY - pointerStart.y;
        pointerStart = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
        else move(dy > 0 ? "down" : "up");
      });

      dpad.addEventListener("click", event => {
        const button = event.target.closest("[data-move]");
        if (button) move(button.dataset.move);
      });

      overlay.addEventListener("click", event => {
        if (event.target.closest("[data-continue]")) {
          overlay.hidden = true;
          return;
        }
        if (event.target.closest("[data-again]")) newGame();
      });

      root.querySelector("[data-reset]").addEventListener("click", newGame);
      api.setKeyHandler(event => {
        const map = {
          ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
          w: "up", s: "down", a: "left", d: "right", ц: "up", ы: "down", ф: "left", в: "right"
        };
        const direction = map[event.key] || map[event.key.toLowerCase()];
        if (!direction) return;
        event.preventDefault();
        move(direction);
      });
      api.onCleanup(() => { over = true; });
      newGame();
    }
  };

  Games.minesweeper = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell mines-shell">
          <div class="g-toolbar">
            <div class="g-stat"><span>Мины</span><strong data-mines>10</strong></div>
            <div class="g-stat"><span>Время</span><strong data-time>00:00</strong></div>
            <div class="g-stat"><span>Рекорд</span><strong data-best>${api.profile.bests.minesweeper !== undefined ? api.profile.bests.minesweeper + " сек" : "—"}</strong></div>
            <button class="g-btn soft small" type="button" data-reset>Заново</button>
          </div>
          <div class="mines-head-row">
            <button class="flag-toggle" type="button" data-flag-mode aria-pressed="false">
              <span aria-hidden="true">🚩</span> Режим флажка: <strong>выкл</strong>
            </button>
            <p class="mines-status" data-status aria-live="polite">Первый клик всегда безопасен</p>
          </div>
          <div class="mines-board-wrap">
            <div class="mines-board" data-board aria-label="Минное поле 8 на 8"></div>
            <div class="mines-overlay" data-overlay hidden></div>
          </div>
          <p class="g-hint center">Левый клик — открыть. Правый клик — поставить флажок. На телефоне включи режим флажка.</p>
        </div>`;

      const SIZE = 8;
      const MINES = 10;
      const boardEl = root.querySelector("[data-board]");
      const overlay = root.querySelector("[data-overlay]");
      const minesEl = root.querySelector("[data-mines]");
      const timeEl = root.querySelector("[data-time]");
      const bestEl = root.querySelector("[data-best]");
      const statusEl = root.querySelector("[data-status]");
      const flagButton = root.querySelector("[data-flag-mode]");
      let mines = new Set();
      let counts = [];
      let revealed = new Set();
      let flagged = new Set();
      let started = false;
      let finished = false;
      let flagMode = false;
      let exploded = -1;
      let seconds = 0;
      let timer = null;

      function indexOf(row, col) { return row * SIZE + col; }
      function coordsOf(index) { return { row: Math.floor(index / SIZE), col: index % SIZE }; }

      function neighbors(index) {
        const { row, col } = coordsOf(index);
        const result = [];
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            if (!dr && !dc) continue;
            const nextRow = row + dr;
            const nextCol = col + dc;
            if (nextRow >= 0 && nextRow < SIZE && nextCol >= 0 && nextCol < SIZE) {
              result.push(indexOf(nextRow, nextCol));
            }
          }
        }
        return result;
      }

      function formatTime(value) {
        return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
      }

      function placeMines(safeIndex) {
        const safe = new Set([safeIndex, ...neighbors(safeIndex)]);
        const candidates = Array.from({ length: SIZE * SIZE }, (_, index) => index).filter(index => !safe.has(index));
        for (let i = candidates.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }
        mines = new Set(candidates.slice(0, MINES));
        counts = Array.from({ length: SIZE * SIZE }, (_, index) => neighbors(index).filter(neighbor => mines.has(neighbor)).length);
      }

      function startTimer() {
        clearInterval(timer);
        timer = window.setInterval(() => {
          seconds += 1;
          timeEl.textContent = formatTime(seconds);
        }, 1000);
      }

      function render() {
        boardEl.innerHTML = Array.from({ length: SIZE * SIZE }, (_, index) => {
          const isRevealed = revealed.has(index);
          const isFlagged = flagged.has(index);
          const isMine = mines.has(index);
          let content = "";
          let extra = "";
          if (isRevealed) {
            extra = " revealed";
            if (isMine) content = index === exploded ? "💥" : "💣";
            else if (counts[index]) content = `<span class="mine-number n${counts[index]}">${counts[index]}</span>`;
          } else if (isFlagged) {
            content = "🚩";
            extra = " flagged";
          }
          if (finished && isMine) {
            extra += " revealed mine-shown";
            content = index === exploded ? "💥" : isFlagged ? "🚩" : "💣";
          }
          if (index === exploded) extra += " exploded";
          const { row, col } = coordsOf(index);
          return `<button class="mine-cell${extra}" type="button" data-cell="${index}" aria-label="Клетка ${row + 1}, ${col + 1}${isFlagged ? ", флажок" : isRevealed ? ", открыта" : ""}">${content}</button>`;
        }).join("");
        minesEl.textContent = Math.max(0, MINES - flagged.size);
        const flagsLeft = flagged.size;
        flagButton.querySelector("strong").textContent = flagMode ? "вкл" : "выкл";
        flagButton.classList.toggle("active", flagMode);
        flagButton.setAttribute("aria-pressed", String(flagMode));
        void flagsLeft;
      }

      function toggleFlag(index) {
        if (finished || revealed.has(index)) return;
        if (flagged.has(index)) {
          flagged.delete(index);
          api.sound.play("click");
        } else if (flagged.size < MINES) {
          flagged.add(index);
          api.sound.play("tick");
        }
        render();
      }

      function revealCell(index) {
        if (finished || revealed.has(index) || flagged.has(index)) return;
        if (!started) {
          placeMines(index);
          started = true;
          startTimer();
          statusEl.textContent = "Поле разминировано. Теперь аккуратно.";
        }
        if (mines.has(index)) {
          exploded = index;
          lost();
          return;
        }
        const queue = [index];
        while (queue.length) {
          const current = queue.pop();
          if (revealed.has(current) || flagged.has(current)) continue;
          revealed.add(current);
          if (counts[current] === 0) {
            neighbors(current).forEach(neighbor => {
              if (!revealed.has(neighbor) && !mines.has(neighbor)) queue.push(neighbor);
            });
          }
        }
        api.sound.play("click");
        render();
        if (revealed.size === SIZE * SIZE - MINES) win();
      }

      function lost() {
        finished = true;
        clearInterval(timer);
        render();
        api.addXp(4);
        api.sound.play("wrong");
        statusEl.textContent = "Бум. Иногда лучше было поставить флажок.";
        overlay.hidden = false;
        overlay.innerHTML = `<div class="mines-dialog">
          <span class="g-result-icon" aria-hidden="true">💥</span>
          <h3>Мина!</h3>
          <p>Ничего страшного. Сапёр — это про количество попыток, а не про безупречность.</p>
          <button class="g-btn primary" type="button" data-again>Попробовать снова</button>
        </div>`;
        bindAgain();
      }

      function win() {
        finished = true;
        clearInterval(timer);
        api.saveBest(seconds || 1);
        api.addXp(10);
        api.sound.play("win");
        statusEl.textContent = "Поле очищено!";
        timeEl.textContent = formatTime(seconds);
        bestEl.textContent = `${api.profile.bests.minesweeper ?? seconds} сек`;
        render();
        overlay.hidden = false;
        overlay.innerHTML = `<div class="mines-dialog">
          <span class="g-result-icon" aria-hidden="true">🏆</span>
          <h3>Поле очищено!</h3>
          <p>Ты справился за <strong>${formatTime(seconds)}</strong>. Все десять мин обезврежены.</p>
          <button class="g-btn primary" type="button" data-again>Ещё поле</button>
        </div>`;
        bindAgain();
      }

      function bindAgain() {
        const button = overlay.querySelector("[data-again]");
        if (button) button.addEventListener("click", newGame);
      }

      function newGame() {
        clearInterval(timer);
        mines = new Set();
        counts = Array(SIZE * SIZE).fill(0);
        revealed = new Set();
        flagged = new Set();
        started = false;
        finished = false;
        exploded = -1;
        seconds = 0;
        overlay.hidden = true;
        timeEl.textContent = "00:00";
        bestEl.textContent = api.profile.bests.minesweeper !== undefined ? `${api.profile.bests.minesweeper} сек` : "—";
        statusEl.textContent = "Первый клик всегда безопасен";
        render();
      }

      boardEl.addEventListener("click", event => {
        const cell = event.target.closest("[data-cell]");
        if (!cell) return;
        const index = Number(cell.dataset.cell);
        if (flagMode) toggleFlag(index);
        else revealCell(index);
      });

      boardEl.addEventListener("contextmenu", event => {
        event.preventDefault();
        const cell = event.target.closest("[data-cell]");
        if (cell) toggleFlag(Number(cell.dataset.cell));
      });

      flagButton.addEventListener("click", () => {
        flagMode = !flagMode;
        render();
      });

      root.querySelector("[data-reset]").addEventListener("click", newGame);
      api.onCleanup(() => clearInterval(timer));
      newGame();
    }
  };

  Games.tictactoe = {
    mount(root, api) {
      root.innerHTML = `
        <div class="g-shell ttt-shell">
          <div class="ttt-top">
            <div class="ttt-mode" role="group" aria-label="Режим игры">
              <button class="active" type="button" data-mode="ai">Против ИИ</button>
              <button type="button" data-mode="friend">На двоих</button>
            </div>
            <div class="ttt-scoreboard" data-scoreboard></div>
          </div>
          <p class="ttt-status" data-status aria-live="polite">Твой ход: <strong>X</strong></p>
          <div class="ttt-board" data-board aria-label="Поле для крестиков-ноликов"></div>
          <div class="ttt-bottom">
            <p class="g-hint">Компьютер умный, но иногда отвлекается. У тебя есть шанс.</p>
            <button class="g-btn soft small" type="button" data-new>Новый раунд</button>
          </div>
        </div>`;

      const boardEl = root.querySelector("[data-board]");
      const statusEl = root.querySelector("[data-status]");
      const scoreboardEl = root.querySelector("[data-scoreboard]");
      const modeButtons = Array.from(root.querySelectorAll("[data-mode]"));
      let board = Array(9).fill("");
      let current = "X";
      let mode = "ai";
      let over = false;
      let aiBusy = false;
      let aiTimer = null;
      let scores = { x: 0, draws: 0, o: 0 };
      let streak = 0;
      let winningLine = [];

      const lines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
      ];

      function getResult(cells) {
        for (const line of lines) {
          const [a, b, c] = line;
          if (cells[a] && cells[a] === cells[b] && cells[b] === cells[c]) {
            return { winner: cells[a], line };
          }
        }
        return { winner: cells.every(Boolean) ? "draw" : null, line: [] };
      }

      function minimax(cells, isMax, depth = 0) {
        const result = getResult(cells);
        if (result.winner === "O") return 10 - depth;
        if (result.winner === "X") return depth - 10;
        if (result.winner === "draw") return 0;
        if (isMax) {
          let best = -Infinity;
          cells.forEach((value, index) => {
            if (value) return;
            cells[index] = "O";
            best = Math.max(best, minimax(cells, false, depth + 1));
            cells[index] = "";
          });
          return best;
        }
        let best = Infinity;
        cells.forEach((value, index) => {
          if (value) return;
          cells[index] = "X";
          best = Math.min(best, minimax(cells, true, depth + 1));
          cells[index] = "";
        });
        return best;
      }

      function bestAiMove() {
        const available = board.map((value, index) => value ? null : index).filter(index => index !== null);
        if (Math.random() < 0.2) return available[Math.floor(Math.random() * available.length)];
        let bestScore = -Infinity;
        let candidates = [];
        available.forEach(index => {
          board[index] = "O";
          const score = minimax(board, false);
          board[index] = "";
          if (score > bestScore) {
            bestScore = score;
            candidates = [index];
          } else if (score === bestScore) {
            candidates.push(index);
          }
        });
        return candidates[Math.floor(Math.random() * candidates.length)];
      }

      function renderBoard() {
        boardEl.innerHTML = board.map((value, index) => `
          <button class="ttt-cell${value ? " filled symbol-" + value.toLowerCase() : ""}${winningLine.includes(index) ? " win-cell" : ""}"
            type="button" data-cell="${index}" aria-label="Клетка ${index + 1}${value ? `: ${value}` : ", пусто"}">
            <span>${value === "X" ? "×" : value === "O" ? "○" : ""}</span>
          </button>`).join("");
      }

      function renderScores() {
        const left = mode === "ai" ? "Ты" : "X";
        const right = mode === "ai" ? "ИИ" : "O";
        scoreboardEl.innerHTML = `
          <span><b>${scores.x}</b> ${left}</span>
          <span><b>${scores.draws}</b> ничьи</span>
          <span><b>${scores.o}</b> ${right}</span>`;
      }

      function setStatus(html) { statusEl.innerHTML = html; }

      function finishRound(result) {
        over = true;
        aiBusy = false;
        clearTimeout(aiTimer);
        winningLine = result.line;
        renderBoard();
        if (result.winner === "draw") {
          scores.draws += 1;
          if (mode === "ai") streak = 0;
          setStatus("Ничья. <strong>Все гении.</strong>");
          api.sound.play("click");
          api.addXp(4);
        } else if (result.winner === "X") {
          scores.x += 1;
          if (mode === "ai") {
            streak += 1;
            api.saveBest(streak);
            api.addXp(8);
            setStatus(`Победа! <strong>${streak} ${api.plural(streak, ["победа", "победы", "побед"])} подряд.</strong>`);
          } else {
            setStatus("Победили <strong>крестики</strong>.");
            api.addXp(4);
          }
          api.sound.play("win");
        } else {
          scores.o += 1;
          if (mode === "ai") {
            streak = 0;
            setStatus("Победил ИИ. <strong>Реванш?</strong>");
            api.addXp(4);
          } else {
            setStatus("Победили <strong>нолики</strong>.");
            api.addXp(4);
          }
          api.sound.play("lose");
        }
        renderScores();
      }

      function place(index, symbol) {
        board[index] = symbol;
        api.sound.play("click");
        const result = getResult(board);
        if (result.winner) {
          finishRound(result);
          return;
        }
        current = symbol === "X" ? "O" : "X";
        renderBoard();
        if (mode === "ai" && current === "O") {
          aiBusy = true;
          setStatus("ИИ думает над своим <strong>ходом…</strong>");
          aiTimer = window.setTimeout(() => {
            if (over) return;
            place(bestAiMove(), "O");
            aiBusy = false;
            if (!over) setStatus("Твой ход: <strong>X</strong>");
          }, 440);
        } else {
          setStatus(`Твой ход: <strong>${mode === "friend" ? current : "X"}</strong>`);
        }
      }

      function newRound() {
        clearTimeout(aiTimer);
        board = Array(9).fill("");
        current = "X";
        over = false;
        aiBusy = false;
        winningLine = [];
        renderBoard();
        setStatus(mode === "ai" ? "Твой ход: <strong>X</strong>" : "Ходят <strong>крестики</strong>.");
      }

      function resetScores() {
        scores = { x: 0, draws: 0, o: 0 };
        streak = 0;
        renderScores();
      }

      boardEl.addEventListener("click", event => {
        const cell = event.target.closest("[data-cell]");
        if (!cell || over || aiBusy) return;
        const index = Number(cell.dataset.cell);
        if (board[index]) return;
        place(index, current);
      });

      modeButtons.forEach(button => {
        button.addEventListener("click", () => {
          mode = button.dataset.mode;
          modeButtons.forEach(item => item.classList.toggle("active", item === button));
          resetScores();
          newRound();
          setStatus(mode === "ai" ? "Твой ход: <strong>X</strong>" : "Ходят <strong>крестики</strong>.");
        });
      });

      root.querySelector("[data-new]").addEventListener("click", () => {
        newRound();
        resetScores();
      });

      api.onCleanup(() => clearTimeout(aiTimer));
      renderScores();
      newRound();
    }
  };
})();
