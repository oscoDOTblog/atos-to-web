# atos.to

A studio homepage built around Link Start, an interactive recreation of the 10.2-second *Sword Art Online* opening excerpt in [`docs/`](docs/). See the [studio website reference and follow-up ideas](docs/site-reference.md).

## Run it

Use Node.js 22.12+ (or 20.19+).

```sh
npm ci
npm run dev
```

On the first visit the Canvas 2D intro plays automatically. **Skip intro** goes directly to the homepage, and **Replay intro** runs it again. Finishing or skipping sets the `aincrad_intro_seen` cookie for a year; remove it to repeat the first-visit flow. Visitors with reduced motion see a still by default.

The pop-up **Menu** contains the light/dark and 2D/3D switches. The site remembers appearance in this browser. Three.js loads on demand without resetting playback; if WebGL is unavailable, the player stays in Canvas 2D. Open **Sequence controls** in the hero to access the timeline, chapters, loop, and fullscreen.

`npm run build` creates the static site in `dist/`; `npm run preview` serves that build locally.

## Deployment

See [Deploy atos.to to AWS](docs/aws-deployment.md) for the S3 and CloudFront stack, the GitHub Actions configuration, and the public-domain cutover.

## Where to make changes

| Change | File |
| --- | --- |
| Scene starts, thumbnail times, hero loop, and transition timing | [`src/sequence.js`](src/sequence.js) |
| Shared glyph set, wave profile, and particle properties | [`src/field.js`](src/field.js) |
| Canvas 2D palette, glow, and drawing | [`src/render2d.js`](src/render2d.js) |
| Three.js camera, depth, and shaders | [`src/render3d.js`](src/render3d.js) |
| First-visit cookie, pop-up menu, playback, and chapter navigation | [`src/main.js`](src/main.js) |
| Studio copy and game placeholders | [`index.html`](index.html) |
| Demo links and covers | [`demos.html`](demos.html), [`public/demos`](public/demos) |
| Responsive layout, light and dark colors, and title styling | [`src/style.css`](src/style.css) |

For a timing change, edit `getFrame()` in `src/sequence.js` first so both views stay in sync. Change the wave profile or particle motion in `src/field.js` to affect both views. Tune the palette in `src/render2d.js` or the lighting shader in `src/render3d.js` to change the look of one view. Both renderers take the same frame state, so you can switch between them at a fixed playhead to compare changes.
