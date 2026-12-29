// LP 소리: 빗소리 같은 배경음은 직접 만들고, 내 음악 파일은 그대로 재생한다.
const Sound = (() => {
  let ctx, master, live = [], crack, token = 0;
  const el = new Audio(); el.loop = true;
  const silent = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  function noise(kind, sec = 6) {
    const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let l = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.2; }
        else if (kind === 'pops') d[i] = Math.random() < 0.00022 ? w * 0.9 : (d[i - 1] || 0) * 0.86;
        else if (kind === 'dust') d[i] = (Math.random() < 0.00009 ? w * 0.7 : (d[i - 1] || 0) * 0.6) + w * 0.006;
        else d[i] = w * 0.5;
      }
      const f = ctx.sampleRate * 0.05; for (let i = 0; i < f; i++) { const m = i / f; d[i] = d[i] * m + d[n - f + i | 0] * (1 - m); }
    }
    return b;
  }
  function layer(kind, type, freq, gain, lfo) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise(kind); s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = gain;
    s.connect(f).connect(g).connect(master); s.start();
    const parts = [s];
    if (lfo) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = lfo; a.gain.value = gain * 0.75; o.connect(a).connect(g.gain); o.start(); parts.push(o); }
    return { stop() { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); parts.forEach(p => p.stop(ctx.currentTime + 0.8)); } };
  }
  const recipes = {
    rain: () => [layer('white', 'highpass', 1400, .16), layer('brown', 'lowpass', 500, .3), layer('pops', 'bandpass', 2600, .5)],
    wave: () => [layer('white', 'lowpass', 750, .3, .09), layer('brown', 'lowpass', 260, .5, .06)],
    fire: () => [layer('pops', 'highpass', 900, .9), layer('brown', 'lowpass', 330, .45, .3)],
    brown: () => [layer('brown', 'lowpass', 700, .7)]
  };
  // 아이패드는 손가락으로 누른 순간에만 소리를 허락하므로 먼저 깨워 둔다.
  // Apple Music과 함께 들을 때는 섞이게(ambient), 방에서 직접 틀 때는 무음 모드에서도 들리게(playback) 한다.
  function wake(kind) {
    // 방 안 플레이어(embed)는 애플 쪽 화면이 직접 소리를 내므로 기기에 맡긴다(auto).
    try { if (navigator.audioSession) navigator.audioSession.type = { apple: 'ambient', embed: 'auto' }[kind] || 'playback'; } catch { }
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (!master) { master = ctx.createGain(); master.connect(ctx.destination); }
    master.gain.value = S.volume; ctx.resume?.().catch(() => {});
    if (kind === 'apple' || kind === 'embed') return;          // 여기서 소리를 재생하면 Apple Music이 멈출 수 있다
    el.src = silent; el.play().catch(() => {});
  }
  function stop() { token++; live.forEach(l => l.stop()); live = []; crack?.stop(); crack = null; el.pause(); if (el.src.startsWith('blob:')) URL.revokeObjectURL(el.src); el.removeAttribute('src'); }
  // 다른 앱에 다녀오면 소리가 멈춰 있을 수 있다. 다음에 화면을 누를 때 되살린다.
  function revive() { if (ctx && ctx.state !== 'running' && (live.length || crack)) ctx.resume().catch(() => {}); if (el.src.startsWith('blob:') && el.paused) el.play().catch(() => {}); }
  document.addEventListener('pointerdown', revive, true); document.addEventListener('visibilitychange', () => document.hidden || revive());
  return {
    wake, stop,
    needle() { crack?.stop(); crack = S.crackle ? layer('dust', 'highpass', 500, .55) : null; },
    async start(lp) {
      const my = ++token;
      if (lp.kind === 'synth') live = recipes[lp.synth]();
      else if (lp.kind === 'file') {
        const f = await Files.get(lp.file).catch(() => null); if (my !== token) return;
        if (!f) return toast('음악 파일을 찾지 못했어요. 설정에서 다시 넣어 주세요.');
        el.src = URL.createObjectURL(f.blob); el.volume = S.volume;
        el.play().catch(() => toast('재생이 막혔어요. LP를 한 번 더 눌러 주세요.'));
      }
    },
    volume(v) { if (master) master.gain.value = v; el.volume = v; }
  };
})();
