// 저장소: 설정과 기록은 이 기기의 localStorage, 파일과 사진은 IndexedDB에 둔다.
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = m => { m = Math.round(m); return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };

const KEY = 'studyroom.v1';
// Claude 안의 미리보기에서는 다른 앱 열기와 오프라인 저장이 막혀 있다.
const PREVIEW = !!window.claude || self.origin === 'null' || /claude/.test(location.hostname);
const INSTALLED = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const DEFAULTS = () => ({
  room: { name: '나만의 공부방', wall: '#2f6660', wood: '#8a5636', labels: true, lamp: 'auto', openDirect: true },
  exam: { name: '수능', date: '2027-11-18' },
  goal: { min: 11, max: 14 },
  subjects: [
    { id: 'kor', name: '국어', color: '#d4533b' }, { id: 'math', name: '수학', color: '#2d6cb3' },
    { id: 'eng', name: '영어', color: '#d99a1c' }, { id: 'soc', name: '통합사회', color: '#7b58a6' },
    { id: 'sci', name: '통합과학', color: '#2c8c62' }],
  timetable: [
    ['07:00', '08:30', 'kor'], ['08:45', '10:15', 'kor'], ['10:30', '12:00', 'math'], ['12:00', '13:00', '', '점심'],
    ['13:00', '14:30', 'math'], ['14:45', '16:15', 'math'], ['16:30', '17:30', 'soc'], ['17:30', '18:00', 'eng'],
    ['18:00', '19:00', '', '저녁'], ['19:00', '20:30', 'math'], ['20:40', '21:40', 'sci'], ['21:40', '22:00', '', '밀린 것 정리, 하루 마감']
  ].map(([a, b, s, label], i) => ({ id: 't' + i, a, b, s, label: label || '' })),
  books: [
    ['kor', 'All of the KICE Origin', '김승리', '강', true], ['kor', 'Frame', '김승리', '강', false],
    ['math', '미친개념', '이미지', '강', true], ['math', 'New All In One 확통', '정상모', '강', false],
    ['math', '자이스토리 고3 대수', '', '단원', true], ['math', '자이스토리 고3 미적분Ⅰ', '', '단원', false],
    ['math', '매쓰플랫', '', '회', false], ['eng', '션티 월간지', '션티', '일', true],
    ['soc', '림잇 개념', '임정환', '강', true], ['sci', '더 가이던스 개념', '홍준용', '강', true]
  ].map(([s, title, author, unit, active], i) => ({ id: 'b' + i, s, title, author, unit, active, kind: 'lecture', url: '', file: '', fileName: '', page: 1, total: 0, done: 0 })),
  lps: [
    { id: 'rain', title: '빗소리', artist: '방 안의 소리', kind: 'synth', synth: 'rain', c: ['#26424f', '#8fb7c2'] },
    { id: 'wave', title: '밤바다', artist: '방 안의 소리', kind: 'synth', synth: 'wave', c: ['#17305e', '#e7cf9b'] },
    { id: 'fire', title: '모닥불', artist: '방 안의 소리', kind: 'synth', synth: 'fire', c: ['#5a1f1a', '#f08a3c'] },
    { id: 'brown', title: '낮은 소음', artist: '방 안의 소리', kind: 'synth', synth: 'brown', c: ['#3c3a37', '#b9a78f'] }],
  volume: 0.6, crackle: true, apple: { auto: true, play: '공부방 LP', stop: '' },
  window: { city: 'seoul', look: 'photo', weather: 'auto', custom: { name: '', tz: 'Asia/Seoul', lat: 37.5, lon: 127 }, photoDay: '', photoNight: '' },
  frame: '', links: [], bible: '',
  days: {}, events: [], notes: {}, sessions: [], running: null, lastBackup: ''
});
const S = (() => {
  const d = DEFAULTS();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v) for (const k in d) if (k in v) d[k] = (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) ? { ...d[k], ...v[k] } : v[k];
  } catch (e) { console.warn('저장된 내용을 읽지 못했어요', e); }
  return d;
})();
let saveFailed = false;
const listeners = [];
const onSave = f => listeners.push(f);
function save(...what) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; }
  catch (e) { if (!saveFailed) toast('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'); saveFailed = true; }
  listeners.forEach(f => f(what));
}

const Files = (() => {
  let p;
  const db = () => p ||= new Promise((ok, no) => {
    const r = indexedDB.open('studyroom', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => ok(r.result); r.onerror = () => { p = null; no(r.error); };
  });
  const run = async (mode, f) => {
    const t = (await db()).transaction('files', mode), q = f(t.objectStore('files'));
    return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
  };
  return {
    // 사파리는 IndexedDB 안의 Blob을 잃는 경우가 있어 바이트로 저장한다.
    async put(file) { const id = uid(), buf = await file.arrayBuffer(); await run('readwrite', s => s.put({ buf, type: file.type, name: file.name || '' }, id)); return id; },
    async get(id) { if (!id) return null; const v = await run('readonly', s => s.get(id)); return v ? { blob: new Blob([v.buf], { type: v.type }), name: v.name, type: v.type } : null; },
    del(id) { return id ? run('readwrite', s => s.delete(id)) : null; }
  };
})();

const subj = id => S.subjects.find(s => s.id === id);
const book = id => S.books.find(b => b.id === id);
// 그날만 바꾼 시간표가 있으면 그것을, 없으면 매일 쓰는 시간표를 쓴다. k = null이면 매일 쓰는 시간표.
const slots = (k = dkey()) => [...(k && S.days[k]?.table || S.timetable)].sort((a, b) => mins(a.a) - mins(b.a) || mins(a.b) - mins(b.b));
const clock = m => `${pad(m / 60 | 0)}:${pad(m % 60)}`;
const day = k => S.days[k] ||= { slots: {}, extra: [], closed: false };
const peek = k => S.days[k] || { slots: {}, extra: [], closed: false };
// 하루 할 일: 시간표 칸 + 시간표에 없는 추가 할 일
function tasksOf(k) {
  const d = peek(k);
  return [...slots(k).filter(t => t.s).map(t => ({ kind: 'slot', id: t.id, s: t.s, a: t.a, b: t.b, ...(d.slots[t.id] || { text: '', done: false }) })),
    ...d.extra.map(x => ({ kind: 'extra', ...x }))];
}
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function nowSlot() {
  const n = nowMin(), all = slots(), t = all.find(t => mins(t.a) <= n && n < mins(t.b));
  return t ? { t, now: true } : { t: all.find(t => mins(t.a) > n), now: false };
}
// 자정을 넘긴 기록은 날짜별로 나눠 센다.
function studied(k) {
  const a = +fromKey(k), b = +fromKey(addDays(k, 1)), out = {}; let sum = 0;
  const all = S.running ? [...S.sessions, { ...S.running, b: Date.now() }] : S.sessions;
  for (const x of all) { const m = (Math.min(x.b, b) - Math.max(x.a, a)) / 6e4; if (m > 0) { out[x.s] = (out[x.s] || 0) + m; sum += m; } }
  return { by: out, sum };
}
function setDone(k, t, done) {
  const d = day(k), it = t.kind === 'slot' ? (d.slots[t.id] ||= { text: '', done: false }) : d.extra.find(x => x.id === t.id);
  if (!it || it.done === done) return;
  it.done = done;
  const b = book(it.book);
  if (b) b.done = Math.max(0, b.done + (done ? 1 : -1));
  save('plan', 'books');
}
// 과목마다 '지금 하는 책'을 돌아가며 다음 분량을 제안한다. 비어 있는 칸만 채운다.
function propose(k) {
  const d = peek(k), next = {}, turn = {};
  tasksOf(k).forEach(t => { if (t.book && !t.done) next[t.book] = (next[t.book] || 0) + 1; });
  return slots(k).filter(t => t.s && !d.slots[t.id]?.text).map(t => {
    const list = S.books.filter(b => b.s === t.s && b.active && !(b.total && b.done + (next[b.id] || 0) >= b.total));
    if (!list.length) return null;
    const b = list[(turn[t.s] = (turn[t.s] ?? -1) + 1) % list.length];
    const n = b.done + (next[b.id] = (next[b.id] || 0) + 1);
    return { slot: t, book: b.id, text: `${b.title} ${n}${b.unit}` };
  }).filter(Boolean);
}
const dday = () => { const n = Math.round((fromKey(S.exam.date) - fromKey(dkey())) / 864e5); return n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : `D+${-n}`; };
// 외부로 나가는 주소만 통과시킨다. 앱 주소(shortcuts:// 등)는 허용하고 스크립트 주소는 막는다.
function safeUrl(u) {
  u = String(u || '').trim(); if (!u) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u) || /^[\w.-]+:\d/.test(u)) u = 'https://' + u;
  return /^(javascript|data|vbscript|blob|file):/i.test(u) ? '' : u;
}
// 단축어 하나에 앨범 이름을 넘겨 재생한다: shortcuts://run-shortcut?name=…&input=text&text=…
const shortcut = (name, text) => name ? `shortcuts://run-shortcut?name=${encodeURIComponent(name)}${text ? `&input=text&text=${encodeURIComponent(text)}` : ''}` : '';
const albumOf = l => (l.album || l.title || '').trim();
// 공유로 복사한 Apple Music 주소에서 방 안 플레이어 주소를 만든다. 넣을 수 없는 주소면 빈 글자를 준다.
function embedUrl(u) {
  const m = /https?:\/\/(?:embed\.|geo\.|beta\.)?music\.apple\.com\/((?:[a-z]{2}\/)?(?:album|playlist|song)\/[^\s"'<>?#]+)(?:\?([^\s"'<>#]*))?/i.exec(String(u || ''));
  if (!m) return '';
  const i = new URLSearchParams((m[2] || '').replace(/&amp;/g, '&')).get('i');
  return `https://embed.music.apple.com/${m[1]}?theme=light${/^\d+$/.test(i || '') ? `&i=${i}` : ''}`;
}
const isWeb = u => /^https?:/i.test(u);
let toastT;
function toast(m) { const e = document.getElementById('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); }
