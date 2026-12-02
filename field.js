/* Dowse field model.
   A spring sits on a unit square. The rod never reports a number: it reports
   a strength in 0..1, built from a distance falloff, weaker false echoes, and
   smooth deterministic noise. Holding still (a probe) turns the noise down
   and the echoes down. Walking leaves both loud.
   Scoring is the distance from the knot you sink to the spring.
   No DOM in this file. The page and the tests both call it. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Dowse = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var ROUNDS = 8;
  var PROBES = 5;
  var ROUND_MAX = 125;
  var TOTAL = ROUNDS * ROUND_MAX;
  var MARGIN = 0.14;
  var SEPARATION = 0.34;
  var SIGMA = 0.16;
  var CELLS = 18;
  var SCORE_TAU = 0.2;
  var WELL_MOUTH = 0.015;

  var DRIFT_SPRING = 0.62;
  var DRIFT_ECHO = 1;
  var DRIFT_NOISE = 0.2;
  var LISTEN_SPRING = 1;
  var LISTEN_ECHO = 0.38;
  var LISTEN_NOISE = 0.06;

  function clamp01(n) {
    if (!Number.isFinite(n)) return 0;
    return Math.min(1, Math.max(0, n));
  }

  function normalizeSeed(seed) {
    var text = String(seed == null ? "" : seed).trim();
    return text || "orchard";
  }

  /* FNV-1a, 32-bit. Stable across the page and the tests. */
  function hashSeed(text) {
    var h = 0x811c9dc5;
    var s = String(text);
    var i;
    for (i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function distance(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function falloff(d) {
    if (!Number.isFinite(d) || d < 0) return 0;
    return Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
  }

  function farEnough(p, others) {
    var i;
    for (i = 0; i < others.length; i++) {
      if (distance(p, others[i]) < SEPARATION) return false;
    }
    return true;
  }

  function inside(p) {
    return p.x >= MARGIN && p.y >= MARGIN && p.x <= 1 - MARGIN && p.y <= 1 - MARGIN;
  }

  function placeOnRing(rng, origin, others) {
    var i;
    for (i = 0; i < 90; i++) {
      var ang = rng() * Math.PI * 2;
      var r = SEPARATION + rng() * 0.16;
      var p = {
        x: origin.x + Math.cos(ang) * r,
        y: origin.y + Math.sin(ang) * r
      };
      if (!inside(p)) continue;
      if (farEnough(p, others)) return p;
    }
    return null;
  }

  function placeAnywhere(rng, others) {
    var i;
    for (i = 0; i < 120; i++) {
      var p = {
        x: MARGIN + rng() * (1 - 2 * MARGIN),
        y: MARGIN + rng() * (1 - 2 * MARGIN)
      };
      if (farEnough(p, others)) return p;
    }
    return {
      x: MARGIN + rng() * (1 - 2 * MARGIN),
      y: MARGIN + rng() * (1 - 2 * MARGIN)
    };
  }

  function createField(seed) {
    var text = normalizeSeed(seed);
    var rng = mulberry32(hashSeed(text));
    var rounds = [];
    var r;
    for (r = 0; r < ROUNDS; r++) {
      var spring = {
        x: MARGIN + rng() * (1 - 2 * MARGIN),
        y: MARGIN + rng() * (1 - 2 * MARGIN)
      };
      var blocked = [spring];
      var echoes = [];
      var e;
      for (e = 0; e < 2; e++) {
        var spot = placeOnRing(rng, spring, blocked) || placeAnywhere(rng, blocked);
        var echo = {
          x: spot.x,
          y: spot.y,
          gain: 0.38 + rng() * 0.08
        };
        echoes.push(Object.freeze(echo));
        blocked.push(echo);
      }
      rounds.push(Object.freeze({
        spring: Object.freeze(spring),
        echoes: Object.freeze(echoes),
        noise: Math.floor(rng() * 4294967296) >>> 0
      }));
    }
    return Object.freeze({
      seed: text,
      rounds: Object.freeze(rounds)
    });
  }

  function lattice(noiseSeed, cx, cy, probeIndex) {
    var h = hashSeed(String(noiseSeed >>> 0) + ":" + cx + ":" + cy + ":" + probeIndex);
    return (h / 4294967295) * 2 - 1;
  }

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  /* Value noise on a fixed lattice, so a small movement does not buzz. */
  function cellNoise(noiseSeed, x, y, probeIndex) {
    var gx = clamp01(x) * CELLS;
    var gy = clamp01(y) * CELLS;
    var x0 = Math.floor(gx);
    var y0 = Math.floor(gy);
    var sx = smooth(gx - x0);
    var sy = smooth(gy - y0);
    var x1 = Math.min(CELLS, x0 + 1);
    var y1 = Math.min(CELLS, y0 + 1);
    var n00 = lattice(noiseSeed, x0, y0, probeIndex);
    var n10 = lattice(noiseSeed, x1, y0, probeIndex);
    var n01 = lattice(noiseSeed, x0, y1, probeIndex);
    var n11 = lattice(noiseSeed, x1, y1, probeIndex);
    var nx0 = n00 + (n10 - n00) * sx;
    var nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  }

  function read(round, x, y, options) {
    var listen = !!(options && options.listen);
    var probeIndex = options && Number.isFinite(options.probeIndex) ? Math.round(options.probeIndex) : 0;
    var px = clamp01(x);
    var py = clamp01(y);
    var spring = falloff(distance({ x: px, y: py }, round.spring));
    var echo = 0;
    var echoes = round.echoes || [];
    var i;
    for (i = 0; i < echoes.length; i++) {
      var gain = Number.isFinite(echoes[i].gain) ? echoes[i].gain : 0;
      echo += gain * falloff(distance({ x: px, y: py }, echoes[i]));
    }
    var noise = cellNoise(round.noise || 0, px, py, listen ? probeIndex : 0);
    var noiseTerm = (listen ? LISTEN_NOISE : DRIFT_NOISE) * noise;
    var raw = (listen ? LISTEN_SPRING : DRIFT_SPRING) * spring
      + (listen ? LISTEN_ECHO : DRIFT_ECHO) * echo
      + noiseTerm;
    var strength = clamp01(raw);
    var hum = strength * strength * (3 - 2 * strength);
    return {
      strength: strength,
      raw: raw,
      spring: spring,
      echo: echo,
      noise: noise,
      noiseTerm: noiseTerm,
      dip: strength,
      hum: hum
    };
  }

  function scoreRound(dist) {
    if (!Number.isFinite(dist) || dist < 0) return 0;
    var d = Math.max(0, dist - WELL_MOUTH);
    var raw = ROUND_MAX * Math.exp(-d / SCORE_TAU);
    if (raw < 0.5) return 0;
    return Math.round(Math.min(ROUND_MAX, raw));
  }

  function rankFor(total) {
    var n = Number(total);
    if (!Number.isFinite(n) || n < 400) return "Dry ground";
    if (n >= 920) return "County diviner";
    if (n >= 780) return "Rod hand";
    if (n >= 600) return "Plot walker";
    return "Echo follower";
  }

  function resultLine(total) {
    var n = Number.isFinite(Number(total)) ? Math.round(Number(total)) : 0;
    return "Dowse " + n + "/1000 · " + rankFor(n);
  }

  function missNote(dist) {
    if (!Number.isFinite(dist) || dist < 0) return "The well went in somewhere.";
    if (dist < 0.03) return "You stood on it.";
    if (dist < 0.08) return "A hand's breadth off.";
    if (dist < 0.16) return "Close. The pull was already in the rod.";
    if (dist < 0.30) return "You walked through it and kept going.";
    return "The spring was on another part of the cloth.";
  }

  function signalWord(strength) {
    var s = Number(strength);
    if (!Number.isFinite(s) || s < 0.14) return "The cloth is quiet.";
    if (s < 0.30) return "A faint stir.";
    if (s < 0.48) return "The cloth hums.";
    if (s < 0.70) return "The rod pulls.";
    return "The tines cross.";
  }

  return Object.freeze({
    ROUNDS: ROUNDS,
    PROBES: PROBES,
    ROUND_MAX: ROUND_MAX,
    TOTAL: TOTAL,
    MARGIN: MARGIN,
    SEPARATION: SEPARATION,
    WELL_MOUTH: WELL_MOUTH,
    hashSeed: hashSeed,
    normalizeSeed: normalizeSeed,
    createField: createField,
    distance: distance,
    falloff: falloff,
    read: read,
    scoreRound: scoreRound,
    rankFor: rankFor,
    resultLine: resultLine,
    missNote: missNote,
    signalWord: signalWord
  });
});
