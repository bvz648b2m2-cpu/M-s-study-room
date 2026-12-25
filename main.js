// 방을 켜고, 시계와 하늘과 지금 할 일을 맞춰 둔다.
function Hud() {
  const d = new Date(), ns = nowSlot(), t = ns.t, s = t && subj(t.s), v = t && peek(dkey()).slots[t.id], r = S.running;
  $('rname').textContent = S.room.name; document.title = S.room.name || '나만의 공부방'; $('rdate').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일 ${pad(d.getHours())}:${pad(d.getMinutes())}`; $('dday').textContent = `${S.exam.name} ${dday()}`;
  let a, b, c = '';
  if (r) { a = `${subj(r.s)?.name || ''} 공부 중`; b = `${hm((Date.now() - r.a) / 6e4)}째`; c = '<button class="btn go" data-h="stop">멈추기</button>'; }
  else if (!t) { const n = tasksOf(dkey()).filter(x => x.text && !x.done && !x.moved).length; a = '오늘 시간표가 끝났어요'; b = peek(dkey()).closed ? '푹 쉬고 내일 만나요' : n ? `남은 일 ${n}개 정리하고 마감하기` : '하루를 마감해요'; c = '<button class="btn" data-h="plan">플래너</button>'; }
  else { a = ns.now ? `지금 ${t.a}~${t.b}` : `다음 ${t.a}~${t.b}`; b = s ? `${s.name}${v?.text ? ` · ${v.text}` : ''}` : t.label; c = s ? `<button class="btn go" data-h="start" data-i="${esc(s.id)}">시작</button>` : '<button class="btn" data-h="plan">플래너</button>'; }
  $('now').innerHTML = `<div><small>${esc(a)}</small><b>${esc(b)}</b></div>${c}`;
}
async function tickCity() { await City.loadPhotos(); Room.city(); if (await City.fetchLive()) Room.city(); }
function onAct(a) {
  if (a.type === 'panel') Panels.open(a.id === 'books' ? 'settings' : a.id, a.id === 'books' ? { t: 'books' } : {});
  else if (a.type === 'book') Panels.tapBook(a.id);
  else if (a.type === 'lp') Room.playing === a.id ? Panels.stopLP() : Panels.play(S.lps.find(l => l.id === a.id));
  else if (a.type === 'lpstop') Panels.stopLP();
  else if (a.type === 'lamp') { S.room.lamp = S.room.lamp === 'on' ? 'off' : S.room.lamp === 'off' ? 'on' : (City.info().night > .45 ? 'off' : 'on'); save(); Room.city(); }
}
{
  document.addEventListener('view', e => document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-current', b.dataset.view === e.detail)));
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-turn],[data-view],[data-h],[data-p]'); if (!t) return; const d = t.dataset;
    if (d.turn) Room.turn(+d.turn); else if (d.view) Room.look(d.view); else if (d.h === 'start') Panels.startT(d.i); else if (d.h === 'stop') Panels.stopT(); else if (d.h === 'plan') Panels.open('planner'); else if (d.p && !t.closest('#sheet')) Panels.open(d.p);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') return Reader.on ? Reader.close() : Panels.close(); if (Panels.cur || Reader.on) return; if (e.key === 'ArrowLeft') Room.turn(1); if (e.key === 'ArrowRight') Room.turn(-1); });
  let ok = true; try { Room.init($('room'), $('tags'), onAct); } catch (e) { console.error(e); ok = false; toast('이 브라우저에서는 3D 방을 그리지 못했어요. 아래 메뉴는 쓸 수 있어요.'); }
  if (ok) {
    Room.look(['desk', 'lp', 'shelf', 'back'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'desk'); Hud(); tickCity(); onSave(w => { if (!w.includes('page') && !w.includes('notes')) { Room.papers(); Hud(); } });
    document.fonts?.load('600 40px "IBM Plex Sans KR"', '공부방').then(() => Promise.all([400, 500, 600, 700].map(w => document.fonts.load(`${w} 40px "IBM Plex Sans KR"`, JSON.stringify(S) + '플래너오늘할일묵상달력시간')))).then(Room.redraw).catch(() => { });
    let last = '', n = 0; const beat = () => { if (document.hidden) return; Panels.live(); const m = new Date().toTimeString().slice(0, 5); if (m !== last) { last = m; Hud(); Room.papers(); if (n++ % 2 === 0) tickCity(); } };
    setInterval(beat, 1000); document.addEventListener('visibilitychange', () => { last = ''; beat(); });
  } else Hud();
}
// 전용 주소에서는 앱을 통째로 저장해 두어 인터넷이 끊겨도 열리게 한다.
if (!PREVIEW && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('오프라인 저장을 켜지 못했어요', e));
