# Dowse

A small game about a faint signal. A spring is hidden on a square of cloth. You walk a forked rod over it, and the rod will not give you a number.

**Live:** https://niaz507.github.io/dowse-game/

![Dowse on a desktop, the rod crossed over a hum on the lower orchard](assets/desktop.png)

![The same round on a phone](assets/mobile.png)

Night, on the same cloth:

![Dowse in the night theme](assets/desktop-dark.png)

## The idea

Dowsing is the claim that a stick knows where water is. Dowse keeps the stick and drops the claim. There is a spring. Near it, the tines close, and a pistachio stain breathes in the cloth. That stain is a hum with no tone. Neither the bend nor the stain is a measurement.

The spring's pull is a smooth falloff. Two weaker veins are planted on the same cloth, far enough from the spring, and from each other, to feel like a second answer. A low noise, seeded and smoothed so a short step does not buzz, is mixed in while you walk. You may hold the rod still five times on a plot. Holding turns the noise down and the false veins down. It still does not name a distance. The stitch you leave on the cloth only says that you stood there.

Eight plots. A seed, any word, plants the springs. The same word plants them again, so a sitting can be walked twice and compared. At the end there is a proof: a score out of 1000, a rank, and a line you can copy. The best total is kept in the browser.

The arithmetic lives in `field.js`, with no DOM, so the page and the tests share it.

[Designed by Niazur Rahman](https://www.niazur.me)

## How to play

The knot, where the tines meet the handle, is the spot you will sink. The cloth starts quiet. A stain means a pull. The fork narrows as the pull grows, and the tines cross when it is strong. A cross can still be a false vein. Hold still if you want the cloth to lie less.

| | |
| --- | --- |
| Drag, or a tap | Move the rod. |
| Arrows | Nudge the knot. Shift takes a longer step. |
| Hold still, or Space | Spend one of five holds. The cloth quiets at this spot. |
| Sink the well, or Enter | Commit. The spring is shown, then the next plot. |
| Plot, then Enter | Start that word from the first cloth. |

After you sink, the spring is a wet mark and your knot is a pin. The note under the points says how far off you were, in words. Locking is final for that plot.

Light and night follow the system on the first visit. The choice is remembered. The best score is remembered too.

## Scoring

The score is the straight distance from the knot to the spring, as a fraction of the cloth's width. The mouth of the well is small: anything within 0.015 of the spring scores 125 for that plot. Past the mouth the points fall off. Eight perfect plots are 1000. There is no bonus for unused holds. The five holds are a limit, not a score.

| Distance | Points, out of 125 |
| --- | --- |
| 0 | 125 |
| 0.04 | 110 |
| 0.08 | 90 |
| 0.12 | 74 |
| 0.20 | 50 |
| 0.30 | 30 |
| 0.50 | 11 |

Half a cloth away is worth almost nothing. A hand's breadth, around 0.08, is still a serious score.

At the end, Copy puts the result on the clipboard, for example `Dowse 848/1000 · Rod hand`.

| Score | Rank |
| --- | --- |
| 920–1000 | County diviner |
| 780–919 | Rod hand |
| 600–779 | Plot walker |
| 400–599 | Echo follower |
| Below 400 | Dry ground |

## Type and colour

This is not the green and Syne of the calculator, not the cream and madder of Kern, and not the zinc and lemon of Swatch. A dowsing game should look like linen on a table: plaster and oxblood by day, aubergine by night, apricot for the thing you commit, and a dusty pistachio that appears only as the hum.

The faces are a soft old-style for the names, a text serif for the sentences, and a monospace that was not designed for a terminal.

| Role | Face | Why |
| --- | --- | --- |
| Display | [Fraunces](https://fonts.google.com/specimen/Fraunces) | Undercase Type, Phaedra Charles and Flavia Zimbardi. A wonky old-style with a softness axis. The wordmark and the rank are set at optical size 144, weight 560, softness 100. The plot names use softness 50. |
| Text | [Newsreader](https://fonts.google.com/specimen/Newsreader) | Hugues Gentile and Jean-Baptiste Levée, Production Type. A reading serif with real italics. The notes, the hints, and the miss lines are set in it. |
| Figures | [Sono](https://fonts.google.com/specimen/Sono) | Tyler Finck. A soft monospace with a low cap height. The round index, the seed, and the score. |

All three are free under the Open Font License and loaded from Google Fonts. Fraunces is used around 560, Newsreader at 400 with italics, Sono at 400 and 500.

The palette is plaster, oxblood, apricot, and pistachio. Pistachio is the stain and the revealed spring. It is not the colour of the interface. There is no blue, and no gradient.

| Token | Light | Night | Use |
| --- | --- | --- | --- |
| Plaster | `#F4E6D6` | `#26141C` | Page. Night is aubergine, brown rather than violet. |
| Oxblood | `#3C1520` | `#F6E7D8` | Text, the day rule, the handle |
| Muted | `#5E3A32` | `#E0C2B0` | Notes, the plot sentence |
| Cloth | `#EBD8C4` | `#3A222C` | The square of linen |
| Burnt apricot | `#A34420` | `#E39A62` | Sink, the knot, a spent hold |
| Apricot ink | `#FFF7F0` | `#2A140C` | Type on the sink button |
| Pistachio | `#5C6A32` | `#C5D39A` | The hum, and the spring once you have sunk |

Oxblood on plaster is about 13:1. Muted on plaster is about 8.1:1, and muted on the night ground is about 10.4:1. Cream on burnt apricot is about 5.8:1, and the night button, oxblood on apricot, is about 7.5:1. Night cream on aubergine is about 14.5:1. Focus is a 2px ring, 3px outside the control. `prefers-reduced-motion` stops the hum's pulse and leaves the stain at a steady opacity. The cloth keeps its linen in forced-colours mode, because a dowsing game with no cloth cannot be played.

## Run it

`index.html` is at the repository root. Open that file, or serve the folder. There is no build step, which is what GitHub Pages needs:

```bash
python3 -m http.server
```

Paths are relative, so the same files work under `/dowse-game/`. The live link above works once GitHub Pages is set to deploy from the `main` branch, root directory.

## Tests

```bash
npm test
```

`npm test` runs `node --test`. The same file is `node --test test/field.test.js`. It covers the seeded field (the same word plants the same springs, a blank word is `orchard`, springs and false veins stay on the cloth and apart), the signal (falloff, a held rod is strongest on the spring, a false vein can outpull a nearer spot while you walk, holding quiets the noise), and the score (the curve, the ranks, and the result line).

## License

[MIT](LICENSE). Copyright 2026 Niazur Rahman.
