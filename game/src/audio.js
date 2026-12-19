// audio.js — Postie's voice, all synthesized: a puttering engine whose pitch
// follows the throttle, wind rush with airspeed, ring chimes, touchdown thuds
// and a little two-note mail horn. No audio files, starts on first input.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    // Engine: sawtooth fundamental + square sub, through a lowpass putter.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 27.5;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter); sub.connect(filter);
    filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); sub.start();
    engineOsc._sub = sub; engineOsc._filter = filter;

    // Wind: looping filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band); band.connect(windGain); windGain.connect(ctx.destination);
    noise.start();
  }

  function blip(freq, dur, type = 'sine', vol = 0.16, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    unlock: ensureStarted,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    update(throttle, speed, engineOn) {
      if (!ctx) return;
      const rpm = engineOn ? 52 + throttle * 88 : 0;
      engineOsc.frequency.setTargetAtTime(Math.max(20, rpm), ctx.currentTime, 0.08);
      engineOsc._sub.frequency.setTargetAtTime(Math.max(10, rpm / 2), ctx.currentTime, 0.08);
      engineOsc._filter.frequency.setTargetAtTime(320 + throttle * 700, ctx.currentTime, 0.1);
      engineGain.gain.setTargetAtTime(muted || !engineOn ? 0 : 0.028 + throttle * 0.05, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.09, speed * 0.0011), ctx.currentTime, 0.15);
    },
    ringChime(centred) { blip(centred ? 1320 : 990, 0.35, 'sine', 0.18); blip(centred ? 1980 : 1480, 0.4, 'sine', 0.1, 0.07); },
    objectiveDone() { blip(784, 0.22, 'triangle', 0.16); blip(1175, 0.34, 'triangle', 0.16, 0.12); },
    thud(hard) { blip(hard ? 58 : 82, 0.3, 'sine', hard ? 0.4 : 0.22); },
    stallHorn() { blip(440, 0.16, 'square', 0.05); },
    mailHorn() { blip(659, 0.18, 'triangle', 0.18); blip(880, 0.3, 'triangle', 0.18, 0.16); },
  };
}
