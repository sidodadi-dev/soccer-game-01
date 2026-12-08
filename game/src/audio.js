// NUSANTARA STRIKERS — all sound is synthesized with WebAudio: no audio files,
// no network. A whistle, a kick thump, a crowd cheer built from filtered noise,
// and a short click for the menus. Audio starts only after a user gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdSrc = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A low looped noise bed is the crowd murmur; the cheer raises its gain.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 700;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdSrc.connect(filter).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noiseBurst(dur, vol, freq) {
    if (muted || !ensure()) return;
    try {
      const t = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq || 1200;
      filter.Q.value = 0.5;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start(t);
    } catch { /* sound is decoration */ }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    isMuted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (crowdGain) crowdGain.gain.value = 0;
      return muted;
    },
    click() { tone(660, 0.06, 'square', 0.06); },
    kick(power) {
      tone(140, 0.12, 'sine', 0.25 + 0.35 * power, 55);
      noiseBurst(0.06, 0.12 + 0.2 * power, 900);
    },
    whistle(times) {
      const n = times || 1;
      for (let i = 0; i < n; i++) {
        setTimeout(() => tone(2350, 0.28, 'square', 0.09, 2100), i * 340);
      }
    },
    cheer(big) {
      if (!ensure()) return;
      try {
        const t = ctx.currentTime;
        if (crowdGain) {
          crowdGain.gain.cancelScheduledValues(t);
          crowdGain.gain.setValueAtTime(big ? 0.5 : 0.28, t);
          crowdGain.gain.exponentialRampToValueAtTime(0.03, t + (big ? 3.2 : 1.6));
        }
        noiseBurst(big ? 1.4 : 0.7, big ? 0.4 : 0.22, 1000);
        tone(523, 0.5, 'triangle', 0.05, 784);
      } catch { /* decoration only */ }
    },
    tackle() { noiseBurst(0.1, 0.15, 500); },
  };
}
