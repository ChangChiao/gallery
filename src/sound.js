// Footsteps, synthesised from filtered noise with a little room reverb.
const STRIDE = 0.74; // metres per step

export function createSound() {
  let context = null;
  let reverb;
  let noise;
  let enabled = true;
  let walked = 0;

  /** Browsers only allow audio after a user gesture, so call this from a click. */
  function start() {
    if (context) return;
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      const rate = context.sampleRate;
      const length = Math.floor(rate * 2.4);
      const impulse = context.createBuffer(2, length, rate);
      for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.4);
        }
      }
      reverb = context.createConvolver();
      reverb.buffer = impulse;
      const wet = context.createGain();
      wet.gain.value = 0.5;
      reverb.connect(wet).connect(context.destination);

      noise = context.createBuffer(1, rate, rate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < rate; i++) data[i] = Math.random() * 2 - 1;
      context.resume();
    } catch (error) {
      console.warn(error); // the gallery works without sound
      context = null;
    }
  }

  function tap(time, frequency, q, volume, length) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency * (0.9 + Math.random() * 0.2);
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(1e-4, time + length);
    source.connect(filter).connect(gain);
    gain.connect(context.destination);
    gain.connect(reverb);
    source.start(time, Math.random() * 0.7, length + 0.05);
  }

  /** Adds walked distance and plays a footstep whenever a stride is completed. */
  function walk(distance) {
    const before = Math.floor(walked / STRIDE);
    walked += distance;
    if (!context || !enabled || before === Math.floor(walked / STRIDE)) return;
    const now = context.currentTime + 0.005;
    tap(now, 170, 1.4, 0.2, 0.09);
    tap(now, 1100, 0.8, 0.022, 0.03);
    tap(now + 0.085, 420, 1.2, 0.05, 0.05);
  }

  function toggle() {
    enabled = !enabled;
    start();
    return enabled;
  }

  return {
    start,
    walk,
    toggle,
    /** Head movement in metres that goes with the current step. */
    get bob() {
      return Math.sin((walked / STRIDE) * Math.PI * 2) * 0.007;
    },
  };
}
