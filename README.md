# Evergreen — Endless Grow

A touch-first, real-time tree-growing game. The tree has no height cap: its canopy keeps adding new growth while the camera gradually eases outward to fit the ever-larger world.

## Play

Open `index.html` in a modern browser, or serve this folder with any static server:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

- **Tap the sky** to send a burst of sunlight.
- **Press and hold `HOLD TO GROW`** for a 3× nourish boost.
- **Gather sap**, call randomized seeds, and plant a new specimen when you want a fresh canopy.
- **Use Details** to see the current tree's endless-growth stats.

Progress is saved locally in the browser. The visual game uses only vanilla HTML, CSS, and Canvas—there are no external game assets or runtime dependencies.
