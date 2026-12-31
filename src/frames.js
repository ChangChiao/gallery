/**
 * Frame styles, chosen by "frame" in data/scene.json.
 * profile: moulding cross-section from outside to inside, as [share of the width, height in m]
 */
export const FRAMES = {
  gold: {
    color: '#a87c35',
    shine: '#ffe2a0',
    gloss: 0.85,
    profile: [
      [0, 0.012],
      [0, 0.05],
      [0.12, 0.062],
      [0.3, 0.058],
      [0.42, 0.043],
      [0.72, 0.05],
      [0.86, 0.046],
      [1, 0.03],
    ],
  },
  black: {
    color: '#1a1917',
    shine: '#ffffff',
    gloss: 0.1,
    profile: [
      [0, 0.012],
      [0, 0.062],
      [0.94, 0.062],
      [1, 0.034],
    ],
  },
  oak: {
    color: '#a47d52',
    shine: '#ffe9cc',
    gloss: 0.08,
    profile: [
      [0, 0.012],
      [0, 0.062],
      [0.94, 0.062],
      [1, 0.034],
    ],
  },
  walnut: {
    color: '#4a2f1d',
    shine: '#ffdcb8',
    gloss: 0.16,
    profile: [
      [0, 0.012],
      [0, 0.05],
      [0.1, 0.06],
      [0.55, 0.062],
      [0.9, 0.046],
      [1, 0.032],
    ],
  },
  white: {
    color: '#dedad0',
    shine: '#ffffff',
    gloss: 0.1,
    profile: [
      [0, 0.012],
      [0, 0.05],
      [0.1, 0.06],
      [0.6, 0.056],
      [0.92, 0.042],
      [1, 0.032],
    ],
  },
};
