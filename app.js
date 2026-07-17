const DATA = window.COACH_DATA;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const formatNumber = (value) => new Intl.NumberFormat("en-US").format(value);

const pieceMap = {
  P: "♙", N: "♘", B: "♗", R: "♖", Q: "♕", K: "♔",
  p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚",
};

function buildHeroBoard() {
  const board = $("#hero-board");
  const pieces = { 3: "♛", 6: "♜", 12: "♞", 27: "♟", 35: "♙", 44: "♘", 58: "♖", 60: "♔" };
  board.innerHTML = Array.from({ length: 64 }, (_, index) => `<span class="${pieces[index] ? "piece" : ""}">${pieces[index] || ""}</span>`).join("");
}

function revealOnScroll() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  $$(".reveal").forEach((node) => observer.observe(node));
}

function animateCounters() {
  $$("[data-count]").forEach((node) => {
    const target = Number(node.dataset.count);
    const start = performance.now();
    const duration = 1300;
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = node.dataset.decimal ? (target * eased).toFixed(0) : formatNumber(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function chartPath(values, width, height, min, max) {
  const xStep = width / Math.max(1, values.length - 1);
  let path = "";
  let open = false;
  values.forEach((value, index) => {
    if (value == null) { open = false; return; }
    const x = index * xStep;
    const y = height - ((value - min) / (max - min)) * height;
    path += `${open ? " L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    open = true;
  });
  return path;
}

function renderRatingChart() {
  const svg = $("#rating-chart");
  const allValues = DATA.monthly.flatMap((point) => [point.rapid, point.blitz, point.bullet]).filter(Boolean);
  const min = Math.floor((Math.min(...allValues) - 50) / 100) * 100;
  const max = Math.ceil((Math.max(...allValues) + 50) / 100) * 100;
  const grid = [0, 1, 2, 3, 4].map((step) => `<line class="chart-grid" x1="0" x2="700" y1="${step * 65}" y2="${step * 65}"></line>`).join("");
  const paths = ["rapid", "blitz", "bullet"].map((key) => `<path class="chart-line ${key}" d="${chartPath(DATA.monthly.map((point) => point[key]), 700, 230, min, max)}"></path>`).join("");
  svg.innerHTML = `${grid}${paths}<text x="0" y="258" fill="#777" font-size="10">FEB 2025</text><text x="644" y="258" fill="#777" font-size="10">JUL 2026</text>`;
  requestAnimationFrame(() => {
    $$(".chart-line", svg).forEach((path) => {
      const length = path.getTotalLength();
      path.style.strokeDasharray = length;
      path.style.strokeDashoffset = length;
      path.getBoundingClientRect();
      path.style.transition = "stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)";
      path.style.strokeDashoffset = 0;
    });
  });
}

const mistakeColors = {
  acid: "var(--acid)", orange: "var(--orange)", mint: "var(--mint)", violet: "var(--violet)", paper: "var(--paper)",
};

function renderMistakes(items) {
  const max = Math.max(...items.map((item) => item.count));
  $("#mistake-bars").innerHTML = items.map((item) => `
    <div class="mistake-row">
      <span>${item.label}</span>
      <div class="mistake-track"><i style="width:${Math.max(4, item.count / max * 100)}%;background:${mistakeColors[item.color]}"></i></div>
      <b>${formatNumber(item.count)}</b>
    </div>`).join("");
}

function updateMode(name) {
  const mode = DATA.modes[name];
  $("#period-label").textContent = name === "all" ? "FULL ARCHIVE" : name.toUpperCase();
  $("#score-value").textContent = `${mode.score}%`;
  $("#wins-value").textContent = formatNumber(mode.wins);
  $("#draws-value").textContent = formatNumber(mode.draws);
  $("#losses-value").textContent = formatNumber(mode.losses);
  $("#score-ring").style.background = `conic-gradient(var(--acid) 0 ${mode.score}%, rgba(255,255,255,.07) ${mode.score}% 100%)`;
  const used = Math.max(0, Math.min(100, (mode.base - mode.clockLeft) / mode.base * 100));
  $("#tempo-used").style.width = `${used}%`;
  $("#tempo-copy").textContent = mode.tempoCopy;
  $("#tempo-insight").textContent = mode.tempoInsight;
  renderMistakes(mode.mistakes);
}

function setupFilters() {
  $$(".filter").forEach((button) => button.addEventListener("click", () => {
    $$(".filter").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    updateMode(button.dataset.filter);
  }));
  updateMode("all");
}

function parseFen(fen) {
  const rows = fen.split(" ")[0].split("/");
  const pieces = {};
  rows.forEach((row, rowIndex) => {
    let file = 0;
    [...row].forEach((char) => {
      if (/\d/.test(char)) file += Number(char);
      else {
        const square = "abcdefgh"[file] + (8 - rowIndex);
        pieces[square] = char;
        file += 1;
      }
    });
  });
  return pieces;
}

function drawBoard(drill, reveal = false) {
  const board = $("#trainer-board");
  const pieces = parseFen(drill.fen);
  const bestFrom = drill.bestUci.slice(0, 2);
  const bestTo = drill.bestUci.slice(2, 4);
  const badFrom = drill.playedUci.slice(0, 2);
  const badTo = drill.playedUci.slice(2, 4);
  const squares = [];
  for (let rank = 8; rank >= 1; rank -= 1) {
    for (let file = 0; file < 8; file += 1) {
      const square = "abcdefgh"[file] + rank;
      const dark = (file + rank) % 2 === 1;
      const classes = ["square", dark ? "dark" : ""];
      if (reveal && square === bestFrom) classes.push("highlight-from");
      if (reveal && square === bestTo) classes.push("highlight-to");
      if (reveal && square === badFrom) classes.push("bad-from");
      if (reveal && square === badTo) classes.push("bad-to");
      const coordinate = (file === 0 || rank === 1) ? `<small class="coordinate">${square}</small>` : "";
      squares.push(`<div class="${classes.join(" ")}" data-square="${square}">${pieceMap[pieces[square]] || ""}${coordinate}</div>`);
    }
  }
  board.innerHTML = squares.join("");
}

function formatClock(seconds) {
  if (seconds == null) return "—";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

let activeDrill = 0;

function loadDrill(index) {
  activeDrill = index;
  const drill = DATA.drills[index];
  $$(".drill-item").forEach((item, itemIndex) => item.classList.toggle("active", itemIndex === index));
  $("#drill-label").textContent = `Pattern ${String(drill.id).padStart(2, "0")} · ${drill.loss} pawn swing`;
  $("#drill-family").textContent = drill.family;
  $("#drill-title").textContent = drill.title;
  $("#drill-prompt").textContent = drill.prompt;
  $("#side-to-move").textContent = `${drill.side} to move`;
  $("#drill-clock").textContent = formatClock(drill.clock);
  $("#game-link").href = drill.link;
  $("#played-move").textContent = drill.played;
  $("#best-move").textContent = drill.best;
  $("#answer-explanation").textContent = drill.explanation;
  $("#answer-panel").classList.remove("visible");
  $("#reveal-answer").textContent = "Reveal best move";
  $$(".scan-checklist input").forEach((input) => { input.checked = false; });
  drawBoard(drill, false);
}

function setupTrainer() {
  $("#drill-list").innerHTML = DATA.drills.map((drill, index) => `
    <button class="drill-item ${index === 0 ? "active" : ""}" type="button" data-drill="${index}">
      <b>${String(drill.id).padStart(2, "0")}</b>
      <span>${drill.family}<small>${drill.loss} pawn swing</small></span>
    </button>`).join("");
  $$(".drill-item").forEach((button) => button.addEventListener("click", () => loadDrill(Number(button.dataset.drill))));
  $("#reveal-answer").addEventListener("click", () => {
    const checked = $$(".scan-checklist input:checked").length;
    if (checked < 3) {
      $("#reveal-answer").textContent = `Scan first · ${checked}/3`;
      return;
    }
    drawBoard(DATA.drills[activeDrill], true);
    $("#answer-panel").classList.add("visible");
    $("#reveal-answer").textContent = "Pattern revealed";
  });
  loadDrill(0);
}

function setupRitual() {
  const button = $("#ritual-button");
  let running = false;
  button.addEventListener("click", () => {
    if (running) return;
    running = true;
    button.classList.add("running");
    let count = 5;
    $("i", button).textContent = count;
    $("span", button).textContent = "Freeze · scan checks";
    const interval = setInterval(() => {
      count -= 1;
      $("i", button).textContent = count;
      const prompts = { 4: "Scan opponent captures", 3: "Find loose pieces", 2: "Preview their reply", 1: "Final safety check", 0: "Now commit" };
      $("span", button).textContent = prompts[count];
      if (count === 0) {
        clearInterval(interval);
        setTimeout(() => {
          button.classList.remove("running");
          $("span", button).textContent = "Practice the ritual";
          $("i", button).textContent = "5";
          running = false;
        }, 1300);
      }
    }, 1000);
  });
}

function setupClock() {
  let remaining = 600;
  let running = false;
  let scanned = false;
  let timer;
  const display = $("#digital-clock");
  const status = $("#clock-status");
  const meter = $("#scan-meter-fill");
  const render = () => {
    const minutes = Math.floor(remaining / 60);
    const seconds = (remaining % 60).toFixed(1).padStart(4, "0");
    display.textContent = `${String(minutes).padStart(2, "0")}:${seconds}`;
  };
  $("#clock-start").addEventListener("click", () => {
    if (running) return;
    running = true;
    scanned = false;
    status.textContent = "Freeze. Find every check and capture.";
    const started = performance.now();
    timer = setInterval(() => {
      remaining = Math.max(0, remaining - .1);
      render();
      const elapsed = (performance.now() - started) / 1000;
      meter.style.width = `${Math.min(100, elapsed / 5 * 100)}%`;
      if (!scanned && elapsed >= 5) status.textContent = "Five seconds used. Choose, preview, commit.";
      if (remaining <= 0) clearInterval(timer);
    }, 100);
  });
  $("#clock-scan").addEventListener("click", () => {
    scanned = true;
    status.textContent = "Good. Preview their strongest reply, then move.";
    meter.style.background = "var(--mint)";
  });
  $("#clock-reset").addEventListener("click", () => {
    clearInterval(timer);
    remaining = 600;
    running = false;
    scanned = false;
    meter.style.width = "0";
    meter.style.background = "var(--acid)";
    status.textContent = "Your move. Don’t rush.";
    render();
  });
  render();
}

function renderRepertoire() {
  $("#repertoire-grid").innerHTML = DATA.repertoire.map((item, index) => `
    <article class="repertoire-card ${item.status === "replace" ? "replace" : ""}" data-index="0${index + 1}">
      <span class="status">${item.status === "keep" ? "Keep & deepen" : "Replace habit"}</span>
      <h3>${item.title}</h3>
      <div class="line">${item.line}</div>
      <p>${item.copy}</p>
      <span class="evidence">${item.evidence}</span>
    </article>`).join("");
}

function renderWeek(index) {
  const week = DATA.weeks[index];
  $("#week-panel").innerHTML = `
    <div><h3>${week.title}</h3><p class="week-goal">${week.goal}</p></div>
    <ul>${week.tasks.map((task, taskIndex) => `<li><span>${String(taskIndex + 1).padStart(2, "0")}</span><div><strong>${task[0]}</strong><small>${task[1]}</small></div></li>`).join("")}</ul>`;
}

function setupWeeks() {
  $$(".week-tab").forEach((button) => button.addEventListener("click", () => {
    $$(".week-tab").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    renderWeek(Number(button.dataset.week));
  }));
  renderWeek(0);
}

function setupAmbientEffects() {
  const glow = $(".cursor-glow");
  window.addEventListener("pointermove", (event) => {
    glow.style.left = `${event.clientX}px`;
    glow.style.top = `${event.clientY}px`;
  });
  $("#sound-toggle").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const active = button.getAttribute("aria-pressed") === "true";
    button.setAttribute("aria-pressed", String(!active));
    button.firstChild.textContent = active ? "Focus mode " : "Focus locked ";
    document.body.classList.toggle("focus-locked", !active);
  });
}

buildHeroBoard();
revealOnScroll();
animateCounters();
renderRatingChart();
setupFilters();
setupTrainer();
setupRitual();
setupClock();
renderRepertoire();
setupWeeks();
setupAmbientEffects();
