const REVIEW = window.MISTAKES || [];

const reviewPieceMap = {
  P: "♙", N: "♘", B: "♗", R: "♖", Q: "♕", K: "♔",
  p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚",
};

let reviewFilter = "all";
let reviewItems = [...REVIEW];
let reviewIndex = 0;
let reviewDrill = REVIEW[0];
let reviewPosition = {};
let reviewOrientation = "white";
let reviewSelected = null;
let reviewRevealed = false;
let reviewFrame = 0;
let reviewTimer = null;

function reviewParseFen(fen) {
  const position = {};
  fen.split(" ")[0].split("/").forEach((row, rowIndex) => {
    let file = 0;
    [...row].forEach((char) => {
      if (/\d/.test(char)) file += Number(char);
      else {
        position["abcdefgh"[file] + (8 - rowIndex)] = char;
        file += 1;
      }
    });
  });
  return position;
}

function reviewApplyUci(position, uci) {
  const next = { ...position };
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const piece = next[from];
  if (!piece) return next;
  delete next[from];
  // Castling: move the rook with the king.
  if (piece.toLowerCase() === "k" && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
    const rookFrom = to[0] === "g" ? `h${from[1]}` : `a${from[1]}`;
    const rookTo = to[0] === "g" ? `f${from[1]}` : `d${from[1]}`;
    next[rookTo] = next[rookFrom];
    delete next[rookFrom];
  }
  // En-passant capture.
  if (piece.toLowerCase() === "p" && from[0] !== to[0] && !position[to]) {
    delete next[`${to[0]}${from[1]}`];
  }
  const promotion = uci[4];
  next[to] = promotion ? (piece === piece.toUpperCase() ? promotion.toUpperCase() : promotion.toLowerCase()) : piece;
  return next;
}

function reviewFramePosition(frame) {
  let position = reviewParseFen(reviewDrill.fen);
  reviewDrill.pvUci.slice(0, frame).forEach((move) => { position = reviewApplyUci(position, move); });
  return position;
}

function reviewUci(from, to) { return `${from}${to}`; }

function reviewSquareOrder() {
  const ranks = reviewOrientation === "white" ? [8,7,6,5,4,3,2,1] : [1,2,3,4,5,6,7,8];
  const files = reviewOrientation === "white" ? [..."abcdefgh"] : [..."hgfedcba"];
  return ranks.flatMap((rank) => files.map((file) => `${file}${rank}`));
}

function renderReviewBoard() {
  const board = document.querySelector("#trainer-board");
  if (!board || !reviewDrill) return;
  const positions = reviewFramePosition(reviewFrame);
  reviewPosition = positions;
  const bestFrom = reviewDrill.bestUci.slice(0, 2);
  const bestTo = reviewDrill.bestUci.slice(2, 4);
  const badFrom = reviewDrill.playedUci.slice(0, 2);
  const badTo = reviewDrill.playedUci.slice(2, 4);
  board.innerHTML = reviewSquareOrder().map((square, index) => {
    const fileIndex = index % 8;
    const rank = Number(square[1]);
    const file = "abcdefgh".indexOf(square[0]);
    const dark = (file + rank) % 2 === 1;
    const piece = positions[square];
    const classes = ["square", dark ? "dark" : "", piece && piece === piece.toUpperCase() ? "white-piece" : "black-piece"];
    if (reviewSelected === square) classes.push("selected");
    if (reviewRevealed && reviewFrame === 0 && square === bestFrom) classes.push("highlight-from");
    if (reviewRevealed && reviewFrame === 0 && square === bestTo) classes.push("highlight-to");
    if (reviewRevealed && reviewFrame === 0 && square === badFrom) classes.push("bad-from");
    if (reviewRevealed && reviewFrame === 0 && square === badTo) classes.push("bad-to");
    if (reviewRevealed && reviewFrame > 0 && (square === bestTo || square === bestFrom)) classes.push("engine-line");
    const coordinate = (fileIndex === 0 || rank === (reviewOrientation === "white" ? 1 : 8)) ? `<small class="coordinate">${square}</small>` : "";
    return `<div class="${classes.join(" ")}" data-square="${square}">${reviewPieceMap[piece] || ""}${coordinate}</div>`;
  }).join("");
  board.querySelectorAll(".square").forEach((square) => square.addEventListener("click", () => reviewClickSquare(square.dataset.square)));
}

function reviewSetEval() {
  const score = reviewFrame === 0 ? reviewDrill.evalBefore : reviewDrill.evalAfter;
  const bounded = Math.max(-8, Math.min(8, score));
  const whiteAdvantage = Math.max(4, Math.min(96, 50 + bounded * 5.5));
  const fill = document.querySelector("#eval-fill");
  const label = document.querySelector("#eval-score");
  if (fill) fill.style.height = `${whiteAdvantage}%`;
  if (label) label.textContent = `${score > 0 ? "+" : ""}${score.toFixed(1)}`;
}

function reviewLine() {
  const line = document.querySelector("#review-line");
  const san = reviewDrill.pvSan || [];
  const moves = san.length ? san : [reviewDrill.best, reviewDrill.reply].filter(Boolean);
  line.innerHTML = `<span class="move-label">Engine line</span>${moves.map((move, index) => `<span class="move ${index === reviewFrame - 1 ? "current" : ""}">${move}</span>`).join("")}`;
}

function reviewMessage(text) {
  const prompt = document.querySelector("#drill-prompt");
  if (prompt) prompt.textContent = text;
}

function mistakeDiagnosis(item) {
  const family = item.family.toLowerCase();
  const isMate = family.includes("mate");
  const side = item.side === "White" ? "White" : "Black";
  if (family.includes("opening")) return {
    what: `${side} spent a move on ${item.played} while the position still needed development or a central decision.`,
    why: `${item.best} keeps the position coordinated. ${item.played} gives the opponent a free tempo and makes the next threat harder to answer.`,
    rule: "In the opening, ask: can I develop, take the centre, or solve a concrete threat? Do not play a familiar move on autopilot."
  };
  if (family.includes("loose") || family.includes("capture")) return {
    what: `The move ${item.played} left a piece, exchange, or tactical square vulnerable to the opponent’s reply ${item.reply || "the next move"}.`,
    why: `${item.best} addresses the tactical detail first. Your move changed the defenders before checking what the opponent could capture.`,
    rule: "Before committing, make a one-second blunder scan: what became loose, what checks and captures does the opponent have?"
  };
  if (family.includes("time") || family.includes("clock")) return {
    what: `With ${item.clock == null ? "limited time" : `${Math.floor(item.clock / 60)}:${String(Math.floor(item.clock % 60)).padStart(2, "0")} left`}, you chose ${item.played} without resolving the position’s forcing features.`,
    why: `${item.best} is the concrete move. The clock made calculation feel expensive, but the position demanded a short checks-captures-threats scan.`,
    rule: "When low on time, simplify the scan—not the discipline: checks, captures, threats, then move."
  };
  if (isMate) return {
    what: `This was a forcing position. ${item.played} missed the immediate tactical point, allowing ${item.reply || "a decisive reply"}.`,
    why: `${item.best} changes the result because it gives check, wins material, or stops the mating net. The evaluation swung to ${item.lossLabel}.`,
    rule: "At every forcing moment, look for checks first. A missed check is often more important than a quiet positional improvement."
  };
  return {
    what: `${item.played} changed the position in a way that exposed your king, dropped material, or gave up the initiative.`,
    why: `${item.best} preserves the tactical resource. Your move allowed the opponent’s reply ${item.reply || "to gain the advantage"}, turning a playable position into ${item.lossLabel}.`,
    rule: "Name the opponent’s threat before choosing your plan. If you cannot name it, spend one more scan on forcing moves."
  };
}

function reviewClickSquare(square) {
  if (reviewFrame > 0) return;
  const piece = reviewPosition[square];
  if (!reviewSelected) {
    if (!piece) return;
    reviewSelected = square;
    renderReviewBoard();
    return;
  }
  const attempted = reviewUci(reviewSelected, square);
  if (attempted === reviewDrill.bestUci) {
    reviewRevealed = true;
    reviewMessage(`Correct. ${reviewDrill.best} is the stronger move. Replay the engine line below.`);
    showReviewAnswer();
  } else if (attempted === reviewDrill.playedUci) {
    reviewMessage(`That is the move from your game: ${reviewDrill.played}. Pause and compare the forcing move first.`);
    reviewSelected = null;
    renderReviewBoard();
  } else {
    reviewMessage("That move is not the key idea. Scan checks, captures, and threats again.");
    reviewSelected = null;
    renderReviewBoard();
  }
}

function showReviewAnswer() {
  reviewRevealed = true;
  document.querySelector("#answer-panel")?.classList.add("visible");
  document.querySelector("#reveal-answer").textContent = "Pattern revealed";
  renderReviewBoard();
  reviewSetEval();
  reviewLine();
}

function loadReview(index) {
  if (!reviewItems.length) return;
  clearInterval(reviewTimer);
  reviewIndex = (index + reviewItems.length) % reviewItems.length;
  reviewDrill = reviewItems[reviewIndex];
  reviewOrientation = reviewDrill.side.toLowerCase() === "black" ? "black" : "white";
  reviewSelected = null;
  reviewRevealed = false;
  reviewFrame = 0;
  document.querySelectorAll(".drill-item").forEach((item, i) => item.classList.toggle("active", i === reviewIndex));
  document.querySelector("#drill-label").textContent = `Review ${String(reviewDrill.id).padStart(3, "0")} · ${reviewDrill.lossLabel}`;
  document.querySelector("#drill-family").textContent = `${reviewDrill.family} · game ${reviewDrill.game}`;
  document.querySelector("#drill-title").textContent = `${reviewDrill.side} move ${reviewDrill.move}: find the repair.`;
  document.querySelector("#drill-prompt").textContent = "Click a piece, find your candidate move, then run the forcing-move scan.";
  document.querySelector("#side-to-move").textContent = `${reviewDrill.side} to move · ${reviewDrill.opening}`;
  document.querySelector("#drill-clock").textContent = reviewDrill.clock == null ? "clock unavailable" : `${Math.floor(reviewDrill.clock / 60)}:${String(Math.floor(reviewDrill.clock % 60)).padStart(2, "0")} left`;
  document.querySelector("#game-link").href = reviewDrill.link;
  document.querySelector("#played-move").textContent = reviewDrill.played;
  document.querySelector("#best-move").textContent = reviewDrill.best;
  document.querySelector("#answer-explanation").textContent = `${reviewDrill.lossLabel} here. Your move was ${reviewDrill.played}; the engine prefers ${reviewDrill.best}.`;
  const diagnosis = mistakeDiagnosis(reviewDrill);
  document.querySelector("#mistake-what").textContent = diagnosis.what;
  document.querySelector("#mistake-why").textContent = diagnosis.why;
  document.querySelector("#mistake-rule").textContent = diagnosis.rule;
  document.querySelector("#answer-panel")?.classList.remove("visible");
  document.querySelector("#reveal-answer").textContent = "Reveal best move";
  renderReviewBoard();
  reviewSetEval();
  reviewLine();
}

function reviewFilterItems(filter) {
  if (filter === "recent") return REVIEW.filter((item) => item.game <= 100);
  if (filter === "rapid") return REVIEW.filter((item) => item.timeClass === "rapid");
  if (filter === "mate") return REVIEW.filter((item) => item.family.toLowerCase().includes("mate"));
  if (filter === "opening") return REVIEW.filter((item) => item.family === "Opening autopilot");
  return [...REVIEW];
}

function renderReviewList() {
  const list = document.querySelector("#drill-list");
  document.querySelector("#review-count").textContent = `${reviewItems.length} positions · ranked by cost`;
  list.innerHTML = reviewItems.map((item, index) => `<button class="drill-item ${index === reviewIndex ? "active" : ""}" type="button" data-review-index="${index}"><b>${String(item.id).padStart(3, "0")}</b><span>${item.family}<small>${item.lossLabel} · ${item.timeClass}</small></span></button>`).join("");
  list.querySelectorAll(".drill-item").forEach((item) => item.addEventListener("click", () => loadReview(Number(item.dataset.reviewIndex))));
}

function setupReviewUpgrade() {
  if (!REVIEW.length || !document.querySelector(".review-shell")) return;
  // Remove the first trainer's listener from the shared button, then own the review UI.
  const oldReveal = document.querySelector("#reveal-answer");
  const freshReveal = oldReveal.cloneNode(true);
  oldReveal.replaceWith(freshReveal);
  document.querySelectorAll(".review-filter").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll(".review-filter").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    reviewFilter = button.dataset.reviewFilter;
    reviewItems = reviewFilterItems(reviewFilter);
    reviewIndex = 0;
    renderReviewList();
    loadReview(0);
  }));
  freshReveal.addEventListener("click", () => {
    const checked = document.querySelectorAll(".scan-checklist input:checked").length;
    if (checked < 3) {
      freshReveal.textContent = `Scan first · ${checked}/3`;
      return;
    }
    showReviewAnswer();
  });
  document.querySelector("#review-reset").addEventListener("click", () => loadReview(reviewIndex));
  document.querySelector("#review-prev").addEventListener("click", () => loadReview(reviewIndex - 1));
  document.querySelector("#review-next").addEventListener("click", () => loadReview(reviewIndex + 1));
  document.querySelector("#review-autoplay").addEventListener("click", () => {
    if (!reviewRevealed) showReviewAnswer();
    clearInterval(reviewTimer);
    reviewFrame = 0;
    reviewTimer = setInterval(() => {
      reviewFrame += 1;
      if (reviewFrame > reviewDrill.pvUci.length) {
        clearInterval(reviewTimer);
        reviewFrame = reviewDrill.pvUci.length;
      }
      renderReviewBoard();
      reviewSetEval();
      reviewLine();
    }, 700);
  });
  renderReviewList();
  loadReview(0);
}

setupReviewUpgrade();
