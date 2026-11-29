// Synthesised sound effects: no audio files, everything is built with the
// Web Audio API when the player first presses a key or clicks. Silent until
// then, and never an error in a headless screenshot run.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ac.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(ac.destination);
    source.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    play(name) {
      if (muted) return;
      switch (name) {
        case 'jab': noise(0.06, 0.5, 3000); tone(220, 0.06, 'square', 0.12, 140); break;
        case 'kick': noise(0.1, 0.7, 1800); tone(140, 0.12, 'sine', 0.5, 60); break;
        case 'block': tone(880, 0.05, 'square', 0.12); tone(1320, 0.04, 'square', 0.08); break;
        case 'special': tone(300, 0.25, 'sawtooth', 0.15, 900); noise(0.2, 0.25, 4000); break;
        case 'hit': noise(0.12, 0.8, 1200); tone(90, 0.15, 'sine', 0.6, 45); break;
        case 'ko': noise(0.5, 0.9, 900); tone(70, 0.5, 'sine', 0.8, 30); tone(140, 0.3, 'sawtooth', 0.2, 50); break;
        case 'bell': tone(1240, 0.5, 'sine', 0.3); tone(1860, 0.4, 'sine', 0.15); break;
        case 'jump': tone(280, 0.12, 'sine', 0.1, 520); break;
        default: break;
      }
    },
  };
}
