# Link Start — Aincrad Motion Lab

An interactive recreation of the 10.2-second *Sword Art Online* opening excerpt in [`docs/`](docs/). The blue signal, rolling amber character field, and title reveal are drawn in the browser.

## Run it

Use Node.js 22.12+ (or 20.19+).

```sh
npm ci
npm run dev
```

Canvas 2D is the default. The opening screen shows a still from the sequence; press Play or Space to start from the beginning. Use the timeline or chapter cards to seek. The **3D WebGL** button loads Three.js without resetting the playhead; move the pointer over the animation to see depth parallax. If WebGL is unavailable, the player stays in Canvas 2D.

`npm run build` creates the static site in `dist/`; `npm run preview` serves that build locally.

## Where to make changes

| Change | File |
| --- | --- |
| Scene starts, thumbnail times, opening still, and transition timing | [`src/sequence.js`](src/sequence.js) |
| Shared glyph set, wave profile, and particle properties | [`src/field.js`](src/field.js) |
| Canvas 2D palette, glow, and drawing | [`src/render2d.js`](src/render2d.js) |
| Three.js camera, depth, and shaders | [`src/render3d.js`](src/render3d.js) |
| Playback, keyboard shortcuts, and chapter navigation | [`src/main.js`](src/main.js) |
| Interface layout and title styling | [`index.html`](index.html), [`src/style.css`](src/style.css) |

For a timing change, edit `getFrame()` in `src/sequence.js` first so both views stay in sync. Change the wave profile or particle motion in `src/field.js` to affect both views. Tune the palette in `src/render2d.js` or the lighting shader in `src/render3d.js` to change the look of one view. Both renderers take the same frame state, so you can switch between them at a fixed playhead to compare changes.
