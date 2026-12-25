// 창밖 풍경: 그 도시의 지금 시각과 해의 높이를 실제로 계산해 하늘과 불빛을 그린다.
const CITIES = {
  seoul: { name: '서울', tz: 'Asia/Seoul', lat: 37.55, lon: 126.99, water: true, by: 'JIWON KANG, zero take, Ping Onganankun', seed: 3 },
  busan: { name: '부산', tz: 'Asia/Seoul', lat: 35.15, lon: 129.12, water: true, by: 'Minku Kang, Junseo Jang, Nichika Sakurai', seed: 8 },
  tokyo: { name: '도쿄', tz: 'Asia/Tokyo', lat: 35.66, lon: 139.75, by: 'Jaison Lin, Clement Souchet, Marek Okon', seed: 5 },
  paris: { name: '파리', tz: 'Europe/Paris', lat: 48.86, lon: 2.29, low: true, water: true, by: 'Anthony DELANOIX, Chris Karidis, Kiarash Mansouri', seed: 12 },
  london: { name: '런던', tz: 'Europe/London', lat: 51.5, lon: -0.12, low: true, water: true, by: 'Marcin Nowak, David Monaghan, Riccardo Ginevri', seed: 21 },
  newyork: { name: '뉴욕', tz: 'America/New_York', lat: 40.75, lon: -73.98, water: true, tall: true, by: 'Massimiliano Morosinotto, Mike Chavarri, Martin', seed: 31 },
  sydney: { name: '시드니', tz: 'Australia/Sydney', lat: -33.86, lon: 151.21, water: true, by: 'Caleb, Nico Smit, Photoholgic', seed: 44 }
};
const WEATHER = { clear: '맑음', cloud: '흐림', rain: '비', snow: '눈', fog: '안개' };
const City = (() => {
  const W = 2048, H = 1152, G = 830;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = canvas.getContext('2d');
  let live = null, liveAt = 0, liveKey = '', photos = {};

  const cur = () => S.window.city === 'custom' ? { ...S.window.custom, name: S.window.custom.name || '내 도시', water: true, seed: 17 } : CITIES[S.window.city] || CITIES.seoul;
  function sun(date, lat, lon) {
    const r = Math.PI / 180, d = date / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * r, q = 280.459 + .98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, e = 23.439 * r;
    const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / r;
    let ha = ((280.46062 + 360.98564737 * d + lon - ra) % 360 + 540) % 360 - 180;
    return { alt: Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(ha * r)) / r, ha };
  }
  const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  // 해 높이별 색: 위 하늘, 지평선, 먼 건물, 중간 건물, 가까운 건물, 물
  const KEYS = [
    [-14, '#0b1a3a', '#27406e', '#22365e', '#182a4c', '#0f1d38', '#14284d'],
    [-5, '#263a72', '#d98a7a', '#59598a', '#3c4270', '#262c52', '#5b5a86'],
    [1, '#5478b4', '#ffb577', '#a08a9c', '#6f6785', '#46466a', '#c08f86'],
    [9, '#6fa8dc', '#ffe3b5', '#a9b6c8', '#8593ad', '#5b6b88', '#8fb4cb'],
    [25, '#4f9be0', '#d5ecf8', '#afc7da', '#8ba8c2', '#63819f', '#7fb3d2']];
  function palette(alt) {
    let i = KEYS.findIndex(k => alt < k[0]); if (i < 0) return KEYS.at(-1).slice(1); if (!i) return KEYS[0].slice(1);
    const a = KEYS[i - 1], b = KEYS[i], t = (alt - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, j) => mix(v, b[j + 1], t));
  }
  const rng = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
  const poly = (f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const rect = (f, x, y, w, h) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  const line = (s, w, ...p) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const disc = (f, x, y, r) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

  function row(r, col, min, max, wMin, wMax, night, lit) {
    for (let x = -20; x < W;) {
      const w = wMin + r() * (wMax - wMin), h = min + r() * r() * (max - min), y = G - h;
      rect(col, x, y, w, h); rect('rgba(0,0,0,.09)', x + w * .62, y, w * .38, h);
      if (r() < .3) rect(col, x + w * .3, y - 14, w * .3, 14);
      const win = night > .15;
      for (let yy = y + 14; yy < G - 14; yy += 17) for (let xx = x + 8; xx < x + w - 9; xx += 14) {
        const on = r() < lit;
        if (win ? on : r() < .5) { c.globalAlpha = win ? night * .9 : .13; rect(win ? (r() < .8 ? '#ffd58c' : '#fff0cc') : '#ffffff', xx, yy, 6, 8); }
      }
      c.globalAlpha = 1; x += w + (r() < .2 ? 12 : 2);
    }
  }
  const glow = (col, x, y, r, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };

  const marks = {
    seoul(p, n) {
      c.fillStyle = mix(p[3], '#2f5d45', .35); c.beginPath(); c.moveTo(420, G); c.bezierCurveTo(620, G - 60, 700, G - 215, 830, G - 220); c.bezierCurveTo(960, G - 215, 1040, G - 60, 1260, G); c.fill();
      const t = mix(p[3], '#ffffff', .45), x = 830, b = G - 215;                       // 남산서울타워
      poly(t, x - 13, b, x - 8, b - 150, x + 8, b - 150, x + 13, b); rect(t, x - 34, b - 8, 68, 14);
      poly(mix(t, '#5a6a80', .35), x - 32, b - 160, x - 25, b - 192, x + 25, b - 192, x + 32, b - 160, x + 20, b - 146, x - 20, b - 146);
      rect(n > .2 ? '#6fd0ff' : '#ffffff', x - 29, b - 176, 58, 7); rect(t, x - 7, b - 222, 14, 32); line('#d9604a', 5, x, b - 222, x, b - 300); if (n > .2) glow('#6fd0ff', x, b - 170, 110, .5 * n);
      const l = mix(p[3], '#dcebf5', .4), y = 1390;                                     // 롯데월드타워
      c.fillStyle = l; c.beginPath(); c.moveTo(y - 48, G); c.quadraticCurveTo(y - 46, G - 330, y - 13, G - 520); c.lineTo(y - 4, G - 490); c.lineTo(y + 4, G - 490); c.lineTo(y + 13, G - 520); c.quadraticCurveTo(y + 46, G - 330, y + 48, G); c.fill();
      line(mix(l, '#24405e', .3), 3, y, G, y, G - 490); if (n > .2) { for (let i = 0; i < 24; i++) rect('#ffe2a6', y - 30 + (i % 4) * 16, G - 40 - i * 17, 8, 5); glow('#ffffff', y, G - 505, 60, .7 * n); }
    },
    busan(p, n) {
      const t = mix(p[3], '#ffffff', .4), y = G + 26, lit = n > .2;                        // 광안대교
      [560, 1240].forEach(x => { rect(t, x - 11, y - 260, 9, 290); rect(t, x + 11, y - 260, 9, 290); rect(t, x - 11, y - 255, 30, 9); rect(t, x - 11, y - 150, 30, 7); });
      const cable = (a, b, ya, yb, dip) => { c.beginPath(); c.moveTo(a, ya); c.quadraticCurveTo((a + b) / 2, dip, b, yb); c.stroke(); };
      c.strokeStyle = lit ? '#9fe0ff' : t; c.lineWidth = 5; cable(565, 1245, y - 258, y - 258, y + 170); cable(110, 565, y - 40, y - 258, y - 40); cable(1245, 1700, y - 258, y - 40, y - 40);
      for (let x = 590; x < 1240; x += 32) { const q = (x - 565) / 680, h = y - 258 + 2 * q * (1 - q) * 428; line(lit ? '#7fb8e8' : t, 2, x, h, x, y - 38); }
      rect(mix(p[4], '#ffffff', .15), 0, y - 42, W, 15); rect(t, 0, y - 24, W, 5); if (lit) for (let x = 0; x < W; x += 40) disc(['#ffd27a', '#ff8fa8', '#8fd6ff'][x / 40 % 3], x, y - 34, 4);
    },
    tokyo(p, n) {
      const x = 900, r = n > .2 ? '#ff7a3a' : '#e0523a', h = 500, y = G; if (n > .2) glow('#ff9a4a', x, y - 220, 300, .45 * n);
      [-1, 1].forEach(s => { c.fillStyle = r; c.beginPath(); c.moveTo(x + s * 105, y); c.quadraticCurveTo(x + s * 34, y - 190, x + s * 10, y - 400); c.lineTo(x, y - 400); c.quadraticCurveTo(x + s * 14, y - 190, x + s * 74, y); c.fill(); });
      for (let i = 0; i < 11; i++) { const q = i / 11, w = 88 * (1 - q) ** 1.9 + 9, w2 = 88 * (1 - q - .09) ** 1.9 + 9, a = y - 60 - q * 340, b = a - 31; line(i % 4 > 2 ? '#fff4e6' : r, 5, x - w, a, x + w2, b); line(r, 5, x + w, a, x - w2, b); }
      rect('#fff4e6', x - 44, y - 178, 88, 25); rect(r, x - 48, y - 154, 96, 7); rect('#fff4e6', x - 19, y - 330, 38, 18); rect(r, x - 4, y - h, 8, 110); rect('#fff4e6', x - 4, y - h + 25, 8, 24);
      const k = mix(p[2], '#ffffff', .35); poly(k, 1492, y, 1508, y - 440, 1516, y - 440, 1532, y); rect(k, 1494, y - 330, 36, 18); rect(k, 1498, y - 390, 28, 14); line(k, 4, 1512, y - 430, 1512, y - 520);  // 스카이트리
    },
    paris(p, n) {
      const x = 960, y = G, f = n > .2 ? '#e9ad55' : mix('#7a6250', p[3], .25); if (n > .2) glow('#ffc870', x, y - 250, 360, .5 * n);
      [-1, 1].forEach(s => { c.fillStyle = f; c.beginPath(); c.moveTo(x + s * 150, y); c.bezierCurveTo(x + s * 76, y - 120, x + s * 40, y - 250, x + s * 9, y - 520); c.lineTo(x, y - 520); c.lineTo(x, y - 350); c.bezierCurveTo(x + s * 22, y - 240, x + s * 50, y - 130, x + s * 92, y); c.fill(); });
      c.strokeStyle = f; c.lineWidth = 11; c.beginPath(); c.arc(x, y - 4, 88, Math.PI, 0); c.stroke();
      rect(f, x - 94, y - 122, 188, 17); rect(f, x - 52, y - 243, 104, 14); rect(f, x - 15, y - 522, 30, 13); rect(f, x - 3, y - 590, 6, 70);
      for (let i = 0; i < 9; i++) { const a = y - 250 - i * 27, w = 34 - i * 2.8; line(f, 4, x - w, a, x + w - 3, a - 27); line(f, 4, x + w, a, x - w + 3, a - 27); }
      if (n > .4) { const r = rng(9); for (let i = 0; i < 60; i++) { const q = r(), w = 130 * (1 - q) ** 2.2 + 6; disc('#fff6d8', x + (r() * 2 - 1) * w, y - q * 510, 2.4); } }
    },
    london(p, n) {
      const s = mix('#b08d5c', p[3], n > .2 ? .25 : .2), x = 800, y = G, d = mix(s, '#2a2230', .35);         // 의사당과 빅벤
      for (let i = 0; i < 9; i++) { rect(s, x + 50 + i * 42, y - 112, 38, 112); poly(d, x + 50 + i * 42, y - 112, x + 69 + i * 42, y - 142, x + 88 + i * 42, y - 112); if (n > .2) rect('#ffd58c', x + 62 + i * 42, y - 88, 13, 40); }
      rect(s, x - 33, y - 330, 66, 330); for (let i = -1; i < 2; i++) rect(d, x + i * 17 - 2, y - 240, 4, 240); rect(d, x - 38, y - 332, 76, 8); rect(s, x - 36, y - 322, 72, 78); disc(d, x, y - 284, 31); disc(n > .2 ? '#fff3c4' : '#f8f4e6', x, y - 284, 26);
      line('#222', 4, x, y - 284, x, y - 303); line('#222', 4, x, y - 284, x + 12, y - 278); poly(d, x - 36, y - 332, x - 20, y - 378, x + 20, y - 378, x + 36, y - 332); rect(s, x - 17, y - 398, 34, 22); poly(d, x - 20, y - 398, x, y - 470, x + 20, y - 398);
      if (n > .2) glow('#ffe2a0', x, y - 284, 110, .6 * n);
      const e = n > .2 ? '#f0608a' : mix(p[3], '#ffffff', .6), ex = 1420, ey = y - 210; c.strokeStyle = e; c.lineWidth = 8; c.beginPath(); c.arc(ex, ey, 190, 0, 7); c.stroke(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; line(e + '99', 1.5, ex, ey, ex + 186 * Math.cos(a), ey + 186 * Math.sin(a)); disc(e, ex + 203 * Math.cos(a), ey + 203 * Math.sin(a), 9); }
      line(e, 11, ex, ey, ex - 82, y); line(e, 11, ex, ey, ex + 82, y);
    },
    newyork(p, n) {
      const t = mix(p[3], '#e8dccb', .3), d = mix(t, '#26304a', .3), y = G, x = 860;                     // 엠파이어스테이트
      const st = [[70, 0, 200], [54, 200, 330], [40, 330, 420], [27, 420, 455], [13, 455, 492]]; st.forEach(([w, a, b]) => { rect(t, x - w, y - b, w * 2, b - a); rect(d, x + w * .25, y - b, w * .75, b - a); }); poly(t, x - 9, y - 492, x, y - 610, x + 9, y - 492);
      if (n > .2) { const r = rng(4); st.slice(0, 3).forEach(([w, a, b]) => { for (let yy = a + 14; yy < b - 8; yy += 17) for (let xx = -w + 8; xx < w - 8; xx += 13) if (r() < .55) rect('#ffdca0', x + xx, y - yy, 6, 8); }); rect('#ffffff', x - 27, y - 455, 54, 32); glow('#fff0d0', x, y - 450, 130, .7 * n); }
      const w = mix(p[3], '#d6e8f4', .45), o = 1430; poly(w, o - 46, y, o - 46, y - 80, o - 27, y - 500, o + 27, y - 500, o + 46, y - 80, o + 46, y); poly(mix(w, '#ffffff', .4), o, y - 500, o + 46, y - 80, o - 46, y - 80); line(w, 5, o, y - 500, o, y - 620);
      const k = 1160, q = mix(p[3], '#c9d2da', .3); rect(q, k - 37, y - 300, 74, 300); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#aebac6' : mix(q, '#ffffff', .3); c.beginPath(); c.ellipse(k, y - 300 - i * 18, 35 - i * 8, 46 - i * 5, 0, Math.PI, 0); c.fill(); } line('#cfd8e0', 5, k, y - 390, k, y - 470);
    },
    sydney(p, n) {
      const y = G + 18, b = mix(p[4], '#51586a', .4), x1 = 990, x2 = 1720;                               // 하버브리지
      const arc = (h, w) => { c.strokeStyle = b; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y - 40); c.quadraticCurveTo((x1 + x2) / 2, y - h, x2, y - 40); c.stroke(); }; arc(520, 12); arc(410, 9);
      for (let i = 1; i < 22; i++) { const t = i / 22, x = x1 + (x2 - x1) * t, u = h => y - 40 - 2 * t * (1 - t) * (h - 40); line(b, 4, x, u(520), x, u(410)); line(b, 3, x, u(410), x, y - 62); }
      rect(b, x1 - 260, y - 66, x2 - x1 + 700, 14); [x1, x2].forEach(x => rect(mix(p[3], '#d8c4a4', .5), x - 24, y - 140, 48, 150));
      const w = n > .2 ? '#e7ecff' : '#fbf8f0', sh = (x, s, k) => { c.fillStyle = w; c.beginPath(); c.moveTo(x, y - 14); c.quadraticCurveTo(x + k * 12 * s, y - 130 * s, x + k * 108 * s, y - 175 * s); c.quadraticCurveTo(x + k * 104 * s, y - 66 * s, x + k * 134 * s, y - 14); c.fill(); c.fillStyle = 'rgba(50,60,100,.2)'; c.beginPath(); c.moveTo(x + k * 108 * s, y - 175 * s); c.quadraticCurveTo(x + k * 104 * s, y - 66 * s, x + k * 134 * s, y - 14); c.lineTo(x + k * 88 * s, y - 14); c.quadraticCurveTo(x + k * 78 * s, y - 100 * s, x + k * 108 * s, y - 175 * s); c.fill(); };
      rect(mix('#c9a98a', p[4], .3), 420, y - 16, 480, 26); sh(850, .62, -1); sh(765, .92, -1); sh(660, 1.15, -1); sh(560, .7, -1); if (n > .2) glow('#dfe6ff', 640, y - 80, 260, .3 * n);
    }
  };
  function cloud(x, y, s, col, a) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); [[0, 0, 60], [55, -22, 72], [120, -6, 62], [175, 8, 44], [-48, 12, 42]].forEach(([a, b, r]) => { c.moveTo(x + a * s + r * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, 7); }); c.fill(); c.globalAlpha = 1; }

  function info() {
    const ct = cur(), now = new Date(), s = sun(now, ct.lat, ct.lon), w = S.window.weather === 'auto' ? (live && liveKey === key() ? live.w : 'clear') : S.window.weather;
    let time = ''; try { time = new Intl.DateTimeFormat('ko-KR', { timeZone: ct.tz, hour: 'numeric', minute: '2-digit' }).format(now); } catch { time = '시간대를 확인해 주세요'; }
    const night = Math.max(0, Math.min(1, (2 - s.alt) / 9));
    return { name: ct.name, time, alt: s.alt, ha: s.ha, night, weather: w, temp: live && liveKey === key() ? live.t : null, isLive: !!live && liveKey === key(), light: palette(s.alt), seed: ct.seed, ct };
  }
  const key = () => { const t = cur(); return `${t.lat},${t.lon}`; };
  async function fetchLive() {
    if (S.window.weather !== 'auto' || (liveKey === key() && Date.now() - liveAt < 9e5)) return false;
    const k = key(), t = cur(); liveAt = Date.now();
    try {
      const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${+t.lat}&longitude=${+t.lon}&current=temperature_2m,weather_code`)).json(), n = j.current.weather_code;
      live = { t: Math.round(j.current.temperature_2m), w: n <= 1 ? 'clear' : n <= 3 ? 'cloud' : n <= 48 ? 'fog' : [71, 73, 75, 77, 85, 86].includes(n) ? 'snow' : 'rain' }; liveKey = k; return true;
    } catch { return false; }          // 인터넷이 없거나 막힌 곳에서는 맑은 하늘로 둔다
  }
  async function loadPhotos() {
    await loadStock();
    for (const k of ['photoDay', 'photoNight']) {
      const id = S.window[k]; if (photos[k]?.id === id) continue; photos[k] = { id };
      try { const f = await Files.get(id); if (f) { const im = new Image(), u = URL.createObjectURL(f.blob); im.src = u; await im.decode(); photos[k].im = im; URL.revokeObjectURL(u); } } catch { }
    }
  }
  // 앱에 들어 있는 도시 사진: 해 높이에 따라 낮, 노을, 밤을 고른다. fetch로 받아야 캔버스를 읽을 수 있다.
  const stock = {}, part = alt => alt > 7 ? 'day' : alt > -5 ? 'dusk' : 'night';
  const stockKey = () => S.window.look === 'photo' && CITIES[S.window.city] && !S.window.photoDay && !S.window.photoNight ? `${S.window.city}-${part(info().alt)}` : '';
  async function loadStock() {
    const k = stockKey(); if (!k || stock[k]) return;
    try { const r = await fetch(`photos/${k}.jpg`); if (!r.ok) throw new Error(r.status); const u = URL.createObjectURL(await r.blob()), im = new Image(); im.src = u; await im.decode(); URL.revokeObjectURL(u); for (const o in stock) if (Object.keys(stock).length > 2) delete stock[o]; stock[k] = im; }
    catch (e) { console.warn('도시 사진을 불러오지 못해 그림으로 보여요', e); }
  }
  function draw() {
    const i = info(), { night: n } = i; let p = i.light; const w = i.weather, dull = w === 'clear' ? 0 : w === 'cloud' ? .5 : .62;
    c.globalAlpha = 1; c.clearRect(0, 0, W, H);
    const pair = n > .5 ? ['photoNight', 'photoDay'] : ['photoDay', 'photoNight'], im = photos[pair[0]]?.im, alt = photos[pair[1]]?.im, ready = stock[stockKey()], use = im || alt || ready; i.photo = !!use;
    if (use) {
      const k = Math.max(W / use.width, H / use.height), a = use.width * k, b = use.height * k; c.drawImage(use, (W - a) / 2, (H - b) / 2, a, b);
      if (dull) { c.globalAlpha = w === 'fog' ? .5 : .28; rect(mix('#1c2536', '#b4bec6', 1 - n), 0, 0, W, H); c.globalAlpha = 1; }
      if (!im && !ready) { if (n > .5) { c.globalCompositeOperation = 'multiply'; rect('#33477c', 0, 0, W, H); c.globalCompositeOperation = 'source-over'; } }
      return i;
    }
    if (dull) { const g = mix('#1c2536', '#a9b5bf', 1 - n); p = p.map(v => mix(v, g, dull)); }
    const sky = c.createLinearGradient(0, 0, 0, G); sky.addColorStop(0, p[0]); sky.addColorStop(1, p[1]); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const r = rng(i.seed);
    if (n > .6 && !dull) for (let k = 0; k < 170; k++) { c.globalAlpha = (n - .6) * 2.2 * (.3 + r() * .7); disc('#fff', r() * W, r() * G * .75, .8 + r() * 1.7); } c.globalAlpha = 1;
    if (!dull) {
      if (i.alt > -4) { const x = W / 2 + i.ha / 100 * W * .5, y = G - 20 - Math.min(i.alt, 45) * 15; glow('#fff0c4', x, y, 330, .8); disc(i.alt < 9 ? '#ffd9a0' : '#fffbe8', x, y, 44); }
      if (n > .5) { const age = ((Date.now() / 864e5 - 10962.76) % 29.5306 + 29.5306) % 29.5306, q = age / 29.5306, x = 1240, y = 205, R = 42; glow('#dfe8ff', x, y, 170, .4 * n); c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.clip(); rect(mix(p[0], '#ffffff', .1), x - R, y - R, 2 * R, 2 * R); c.fillStyle = '#fdf6df'; c.beginPath(); const s = q < .5 ? 1 : -1, k = Math.cos(q * 2 * Math.PI) * s; c.arc(x, y, R, -Math.PI / 2, Math.PI / 2, s < 0); c.ellipse(x, y, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, k > 0); c.fill(); c.restore(); }
    }
    const cc = mix(p[1], n > .5 ? '#46557c' : '#ffffff', .55); (dull ? [[60, 170, 2.2], [560, 110, 2.6], [1080, 190, 2.4], [1560, 120, 2.7], [300, 330, 1.8], [1300, 350, 2]] : [[240, 210, 1.05], [1010, 130, .8], [1620, 270, 1.15]]).forEach(([x, y, s]) => cloud(x, y, s, cc, dull ? .5 : .55 - n * .35));
    const ct = i.ct, tall = ct.low ? .5 : ct.tall ? 1.45 : 1;
    row(r, p[2], 70, 260 * tall, 34, 84, n * .6, .3); row(r, p[3], 50, 210 * tall, 48, 104, n, .42);
    (marks[S.window.city] || (() => { }))(p, n);
    row(r, p[4], 24, ct.low ? 74 : 104, 60, 130, n, .5);
    if (ct.water) {
      const g = c.createLinearGradient(0, G, 0, H); g.addColorStop(0, p[5]); g.addColorStop(1, mix(p[5], p[4], .5)); c.fillStyle = g; c.fillRect(0, G + 10, W, H);
      for (let k = 0; k < 190; k++) { c.globalAlpha = .1 + r() * .22; const y = G + 16 + r() * r() * (H - G); rect(n > .3 && r() < .6 ? '#ffce86' : '#ffffff', r() * W, y, 20 + r() * 90, 2 + (y - G) / 90); } c.globalAlpha = 1;
      if (S.window.city === 'busan' || S.window.city === 'sydney') marks[S.window.city](p, n);
    } else { rect(p[4], 0, G - 4, W, H); }
    const tr = mix(n > .5 ? '#10231f' : '#3d6b4d', p[4], .35); for (let x = -20; x < W + 40; x += 44) disc(tr, x, H - 24 + r() * 40, 46 + r() * 40);
    if (w === 'fog' || w === 'rain' || w === 'snow') { c.globalAlpha = w === 'fog' ? .55 : .25; rect(p[1], 0, 0, W, H); c.globalAlpha = 1; }
    return i;
  }
  return { canvas, draw, info, fetchLive, loadPhotos, cur };
})();
