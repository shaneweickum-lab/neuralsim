import type { ComponentType } from 'react'

export type Level = 'Beginner' | 'Intermediate' | 'Advanced'

export interface SimMeta {
  id: string
  title: string
  kicker: string
  blurb: string
  level: Level
  tags: string[]
  /** Accent hue (0-360) used for the card and page chrome. */
  hue: number
  /** Guided experiments shown under the simulation: the classroom / video script. */
  tryThis: string[]
  /** Sims are code-split: nothing here loads until its page is opened, and the
   *  component unmounts (stopping all work) when the user leaves. */
  load: () => Promise<{ default: ComponentType }>
}

// To add a simulation: create src/sims/<id>/, export a default component, add an entry here.
export const sims: SimMeta[] = [
  {
    id: 'playground',
    title: 'Backprop Playground',
    kicker: 'Supervised learning',
    blurb: 'Build a small neural network and watch it carve a decision boundary out of 2D data, one gradient step at a time.',
    level: 'Beginner',
    tags: ['backpropagation', 'MLP', 'classification'],
    hue: 165,
    tryThis: [
      'Pick Circle, remove all hidden layers and press play. A single neuron can only draw a straight line, so it fails.',
      'Add one hidden layer with 3 neurons. Watch the boundary bend around the circle.',
      'Switch to Spiral. Add layers and neurons until the test loss stops improving, then try a lower learning rate.',
      'Turn on x² and y² features with no hidden layers. Feature choice can do the work that depth does.',
    ],
    load: () => import('../sims/playground/Playground'),
  },
  {
    id: 'hopfield',
    title: 'Hopfield Memory',
    kicker: 'Associative memory',
    blurb: 'Store patterns in a network of 100 neurons, damage them, and watch the network fall back into the memory.',
    level: 'Intermediate',
    tags: ['Hebbian learning', 'attractors', 'energy'],
    hue: 35,
    tryThis: [
      'Store two or three letters, then scramble one at 20% noise and press Recall. The energy only ever goes down.',
      'Raise the noise to 45%. Recall now falls into a different memory, or into one you never stored.',
      'Keep storing patterns. Capacity is about 0.14 patterns per neuron, so past roughly 13 the memories blur into each other.',
      'Draw a shape with your finger, store it, then check how many memories it displaced.',
    ],
    load: () => import('../sims/hopfield/Hopfield'),
  },
  {
    id: 'som',
    title: 'Self-Organizing Map',
    kicker: 'Unsupervised learning',
    blurb: 'A sheet of neurons stretches itself over your data with no labels and no teacher. Draw data with your finger.',
    level: 'Intermediate',
    tags: ['Kohonen', 'unsupervised', 'topology'],
    hue: 265,
    tryThis: [
      'Start with Square. The grid unfolds from a tangle into an even sheet as the neighborhood radius shrinks.',
      'Switch to Ring. A grid has to tear itself to cover a hole.',
      'Choose Draw and drag across the plane. The map chases wherever you add data.',
      'Set the learning rate very high. The map never settles. Set it very low and it barely moves.',
    ],
    load: () => import('../sims/som/Som'),
  },
  {
    id: 'genesis',
    title: 'Genesis Microcosm',
    kicker: 'Neuroevolution · artificial life',
    blurb: 'Five hundred cells, each steered by its own tiny recurrent brain, compete for food. No reward function. Only evolution.',
    level: 'Advanced',
    tags: ['neuroevolution', 'recurrent', 'emergence'],
    hue: 190,
    tryThis: [
      'Press play at 8× and watch population and diversity. Lineages die out. Few survive.',
      'Tap a cell to open its brain. Watch which sensors drive its movement.',
      'Open Experiment and set mutation to 0. With no variation, nothing new can be selected.',
      'Export a replay, reload the page and verify it. The same seed gives the same history, bit for bit.',
    ],
    load: () => import('../sims/genesis/Genesis'),
  },
]

export const findSim = (id: string) => sims.find((s) => s.id === id)
