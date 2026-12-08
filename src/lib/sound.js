/**
 * Sound engine (all generated in-browser; no audio assets, no autoplay):
 * - speechSynthesis announcements (English, then Tamil text/voice if the
 *   browser ships a ta-IN voice)
 * - a low train hum whose pitch/level follows simulator speed
 * - short WebAudio beeps/chimes for doors and fare gates
 * The AudioContext is created lazily from the user's sound toggle click.
 */
const sound = {
  ctx: null,
  master: null,
  humOsc: null,
  humOsc2: null,
  humGain: null,
  noiseGain: null,
  enabled: false,
  volume: 0.8,
  tamil: true,

  ensure() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    this.master.connect(ctx.destination);

    // Train hum: two detuned oscillators through a lowpass.
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    this.humOsc = ctx.createOscillator();
    this.humOsc.type = 'sine';
    this.humOsc.frequency.value = 58;
    this.humOsc2 = ctx.createOscillator();
    this.humOsc2.type = 'triangle';
    this.humOsc2.frequency.value = 117;
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    this.humOsc.connect(lp);
    this.humOsc2.connect(g2).connect(lp);
    lp.connect(this.humGain).connect(this.master);
    this.humOsc.start();
    this.humOsc2.start();

    // Filtered noise for rolling/air sound, level follows speed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700;
    bp.Q.value = 0.6;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    noise.connect(bp).connect(this.noiseGain).connect(this.master);
    noise.start();
    return true;
  },

  setEnabled(on, volume = this.volume, tamil = this.tamil) {
    this.enabled = Boolean(on);
    this.volume = volume;
    this.tamil = tamil;
    if (on && this.ensure()) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.05);
    }
    if (!on && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  },

  /** level 0..1 — called (throttled) from the simulator loop. */
  setTrainLevel(level) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const l = Math.max(0, Math.min(1, level));
    this.humGain.gain.setTargetAtTime(l * 0.16, t, 0.12);
    this.noiseGain.gain.setTargetAtTime(l * 0.05, t, 0.15);
    this.humOsc.frequency.setTargetAtTime(52 + l * 46, t, 0.2);
    this.humOsc2.frequency.setTargetAtTime(105 + l * 93, t, 0.2);
  },

  beep(freq = 880, dur = 0.14, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  },

  doorChime() {
    this.beep(880, 0.16, 0);
    this.beep(659, 0.22, 0.18);
  },

  gateBeep() {
    this.beep(1320, 0.1, 0);
  },

  announce(enText, taText) {
    if (!this.enabled || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    if (enText) {
      const u = new SpeechSynthesisUtterance(enText);
      u.lang = 'en-IN';
      u.rate = 1.02;
      synth.speak(u);
    }
    if (this.tamil && taText) {
      const u = new SpeechSynthesisUtterance(taText);
      u.lang = 'ta-IN';
      u.rate = 0.98;
      synth.speak(u);
    }
  },
};

export default sound;
