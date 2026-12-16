# Genesis · Microcosm

Open Genesis.html in modern Chrome to run offline. This is an artificial-life model. Real bacteria lack neurons. No external model, network service, or trained behavior is involved. Evolution does not guarantee adaptation or interesting behavior.

## Development

Tested with Node 26.15 and npm 11 on Windows. Use Node 24 or newer. From the extracted project run:

    npm ci
    npm test
    npm run dev

Open the address Vite prints. Run npm run build to type-check, generate dist and regenerate the portable Genesis.html. The portable file embeds React, CSS and the worker. Development dependencies require an initial download.

## Experiments

The chamber starts running. Reset restores the current seed at tick zero and pauses. Step advances one tick and pauses. Experiment changes the seed, per-parameter mutation probability, initial food multiplier or diffusion coefficient. Apply resets the run. Overlay switches affect display only. Select the nearest cell by clicking the chamber. A lost selection falls back to the first survivor. Color cycles through six hues by founder ID. The ring marks selection.

Hover network nodes for values. Left and right are relative to heading. Node brightness indicates magnitude. Lines show signed weighted contributions between layers. The eight memory units also receive all eight previous activations, omitted from the drawing along with biases. Action requests precede resource limits. Graphs sample every five ticks, retaining 240 samples with independent vertical scales from zero. Diversity counts surviving founders, not genetic distance.

Export replay saves the current configuration, tick count, model version and 32-bit state checksum. Under Experiment choose that JSON file and wait for verification. This regenerates from tick zero in batches. Leave playback controls alone until verification completes. Speed, display and selection do not affect the model. Long runs take proportionally longer to load. Use the same build and browser engine. Floating-point math may vary across engines. The hash covers fields, cells including genomes and memory, configuration, random state, counters and dissipated resources. It excludes chart history and presentation. It is not cryptographic.

## Model and limits

The worker advances a fixed step at a target 20 ticks/s at 1×, up to 160 at 8×. Slow devices fall behind without skipping physics. A seeded 32-bit linear congruential generator drives initialization and mutation. Fields diffuse synchronously on a periodic 100 by 70 grid. Cells then act in stable birth order, so earlier cells can consume resources first. Newborns join next tick. Cells can overlap. No collisions, external feeding, spatial acceleration or persistent ancestry database.

Each of 500 founders has 190 independent random parameters. Eight sensors feed eight recurrent tanh units and six outputs. Signed drive and turn, uptake, signal, toxin and a division request are neural. No steering policy or reward function exists. Division requires a request above 0.55, biomass at least 4, energy at least 5 and room below 2,500 cells. The parent retains its identity. The offspring receives half the stores, zero memory, founder and parent IDs, and copied parameters with independent uniform perturbations of up to 0.25. Generation measures offspring depth.

All stores use one abstract resource unit. Uptake transfers 70% to energy and 30% to biomass, capped at 10 and 6. Basal and toxin costs dissipate energy. Remaining energy scales movement and secretion together. Field decay and movement enter the heat ledger. Death returns remaining stores to food. Food + toxin + signal + energy + biomass + heat stays constant within floating-point tolerance. These are fictional constraints, not biological rates. A closed system can go extinct.

## Verification

Node tests cover repeated seeds and distinct seeds, inheritance and mutation, the resource ledger across births and deaths, periodic diffusion, action and store bounds. A local 400-step default run took about one second in Node including ledger checks, excluding display. Runtime depends on population and device. The worker sends field copies and cell positions to Canvas 2D every 50 ms during playback. Cinematic recording and evolving network topology are outside this version.
