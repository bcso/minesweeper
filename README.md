# 🐴 Minesweeper

A mobile-first minesweeper in a single `index.html` — no dependencies, no build step.

## Play

- **Tap** a square to open it (first tap is always safe — mines are placed after it)
- **Hold** (½ second) to flag a square — or flip **🚩 Flag** to make every tap place flags
- **Tap** an opened number whose flags already match it to chord (open the rest)
- Open every safe square to win; hit a mine and it's over

## Controls

| How | What |
| --- | --- |
| Quick tap | Open a square (or flag, if Flag mode is on) |
| Hold ~0.5 s | Flag / unflag a square |
| Right-click (desktop) | Flag |
| `R` | New game |

Sizes: **Easy** 9×9·10, **Medium** 12×12·24, **Hard** 14×14·32. The board fills
your screen in any orientation (the grid adapts), and the timer pauses when the
tab is in the background. Your best time per size is saved locally.

Built for one thumb: no double-tap zoom, no accidental scroll, no long-press
callouts, zero delay between presses.

## Run

Open `index.html` in any browser, or:

```sh
python3 -m http.server 8080
```

## Test

```sh
npm test   # Node 20+, no dependencies
```
