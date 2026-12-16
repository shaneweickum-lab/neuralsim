# NeuralSim

Interactive neural-network labs for experimenting and teaching. Phone-first, runs entirely in the browser, one simulation at a time.

| Lab | Teaches | Core |
| --- | --- | --- |
| Backprop Playground | backpropagation, depth, features, overfitting | `src/sims/playground/mlp.ts` |
| Hopfield Memory | Hebbian learning, attractors, energy, capacity | `src/sims/hopfield/hopfield.ts` |
| Self-Organizing Map | unsupervised learning, topology | `src/sims/som/som.ts` |
| Genesis Microcosm | neuroevolution, emergence (500 evolving recurrent brains, web worker) | `src/sims/genesis/core.ts` |

## Develop

    npm ci
    npm run dev        # local server
    npm run check      # typecheck + tests + production build

Needs Node 22.18+ (tests import TypeScript directly).

## Deploy on Vercel

1. Push this repo to GitHub, then Vercel, Add New, Project, import it. Vite is auto-detected; `vercel.json` already sets build command, output directory, SPA rewrite, cache headers and a Content-Security-Policy.
2. Optional: set `SITE_URL` (e.g. `https://yourdomain.com`) so the social-share image URL is absolute. On Vercel the production domain is picked up automatically.
3. If you later add analytics, embeds or external fonts, extend the CSP in `vercel.json`. `frame-ancestors 'self'` also means other sites cannot iframe the labs; relax it if you want embeds.

## Add a simulation

1. Put the pure model in `src/sims/<id>/` with no React or DOM imports, so `node --test` can exercise it. Use `import ... from './x.ts'` and avoid constructor parameter properties and enums (Node's type stripping does not support them).
2. Write a default-exported React component using `src/platform/ui.tsx` (`Panel`, `Slider`, `Transport`, `LineChart`...) and `src/platform/hooks.ts` (`useFrameLoop`, `useCanvas`). Keep the model in a ref and redraw imperatively.
3. Add one entry to `src/platform/registry.ts`, including its "Try this" experiments. It is code-split and unmounted (loops and workers stopped) when the user leaves the page.
4. Add `tests/<id>.test.mjs`.

Rules the existing labs follow: touch targets 44px, inputs 16px (no iOS zoom), `canvas.draw` only on canvases that capture drags (so pages still scroll), seeded randomness so a lesson can be reproduced.

## Genesis notes

Artificial-life model: real bacteria lack neurons, and no external model or trained behavior is involved. Each of 500 founders has 190 random parameters feeding 8 sensors into 8 recurrent tanh units and 6 outputs (drive, turn, uptake, signal, toxin, divide). There is no reward; evolution does not guarantee interesting behavior. Resources are conserved: food + toxin + signal + energy + biomass + heat is constant within floating-point tolerance (tested). Seeded runs are deterministic. **Export replay** saves config, tick count and a 32-bit state hash; load it under Experiment to regenerate from tick zero and verify. Use the same build and browser engine, since floating-point math may differ across engines. The hash is not cryptographic.

The old single-file offline `Genesis.html` build was removed in favor of the multi-lab site.
