const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const D = require("../field.js");

describe("seeding", () => {
  it("hashes a seed to a stable 32-bit word", () => {
    assert.equal(D.hashSeed("orchard"), 303730620);
    assert.equal(D.hashSeed("quince-7c3"), 4149385578);
    assert.equal(D.hashSeed("orchard"), D.hashSeed("orchard"));
    assert.notEqual(D.hashSeed("orchard"), D.hashSeed("Orchard"));
  });

  it("normalises blank seeds to orchard", () => {
    assert.equal(D.normalizeSeed(""), "orchard");
    assert.equal(D.normalizeSeed("   "), "orchard");
    assert.equal(D.normalizeSeed(null), "orchard");
    assert.equal(D.normalizeSeed("  quince-7c3  "), "quince-7c3");
  });

  it("plants the same field from the same seed", () => {
    const a = D.createField("quince-7c3");
    const b = D.createField("quince-7c3");
    assert.deepEqual(a, b);
    assert.equal(a.seed, "quince-7c3");
    assert.equal(a.rounds.length, D.ROUNDS);
  });

  it("treats a blank seed as orchard, and keeps case distinct", () => {
    assert.deepEqual(D.createField("").rounds, D.createField("orchard").rounds);
    assert.deepEqual(D.createField("  orchard ").rounds, D.createField("orchard").rounds);
    assert.notDeepEqual(
      D.createField("orchard").rounds[0].spring,
      D.createField("Orchard").rounds[0].spring
    );
  });

  it("locks the orchard field so the generator cannot drift", () => {
    const round = D.createField("orchard").rounds[0];
    assert.equal(round.spring.x.toFixed(6), "0.785703");
    assert.equal(round.spring.y.toFixed(6), "0.854946");
    assert.equal(round.echoes.length, 2);
    assert.equal(round.echoes[0].x.toFixed(4), "0.4920");
    assert.equal(round.echoes[0].gain.toFixed(3), "0.452");
  });

  it("keeps every spring and false vein on the cloth, and apart", () => {
    const seeds = ["orchard", "quince-7c3", "a", "7", "the last terrace", ""];
    for (let n = 0; n < 24; n++) seeds.push("plot-" + n);
    for (const seed of seeds) {
      const field = D.createField(seed);
      assert.equal(field.rounds.length, 8, seed);
      for (const round of field.rounds) {
        const points = [round.spring].concat(round.echoes);
        assert.equal(round.echoes.length, 2, seed);
        for (const point of points) {
          assert.ok(point.x >= D.MARGIN && point.x <= 1 - D.MARGIN, seed);
          assert.ok(point.y >= D.MARGIN && point.y <= 1 - D.MARGIN, seed);
        }
        assert.ok(D.distance(round.spring, round.echoes[0]) >= D.SEPARATION - 1e-9);
        assert.ok(D.distance(round.spring, round.echoes[1]) >= D.SEPARATION - 1e-9);
        assert.ok(D.distance(round.echoes[0], round.echoes[1]) >= D.SEPARATION - 1e-9);
        for (const echo of round.echoes) {
          assert.ok(echo.gain >= 0.38 && echo.gain <= 0.46);
        }
      }
    }
  });
});

describe("signal", () => {
  const round = {
    spring: { x: 0.22, y: 0.28 },
    echoes: [{ x: 0.78, y: 0.74, gain: 0.45 }],
    noise: 12345
  };

  it("falls off smoothly with distance and is 1 on the spring", () => {
    assert.equal(D.falloff(0), 1);
    assert.ok(D.falloff(0) > D.falloff(0.1));
    assert.ok(D.falloff(0.1) > D.falloff(0.3));
    assert.ok(D.falloff(0.3) > D.falloff(0.8));
    assert.ok(D.falloff(0.8) > 0);
    assert.equal(D.falloff(-1), 0);
    const on = D.read(round, round.spring.x, round.spring.y, { listen: true, probeIndex: 1 });
    assert.ok(Math.abs(on.spring - 1) < 1e-12);
  });

  it("is deterministic, and a short step barely changes the noise", () => {
    const a = D.read(round, 0.41, 0.37, { listen: true, probeIndex: 2 });
    const b = D.read(round, 0.41, 0.37, { listen: true, probeIndex: 2 });
    assert.deepEqual(a, b);
    const near = D.read(round, 0.411, 0.37, { listen: false });
    const here = D.read(round, 0.41, 0.37, { listen: false });
    assert.ok(Math.abs(here.noise - near.noise) < 0.05);
  });

  it("clamps the rod to the cloth", () => {
    assert.deepEqual(
      D.read(round, -0.4, -1, { listen: false }),
      D.read(round, 0, 0, { listen: false })
    );
    assert.deepEqual(
      D.read(round, 3, 2, { listen: true, probeIndex: 1 }),
      D.read(round, 1, 1, { listen: true, probeIndex: 1 })
    );
  });

  it("is strongest on the spring when the rod is held still", () => {
    const held = D.read(round, round.spring.x, round.spring.y, { listen: true, probeIndex: 1 });
    const far = D.read(round, 0.95, 0.95, { listen: true, probeIndex: 1 });
    const mid = D.read(round, round.spring.x + 0.25, round.spring.y, { listen: true, probeIndex: 1 });
    assert.ok(held.strength > mid.strength + 0.35);
    assert.ok(mid.strength > far.strength);
    assert.ok(held.strength > 0.9);
    assert.ok(held.hum > mid.hum);
    assert.ok(held.dip >= mid.dip);
  });

  it("lets a false echo out-voice the spring at the decoy, until you hold still", () => {
    const echo = round.echoes[0];
    const walking = D.read(round, echo.x, echo.y, { listen: false });
    assert.ok(walking.echo > walking.spring, "the false vein is the louder component here");

    const heldSpring = D.read(round, round.spring.x, round.spring.y, { listen: true, probeIndex: 1 });
    const heldEcho = D.read(round, echo.x, echo.y, { listen: true, probeIndex: 1 });
    assert.ok(heldSpring.strength > heldEcho.strength + 0.4);

    let fooled = false;
    const near = [];
    const decoy = [];
    for (let i = 0; i <= 48; i++) {
      for (let j = 0; j <= 48; j++) {
        const x = i / 48;
        const y = j / 48;
        const distSpring = D.distance({ x: x, y: y }, round.spring);
        const distEcho = D.distance({ x: x, y: y }, echo);
        const here = D.read(round, x, y, { listen: false });
        if (distEcho < 0.07 && distSpring > 0.45) decoy.push({ strength: here.strength, distSpring: distSpring });
        if (distSpring > 0.14 && distSpring < 0.24 && distEcho > 0.4) near.push({ strength: here.strength, distSpring: distSpring });
      }
    }
    for (const lie of decoy) {
      for (const truth of near) {
        if (lie.strength > truth.strength + 0.05 && truth.distSpring + 0.2 < lie.distSpring) fooled = true;
      }
    }
    assert.ok(fooled, "while walking, some spot on the echo outpulls a spot closer to the spring");
  });

  it("quiets the noise when the rod is held still", () => {
    let loud = 0;
    let seen = 0;
    for (let i = 0; i <= 18; i++) {
      for (let j = 0; j <= 18; j++) {
        const drift = D.read(round, i / 18, j / 18, { listen: false, probeIndex: 4 });
        const held = D.read(round, i / 18, j / 18, { listen: true, probeIndex: 4 });
        assert.ok(Math.abs(drift.noiseTerm) <= 0.2 + 1e-9);
        assert.ok(Math.abs(held.noiseTerm) <= 0.06 + 1e-9);
        if (Math.abs(drift.noise) > 0.45) {
          seen += 1;
          if (Math.abs(drift.noiseTerm) > Math.abs(held.noiseTerm) * 2) loud += 1;
        }
      }
    }
    assert.ok(seen > 10);
    assert.equal(loud, seen);
  });

  it("ignores the probe index while walking, and keeps strength in range", () => {
    const a = D.read(round, 0.33, 0.44, { listen: false, probeIndex: 1 });
    const b = D.read(round, 0.33, 0.44, { listen: false, probeIndex: 5 });
    assert.deepEqual(a, b);
    const field = D.createField("terrace-1");
    for (const plot of field.rounds) {
      for (const listen of [false, true]) {
        const reading = D.read(plot, 0.5, 0.5, { listen: listen, probeIndex: 1 });
        assert.ok(reading.strength >= 0 && reading.strength <= 1);
        assert.ok(reading.hum >= 0 && reading.hum <= 1);
        assert.ok(reading.dip >= 0 && reading.dip <= 1);
      }
    }
  });

  it("names the hum without turning it into a number", () => {
    assert.equal(D.signalWord(0), "The cloth is quiet.");
    assert.equal(D.signalWord(0.14), "A faint stir.");
    assert.equal(D.signalWord(0.3), "The cloth hums.");
    assert.equal(D.signalWord(0.48), "The rod pulls.");
    assert.equal(D.signalWord(0.7), "The tines cross.");
    assert.equal(D.signalWord(Number.NaN), "The cloth is quiet.");
    for (const word of [0, 0.2, 0.5, 1].map(D.signalWord)) {
      assert.equal(word.search(/[0-9]/), -1);
    }
  });
});

describe("scoring", () => {
  it("scores the mouth of the well at 125, and eight of those make 1000", () => {
    assert.equal(D.ROUND_MAX * D.ROUNDS, 1000);
    assert.equal(D.TOTAL, 1000);
    assert.equal(D.PROBES, 5);
    assert.equal(D.scoreRound(0), 125);
    assert.equal(D.scoreRound(D.WELL_MOUTH), 125);
    assert.equal(D.scoreRound(0.001), 125);
  });

  it("falls as the knot walks away from the spring", () => {
    const curve = [
      [0.04, 110],
      [0.08, 90],
      [0.12, 74],
      [0.2, 50],
      [0.3, 30],
      [0.5, 11],
      [1.2, 0]
    ];
    let previous = 126;
    for (const [distance, expected] of curve) {
      const score = D.scoreRound(distance);
      assert.equal(score, expected, "distance " + distance);
      assert.ok(score < previous);
      previous = score;
    }
    assert.equal(D.scoreRound(-0.2), 0);
    assert.equal(D.scoreRound(Number.NaN), 0);
    assert.equal(D.scoreRound(Number.POSITIVE_INFINITY), 0);
  });

  it("describes a miss in words, not paces", () => {
    assert.equal(D.missNote(0), "You stood on it.");
    assert.equal(D.missNote(0.05), "A hand's breadth off.");
    assert.equal(D.missNote(0.1), "Close. The pull was already in the rod.");
    assert.equal(D.missNote(0.22), "You walked through it and kept going.");
    assert.equal(D.missNote(0.66), "The spring was on another part of the cloth.");
    assert.equal(D.missNote(0.66).search(/[0-9]/), -1);
  });

  it("ranks the boundaries and writes the result line", () => {
    assert.equal(D.rankFor(1000), "County diviner");
    assert.equal(D.rankFor(920), "County diviner");
    assert.equal(D.rankFor(919), "Rod hand");
    assert.equal(D.rankFor(848), "Rod hand");
    assert.equal(D.rankFor(780), "Rod hand");
    assert.equal(D.rankFor(779), "Plot walker");
    assert.equal(D.rankFor(600), "Plot walker");
    assert.equal(D.rankFor(599), "Echo follower");
    assert.equal(D.rankFor(400), "Echo follower");
    assert.equal(D.rankFor(399), "Dry ground");
    assert.equal(D.rankFor(0), "Dry ground");
    assert.equal(D.rankFor(Number.NaN), "Dry ground");
    assert.equal(D.resultLine(848), "Dowse 848/1000 · Rod hand");
    assert.equal(D.resultLine(1000), "Dowse 1000/1000 · County diviner");
  });
});
