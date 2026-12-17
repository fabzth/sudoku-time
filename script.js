(() => {
  const root = document.getElementById('cairo-sudoku');
  const grid = root.querySelector('.grid');
  const numberPad = root.querySelector('.number-pad');
  const levels = [...root.querySelectorAll('.level')];
  const instructions = root.querySelector('.instructions');
  const game = root.querySelector('.game');
  const themeButtons = [...root.querySelectorAll('.theme-btn')];
  const welcome = root.querySelector('.welcome');
  const outcomes = [...root.querySelectorAll('.outcome')];
  const startButton = root.querySelector('.start-btn');
  const timeDisplay = root.querySelector('[data-time]');
  const mistakeDisplay = root.querySelector('[data-mistakes]');
  let selected = null;
  let solution = [];
  let puzzle = [];
  let currentLevel = 'Beginner';
  let puzzleNumber = 1;
  let mistakes = 0;
  let elapsed = 0;
  let clock = null;
  let notesMode = false;
  let notesByCell = new Map();
  const notesButton = root.querySelector('[data-notes-toggle]');
  const hintButton = root.querySelector('[data-hint-toggle]');
  const hintCard = root.querySelector('[data-hint-card]');
  const hintCopy = root.querySelector('[data-hint-copy]');

  themeButtons.forEach(themeButton => themeButton.addEventListener('click', () => {
    const isDark = welcome.classList.toggle('dark');
    root.classList.toggle('dark-mode', isDark);
    document.body.classList.toggle('dark-mode', isDark);
    game.classList.toggle('dark', isDark);
    outcomes.forEach(outcome => outcome.classList.toggle('dark', isDark));
    themeButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(isDark));
      button.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
      button.textContent = isDark ? '☀ LIGHT MODE' : '☾ DARK MODE';
    });
  }));

  const shuffle = values => values.slice().sort(() => Math.random() - 0.5);
  function createPuzzle(levelName, advanceNumber = false) {
    currentLevel = levelName;
    if (advanceNumber) puzzleNumber += 1;
    root.querySelector('.puzzle-badge').textContent = `PUZZLE ${String(puzzleNumber).padStart(2, '0')}`;
    const size = levelName === 'Beginner' ? 4 : 9;
    const box = size === 4 ? 2 : 3;
    const groups = Array.from({ length: box }, (_, index) => index);
    const rows = shuffle(groups).flatMap(group => shuffle(groups).map(offset => group * box + offset));
    const columns = shuffle(groups).flatMap(group => shuffle(groups).map(offset => group * box + offset));
    const digits = shuffle(Array.from({ length: size }, (_, index) => index + 1));
    solution = rows.map(row => columns.map(column => digits[(box * (row % box) + Math.floor(row / box) + column) % size]));
    puzzle = solution.map(row => row.slice());
    const clueCounts = { Beginner: 8, Easy: 40, Medium: 34, Hard: 28 };
    const removeCount = size * size - (clueCounts[levelName] || 40);
    shuffle(Array.from({ length: size * size }, (_, index) => index)).slice(0, removeCount).forEach(index => {
      puzzle[Math.floor(index / size)][index % size] = 0;
    });
    grid.classList.toggle('mini-grid', size === 4);
    numberPad.classList.toggle('mini-pad', size === 4);
    numberPad.innerHTML = Array.from({ length: size }, (_, index) => `<button type="button">${index + 1}</button>`).join('');
    instructions.innerHTML = size === 4
      ? '<strong>HOW TO PLAY:</strong> Fill each row, column and 2×2 box with 1–4, using each number once. Select an empty square, then tap a number. For pencil marks, turn NOTES on and tap possible numbers; turn it off to enter your answer. Three mistakes end the game.'
      : '<strong>HOW TO PLAY:</strong> Fill each row, column and 3×3 box with 1–9, using each number once. Select an empty square, then tap a number. Three mistakes end the game.';
    instructions.hidden = levelName !== 'Beginner';
    levels.forEach(option => option.setAttribute('aria-pressed', String(option.dataset.level === levelName)));
    drawBoard();
  }

  function drawBoard() {
    const size = solution.length;
    let selectedIndex = -1;
    const html = puzzle.flat().map((value, index) => {
      const isSelected = !value && selectedIndex < 0;
      if (isSelected) selectedIndex = index;
      const row = Math.floor(index / size) + 1;
      const column = index % size + 1;
      return `<button class="cell${value ? ' fixed' : ''}${isSelected ? ' selected' : ''}" type="button" role="gridcell" data-value="${value || ''}" aria-label="Row ${row}, column ${column}"${isSelected ? ' aria-selected="true"' : ''}>${value || ''}</button>`;
    }).join('');
    grid.innerHTML = html;
    selected = grid.querySelector('.selected');
    notesByCell = new Map();
    updateHint();
  }

  function updateHint() {
    if (!selected) return;
    const index = [...grid.querySelectorAll('.cell')].indexOf(selected);
    const size = solution.length;
    const row = Math.floor(index / size) + 1;
    const column = index % size + 1;
    hintCopy.textContent = `Look across row ${row} and down column ${column}. Then check the ${size === 4 ? '2×2' : '3×3'} box for numbers already used before choosing a value.`;
  }

  function renderNotes(cell) {
    const values = notesByCell.get(cell);
    cell.innerHTML = values?.size ? `<span class="cell-notes">${Array.from({ length: solution.length }, (_, i) => `<span>${values.has(i + 1) ? i + 1 : ''}</span>`).join('')}</span>` : '';
  }

  function updateMistakes() {
    mistakeDisplay.textContent = Array.from({ length: 3 }, (_, index) => index < 3 - mistakes ? '♥' : '♡').join(' ');
  }

  function updateClock() {
    const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const seconds = String(elapsed % 60).padStart(2, '0');
    timeDisplay.textContent = `${minutes}:${seconds}`;
  }

  function stopClock() {
    if (clock) clearInterval(clock);
    clock = null;
  }

  function startClock() {
    stopClock();
    elapsed = 0;
    updateClock();
    clock = setInterval(() => { elapsed += 1; updateClock(); }, 1000);
  }

  function showOutcome(type) {
    stopClock();
    game.hidden = true;
    welcome.hidden = true;
    outcomes.forEach(outcome => { outcome.hidden = !outcome.classList.contains(type); });
  }

  function startCurrentPuzzle() {
    stopClock();
    outcomes.forEach(outcome => { outcome.hidden = true; });
    welcome.hidden = true;
    game.hidden = false;
    mistakes = 0;
    updateMistakes();
    drawBoard();
    elapsed = 0;
    updateClock();
    notesMode = false;
    notesButton.setAttribute('aria-pressed', 'false');
    notesButton.classList.remove('active');
    notesButton.innerHTML = '✎ &nbsp; NOTES: OFF';
    hintCard.hidden = true;
    hintButton.setAttribute('aria-expanded', 'false');
  }

  function startNextPuzzle() {
    createPuzzle(currentLevel, true);
    startCurrentPuzzle();
  }

  startButton.addEventListener('click', () => {
    startCurrentPuzzle();
    selected?.focus();
  });
  levels.forEach(level => level.addEventListener('click', () => {
    createPuzzle(level.dataset.level);
    if (!game.hidden) startCurrentPuzzle();
  }));
  root.querySelector('[data-replay]').addEventListener('click', startCurrentPuzzle);
  root.querySelector('[data-next-game]').addEventListener('click', startNextPuzzle);
  root.querySelectorAll('[data-end-game]').forEach(button => button.addEventListener('click', () => showOutcome('thanks')));
  root.querySelector('[data-return-game]').addEventListener('click', startCurrentPuzzle);
  createPuzzle('Beginner');
  updateMistakes();
  updateClock();

  grid.addEventListener('click', event => {
    const cell = event.target.closest('.cell');
    if (!cell) return;
    if (cell.classList.contains('fixed')) return;
    selected?.classList.remove('selected');
    selected?.removeAttribute('aria-selected');
    selected = cell;
    selected.classList.add('selected');
    selected.setAttribute('aria-selected', 'true');
    updateHint();
  });
  notesButton.addEventListener('click', () => {
    notesMode = !notesMode;
    notesButton.setAttribute('aria-pressed', String(notesMode));
    notesButton.classList.toggle('active', notesMode);
    notesButton.innerHTML = `✎ &nbsp; NOTES: ${notesMode ? 'ON' : 'OFF'}`;
  });
  hintButton.addEventListener('click', () => {
    hintCard.hidden = !hintCard.hidden;
    hintButton.setAttribute('aria-expanded', String(!hintCard.hidden));
    updateHint();
  });
  root.querySelector('[data-erase]').addEventListener('click', () => {
    if (!selected || selected.classList.contains('fixed')) return;
    selected.dataset.value = '';
    selected.classList.remove('user', 'error');
    notesByCell.delete(selected);
    selected.textContent = '';
  });
  numberPad.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (!selected || selected.classList.contains('fixed')) return;
    const index = [...grid.querySelectorAll('.cell')].indexOf(selected);
    const row = Math.floor(index / solution.length);
    const column = index % solution.length;
    const value = Number(button.textContent);
    if (!clock) startClock();
    if (notesMode) {
      const notes = notesByCell.get(selected) || new Set();
      notes.has(value) ? notes.delete(value) : notes.add(value);
      if (notes.size) notesByCell.set(selected, notes); else notesByCell.delete(selected);
      renderNotes(selected);
      return;
    }
    if (selected.dataset.value === String(value)) return;
    selected.dataset.value = String(value);
    selected.textContent = String(value);
    notesByCell.delete(selected);
    selected.classList.add('user');
    if (value !== solution[row][column]) {
      selected.classList.add('error');
      mistakes += 1;
      updateMistakes();
      if (mistakes >= 3) showOutcome('loss');
      return;
    }
    selected.classList.remove('error');
    const cells = [...grid.querySelectorAll('.cell')];
    if (cells.every((cell, cellIndex) => Number(cell.dataset.value) === solution[Math.floor(cellIndex / solution.length)][cellIndex % solution.length])) {
      showOutcome('win');
    }
  });
})();
