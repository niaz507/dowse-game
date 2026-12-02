/* Dowse, the page. The arithmetic lives in field.js. */
(function () {
  "use strict";

  var D = window.Dowse;
  var NS = "http://www.w3.org/2000/svg";
  var BEST_KEY = "dowse-best";

  var PLOTS = [
    ["Lower orchard", "The cloth is warm. The spring is not marked."],
    ["Oxblood bed", "Old canes, cut back. Water keeps to the row it knows."],
    ["North of the wall", "Shade, and a slower pull. The first stir is often a lie."],
    ["Dry furrow", "The name is a rumour. Someone was wrong, or early."],
    ["Under the quince", "Windfalls on the ground. The rod has its own opinion."],
    ["Apricot row", "Stones under the cloth. A false vein likes a stone."],
    ["Past the cistern", "A tank can be loud and still not be the spring."],
    ["Last terrace", "The end of the holding. Sink the well where the knot sits."]
  ];

  var WORDS = [
    "quince", "orchard", "cistern", "terrace", "furrow", "apricot",
    "hazel", "linen", "cane", "stone", "wall", "shade", "leaf", "row"
  ];

  var play = document.getElementById("play");
  var proof = document.getElementById("proof");
  var fieldEl = document.getElementById("field");
  var kicker = document.getElementById("kicker");
  var roundSr = document.getElementById("round-sr");
  var plotVisible = document.getElementById("plot-visible");
  var plotName = document.getElementById("plot-name");
  var lede = document.getElementById("lede");
  var quiet = document.getElementById("quiet");
  var verdict = document.getElementById("verdict");
  var verdictScore = document.getElementById("verdict-score");
  var verdictNote = document.getElementById("verdict-note");
  var holds = document.getElementById("holds");
  var pits = document.getElementById("pits");
  var soFar = document.getElementById("so-far");
  var holdBtn = document.getElementById("hold");
  var commitBtn = document.getElementById("commit");
  var hint = document.getElementById("hint");
  var seedInput = document.getElementById("seed");
  var live = document.getElementById("live");
  var rankEl = document.getElementById("rank");
  var totalEl = document.getElementById("total");
  var shareLine = document.getElementById("share-line");
  var copyBtn = document.getElementById("copy");
  var shareBtn = document.getElementById("share-btn");
  var bestLine = document.getElementById("best-line");
  var proofList = document.getElementById("proof-list");
  var againBtn = document.getElementById("again");
  var freshBtn = document.getElementById("fresh");
  var footerBest = document.getElementById("footer-best");
  var themeBtn = document.getElementById("themeToggle");
  var marks = document.getElementById("marks");
  var rod = document.getElementById("rod");
  var tineL = document.getElementById("tine-l");
  var tineR = document.getElementById("tine-r");
  var hum = {};

  var state = {
    field: null,
    round: 0,
    scores: [],
    x: 0.5,
    y: 0.5,
    holds: [],
    phase: "seek",
    mode: "play",
    listening: false,
    listenIndex: 0,
    last: null,
    pointer: null,
    pulse: 1,
    reduced: false
  };

  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    var key;
    for (key in attrs) node.setAttribute(key, attrs[key]);
    return node;
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function clamp01(n) {
    return Math.min(1, Math.max(0, n));
  }

  function mintSeed() {
    var word = WORDS[Math.floor(Math.random() * WORDS.length)];
    var n = Math.floor(Math.random() * 65536).toString(16);
    while (n.length < 4) n = "0" + n;
    return word + "-" + n;
  }

function readBest() {
  try {
    var raw = localStorage.getItem(BEST_KEY);
    if (raw == null || raw === "") return null;
    var n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.round(n);
  } catch (err) {
    return null;
  }
}

  function writeBest(total) {
    try {
      localStorage.setItem(BEST_KEY, String(total));
    } catch (err) {}
  }

  function bestLabel(n) {
    if (n == null) return "Best · none yet";
    return "Best · " + n + " · " + D.rankFor(n);
  }

  function paintBest() {
    footerBest.textContent = bestLabel(readBest());
  }

  function current() {
    return state.field.rounds[state.round];
  }

  function sumScores() {
    var n = 0;
    var i;
    for (i = 0; i < state.scores.length; i++) n += state.scores[i].score;
    return n;
  }

  function buildHum() {
    var root = document.getElementById("hum");
    var move = el("g");
    var scale = el("g");
    hum.wash = el("ellipse", { cx: "0", cy: "-0.6", rx: "8.6", ry: "5.2", transform: "rotate(-18)", "class": "stain" });
    hum.smear = el("ellipse", { cx: "0", cy: "0", rx: "6.4", ry: "3.8", transform: "rotate(24)", "class": "stain" });
    hum.core = el("ellipse", { cx: "0", cy: "-0.3", rx: "2.5", ry: "1.55", transform: "rotate(-8)", "class": "stain-core" });
    scale.appendChild(hum.wash);
    scale.appendChild(hum.smear);
    scale.appendChild(hum.core);
    move.appendChild(scale);
    root.appendChild(move);
    hum.move = move;
    hum.scale = scale;
  }

  function num(n) {
    return (Math.round(n * 100) / 100).toString();
  }

  function tine(dip, side) {
    var rise = 18;
    var shoulder = 12 - dip * dip * 6.2;
    var tipSpread = 12.2 - dip * 17.4;
    var tipX = side * tipSpread;
    var tipY = -rise + dip * 0.6;
    var c1x = side * 2.5;
    var c1y = -rise * 0.34;
    var c2x = side * shoulder;
    var c2y = -rise * 0.72;
    return "M 0 0 C " + num(c1x) + " " + num(c1y)
      + ", " + num(c2x) + " " + num(c2y)
      + ", " + num(tipX) + " " + num(tipY);
  }

  function sample() {
    state.last = D.read(current(), state.x, state.y, {
      listen: state.listening,
      probeIndex: state.listening ? state.listenIndex : 0
    });
  }

  function applyHumOpacity() {
    var amount = state.phase === "seek" && state.last ? state.last.hum : 0;
    var pulse = state.reduced || state.phase !== "seek" ? 1 : state.pulse;
    if (amount < 0.04) {
      hum.wash.setAttribute("opacity", "0");
      hum.smear.setAttribute("opacity", "0");
      hum.core.setAttribute("opacity", "0");
      return;
    }
    var wash = amount * 0.92 * pulse;
    hum.wash.setAttribute("opacity", wash.toFixed(3));
    hum.smear.setAttribute("opacity", (wash * 0.55).toFixed(3));
    hum.core.setAttribute("opacity", Math.min(1, amount * amount * 1.15 * pulse).toFixed(3));
  }

  function paintInstrument() {
    var reading = state.last;
    var dip = reading ? reading.dip : 0;
    var noise = reading ? reading.noise : 0;
    var x = state.x * 100;
    var y = state.y * 100;
    var wobble = noise * (state.listening ? 2.4 : 7.5);
    rod.setAttribute("transform", "translate(" + num(x) + " " + num(y) + ") rotate(" + num(wobble) + ")");
    tineL.setAttribute("d", tine(dip, -1));
    tineR.setAttribute("d", tine(dip, 1));
    var scale = 0.55 + (reading ? reading.hum : 0) * 1.05;
    var smear = (state.listening ? 1.05 : 3.4) * noise;
    hum.move.setAttribute("transform", "translate(" + num(x) + " " + num(y) + ")");
    hum.scale.setAttribute("transform", "scale(" + num(scale) + ")");
    hum.smear.setAttribute("cx", num(smear));
    hum.smear.setAttribute("cy", num(smear * 0.42));
    applyHumOpacity();
  }

  function renderMarks() {
    while (marks.firstChild) marks.removeChild(marks.firstChild);
    var i;
    for (i = 0; i < state.holds.length; i++) {
      var hx = state.holds[i].x * 100;
      var hy = state.holds[i].y * 100;
      marks.appendChild(el("line", {
        x1: num(hx - 0.9),
        x2: num(hx + 0.9),
        y1: num(hy - 0.9),
        y2: num(hy + 0.9),
        "class": "hold-mark"
      }));
      marks.appendChild(el("line", {
        x1: num(hx - 0.9),
        x2: num(hx + 0.9),
        y1: num(hy + 0.9),
        y2: num(hy - 0.9),
        "class": "hold-mark"
      }));
    }
    if (state.phase !== "shown") return;
    var spring = current().spring;
    var sx = spring.x * 100;
    var sy = spring.y * 100;
    marks.appendChild(el("circle", {
      cx: num(sx),
      cy: num(sy),
      r: "2.7",
      "class": "well"
    }));
    marks.appendChild(el("circle", {
      cx: num(sx),
      cy: num(sy),
      r: "0.72",
      "class": "well-core"
    }));
    var px = state.x * 100;
    var py = state.y * 100;
    marks.appendChild(el("line", {
      x1: num(px),
      x2: num(px),
      y1: num(py - 2.3),
      y2: num(py + 2.3),
      "class": "pin"
    }));
    marks.appendChild(el("circle", {
      cx: num(px),
      cy: num(py),
      r: "0.82",
      "class": "pin-knot"
    }));
  }

  function renderPits() {
    pits.textContent = "";
    var left = D.PROBES - state.holds.length;
    var i;
    for (i = 0; i < D.PROBES; i++) {
      var pit = document.createElement("i");
      if (i < state.holds.length) pit.className = "is-spent";
      pits.appendChild(pit);
    }
    var label = left === 0 ? "No holds left" : left + (left === 1 ? " hold left" : " holds left");
    holds.setAttribute("aria-label", label);
  }

  function renderChrome() {
    var plot = PLOTS[state.round];
    var seeking = state.phase === "seek";
    var last = state.round === D.ROUNDS - 1;
    kicker.textContent = pad(state.round + 1) + " / " + pad(D.ROUNDS);
    roundSr.textContent = "Round " + (state.round + 1) + " of " + D.ROUNDS + ".";
    plotVisible.textContent = plot[0];
    lede.textContent = plot[1];
    soFar.textContent = "So far " + sumScores();
    quiet.hidden = !seeking;
    verdict.hidden = seeking;
    if (!seeking) {
      var latest = state.scores[state.scores.length - 1];
      verdictScore.textContent = String(latest.score);
      verdictNote.textContent = latest.note;
    }
    renderPits();
    holdBtn.disabled = !seeking || state.holds.length >= D.PROBES;
    commitBtn.textContent = seeking ? "Sink the well" : (last ? "The proof" : "Next plot");
    if (seeking && state.holds.length >= D.PROBES) {
      hint.textContent = "No holds left. Sink the well where the knot sits. Enter sinks it.";
    } else if (seeking) {
      hint.textContent = "Drag the rod, or use the arrows. Shift takes a longer step. Space holds it still. Enter sinks the well. The knot is the spot you sink.";
    } else if (last) {
      hint.textContent = "Enter opens the proof.";
    } else {
      hint.textContent = "Enter goes on to the next plot.";
    }
    fieldEl.classList.toggle("is-seeking", seeking);
    renderMarks();
    paintInstrument();
  }

  function showPlay() {
    state.mode = "play";
    proof.hidden = true;
    play.hidden = false;
  }

  function beginRound(focusHeading) {
    state.phase = "seek";
    state.x = 0.5;
    state.y = 0.5;
    state.holds = [];
    state.listening = false;
    state.listenIndex = 0;
    sample();
    showPlay();
    renderChrome();
    if (focusHeading) plotName.focus();
  }

  function start(seed, focusHeading) {
    state.field = D.createField(seed);
    state.round = 0;
    state.scores = [];
    seedInput.value = state.field.seed;
    beginRound(focusHeading);
  }

  function announce(text) {
    live.textContent = "";
    window.setTimeout(function () {
      live.textContent = text;
    }, 30);
  }

  function moveTo(x, y) {
    var nx = clamp01(x);
    var ny = clamp01(y);
    if (nx === state.x && ny === state.y) return;
    state.x = nx;
    state.y = ny;
    state.listening = false;
    sample();
    paintInstrument();
  }

  function pointFromEvent(event) {
    var rect = fieldEl.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height
    };
  }

  function probe() {
    if (state.mode !== "play" || state.phase !== "seek") return;
    if (state.holds.length >= D.PROBES) return;
    state.listening = true;
    state.listenIndex = state.holds.length + 1;
    state.holds.push({ x: state.x, y: state.y });
    sample();
    renderChrome();
    var left = D.PROBES - state.holds.length;
    var tail = left === 0 ? "No holds left." : left + (left === 1 ? " hold left." : " holds left.");
    announce(D.signalWord(state.last.strength) + " " + tail);
  }

  function sink() {
    if (state.mode !== "play" || state.phase !== "seek") return;
    var dist = D.distance({ x: state.x, y: state.y }, current().spring);
    var score = D.scoreRound(dist);
    var note = D.missNote(dist);
    state.scores.push({
      name: PLOTS[state.round][0],
      score: score,
      note: note
    });
    state.phase = "shown";
    state.listening = false;
    renderChrome();
    verdict.focus();
  }

  function showProof() {
    var total = sumScores();
    var previous = readBest();
    if (previous == null || total > previous) writeBest(total);
    var best = readBest();
    state.mode = "proof";
    play.hidden = true;
    proof.hidden = false;
    rankEl.textContent = D.rankFor(total);
    totalEl.textContent = String(total);
    shareLine.value = D.resultLine(total);
    copyBtn.textContent = "Copy";
    bestLine.textContent = "Best on this browser · " + best + " · " + D.rankFor(best);
    proofList.textContent = "";
    var i;
    for (i = 0; i < state.scores.length; i++) {
      var item = state.scores[i];
      var li = document.createElement("li");
      var idx = document.createElement("span");
      idx.className = "idx";
      idx.textContent = pad(i + 1);
      var words = document.createElement("span");
      var name = document.createElement("span");
      name.className = "pname";
      name.textContent = item.name;
      var note = document.createElement("span");
      note.className = "pnote";
      note.textContent = item.note;
      words.appendChild(name);
      words.appendChild(note);
      var pts = document.createElement("span");
      pts.className = "pts";
      pts.textContent = String(item.score);
      li.appendChild(idx);
      li.appendChild(words);
      li.appendChild(pts);
      proofList.appendChild(li);
    }
    paintBest();
    rankEl.focus();
  }

  function advance() {
    if (state.phase !== "shown") return;
    if (state.round >= D.ROUNDS - 1) showProof();
    else {
      state.round += 1;
      beginRound(true);
    }
  }

  function applyTheme(theme, save) {
    if (theme !== "night" && theme !== "light") theme = "light";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = theme === "night" ? "dark" : "light";
    var meta = document.getElementById("themeColor");
    if (meta) meta.setAttribute("content", theme === "night" ? "#26141C" : "#F4E6D6");
    var night = theme === "night";
    themeBtn.setAttribute("aria-pressed", night ? "true" : "false");
    themeBtn.setAttribute("aria-label", night ? "Switch to day" : "Switch to night");
    if (save) {
      try { localStorage.setItem("dowse-theme", theme); } catch (err) {}
    }
  }

  function tick(now) {
    if (!state.reduced && state.mode === "play" && state.phase === "seek" && state.last) {
      var speed = 1.05 + state.last.hum * 3.2;
      state.pulse = 0.82 + 0.18 * Math.sin((now / 1000) * speed * Math.PI * 2);
      applyHumOpacity();
    }
    window.requestAnimationFrame(tick);
  }

  fieldEl.addEventListener("pointerdown", function (event) {
    if (state.mode !== "play" || state.phase !== "seek") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    fieldEl.setPointerCapture(event.pointerId);
    state.pointer = event.pointerId;
    fieldEl.focus({ preventScroll: true });
    var p = pointFromEvent(event);
    moveTo(p.x, p.y);
  });

  fieldEl.addEventListener("pointermove", function (event) {
    if (state.pointer !== event.pointerId) return;
    if (state.mode !== "play" || state.phase !== "seek") return;
    var p = pointFromEvent(event);
    moveTo(p.x, p.y);
  });

  function endPointer(event) {
    if (state.pointer === event.pointerId) state.pointer = null;
  }

  fieldEl.addEventListener("pointerup", endPointer);
  fieldEl.addEventListener("pointercancel", endPointer);

  holdBtn.addEventListener("click", probe);
  commitBtn.addEventListener("click", function () {
    if (state.phase === "seek") sink();
    else advance();
  });

  seedInput.addEventListener("keydown", function (event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    start(seedInput.value, true);
  });

  themeBtn.addEventListener("click", function () {
    var night = document.documentElement.getAttribute("data-theme") === "night";
    applyTheme(night ? "light" : "night", true);
  });

  copyBtn.addEventListener("click", function () {
    var line = shareLine.value;
    var done = function () {
      copyBtn.textContent = "Copied";
      window.setTimeout(function () {
        copyBtn.textContent = "Copy";
      }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(line).then(done, function () {
        shareLine.focus();
        shareLine.select();
      });
    } else {
      shareLine.focus();
      shareLine.select();
    }
  });

  if (navigator.share) shareBtn.hidden = false;
  shareBtn.addEventListener("click", function () {
    navigator.share({ title: "Dowse", text: shareLine.value }).catch(function () {});
  });

  againBtn.addEventListener("click", function () {
    start(state.field.seed, true);
  });

  freshBtn.addEventListener("click", function () {
    start(mintSeed(), true);
  });

  document.addEventListener("keydown", function (event) {
    var active = document.activeElement;
    var typing = active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA");
    if (typing) return;
    if (state.mode !== "play") return;

    var step = event.shiftKey ? 0.06 : 0.016;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown") {
      if (state.phase !== "seek") return;
      event.preventDefault();
      if (event.key === "ArrowLeft") moveTo(state.x - step, state.y);
      if (event.key === "ArrowRight") moveTo(state.x + step, state.y);
      if (event.key === "ArrowUp") moveTo(state.x, state.y - step);
      if (event.key === "ArrowDown") moveTo(state.x, state.y + step);
      return;
    }
    if (event.key === " " || event.code === "Space") {
      if (event.repeat) return;
      if (active && active.tagName === "BUTTON") return;
      event.preventDefault();
      probe();
      return;
    }
    if (event.key === "Enter") {
      if (event.repeat) return;
      if (active && active.tagName === "BUTTON") return;
      event.preventDefault();
      if (state.phase === "seek") sink();
      else advance();
    }
  });

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function syncMotion() {
    state.reduced = motion.matches;
    if (state.last) applyHumOpacity();
  }
  syncMotion();
  if (motion.addEventListener) motion.addEventListener("change", syncMotion);
  else if (motion.addListener) motion.addListener(syncMotion);

  buildHum();
  applyTheme(document.documentElement.getAttribute("data-theme") || "light", false);
  paintBest();
  var params;
  try { params = new URLSearchParams(window.location.search); } catch (err) { params = new URLSearchParams(); }
  start(params.get("seed") || mintSeed(), false);
  window.requestAnimationFrame(tick);
})();
