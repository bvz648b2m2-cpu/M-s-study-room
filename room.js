// 내 방: 앞(책상), 왼쪽(LP), 오른쪽(책장), 뒤(창문). 벽마다 같은 좌표로 만들고 90도씩 돌려 세운다.
const Room = (() => {
  // 조금 오래된 사파리에는 둥근 사각형 그리기가 없다
  CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
  const T = THREE, D = 2.2, HT = 2.75, VIEWS = ['desk', 'lp', 'back', 'shelf'];   // yaw 0, 90, 180, 270도
  const FONT = '"IBM Plex Sans KR","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let R, scene, cam, el, labelBox, dirty = true, yaw = 0, goal = 0, vel = 0, drag = null, dragged = false, tweens = [], playing = null, spin = 0, onAct = () => { };
  const side = {}, parts = {}, labels = [], tex = {};
  // 시점마다 [뒤로 물러난 거리, 눈높이, 고개 각도]
  const POSE = [[-.12, 1.42, -.27], [.28, 1.42, -.13], [.5, 1.42, .02], [.3, 1.36, -.06]];

  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .82, metalness: 0, ...o });
  const add = (p, geo, mat, x = 0, y = 0, z = 0, o = {}) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.cast ?? true; m.receiveShadow = true; if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; p.add(m); return m; };
  const box = (w, h, d, r = .012) => r ? new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new T.BoxGeometry(w, h, d);
  const cyl = (a, b, h, n = 32) => new T.CylinderGeometry(a, b, h, n);
  const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const act = (o, type, id) => { o.userData.act = { type, id }; return o; };
  const shade = (hex, k) => '#' + new T.Color(hex).offsetHSL(0, 0, k).getHexString();
  function canvas(w, h, name) {
    const t = tex[name]; if (t) return t;
    const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return tex[name] = { cv, c: cv.getContext('2d'), map };
  }
  const text = (c, s, x, y, size, col, w = 500, al = 'left', max) => { c.font = `${w} ${size}px ${FONT}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; s = String(s); if (max) { while (s.length > 1 && c.measureText(s).width > max) s = s.slice(0, -2) + '…'; } c.fillText(s, x, y); };
  function woodTex(name, base, planks) {
    const t = canvas(512, 512, name), c = t.c; c.fillStyle = base; c.fillRect(0, 0, 512, 512); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) { c.strokeStyle = r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,235,200,.05)'; c.lineWidth = 1 + r() * 3; const y = r() * 512; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + r() * 14 - 7, 340, y + r() * 14 - 7, 512, y); c.stroke(); }
    if (planks) for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,230,190'},${r() * .1})`; c.fillRect(0, i * 128, 512, 128); c.fillStyle = 'rgba(40,18,8,.35)'; c.fillRect(0, i * 128, 512, 2); c.fillRect((i * 197 + 80) % 512, i * 128, 2, 128); }
    t.map.wrapS = t.map.wrapT = T.RepeatWrapping; t.map.needsUpdate = true; return t.map;
  }

  let wood, woodD, wallM, wallTop, white, brass, dark;
  function build() {
    const base = S.room.wood; wood = std('#fff', { map: woodTex('wood', base) }); woodD = std('#fff', { map: woodTex('woodD', shade(base, -.09)) });
    wallM = std(S.room.wall); wallTop = std(S.room.wall); white = std('#f7f4ec'); brass = std('#c79a4b', { metalness: .55, roughness: .35 }); dark = std('#26282c', { roughness: .5 });
    const fl = woodTex('floor', shade(base, .12), true); fl.repeat.set(3, 3);
    add(scene, new T.PlaneGeometry(D * 2, D * 2), std('#fff', { map: fl }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
    add(scene, new T.PlaneGeometry(D * 2, D * 2), std('#f3efe6'), 0, HT, 0, { rx: Math.PI / 2, cast: false });
    add(scene, cyl(1.12, 1.12, .012, 64), std('#e8dcc4'), 0, .006, 0, { cast: false }); add(scene, cyl(.98, .98, .014, 64), std(shade(S.room.wall, .08)), 0, .007, 0, { cast: false }); add(scene, cyl(.86, .86, .016, 64), std('#e8dcc4'), 0, .008, 0, { cast: false });
    VIEWS.forEach((v, i) => { const g = side[v] = new T.Group(); g.rotation.y = i * Math.PI / 2; scene.add(g); if (v !== 'back') add(g, new T.PlaneGeometry(D * 2, HT), wallM, 0, HT / 2, -D, { cast: false }); add(g, box(D * 2, .13, .025, 0), white, 0, .065, -D + .012); add(g, box(D * 2, .07, .05, 0), white, 0, HT - .035, -D + .025, { cast: false }); });
    desk(side.desk); lp(side.lp); shelf(side.shelf); back(side.back);
  }
  function label(v, name, x, y, z, a) { const b = document.createElement('button'); b.className = 'tag'; b.textContent = name; b.onclick = () => onAct(a); labelBox.append(b); labels.push({ b, v, p: new T.Vector3(x, y, z) }); return b; }

  /* ── 앞: 책상 ── */
  function desk(g) {
    const y = .74, z = -1.74;
    add(g, box(2.9, .05, .86, .015), wood, 0, y, z); add(g, box(2.7, .14, .02, .004), woodD, 0, y - .095, z + .39);
    [[-1.36, .36], [1.36, .36], [-1.36, -.36], [1.36, -.36]].forEach(([a, b]) => add(g, cyl(.032, .022, y, 16), woodD, a, y / 2, z + b));
    const dr = act(group(g, 0, y - .095, z + .405), 'panel', 'settings'); add(dr, box(.9, .115, .02, .006), wood); add(dr, new T.SphereGeometry(.018, 16, 12), brass, 0, 0, .022);
    const Y = y + .025;
    // 플래너
    const p = act(group(g, 0, Y + .035, z + .15), 'panel', 'planner'); p.rotation.x = .15; add(p, box(.76, .014, .5, .006), std('#24433f'), 0, .007, 0); add(p, box(.72, .016, .47, .004), white, 0, .02, 0);
    const pt = canvas(1536, 1000, 'planner'); add(p, new T.PlaneGeometry(.72, .47), std('#fff', { map: pt.map }), 0, .0288, 0, { rx: -Math.PI / 2, cast: false });
    const pen = group(p, .43, .012, 0); add(pen, cyl(.007, .007, .24, 12), std('#e2573a'), 0, 0, 0, { rx: Math.PI / 2 }); add(pen, new T.ConeGeometry(.007, .025, 12), brass, 0, 0, .13, { rx: Math.PI / 2 });
    // 묵상책
    const m = act(group(g, -.72, Y, z + .17), 'panel', 'med'); m.rotation.y = .16; add(m, box(.27, .045, .36, .008), std('#5b2333'), 0, .0225, 0); add(m, box(.255, .034, .35, .003), white, .006, .0225, 0); add(m, box(.03, .003, .37, 0), std('#e0b24d'), .07, .046, .02);
    const mt = canvas(256, 340, 'med'), c = mt.c; c.fillStyle = '#5b2333'; c.fillRect(0, 0, 256, 340); c.strokeStyle = '#d9b065'; c.lineWidth = 3; c.strokeRect(18, 18, 220, 304); text(c, '묵상', 128, 225, 46, '#ecd2a0', 600, 'center'); c.fillStyle = '#ecd2a0'; c.fillRect(124, 75, 9, 92); c.fillRect(98, 101, 61, 9); mt.map.needsUpdate = true;
    add(m, new T.PlaneGeometry(.26, .35), std('#fff', { map: mt.map }), 0, .0456, 0, { rx: -Math.PI / 2, cast: false });
    // 타이머: 넘김 시계
    const t = act(group(g, .98, Y, z + .02), 'panel', 'timer'); t.rotation.y = -.3; add(t, box(.4, .2, .1, .03), std('#e2573a', { roughness: .45 }), 0, .11, 0); const tt = canvas(512, 230, 'timer'); add(t, new T.PlaneGeometry(.35, .157), new T.MeshBasicMaterial({ map: tt.map }), 0, .112, .0505, { cast: false }); [-.13, .13].forEach(x => add(t, cyl(.018, .018, .02, 12), dark, x, .01, 0));
    // 오늘 체크 클립보드
    const k = act(group(g, .59, Y, z + .2), 'panel', 'check'); k.rotation.y = -.1; add(k, box(.27, .012, .37, .006), std('#a86f43'), 0, .006, 0); const kt = canvas(540, 740, 'check'); add(k, new T.PlaneGeometry(.245, .335), std('#fff', { map: kt.map }), 0, .0135, .008, { rx: -Math.PI / 2, cast: false }); add(k, box(.1, .016, .03, .004), brass, 0, .018, -.165);
    // 바로가기 태블릿
    const i = act(group(g, .47, Y, z - .24), 'panel', 'links'); i.rotation.y = -.08; const s = group(i, 0, .15, 0); s.rotation.x = -.2; add(s, box(.4, .29, .012, .014), dark); const lt = canvas(800, 570, 'links'); add(s, new T.PlaneGeometry(.375, .267), new T.MeshBasicMaterial({ map: lt.map }), 0, 0, .0068, { cast: false }); add(i, box(.16, .012, .13, .004), woodD, 0, .006, -.02);
    // 스탠드, 컵, 화분
    const l = act(group(g, -1.15, Y, z - .1), 'lamp'); add(l, cyl(.1, .11, .022), brass, 0, .011, 0); add(l, cyl(.009, .009, .42, 12), brass, 0, .22, 0); parts.shadeM = std('#f2c56b', { emissive: '#ffb347', emissiveIntensity: 0, side: T.DoubleSide }); add(l, new T.CylinderGeometry(.085, .16, .19, 40, 1, true), parts.shadeM, 0, .47, 0, { cast: false });
    parts.lamp = new T.PointLight('#ffb765', 0, 5, 1.6); parts.lamp.position.set(-1.05, Y + .45, z + .02); g.add(parts.lamp);
    const cup = group(g, -.4, Y, z - .22); add(cup, cyl(.045, .04, .1, 24), std('#3f7f8c')); cup.children[0].position.y = .05; [['#e2573a', -.12, .02], ['#e9b440', .1, -.015], ['#2d6cb3', .02, .015]].forEach(([q, r, x]) => add(cup, cyl(.005, .005, .19, 8), std(q), x, .13, 0, { rz: r }));
    // 벽: 달력, 액자, 시계
    const cl = act(group(g, -.76, 1.43, -D + .02), 'panel', 'calendar'); add(cl, box(.56, .56, .012, .004), white); const ct = canvas(1024, 1024, 'cal'); add(cl, new T.PlaneGeometry(.55, .55), std('#fff', { map: ct.map }), 0, 0, .0075, { cast: false });
    const f = act(group(g, -.06, 1.57, -D + .025), 'panel', 'photo'); add(f, box(.76, .56, .035, .008), wood); add(f, box(.69, .49, .036, .002), white, 0, 0, .002); const ft = canvas(1200, 840, 'frame'); add(f, new T.PlaneGeometry(.62, .42), std('#fff', { map: ft.map }), 0, 0, .0215, { cast: false });
    const w = act(group(g, .72, 1.6, -D + .03), 'panel', 'timer'); add(w, cyl(.2, .2, .04, 48), brass, 0, 0, 0, { rx: Math.PI / 2 }); const wt = canvas(512, 512, 'clock'); add(w, new T.CircleGeometry(.183, 48), std('#fff', { map: wt.map }), 0, 0, .0215, { cast: false });
    add(g, box(.36, .025, .16, .006), woodD, 1.34, 1.46, -D + .08); plant(group(g, 1.34, 1.475, -D + .09), .75);
    label('desk', '플래너', 0, Y + .05, z + .42, { type: 'panel', id: 'planner' }); label('desk', '묵상책', -.73, Y + .05, z + .38, { type: 'panel', id: 'med' }); label('desk', '오늘 체크', .61, Y + .03, z + .42, { type: 'panel', id: 'check' }); label('desk', '타이머', 1, Y + .02, z + .14, { type: 'panel', id: 'timer' });
    label('desk', '달력', -.76, 1.13, -D, { type: 'panel', id: 'calendar' }); label('desk', '바로가기', .47, Y + .3, z - .24, { type: 'panel', id: 'links' });
  }
  function plant(g, k = 1) { g.scale.setScalar(k); add(g, cyl(.085, .062, .13, 28), std('#e6e0d2'), 0, .065, 0); const m = [std('#3c8757', { side: T.DoubleSide }), std('#2c6b46', { side: T.DoubleSide })]; for (let i = 0; i < 17; i++) { const a = i * 2.4, r = .35 + (i % 5) * .17, s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.045, .09, 0, .23); s.quadraticCurveTo(-.045, .09, 0, 0); const q = add(g, new T.ShapeGeometry(s, 6), m[i % 2], 0, .12, 0); q.rotation.set(r, a, 0, 'YXZ'); } }

  /* ── 왼쪽: LP ── */
  function lp(g) {
    const z = -1.86; add(g, box(2.5, .6, .56, .015), wood, 0, .42, z); [[-1.1, .2], [1.1, .2]].forEach(([a, b]) => add(g, cyl(.025, .018, .13, 12), dark, a, .065, z + b));
    [-.82, 0, .82].forEach(x => { add(g, box(.77, .46, .02, 0), std('#2b1c14'), x, .42, z + .275); let q = 0; const col = ['#d4533b', '#2d6cb3', '#d9a43a', '#eee6d3', '#2f6660', '#6a4a86', '#1f2730', '#c98a72']; for (let i = 0; i < 26; i++) { const w = .013 + (i * 7 % 5) * .003, h = .36 + (i * 3 % 4) * .008; add(g, box(w, h, .02, 0), std(col[(i * 5 + (x * 10 | 0) + 20) % 8]), x - .35 + q + w / 2, .2 + h / 2, z + .29, { cast: false }); q += w + .004; if (q > .5 + x * .15) break; } });
    [-.95, .95].forEach(x => { add(g, box(.3, .46, .3, .012), woodD, x, .95, z - .02); [[.03, .1], [.16, .045]].forEach(([dy, r]) => { add(g, cyl(r, r, .012, 40), dark, x, .9 + dy, z + .134, { rx: Math.PI / 2 }); add(g, new T.SphereGeometry(r * .36, 20, 12), std('#4a4d54'), x, .9 + dy, z + .134, { cast: false }); }); });
    const t = parts.tt = act(group(g, 0, .72, z + .05), 'panel', 'lp'); t.scale.setScalar(1.85);
    add(t, box(.5, .07, .38, .012), woodD, 0, .04, 0); add(t, box(.485, .006, .365, .002), std('#dcd6ca', { metalness: .3, roughness: .4 }), 0, .077, 0); add(t, cyl(.162, .162, .016, 64), std('#8d9096', { metalness: .6, roughness: .35 }), -.05, .088, 0);
    parts.disc = disc('main'); parts.disc.visible = false; parts.disc.position.set(-.05, .098, 0); t.add(parts.disc); add(t, cyl(.003, .003, .02, 8), brass, -.05, .105, 0);
    const a = parts.arm = group(t, .19, .1, -.13); add(a, cyl(.026, .028, .045, 24), dark, 0, -.005, 0); const br = parts.armR = group(a, 0, .022, 0); add(br, cyl(.0042, .0042, .27, 10), std('#e8e8ea', { metalness: .7, roughness: .25 }), 0, 0, .105, { rx: Math.PI / 2 }); add(br, box(.018, .012, .035, .003), dark, 0, -.004, .25); add(br, cyl(.014, .014, .03, 16), dark, 0, 0, -.035, { rx: Math.PI / 2 }); a.rotation.y = .06;
    const kn = act(group(t, .19, .085, .14), 'lpstop'); add(kn, cyl(.018, .018, .014, 24), brass);
    [1.3, 1.78].forEach(y => { add(g, box(2.3, .022, .1, .004), woodD, 0, y, -D + .05); add(g, box(2.3, .03, .01, .002), woodD, 0, y + .015, -D + .098); });
    parts.covers = group(g); label('lp', '턴테이블', 0, .76, z + .42, { type: 'panel', id: 'lp' }); covers();
  }
  function disc(name) {
    const t = canvas(512, 512, 'disc-' + name), c = t.c, g = new T.Group(); c.fillStyle = '#121214'; c.fillRect(0, 0, 512, 512); for (let r = 90; r < 250; r += 3) { c.strokeStyle = `rgba(255,255,255,${r % 27 < 3 ? .16 : .045})`; c.lineWidth = 1; c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); }
    if (c.createConicGradient) { const s = c.createConicGradient(0, 256, 256);[0, .5].forEach(o => { s.addColorStop(o, 'rgba(255,255,255,0)'); s.addColorStop(o + .09, 'rgba(255,255,255,.2)'); s.addColorStop(o + .18, 'rgba(255,255,255,0)'); }); s.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = s; c.fillRect(0, 0, 512, 512); } t.map.needsUpdate = true;
    add(g, cyl(.152, .152, .003, 64), std('#141416', { roughness: .4 })); g.userData.face = add(g, new T.CircleGeometry(.151, 64), new T.MeshStandardMaterial({ map: t.map, roughness: .35 }), 0, .0022, 0, { rx: -Math.PI / 2, cast: false });
    g.userData.label = add(g, new T.CircleGeometry(.05, 40), std('#fff'), 0, .0028, 0, { rx: -Math.PI / 2, cast: false }); return g;
  }
  function paintCover(c, x, n) {
    const [a, b] = x.c || ['#2f6660', '#f0c36a']; c.save(); c.scale(n / 400, n / 400); c.fillStyle = a; c.fillRect(0, 0, 400, 400); c.fillStyle = c.strokeStyle = b; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    if (x.synth === 'rain') { c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 60; i++) { const X = r() * 440, Y = r() * 280, l = 18 + r() * 46; c.globalAlpha = .3 + r() * .7; c.beginPath(); c.moveTo(X, Y); c.lineTo(X - l * .3, Y + l); c.stroke(); } }
    else if (x.synth === 'wave') { c.beginPath(); c.arc(285, 105, 46, 0, 7); c.fill(); for (let i = 0; i < 6; i++) { c.globalAlpha = .25 + i * .1; c.fillStyle = i % 2 ? '#2f5a9c' : '#7fa4cf'; c.beginPath(); c.moveTo(0, 400); for (let X = 0; X <= 400; X += 10) c.lineTo(X, 180 + i * 24 + Math.sin(X / 48 + i * 1.3) * 13); c.lineTo(400, 400); c.fill(); } }
    else if (x.synth === 'fire') { [['#d9482b', 1], ['#f08a3c', .7], ['#ffd77a', .4]].forEach(([q, k]) => { c.fillStyle = q; c.beginPath(); c.moveTo(200, 270 - 215 * k); c.bezierCurveTo(200 + 45 * k, 270 - 120 * k, 200 + 115 * k, 270 - 90 * k, 200 + 72 * k, 270); c.lineTo(200 - 72 * k, 270); c.bezierCurveTo(200 - 115 * k, 270 - 80 * k, 200 - 30 * k, 270 - 100 * k, 200, 270 - 215 * k); c.fill(); }); c.fillStyle = '#2c100d'; c.fillRect(95, 270, 210, 20); }
    else if (x.synth === 'brown') { for (let i = 0; i < 25; i++) { const h = 28 + r() * 190; c.globalAlpha = .55 + r() * .45; c.fillRect(34 + i * 13.5, 165 - h / 2, 7, h); } }
    else { c.globalAlpha = .9; c.beginPath(); c.arc(200, 155, 96, 0, 7); c.fill(); c.fillStyle = a; c.globalAlpha = 1; c.beginPath(); c.arc(200, 155, 26, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 305, 400, 95); text(c, x.title || '새 앨범', 24, 338, 32, '#fff', 600, 'left', 350); text(c, x.artist || '', 24, 374, 22, 'rgba(255,255,255,.85)', 400, 'left', 350); c.restore();
  }
  async function coverMap(x) {
    const t = canvas(512, 512, 'cover-' + x.id); paintCover(t.c, x, 512); t.map.needsUpdate = true;
    if (x.cover) try { const im = await picture(x.cover); if (im) { fit(t.c, im, 0, 0, 512, 512); t.map.needsUpdate = true; dirty = true; } } catch { } return t;
  }
  const pics = {};
  async function picture(id) { if (pics[id]) return pics[id]; const f = await Files.get(id); if (!f) return null; const u = URL.createObjectURL(f.blob), im = new Image(); im.src = u; await im.decode(); URL.revokeObjectURL(u); return pics[id] = im; }
  const fit = (c, im, x, y, w, h) => { const k = Math.max(w / im.width, h / im.height), a = w / k, b = h / k; c.drawImage(im, (im.width - a) / 2, (im.height - b) / 2, a, b, x, y, w, h); };
  function clear(g) { while (g.children.length) { const o = g.children[0]; g.remove(o); o.traverse(m => m.geometry?.dispose()); } }
  function dropLabels(v, tag) { for (let i = labels.length; i--;) if (labels[i].v === v && labels[i].tag === tag) { labels[i].b.remove(); labels.splice(i, 1); } }
  function covers() {
    clear(parts.covers); dropLabels('lp', 'dyn'); const all = [...S.lps.slice(0, 9), null], n = 5;
    all.forEach((x, i) => {
      const row = i / n | 0, inRow = Math.min(n, all.length - row * n), px = (i % n - (inRow - 1) / 2) * .45, y = (row ? 1.78 : 1.3) + .2;
      const g = act(group(parts.covers, px, y, -D + .055), x ? 'lp' : 'panel', x ? x.id : 'lp'); g.rotation.x = -.07;
      if (x) { add(g, box(.37, .37, .012, .002), std('#efeae0')); const t = canvas(512, 512, 'cover-' + x.id); add(g, new T.PlaneGeometry(.366, .366), std('#fff', { map: t.map, roughness: .6 }), 0, 0, .0066, { cast: false }); coverMap(x).then(() => dirty = true); }
      else { const t = canvas(256, 256, 'addlp'), c = t.c; c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#7c9691'; c.lineWidth = 5; c.setLineDash([14, 10]); c.strokeRect(14, 14, 228, 228); c.setLineDash([]); c.fillStyle = '#e2573a'; c.fillRect(121, 66, 14, 74); c.fillRect(91, 96, 74, 14); text(c, '앨범 꽂기', 128, 188, 34, '#24433f', 600, 'center'); t.map.needsUpdate = true; add(g, box(.37, .37, .012, .002), white); add(g, new T.PlaneGeometry(.366, .366), std('#fff', { map: t.map }), 0, 0, .0066, { cast: false }); }
      if (x) parts['cv' + x.id] = g;
    });
    shadows();
  }
  function tween(ms, f, done) { if (calm.matches) ms = 1; tweens.push({ t0: performance.now(), ms, f, done }); dirty = true; }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  let lpRun = 0;
  function playLP(x, onNeedle) {
    const my = ++lpRun, d = parts.disc, armUp = parts.arm.rotation.y, src = parts['cv' + x.id]; playing = null;
    tween(armUp < -.1 ? 500 : 1, k => parts.arm.rotation.y = armUp + (.06 - armUp) * ease(k), () => {
      if (my !== lpRun) return; const t = canvas(512, 512, 'cover-' + x.id); d.userData.label.material = std('#fff', { map: t.map }); d.visible = true;
      const from = new T.Vector3(0, .5, -.1); if (src) { src.getWorldPosition(from); parts.tt.worldToLocal(from); from.z += .02; } const to = new T.Vector3(-.05, .098, 0);
      tween(1500, k => { const q = ease(k), up = Math.sin(q * Math.PI) * .07; d.position.lerpVectors(from, to, q); d.position.z += Math.sin(q * Math.PI) * .22; d.position.y += up; d.rotation.set((1 - q) * Math.PI / 2, 0, 0); d.scale.setScalar(.62 + .38 * Math.min(1, q * 1.6)); }, () => {
        if (my !== lpRun) return; playing = x.id; shadows(); tween(900, k => { parts.arm.rotation.y = .06 - .68 * ease(k); parts.armR.rotation.x = -.09 * Math.sin(k * Math.PI); }, () => my === lpRun && onNeedle?.());
      });
    });
  }
  function stopLP() { lpRun++; const a = parts.arm.rotation.y; playing = null; tween(600, k => parts.arm.rotation.y = a + (.06 - a) * ease(k)); }

  /* ── 오른쪽: 책장 ── */
  function shelf(g) {
    const z = -D + .19, w = 2.7; add(g, box(w, 2.34, .02, 0), woodD, 0, 1.17, -D + .012); [-w / 2, w / 2].forEach(x => add(g, box(.045, 2.36, .36, .006), wood, x, 1.18, z)); [.09, .5, .98, 1.46, 1.94, 2.35].forEach(y => add(g, box(w, .036, .36, .006), wood, 0, y, z));
    parts.books = group(g, 0, 0, z); const d = group(g, 0, 0, z);
    plant(group(d, .98, 1.96, 0), 1); plant(group(d, 1.05, .518, 0), .9); [[-1.1, '#e8dcc4'], [-1.04, '#4b8f9e'], [-.98, '#e8b64c']].forEach(([x, q], i) => add(d, box(.05, .3 - i * .02, .23, .003), std(q), x, .518 + .15 - i * .01, 0)); add(d, cyl(.07, .055, .1, 28), std('#f7f4ec'), -.6, .568, .03); add(d, box(.42, .2, .26, .01), std('#d8c39a'), -.95, 2.06, 0); add(d, box(.1, .06, .004, 0), white, -.95, 2.08, .132);
    const gl = group(d, -.35, 1.96, .02); add(gl, cyl(.07, .08, .02), woodD, 0, .01, 0); add(gl, new T.SphereGeometry(.12, 32, 20), std('#4f93b5', { roughness: .5 }), 0, .17, 0); add(gl, new T.TorusGeometry(.137, .006, 8, 48), brass, 0, .17, 0, { rz: .4 });
    [[-.88, .42], [0, .42], [.88, .42]].forEach(([x]) => { add(d, box(.8, .34, .3, .012), std('#cdb58c'), x, .285, .01); add(d, box(.16, .05, .01, .004), dark, x, .34, .162); });
    books();
  }
  function spine(b, col, thick) {
    const t = canvas(200, 540, 'spine-' + b.id), c = t.c; c.fillStyle = col; c.fillRect(0, 0, 200, 540); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, 0, 14, 540); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(186, 0, 14, 540); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(28, 26, 144, 5);
    const run = (s, y0, y1, max, wt, colr) => {              // 한글은 세로로 쌓고, 영문과 숫자는 눕혀 쓴다
      const parts = s.match(/[가-힣ㄱ-ㅎ]|[^가-힣ㄱ-ㅎ\s]+(?:\s+[^가-힣ㄱ-ㅎ\s]+)*|\s+/g) || [], han = /[가-힣ㄱ-ㅎ]/; let z = max;
      const len = q => { c.font = `${wt} ${q}px ${FONT}`; return parts.reduce((a, p) => a + (/^\s/.test(p) ? q * .32 : han.test(p) ? q * 1.02 : c.measureText(p).width + q * .16), 0); };
      while (z > 22 && len(z) > y1 - y0) z -= 2; let y = y0 + (y1 - y0 - len(z)) / 2; if (y < y0) y = y0;
      for (const p of parts) { if (/^\s/.test(p)) { y += z * .32; continue; } if (han.test(p)) { text(c, p, 100, y + z * .52, z, colr, wt, 'center'); y += z * 1.02; } else { c.font = `${wt} ${z}px ${FONT}`; const w = c.measureText(p).width; c.save(); c.translate(100, y + z * .08); c.rotate(Math.PI / 2); text(c, p, 0, 0, z, colr, wt); c.restore(); y += w + z * .16; } }
    };
    run(b.title, 46, b.author ? 385 : 455, 92, 700, '#fff'); if (b.author) run(b.author, 392, 470, 36, 500, 'rgba(255,255,255,.92)');
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(28, 492, 144, 14); if (b.total) { c.fillStyle = '#ffe08a'; c.fillRect(28, 492, 144 * Math.min(1, b.done / b.total), 14); } t.map.needsUpdate = true; return t.map;
  }
  function books() {
    clear(parts.books); dropLabels('shelf', 'dyn'); const rows = [1.478, .998, .518], th = S.books.length > 24 ? .082 : S.books.length > 15 ? .112 : .15, max = 2.5; let r = 0, x = 0;
    const groups = S.subjects.map(s => [s, S.books.filter(b => b.s === s.id)]).filter(g => g[1].length), used = [0, 0, 0];
    groups.forEach(([s, list]) => {
      const w = list.length * (th + .004); if (x && (x + w > (r < 2 ? (th > .14 ? 1.3 : 1.75) : max))) { r = Math.min(2, r + 1); x = used[r]; } const x0 = -1.24 + x;
      list.forEach((b, i) => { const h = .385 + (b.title.length * 7 % 5) * .009, col = shade(s.color, [0, -.07, .05, -.035, .025][i % 5]), side = std(col), m = new T.Mesh(box(th, h, .25, 0), [side, side, white, side, std('#fff', { map: spine(b, col, th) }), side]); m.castShadow = m.receiveShadow = true; m.position.set(x0 + i * (th + .004) + th / 2, rows[r] + h / 2, .03); act(m, 'book', b.id); parts.books.add(m); });
      const t = canvas(256, 64, 'plate-' + s.id), c = t.c; c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, 256, 64); c.fillStyle = s.color; c.fillRect(0, 0, 14, 64); text(c, s.name, 135, 34, 40, '#1d302d', 600, 'center', 215); t.map.needsUpdate = true; add(parts.books, new T.PlaneGeometry(.168, .042), std('#fff', { map: t.map }), x0 + .084, rows[r] - .018, .184, { cast: false });
      x += Math.max(w, .17) + .1; used[r] = x;
    });
    const px = Math.min(-1.24 + x + .03, 1.1), g = act(group(parts.books, px, rows[r] + .17, .04), 'panel', 'books'), t = canvas(160, 400, 'addbook'), c = t.c; c.fillStyle = '#fff'; c.fillRect(0, 0, 160, 400); c.strokeStyle = '#7c9691'; c.lineWidth = 5; c.setLineDash([14, 10]); c.strokeRect(10, 10, 140, 380); c.setLineDash([]); c.fillStyle = '#e2573a'; c.fillRect(74, 70, 12, 60); c.fillRect(50, 94, 60, 12);[...'책 꽂기'].forEach((q, i) => text(c, q, 80, 180 + i * 48, 44, '#24433f', 600, 'center')); t.map.needsUpdate = true; add(g, box(.13, .34, .02, .003), white); add(g, new T.PlaneGeometry(.126, .33), std('#fff', { map: t.map }), 0, 0, .011, { cast: false }); g.rotation.z = -.04;
    shadows();
  }
  function pull(id) { const m = parts.books.children.find(o => o.userData.act?.id === id && o.userData.act.type === 'book'); if (!m) return; tween(260, k => { m.position.z = .03 + .15 * ease(k); m.rotation.x = .1 * k; }); }
  function putBack() { parts.books.children.forEach(m => { if (m.userData.act?.type === 'book' && m.position.z > .04) { const z = m.position.z; tween(260, k => { m.position.z = z + (.03 - z) * ease(k); m.rotation.x = .1 * (1 - k); }); } }); }

  /* ── 뒤: 창문 ── */
  function back(g) {
    const w = 2.7, y0 = .82, y1 = 2.24, z = -D;
    const wl = (a, b, x, y) => add(g, new T.PlaneGeometry(a, b), wallM, x, y, z, { cast: false }), sw = D - w / 2; wl(sw, HT, -D + sw / 2, HT / 2); wl(sw, HT, D - sw / 2, HT / 2); wl(w, y0, 0, y0 / 2); wl(w, HT - y1, 0, (HT + y1) / 2);
    const map = parts.cityMap = new T.CanvasTexture(City.canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; act(parts.cityP = add(g, new T.PlaneGeometry(8, 4.5), parts.cityM = new T.MeshBasicMaterial({ map }), 0, 1.5, -5.2, { cast: false }), 'panel', 'window').receiveShadow = false;
    const rt = canvas(1024, 1024, 'rain'); rt.map.wrapS = rt.map.wrapT = T.RepeatWrapping; parts.rain = add(g, new T.PlaneGeometry(w, y1 - y0), new T.MeshBasicMaterial({ map: rt.map, transparent: true, depthWrite: false }), 0, (y0 + y1) / 2, z - .06, { cast: false }); parts.rain.visible = false; parts.rain.raycast = () => { };
    const F = (a, b, x, y) => add(g, box(a, b, .1, .006), white, x, y, z); F(w + .12, .07, 0, y1); F(w + .12, .07, 0, y0); F(.07, y1 - y0, -w / 2, (y0 + y1) / 2); F(.07, y1 - y0, w / 2, (y0 + y1) / 2); F(.04, y1 - y0, -w / 6 - .12, (y0 + y1) / 2); F(.04, y1 - y0, w / 6 + .12, (y0 + y1) / 2);
    add(g, box(w + .5, .045, .34, .01), wood, 0, y0 - .02, z + .15); add(g, box(w + .4, .5, .26, .01), white, 0, .33, z + .13);[-.9, 0, .9].forEach((x, i) => add(g, box(.84, .1, .3, .045), std(['#e2573a', '#e8b64c', '#4b8f9e'][i]), x, .63, z + .17));
    add(g, cyl(.014, .014, 3.6, 12), brass, 0, 2.42, z + .13, { rz: Math.PI / 2 });
    const cu = std('#efe2c8', { side: T.DoubleSide });[-1, 1].forEach(s => { const q = new T.PlaneGeometry(.5, 2.1, 40, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 62) * .03); q.computeVertexNormals(); add(g, q, cu, s * 1.52, 1.36, z + .13); });
    plant(group(g, -1.08, y0, z + .17), .95);
    const s = act(group(g, .98, y0 + .09, z + .2), 'panel', 'window'); s.rotation.x = -.12; add(s, box(.46, .17, .018, .006), wood); const ct = canvas(690, 240, 'plate'); add(s, new T.PlaneGeometry(.435, .15), std('#fff', { map: ct.map }), 0, 0, .0095, { cast: false });
    label('back', '도시 바꾸기', .98, y0 - .06, z + .32, { type: 'panel', id: 'window' });
  }
  function paintRain(w) { const { cv, c, map } = canvas(1024, 1024, 'rain'); c.clearRect(0, 0, 1024, 1024); if (w === 'rain') { c.strokeStyle = 'rgba(225,238,255,.5)'; for (let i = 0; i < 230; i++) { const x = Math.random() * 1024, y = Math.random() * 940, l = 24 + Math.random() * 60; c.lineWidth = 1 + Math.random() * 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * .1, y + l); c.stroke(); } } else { c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 260; i++) { c.beginPath(); c.arc(Math.random() * 1024, Math.random() * 1024, 1.5 + Math.random() * 4.5, 0, 7); c.fill(); } } map.needsUpdate = true; }
  let rainKind = '';
  function city() {
    const i = City.draw(); parts.cityMap.needsUpdate = true; parts.cityP.position.set(0, i.photo ? 1.57 : 1.5, i.photo ? -3.2 : -5.2); parts.cityP.scale.setScalar(i.photo ? .575 : 1); const n = i.night, dull = i.weather !== 'clear';
    parts.rain.visible = i.weather === 'rain' || i.weather === 'snow'; if (parts.rain.visible && rainKind !== i.weather) paintRain(rainKind = i.weather);
    const lamp = S.room.lamp === 'on' || (S.room.lamp === 'auto' && n > .45); parts.hemi.color.set(i.light[1]).lerp(new T.Color('#ffffff'), n > .5 ? .75 : .8); parts.hemi.groundColor.set('#a87850');
    parts.hemi.intensity = 1.75 - n * .85 - (dull ? .15 : 0); parts.top.intensity = 5.2 + n * .6; parts.top.color.set(n > .5 ? '#ffe4c4' : '#fff1dc'); parts.sun.color.set(i.light[1]); parts.sun.intensity = (1 - n) * (dull ? .5 : 1.3);
    parts.lamp.intensity = lamp ? 1.15 : 0; parts.shadeM.emissiveIntensity = lamp ? .85 : 0;
    const t = canvas(690, 240, 'plate'), c = t.c; c.fillStyle = '#17332f'; c.fillRect(0, 0, 690, 240); text(c, i.name, 40, 78, 74, '#fff', 700, 'left', 330); text(c, i.time, 650, 80, 52, '#ffe2a8', 500, 'right'); text(c, WEATHER[i.weather] + (i.temp != null ? ` ${i.temp}도` : ''), 40, 174, 48, '#b9d8d0', 400); t.map.needsUpdate = true; dirty = true;
  }

  /* ── 종이 위의 실제 기록 ── */
  function papers() {
    const k = dkey(), list = tasksOf(k), d = new Date(), ns = nowSlot(); let t = canvas(1536, 1000, 'planner'), c = t.c;
    c.fillStyle = '#fdfbf5'; c.fillRect(0, 0, 1536, 1000); const gr = c.createLinearGradient(690, 0, 846, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(60,40,20,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(690, 0, 156, 1000);
    text(c, `${d.getMonth() + 1}월 ${d.getDate()}일`, 60, 85, 76, '#17332f', 700); text(c, '일월화수목금토'[d.getDay()] + '요일', 640, 90, 44, '#6b7c78', 500, 'right');
    slots().slice(0, 13).forEach((s, i) => { const y = 175 + i * 62, q = subj(s.s); if (ns.now && ns.t?.id === s.id) { c.fillStyle = '#ffe9b8'; c.fillRect(48, y - 28, 620, 56); } text(c, s.a, 62, y, 34, '#6b7c78', 500); c.fillStyle = q ? q.color : '#c9d0cc'; c.fillRect(180, y - 20, 10, 40); text(c, q ? q.name : s.label, 212, y, 38, q ? '#17332f' : '#7d8b87', q ? 600 : 400, 'left', 430); });
    text(c, '오늘 할 일', 860, 85, 60, '#17332f', 700); const fl = list.filter(x => x.text); text(c, `${fl.filter(x => x.done).length} / ${fl.length}`, 1470, 88, 46, '#e2573a', 600, 'right');
    if (!fl.length) { text(c, '아직 비어 있어요', 870, 200, 44, '#6b7c78', 400); text(c, '눌러서 계획을 채워요', 870, 262, 44, '#6b7c78', 400); } fl.slice(0, 13).forEach((x, i) => { const y = 175 + i * 62; tick(c, 862, y - 18, 36, x.done, subj(x.s)?.color || '#17332f'); text(c, x.text, 922, y, 38, x.done ? '#93a09c' : '#17332f', 500, 'left', 550); }); t.map.needsUpdate = true;

    t = canvas(540, 740, 'check'); c = t.c; c.fillStyle = '#fff'; c.fillRect(0, 0, 540, 740); text(c, '오늘 공부한 것', 40, 90, 50, '#17332f', 700); const st = studied(k); S.subjects.slice(0, 7).forEach((s, i) => { const y = 175 + i * 76, m = st.by[s.id] || 0; tick(c, 40, y - 24, 46, m > 0 || list.some(x => x.s === s.id && x.done), s.color); text(c, s.name, 108, y, 42, '#17332f', 500, 'left', 220); text(c, m >= 1 ? `${Math.floor(m / 60)}:${pad(Math.floor(m % 60))}` : '', 500, y, 40, '#6b7c78', 500, 'right'); }); t.map.needsUpdate = true;

    t = canvas(1024, 1024, 'cal'); c = t.c; c.fillStyle = '#fdfbf5'; c.fillRect(0, 0, 1024, 1024); c.fillStyle = '#e2573a'; c.fillRect(0, 0, 1024, 215); text(c, `${d.getMonth() + 1}월`, 60, 112, 124, '#fff', 700); text(c, dday(), 964, 116, 88, '#fff', 600, 'right'); const f = new Date(d.getFullYear(), d.getMonth(), 1).getDay(), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    [...'일월화수목금토'].forEach((q, i) => text(c, q, 95 + i * 139, 275, 42, i ? '#6b7c78' : '#d4533b', 500, 'center')); for (let i = 1; i <= n; i++) { const j = f + i - 1, x = 95 + j % 7 * 139, y = 368 + (j / 7 | 0) * 118, kk = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(i)}`; if (i === d.getDate()) { c.fillStyle = '#17332f'; c.beginPath(); c.arc(x, y, 48, 0, 7); c.fill(); } text(c, i, x, y + 3, 54, i === d.getDate() ? '#fff' : j % 7 ? '#17332f' : '#d4533b', 500, 'center'); if (S.events.some(e => e.d === kk)) { c.fillStyle = '#e2573a'; c.beginPath(); c.arc(x + 44, y - 34, 11, 0, 7); c.fill(); } } t.map.needsUpdate = true;

    t = canvas(800, 570, 'links'); c = t.c; c.fillStyle = '#17332f'; c.fillRect(0, 0, 800, 570); const cols = ['#e2573a', '#e8b64c', '#4b8f9e', '#7b58a6', '#2c8c62', '#2d6cb3', '#c46a8a', '#8a5636']; const ls = S.links.slice(0, 8); if (!ls.length) { text(c, '자주 쓰는 앱과 사이트', 400, 255, 52, '#fff', 600, 'center'); text(c, '눌러서 추가해요', 400, 325, 42, '#b9d8d0', 400, 'center'); } ls.forEach((l, i) => { const x = 60 + i % 4 * 180, y = 90 + (i / 4 | 0) * 220; c.fillStyle = cols[i]; c.beginPath(); c.roundRect(x, y, 130, 130, 30); c.fill(); text(c, [...l.name][0] || '?', x + 65, y + 70, 70, '#fff', 700, 'center'); text(c, l.name, x + 65, y + 163, 30, '#fff', 400, 'center', 165); }); t.map.needsUpdate = true; clocks(); dirty = true;
  }
  const tick = (c, x, y, n, on, col) => { c.lineWidth = 4; c.strokeStyle = on ? col : '#9aa8a3'; c.fillStyle = on ? col : '#fff'; c.beginPath(); c.roundRect(x, y, n, n, 8); c.fill(); c.stroke(); if (on) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(x + n * .24, y + n * .52); c.lineTo(x + n * .44, y + n * .72); c.lineTo(x + n * .78, y + n * .3); c.stroke(); } };
  function clocks() {
    const d = new Date(); let t = canvas(512, 512, 'clock'), c = t.c; c.fillStyle = '#fdfbf5'; c.fillRect(0, 0, 512, 512); c.save(); c.translate(256, 256); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.strokeStyle = '#17332f'; c.lineWidth = i % 3 ? 6 : 13; c.beginPath(); c.moveTo(Math.sin(a) * 196, -Math.cos(a) * 196); c.lineTo(Math.sin(a) * 226, -Math.cos(a) * 226); c.stroke(); }
    const hand = (a, l, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(a) * l, -Math.cos(a) * l); c.stroke(); }; const m = d.getMinutes(); hand((d.getHours() % 12 + m / 60) * Math.PI / 6, 112, 19, '#17332f'); hand(m * Math.PI / 30, 172, 12, '#17332f'); c.fillStyle = '#e2573a'; c.beginPath(); c.arc(0, 0, 16, 0, 7); c.fill(); c.restore(); t.map.needsUpdate = true;
    t = canvas(512, 230, 'timer'); c = t.c; c.fillStyle = '#191c20'; c.fillRect(0, 0, 512, 230); const s = S.running ? (Date.now() - S.running.a) / 1000 : studied(dkey()).sum * 60; text(c, `${pad(s / 3600 | 0)}:${pad(s / 60 % 60 | 0)}`, 256, 100, 126, '#fff', 600, 'center'); text(c, S.running ? `${subj(S.running.s)?.name || ''} 공부 중` : '오늘 공부한 시간', 256, 194, 36, S.running ? '#ffcf70' : '#a9b4b1', 500, 'center'); t.map.needsUpdate = true; dirty = true;
  }
  async function frame() {
    const t = canvas(1200, 840, 'frame'), c = t.c; let im = null; try { im = S.frame && await picture(S.frame); } catch { }
    if (im) fit(c, im, 0, 0, 1200, 840); else { const g = c.createLinearGradient(0, 0, 0, 840); g.addColorStop(0, '#f6b98a'); g.addColorStop(1, '#fbe3bd'); c.fillStyle = g; c.fillRect(0, 0, 1200, 840); c.fillStyle = '#fff6df'; c.beginPath(); c.arc(820, 330, 110, 0, 7); c.fill();[['#c77b72', 470, 1], ['#8d5f74', 560, 2.2], ['#4c4a68', 670, 3.7]].forEach(([q, y, k]) => { c.fillStyle = q; c.beginPath(); c.moveTo(0, 840); for (let x = 0; x <= 1200; x += 20) c.lineTo(x, y + Math.sin(x / 170 + k) * 70 + Math.sin(x / 63 + k * 2) * 16); c.lineTo(1200, 840); c.fill(); }); text(c, '좋아하는 사진을 넣어 주세요', 600, 765, 52, '#fff', 500, 'center'); } t.map.needsUpdate = true; dirty = true;
  }
  function shadows() { if (R) { R.shadowMap.needsUpdate = true; dirty = true; } }

  /* ── 시선 ── */
  const TAU = Math.PI * 2, H = Math.PI / 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const index = (a = goal) => ((Math.round(a / H) % 4) + 4) % 4;
  function look(v) { const i = VIEWS.indexOf(v); goal = yaw + wrap(i * H - yaw); if (calm.matches) yaw = goal; vel = 0; dirty = true; hud(); }
  function turn(d) { goal = Math.round(goal / H) * H + d * H; if (calm.matches) yaw = goal; dirty = true; hud(); }
  const hud = () => document.dispatchEvent(new CustomEvent('view', { detail: VIEWS[index()] }));
  function pose() {
    const a = ((yaw / H) % 4 + 4) % 4, i = Math.floor(a), t = a - i, q = t * t * (3 - 2 * t), A = POSE[i % 4], B = POSE[(i + 1) % 4], m = j => A[j] + (B[j] - A[j]) * q;
    cam.position.set(Math.sin(yaw) * m(0), m(1), Math.cos(yaw) * m(0)); cam.rotation.set(m(2) * (cam.aspect < 1 ? .8 : 1), yaw, 0, 'YXZ');
  }
  function size() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; const hf = 74 * Math.PI / 180; cam.fov = Math.max(52, Math.min(88, 2 * Math.atan(Math.tan(hf / 2) / cam.aspect) * 180 / Math.PI)); cam.updateProjectionMatrix(); dirty = true; }
  const v3 = {};
  function place() {
    const w = el.clientWidth, h = el.clientHeight, still = Math.abs(yaw - goal) < .12 && !drag?.moved, cur = VIEWS[index(yaw)]; v3.t ||= new THREE.Vector3();
    for (const l of labels) { const on = S.room.labels && still && l.v === cur; if (on) { v3.t.copy(l.p).applyMatrix4(side[l.v].matrixWorld).project(cam); l.b.style.transform = `translate(${((v3.t.x + 1) / 2 * w).toFixed(1)}px,${((1 - v3.t.y) / 2 * h).toFixed(1)}px) translate(-50%,-50%)`; } if (l.on !== on) { l.on = on; l.b.classList.toggle('on', on); l.b.tabIndex = on ? 0 : -1; l.b.inert = !on; } }
  }
  const ray = new T.Raycaster(), pt = new T.Vector2();
  function hit(e) { const b = el.getBoundingClientRect(); pt.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(pt, cam); for (const h of ray.intersectObjects(scene.children, true)) { let o = h.object; while (o && !o.userData.act) o = o.parent; return o ? o.userData.act : null; } return null; }
  let last = 0, paused = false;
  function loop(now) {
    requestAnimationFrame(loop); if (document.hidden || paused) return; const dt = Math.min(.05, (now - last) / 1000), view = VIEWS[index(yaw)], anim = (playing && view === 'lp') || (parts.rain.visible && view === 'back');
    if (!drag && Math.abs(goal - yaw) > .0004) { yaw += (goal - yaw) * (1 - Math.exp(-dt * 6.5)); dirty = true; } else if (!drag && yaw !== goal) { yaw = goal; dirty = true; }
    if (!dirty && !tweens.length && !(anim && now - last > 30)) { if (!anim) last = now; return; } last = now; dirty = false;
    if (tweens.length) { const run = tweens; tweens = []; for (const t of run) { const k = Math.min(1, (now - t.t0) / t.ms); t.f(Math.max(0, k)); if (k < 1) tweens.push(t); else t.done?.(); } if (view === 'lp') R.shadowMap.needsUpdate = true; }
    if (playing) { spin += dt * 3.49; parts.disc.rotation.set(0, -spin, 0); parts.arm.rotation.y = Math.max(-.93, parts.arm.rotation.y - (parts.arm.rotation.y < -.6 ? dt * .00025 : 0)); }
    if (parts.rain.visible) canvas(1024, 1024, 'rain').map.offset.y += dt * (rainKind === 'rain' ? 1.5 : .1);
    pose(); R.render(scene, cam); place();
  }
  function init(canvasEl, box, handler) {
    el = canvasEl; labelBox = box; onAct = handler; R = new T.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'low-power' }); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    scene = new T.Scene(); scene.background = new T.Color('#1b2b29'); cam = new T.PerspectiveCamera(55, 1, .05, 30);
    parts.hemi = new T.HemisphereLight('#fff', '#a87850', 1.6); scene.add(parts.hemi); const p = parts.top = new T.PointLight('#fff1dc', 5, 9, 1.4); p.position.set(0, 2.5, .1); p.castShadow = true; p.shadow.mapSize.set(1024, 1024); p.shadow.radius = 5; p.shadow.bias = -.002; p.shadow.normalBias = .02; p.shadow.camera.near = .1; scene.add(p);
    parts.sun = new T.DirectionalLight('#fff', 1); parts.sun.position.set(.6, 1.6, 2); scene.add(parts.sun);
    build(); papers(); frame(); city(); size(); new ResizeObserver(size).observe(el);
    el.addEventListener('pointerdown', e => { if (drag) return; el.setPointerCapture?.(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, moved: false, lx: e.clientX, lt: e.timeStamp }; vel = 0; });
    el.addEventListener('pointermove', e => { if (!drag) { if (e.pointerType === 'mouse') el.style.cursor = hit(e) ? 'pointer' : 'grab'; return; } if (e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 9) drag.moved = true; if (drag.moved) { yaw = drag.yaw + dx / el.clientWidth * 1.75; vel = (e.clientX - drag.lx) / Math.max(1, e.timeStamp - drag.lt); drag.lx = e.clientX; drag.lt = e.timeStamp; dirty = true; } });
    el.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; dragged = d.moved; if (d.moved) { const from = Math.round(d.yaw / H); let n = Math.round((yaw + vel * .35) / H); if (n === from && Math.abs(yaw - d.yaw) > .22) n += Math.sign(yaw - d.yaw); goal = n * H; dirty = true; hud(); } });
    // 누르기는 click에서 처리한다: 터치 뒤에 따라오는 click이 방금 열린 화면을 건드리지 않고, 링크 열기도 허락된다.
    el.addEventListener('click', e => { if (dragged) return; const a = hit(e); if (a) onAct(a); });
    el.addEventListener('pointercancel', () => { drag = null; goal = Math.round(yaw / H) * H; dirty = true; });
    el.addEventListener('webglcontextlost', e => e.preventDefault()); el.addEventListener('webglcontextrestored', () => { redraw(); shadows(); });
    requestAnimationFrame(loop); shadows();
  }
  function restyle() { woodTex('wood', S.room.wood); woodTex('woodD', shade(S.room.wood, -.09)); woodTex('floor', shade(S.room.wood, .12), true); wallM.color.set(S.room.wall); dirty = true; }
  const redraw = () => { papers(); books(); covers(); frame(); city(); };
  return { init, look, turn, papers, clocks, books, covers, frame, city, restyle, redraw, playLP, stopLP, pull, putBack, paintCover, forget: id => delete pics[id], pause: v => { paused = v; dirty = true; }, get view() { return VIEWS[index()]; }, get playing() { return playing; }, _set: v => { look(v); yaw = goal; } };
})();
