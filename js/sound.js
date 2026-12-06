/* ==========================================================================
   三國志：群雄霸業 — 內建古風音效＋雙主題背景音樂（古箏竹笛＋沙場戰鼓）
   ========================================================================== */

window.SoundFX = (function () {
  let ctx = null;
  let muted = false;
  let bgmEnabled = true;
  let bgmMode = 'map'; // 'map' | 'battle'
  let bgmTimer = null;
  let bgmStep = 0;
  let bgmRunning = false;

  try {
    muted = localStorage.getItem('tk_muted') === '1';
    bgmEnabled = localStorage.getItem('tk_bgm_off') !== '1';
  } catch (e) {
    muted = false;
    bgmEnabled = true;
  }

  function ensureCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // 撥弦樂器（古箏／琵琶質感）
  function playPluck(freq, duration, volume, delay = 0, bright = false) {
    if (muted) return;
    const c = ensureCtx();
    if (!c || !freq) return;
    const now = c.currentTime + delay;

    const osc1 = c.createOscillator();
    const osc2 = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();

    osc1.type = bright ? 'sawtooth' : 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(bright ? 2400 : 1650, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + duration);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.03);
    osc2.stop(now + duration + 0.03);
  }

  // 竹笛／簫（悠揚長音）
  function playFlute(freq, duration, volume, delay = 0) {
    if (muted) return;
    const c = ensureCtx();
    if (!c || !freq) return;
    const now = c.currentTime + delay;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.18, duration * 0.35));
    gain.gain.setValueAtTime(volume * 0.85, now + duration * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  // 低沉大鼓
  function playSoftDrum(freq, volume, duration = 0.24, delay = 0) {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // ==================== 古風五聲音階背景配樂引擎 ====================
  // D 宮五聲音階（D, E, F#, A, B）與 B 羽古風調式
  const N = {
    B2: 123.47, D3: 146.83, E3: 164.81, Fs3: 185.00, A3: 220.00, B3: 246.94,
    D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440.00, B4: 493.88,
    D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880.00
  };

  // 主題一：《九州風雲》悠揚古箏＋竹笛（32 拍循環，每拍 430ms）
  const MAP_MELODY = [
    N.D5, 0, N.B4, N.A4,  N.Fs4, 0, N.A4, N.B4,
    N.A4, 0, N.Fs4, N.E4, N.D4, 0, 0, N.E4,
    N.Fs4, 0, N.A4, N.B4, N.D5, 0, N.E5, N.D5,
    N.B4, 0, N.A4, N.Fs4, N.A4, 0, 0, 0
  ];
  const MAP_BASS = [
    N.D3, 0, 0, 0,  N.B2, 0, 0, 0,
    N.Fs3, 0, 0, 0, N.D3, 0, N.A3, 0,
    N.B2, 0, 0, 0,  N.D3, 0, 0, 0,
    N.E3, 0, 0, 0,  N.A3, 0, N.E3, 0
  ];
  const MAP_FLUTE = [
    0, 0, 0, 0,  N.Fs5, 0, 0, 0,
    0, 0, 0, 0,  N.D5, 0, 0, 0,
    0, 0, 0, 0,  N.A5, 0, 0, 0,
    N.Fs5, 0, 0, 0, N.E5, 0, 0, 0
  ];

  // 主題二：《鐵馬金戈》激昂戰鼓＋琵琶戰歌（16 拍緊湊循環，每拍 240ms）
  const BATTLE_MELODY = [
    N.B4, N.B4, N.D5, N.B4,  N.A4, N.Fs4, N.A4, 0,
    N.B4, N.D5, N.E5, N.D5,  N.Fs5, N.E5, N.D5, N.B4
  ];
  const BATTLE_DRUM = [
    1, 0, 1, 0,  1, 0, 1, 1,
    1, 0, 1, 0,  1, 1, 1, 0
  ];

  function scheduleBgmTick() {
    if (!bgmRunning || !bgmEnabled || muted) return;
    const c = ensureCtx();
    if (!c || c.state !== 'running') return;

    if (bgmMode === 'battle') {
      const i = bgmStep % BATTLE_MELODY.length;
      const note = BATTLE_MELODY[i];
      if (note) playPluck(note, 0.34, 0.085, 0, true);
      if (BATTLE_DRUM[i]) playSoftDrum(i % 4 === 0 ? 115 : 145, i % 4 === 0 ? 0.17 : 0.1, 0.2);
      if (i % 4 === 0) playPluck(i < 8 ? N.B2 : N.D3, 0.6, 0.075, 0, false);
    } else {
      const i = bgmStep % MAP_MELODY.length;
      const mel = MAP_MELODY[i];
      const bas = MAP_BASS[i];
      const flu = MAP_FLUTE[i];
      if (mel) playPluck(mel, 1.1, 0.068, 0, false);
      if (bas) playPluck(bas, 1.5, 0.055, 0, false);
      if (flu) playFlute(flu, 1.65, 0.036, 0.04);
      if (i % 8 === 0) playSoftDrum(98, 0.06, 0.35);
    }
    bgmStep++;
  }

  function startBgmLoop() {
    if (bgmTimer) clearInterval(bgmTimer);
    bgmTimer = null;
    if (!bgmEnabled || muted) {
      bgmRunning = false;
      return;
    }
    ensureCtx();
    bgmRunning = true;
    const interval = bgmMode === 'battle' ? 245 : 430;
    bgmTimer = setInterval(scheduleBgmTick, interval);
  }

  function stopBgmLoop() {
    bgmRunning = false;
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  // 在手機與電腦第一次點擊畫面時自動解鎖並播放古風配樂
  function bindAutoUnlock() {
    const unlock = () => {
      const c = ensureCtx();
      if (c && c.state === 'suspended') {
        c.resume().then(() => {
          if (bgmEnabled && !muted && !bgmRunning) startBgmLoop();
        }).catch(() => {});
      } else if (bgmEnabled && !muted && !bgmRunning) {
        startBgmLoop();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }
  bindAutoUnlock();

  // ==================== 互動音效 ====================
  function playTone(freq, duration, type, volume, delay = 0, slideTo = null) {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(duration, volume, filterFreq, delay = 0) {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = c.createBufferSource();
    noise.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 800, now);

    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },
    isBgmOn() {
      return bgmEnabled && !muted;
    },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem('tk_muted', muted ? '1' : '0'); } catch (e) {}
      if (muted) stopBgmLoop();
      else {
        this.click();
        if (bgmEnabled) startBgmLoop();
      }
      return muted;
    },
    toggleBgm() {
      bgmEnabled = !bgmEnabled;
      try { localStorage.setItem('tk_bgm_off', bgmEnabled ? '0' : '1'); } catch (e) {}
      if (bgmEnabled && muted) {
        muted = false;
        try { localStorage.setItem('tk_muted', '0'); } catch (e) {}
      }
      if (bgmEnabled) {
        startBgmLoop();
        scheduleBgmTick();
      } else {
        stopBgmLoop();
      }
      return bgmEnabled;
    },
    setBgmMode(mode) {
      const next = mode === 'battle' ? 'battle' : 'map';
      if (bgmMode === next && bgmRunning) return;
      bgmMode = next;
      bgmStep = 0;
      if (bgmEnabled && !muted) startBgmLoop();
    },
    click() {
      playTone(523.25, 0.07, 'triangle', 0.12, 0, 392);
    },
    domestic() {
      playPluck(392, 0.26, 0.12, 0);
      playPluck(523.25, 0.28, 0.13, 0.07);
      playPluck(659.25, 0.36, 0.12, 0.14);
    },
    recruit() {
      [440, 523.25, 659.25, 783.99].forEach((n, i) => playPluck(n, 0.35, 0.12, i * 0.07));
    },
    drum() {
      playSoftDrum(135, 0.28, 0.24, 0);
      playSoftDrum(135, 0.28, 0.24, 0.2);
      playSoftDrum(160, 0.34, 0.34, 0.42);
    },
    clash() {
      playNoise(0.14, 0.22, 2400, 0);
      playTone(880, 0.12, 'sawtooth', 0.12, 0, 320);
      playNoise(0.12, 0.18, 1900, 0.1);
    },
    arrow() {
      playNoise(0.16, 0.16, 3200, 0);
      playNoise(0.16, 0.14, 2800, 0.08);
      playNoise(0.16, 0.12, 2400, 0.16);
    },
    fire() {
      playNoise(0.45, 0.26, 420, 0);
      playTone(180, 0.38, 'sawtooth', 0.14, 0, 75);
    },
    ult() {
      playTone(160, 0.3, 'sawtooth', 0.22, 0, 70);
      playNoise(0.32, 0.25, 1600, 0.06);
      playTone(659.25, 0.28, 'triangle', 0.16, 0.12, 880);
    },
    victory() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((n, i) => playPluck(n, 0.45, 0.14, i * 0.1, true));
    },
    defeat() {
      playTone(220, 0.45, 'sawtooth', 0.14, 0, 140);
      playTone(165, 0.65, 'triangle', 0.18, 0.18, 110);
    },
    turn() {
      playPluck(329.63, 0.24, 0.09, 0);
      playPluck(440, 0.32, 0.11, 0.09);
    },
    event() {
      playPluck(587.33, 0.48, 0.14, 0);
      playPluck(880, 0.65, 0.11, 0.12);
    }
  };
})();
