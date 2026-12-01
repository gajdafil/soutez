/**
 * DG COMP: Strážci vnitřního trhu
 * Nativní syntezátor funkčních zvukových signálů přes Web Audio API (čl. 11.7)
 * Bez hudebního podkresu, bez hlasového komentáře, s možností ztlumení.
 */
(function (global) {
  'use strict';

  let audioCtx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) {
        try {
          audioCtx = new Ctx();
        } catch (e) {
          audioCtx = null;
        }
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function scheduleTone(ctx, freq, startOffset, duration, peakGain, type) {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /**
   * 1. Upozornění na příchod zprávy / otevření podkladu
   */
  function playMessage() {
    const ctx = ensureContext();
    if (!ctx) return;
    scheduleTone(ctx, 587.33, 0, 0.11, 0.045, 'sine');     // D5
    scheduleTone(ctx, 783.99, 0.09, 0.16, 0.04, 'sine');   // G5
  }

  /**
   * 2. Odemčení nové části kampaně / dokumentů v archivu
   */
  function playUnlock() {
    const ctx = ensureContext();
    if (!ctx) return;
    scheduleTone(ctx, 523.25, 0, 0.12, 0.045, 'triangle');    // C5
    scheduleTone(ctx, 659.25, 0.1, 0.12, 0.045, 'triangle');  // E5
    scheduleTone(ctx, 783.99, 0.2, 0.22, 0.05, 'triangle');   // G5
  }

  /**
   * 3. Potvrzení rozhodnutí / odevzdání odpovědi
   */
  function playConfirm() {
    const ctx = ensureContext();
    if (!ctx) return;
    scheduleTone(ctx, 440.0, 0, 0.09, 0.05, 'sine');       // A4
    scheduleTone(ctx, 554.37, 0.07, 0.14, 0.045, 'sine');  // C#5
  }

  /**
   * 4. Dokončení vyšetřovací fáze / kapitoly
   */
  function playPhaseComplete() {
    const ctx = ensureContext();
    if (!ctx) return;
    scheduleTone(ctx, 440.0, 0, 0.14, 0.05, 'triangle');     // A4
    scheduleTone(ctx, 554.37, 0.12, 0.14, 0.05, 'triangle'); // C#5
    scheduleTone(ctx, 659.25, 0.24, 0.14, 0.05, 'triangle'); // E5
    scheduleTone(ctx, 880.0, 0.36, 0.32, 0.055, 'triangle'); // A5
  }

  function setMuted(value) {
    muted = Boolean(value);
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  global.DGAudio = {
    playMessage,
    playUnlock,
    playConfirm,
    playPhaseComplete,
    setMuted,
    isMuted,
    toggleMute
  };
})(window);
