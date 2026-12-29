// 방 안의 물건을 누르면 열리는 화면들. data-b="경로"는 설정값과 바로 이어지는 입력칸이다.
const $ = id => document.getElementById(id);
const Panels = (() => {
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const sheet = $('sheet'); let cur = null, arg = {}, back = null;
  const KIND = { lecture: '강의', ebook: 'e북', file: '파일' };
  const get = p => p.split('.').reduce((o, k) => o?.[k], S);
  const put = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, q) => o[q], S)[l] = v; };
  const inp = (p, o = '') => `<input id="f-${p.replace(/\./g, '-')}" data-b="${p}" value="${esc(get(p))}" ${o}>`;
  const field = (name, p, o = '') => `<label class="f">${name}${inp(p, o)}</label>`;
  const sw = (name, p) => `<label class="sw"><input type="checkbox" id="f-${p.replace(/\./g, '-')}" data-b="${p}" ${get(p) ? 'checked' : ''}>${name}</label>`;
  const sel = (p, opts) => `<select id="f-${p.replace(/\./g, '-')}" data-b="${p}">${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(get(p)) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const subOpts = none => [...(none ? [['', none]] : []), ...S.subjects.map(s => [s.id, s.name])];
  const btn = (t, a, c = '', o = '') => `<button class="btn ${c}" data-a="${a}" ${o}>${t}</button>`;
  const del = (list, id, name) => `<button class="del" data-a="del" data-l="${list}" data-i="${id}" aria-label="${esc(name)} 지우기">${X}</button>`;
  const fileBtn = (t, a, acc, o = '') => `<label class="btn file">${t}<input type="file" id="u-${a}" data-u="${a}" accept="${acc}" ${o}></label>`;
  const HOWLINK = '<p class="hint gap2">Apple Music 앱에서 앨범을 열고 공유(Share), 링크 복사(Copy Link)를 누른 뒤 여기에 붙여 넣어요.</p>';
  const canCut = l => !PREVIEW && l.kind === 'apple' && !!S.apple.play && !!albumOf(l);
  const go = u => { const a = document.createElement('a'); a.href = u; document.body.append(a); a.click(); a.remove(); };
  const kdate = k => { const d = fromKey(k); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`; };
  const link = (u, t, c = 'btn go big') => { const s = safeUrl(u); return s ? `<a class="${c}" id="golink" href="${esc(s)}" ${isWeb(s) ? 'target="_blank" rel="noopener"' : ''}>${t}</a>` : ''; };
  const goalBar = k => { const m = studied(k).sum, max = Math.max(S.goal.max, S.goal.min, 1) * 60; return `<div class="bar" role="img" aria-label="공부 시간 ${hm(m)}"><i style="width:${Math.min(100, m / max * 100)}%"></i><u style="left:${S.goal.min * 60 / max * 100}%"></u></div><p class="hint">${hm(m)} 공부했어요. ${m >= S.goal.min * 60 ? (m >= S.goal.max * 60 ? '도전 목표까지 채웠어요.' : '최소 목표를 채웠으니 오늘은 성공이에요.') : `최소 목표 ${S.goal.min}시간까지 ${hm(S.goal.min * 60 - m)} 남았어요.`}</p>`; };

  const P = {
    planner: {
      title: () => '플래너', html() {
        const k = arg.k ||= dkey(), d = peek(k), today = k === dkey(), ns = nowSlot(), prop = arg.prop;
        const left = slots(k).map(t => { const s = subj(t.s), v = d.slots[t.id] || {}; if (!s) return `<div class="slot brk ${today && ns.now && ns.t === t ? 'on' : ''}"><time>${t.a}</time><span>${esc(t.label)}</span></div>`; const pr = prop?.find(p => p.slot.id === t.id); return `<div class="slot ${today && ns.now && ns.t === t ? 'on' : ''}" style="--c:${s.color}"><time>${t.a}</time><b>${esc(s.name)}</b><input id="s-${t.id}" data-slot="${t.id}" value="${esc(pr ? pr.text : v.text || '')}" placeholder="${pr ? '' : '할 일'}" ${pr ? 'readonly style="border-style:dashed;border-color:var(--hot)"' : ''} class="${v.done ? 'done' : ''}" aria-label="${t.a} ${esc(s.name)} 할 일"><input type="checkbox" id="c-${t.id}" data-chk="slot:${t.id}" ${v.done ? 'checked' : ''} ${pr ? 'disabled' : ''} aria-label="${esc(s.name)} 끝냄"></div>`; }).join('');
        if (arg.edit) return `<div class="row no"><h3 class="grow" style="margin:0">${kdate(k)} 시간 바꾸기</h3>${btn('다 바꿨어요', 'tdone', 'go')}</div><p class="hint gap2">여기서 바꾼 시간은 이날에만 적용돼요. 적어 둔 할 일은 그대로 남아요.</p>${timeRows(k)}
        <div class="row gap">${btn('매일 쓰는 시간표로 되돌리기', 'treset')}${btn(arg.sure ? '한 번 더 누르면 매일 이렇게 바뀌어요' : '매일 이 시간표로 쓰기', 'tdefault', arg.sure ? 'go' : '')}</div>`;
        const todo = tasksOf(k).filter(t => t.text && !t.done && !t.moved);
        return `<div class="row no"><button class="btn" data-a="day" data-n="-1" aria-label="전날">이전</button><h3 class="grow" style="margin:0;text-align:center">${kdate(k)}${today ? ' (오늘)' : ''}</h3><button class="btn" data-a="day" data-n="1" aria-label="다음 날">다음</button></div>
        <div class="cols gap2"><div><div class="row" style="margin-bottom:8px"><span class="hint grow">${d.table ? '이날만 다른 시간표예요.' : '매일 쓰는 시간표예요.'}</span>${btn('시간 바꾸기', 'tedit', '', prop ? 'disabled' : '')}</div>${left}</div><div>
        ${prop ? `<h3>이렇게 채워 볼까요?</h3><p class="hint">점선 칸이 제안이에요. 지금 하는 책의 다음 분량을 넣었어요.</p><div class="row gap2">${btn('이대로 넣기', 'propYes', 'go')}${btn('그만두기', 'propNo')}</div>` : btn('빈칸 채울 계획 제안받기', 'prop', 'deep big')}
        <h3 class="gap">공부 시간</h3>${goalBar(k)}
        <h3 class="gap">더 할 일</h3>${d.extra.map(x => `<div class="row no"><input type="checkbox" id="x-${x.id}" data-chk="extra:${x.id}" ${x.done ? 'checked' : ''} style="--c:${subj(x.s)?.color || ''}" aria-label="${esc(x.text)} 끝냄"><span class="grow" ${x.done ? 'style="text-decoration:line-through;color:var(--soft)"' : ''}>${esc(x.text)}</span><button class="del" data-a="xdel" data-i="${x.id}" aria-label="지우기">${X}</button></div>`).join('') || '<p class="hint">시간표에 없는 일이나 밀린 일이 여기 모여요.</p>'}
        <form data-form="extra" class="row no gap2"><input id="xt" class="grow" placeholder="할 일 추가" aria-label="할 일 추가"><button class="btn">추가</button></form>
        <h3 class="gap">하루 마감</h3>${d.closed ? `<p class="hint">이날은 마감했어요. 수고했어요.</p>${btn('다시 열기', 'reopen', 'gap2')}` : `<p class="hint">${todo.length ? `못 끝낸 일 ${todo.length}개를 다음 날로 옮기고 하루를 닫아요.` : '남은 일이 없어요. 하루를 닫을 수 있어요.'}</p>${btn(todo.length ? '옮기고 마감하기' : '마감하기', 'close', 'gap2')}`}
        </div></div>`;
      }
    },
    check: {
      title: () => '오늘 공부한 것', html() {
        const k = dkey(), st = studied(k), plan = {}; slots().forEach(t => t.s && (plan[t.s] = (plan[t.s] || 0) + mins(t.b) - mins(t.a))); const done = tasksOf(k).filter(t => t.text);
        return `<p class="num">${hm(st.sum)}</p><div class="gap2">${goalBar(k)}</div><h3 class="gap">과목별</h3>${S.subjects.map(s => { const m = st.by[s.id] || 0, p = plan[s.id] || 0; return `<div class="st"><b>${esc(s.name)}</b><div class="bar" style="--c:${s.color}"><i style="width:${Math.min(100, m / Math.max(p, m, 1) * 100)}%"></i></div><span>${hm(m)}${p ? ` / ${hm(p)}` : ''}</span></div>`; }).join('')}
        <h3 class="gap">끝낸 일</h3>${done.map(t => `<label class="sw"><input type="checkbox" id="k-${t.id}" data-chk="${t.kind}:${t.id}" ${t.done ? 'checked' : ''} style="--c:${subj(t.s)?.color || ''}">${esc(t.text)}</label>`).join('') || `<p class="hint">플래너에 할 일을 적으면 여기서 체크할 수 있어요.</p>${btn('플래너 열기', 'open', 'gap2', 'data-p="planner"')}`}`;
      }
    },
    timer: {
      title: () => '타이머', html() {
        const r = S.running, k = dkey(), list = S.sessions.filter(x => dkey(new Date(x.a)) === k).reverse();
        return `<div class="cols"><div>${r ? `<h3 style="color:${subj(r.s)?.color}">${esc(subj(r.s)?.name || '')} 공부 중</h3><p class="num" id="tick"></p>${btn('멈추고 기록하기', 'stop', 'go big gap2')}` : `<h3>어떤 과목을 시작할까요?</h3><div class="two">${S.subjects.map(s => `<button class="btn big" style="background:${s.color};color:#fff" data-a="start" data-i="${s.id}">${esc(s.name)}</button>`).join('')}</div>`}<h3 class="gap">오늘</h3>${goalBar(k)}</div>
        <div><h3>오늘 기록</h3>${list.map(x => { const t = v => { const d = new Date(v); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }; return `<div class="row no"><b class="grow" style="color:${subj(x.s)?.color}">${esc(subj(x.s)?.name || '지운 과목')}</b><span class="hint">${t(x.a)}부터 ${hm((x.b - x.a) / 6e4)}</span><button class="del" data-a="sdel" data-i="${x.a}" aria-label="기록 지우기">${X}</button></div>`; }).join('') || '<p class="hint">아직 기록이 없어요.</p>'}
        <h3 class="gap">깜빡했다면 직접 넣기</h3><form data-form="manual" class="row no"><select id="ms" aria-label="과목">${S.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><input id="mm" type="number" inputmode="numeric" min="1" max="900" placeholder="분" aria-label="분"><button class="btn" style="flex:none">추가</button></form></div></div>`;
      }
    },
    calendar: {
      title: () => '달력', html() {
        const s = arg.k ||= dkey(), m = arg.m ||= s.slice(0, 7), [y, mo] = m.split('-').map(Number), f = new Date(y, mo - 1, 1).getDay(), n = new Date(y, mo, 0).getDate(); let c = '';
        for (let i = 0; i < f; i++) c += '<i></i>'; for (let i = 1; i <= n; i++) { const k = `${m}-${pad(i)}`, ev = S.events.filter(e => e.d === k), h = studied(k).sum, ex = k === S.exam.date; c += `<button data-a="pick" data-k="${k}" class="${k === dkey() ? 't' : ''} ${k === s ? 'sel' : ''}" aria-label="${kdate(k)}">${i}${ex ? `<small class="ev">${esc(S.exam.name)}</small>` : ev.length ? `<small class="ev">${esc(ev[0].t)}</small>` : ''}${h >= 1 ? `<small class="h">${(h / 60).toFixed(1)}h</small>` : ''}</button>`; }
        return `<div class="cols"><div><div class="row no">${btn('이전', 'mon', '', 'data-n="-1"')}<h3 class="grow" style="margin:0;text-align:center">${y}년 ${mo}월</h3>${btn('다음', 'mon', '', 'data-n="1"')}</div><div class="cal gap2">${[...'일월화수목금토'].map(d => `<span>${d}</span>`).join('')}${c}</div></div>
        <div><h3>${kdate(s)}</h3>${s === S.exam.date ? `<p><b>${esc(S.exam.name)}</b></p>` : ''}${S.events.filter(e => e.d === s).map(e => `<div class="row no"><span class="grow">${esc(e.t)}</span>${del('events', e.id, e.t)}</div>`).join('') || '<p class="hint">일정이 없어요.</p>'}<form data-form="event" class="row no gap2"><input id="et" class="grow" placeholder="일정 추가" aria-label="일정 추가"><button class="btn">추가</button></form>${btn('이날 플래너 열기', 'open', 'gap2', `data-p="planner" data-k="${s}"`)}
        <h3 class="gap">${esc(S.exam.name)} ${dday()}</h3><p class="hint">${kdate(S.exam.date)}. 설정에서 바꿀 수 있어요.</p></div></div>`;
      }
    },
    med: {
      title: () => '묵상책', html() {
        const k = arg.k ||= dkey(), n = S.notes[k] || {}, old = Object.keys(S.notes).filter(x => x !== k && (S.notes[x].ref || S.notes[x].note)).sort().reverse();
        return `<div class="cols"><div><h3>${kdate(k)}${k === dkey() ? ' (오늘)' : ''}</h3>${[['ref', '오늘의 말씀', '예: 시편 23편 1~6절', 1], ['word', '마음에 남은 구절', '', 0], ['note', '묵상', '느낀 점을 자유롭게 적어요', 0], ['pray', '기도와 적용', '', 0]].map(([f, t, ph, one]) => `<label class="f gap2">${t}${one ? `<input id="n-${f}" data-note="${f}" value="${esc(n[f])}" placeholder="${ph}">` : `<textarea id="n-${f}" data-note="${f}" placeholder="${ph}">${esc(n[f])}</textarea>`}</label>`).join('')}</div>
        <div>${S.bible && safeUrl(S.bible) ? link(S.bible, '성경 열기', 'btn deep big') : ''}<label class="f gap2">성경 앱이나 사이트 주소${inp('bible', 'placeholder="https://" inputmode="url" autocapitalize="off"')}</label><h3 class="gap">지난 묵상</h3>${k !== dkey() ? btn('오늘로 돌아가기', 'npick', '', `data-k="${dkey()}"`) : ''}${old.map(x => `<button class="lk gap2" style="width:100%;text-align:left" data-a="npick" data-k="${x}"><span class="grow">${esc(S.notes[x].ref || S.notes[x].note.slice(0, 30))}<br><small class="hint">${kdate(x)}</small></span></button>`).join('') || '<p class="hint">적은 묵상이 날짜별로 여기 쌓여요.</p>'}</div></div>`;
      }
    },
    links: {
      title: () => '바로가기', html() {
        return `${S.links.map(l => link(l.url, esc(l.name || '이름 없음'), 'lk gap2') || `<div class="lk gap2">${esc(l.name || '이름 없음')} <span class="hint">주소를 넣어 주세요</span></div>`).join('') || '<p class="hint">인강 사이트나 자주 쓰는 앱을 넣어 두면 여기서 바로 열어요.</p>'}<h3 class="gap">바로가기 편집</h3>${linkEdit()}`;
      }
    },
    photo: { small: 1, title: () => '액자', html: () => `<p class="hint">좋아하는 사진을 고르면 방 앞 벽에 걸려요. 사진은 이 기기에만 저장돼요.</p><div class="row gap2">${fileBtn(S.frame ? '사진 바꾸기' : '사진 고르기', 'frame', 'image/*')}${S.frame ? btn('빼기', 'unframe') : ''}</div>` },
    lp: {
      title: () => 'LP', html() {
        const p = S.lps.find(l => l.id === Room.playing);
        return `<div class="row"><h3 class="grow" style="margin:0">${p ? `${esc(p.title)}이(가) 돌아가고 있어요` : '듣고 싶은 LP를 골라 주세요'}</h3>${p ? btn('바늘 올리기', 'lpstop') : ''}</div><div class="lps gap2">${S.lps.map(l => `<button data-a="lp" data-i="${l.id}"><canvas width="260" height="260" data-cover="${l.id}"></canvas><b>${esc(l.title)}</b><br>${esc(l.artist)}</button>`).join('')}</div><label class="f gap">소리 크기<input type="range" id="f-volume" data-b="volume" data-n min="0" max="1" step="0.05" value="${S.volume}"></label>${sw('지직거리는 바늘 소리', 'crackle')}<h3 class="gap">앨범 꽂기</h3>${lpEdit()}`;
      }
    },
    lpcard: {
      small: 1, title: () => S.lps.find(l => l.id === arg.id)?.title || 'LP', html() {
        const l = S.lps.find(l => l.id === arg.id);
        if (l.kind === 'embed') return `<p class="hint">${esc(l.artist)}</p>${embedUrl(l.url) ? btn('방 안에서 틀기', 'lp', 'go big gap2', `data-i="${l.id}"`) : '<p class="gap2"><b>앨범 주소를 넣으면 방 안에서 틀 수 있어요.</b></p>'}<div class="gap2">${lpFields(S.lps.indexOf(l))}</div>`;
        return `<p class="hint">${esc(l.artist)}</p>${canCut(l) ? `<a class="btn go big gap2" id="cut" href="${esc(shortcut(S.apple.play, albumOf(l)))}">이 앨범 재생하기</a><p class="hint gap2">음악이 나오면 왼쪽 위의 돌아가기를 눌러 방으로 와요. 판은 계속 돌고 있어요.</p>` : PREVIEW ? '<p class="hint gap2">이 미리보기에서는 단축어를 열 수 없어요. 앱을 전용 주소로 옮기면 LP를 누를 때 바로 재생돼요.</p>' : ''}<div class="row gap2">${btn('바로 재생 준비하기', 'open', '', 'data-p="applesetup"')}</div>${l.url && safeUrl(l.url) ? link(l.url, 'Apple Music에서 앨범 열기', `btn big gap2${canCut(l) ? '' : ' go'}`) : ''}<div class="gap2">${lpFields(S.lps.indexOf(l))}</div>`;
      }
    },
    applesetup: {
      title: () => 'Apple Music 바로 재생', html() {
        const l = S.lps.find(l => l.kind === 'apple' && albumOf(l) && albumOf(l) !== '새 앨범'), a = l ? albumOf(l) : '';
        return `<p>아이패드의 단축어 앱에 단축어를 하나만 만들면, 모든 앨범 LP가 이 단축어로 재생돼요. 처음 한 번만 하면 돼요.</p>
        <ol class="steps"><li>Apple Music에서 들을 앨범을 <b>보관함에 추가</b>해요. 보관함에 없는 앨범은 단축어가 찾지 못해요.</li><li><b>단축어</b> 앱에서 +를 눌러 새 단축어를 만들어요.</li><li>음악을 찾는 동작(영어로 Find Music)을 넣고, 필터를 <b>앨범</b>이 <b>단축어 입력</b>과 같음으로 맞춰요. 정렬에 앨범 트랙 번호가 있으면 그걸 골라요.</li><li>바로 아래에 음악을 재생하는 동작(Play Music)을 넣어요. 찾은 음악이 자동으로 연결돼요.</li><li>단축어 이름을 아래 칸과 똑같이 지어요.</li></ol>
        <div class="two">${field('재생 단축어 이름', 'apple.play')}${field('멈춤 단축어 이름 (없어도 돼요)', 'apple.stop')}</div>${sw('바늘이 내려오면 바로 재생하기', 'apple.auto')}<p class="hint">멈춤 단축어는 재생을 일시 정지하는 동작 하나만 넣으면 돼요. 이름을 적어 두면 바늘을 올릴 때 음악도 멈춰요.</p>
        <h3 class="gap">시험해 보기</h3><label class="f">보관함에 있는 앨범 이름<input id="ta-o" value="${esc(a)}" autocapitalize="off"></label><div class="row gap2">${PREVIEW ? '' : btn('지금 틀어 보기', 'cuttest', 'go')}${btn('시험 주소 복사', 'cutcopy', PREVIEW ? 'deep' : '')}</div><p class="hint gap2">복사한 주소를 아이패드 사파리 주소창에 붙여 넣고 열었을 때 앨범이 나오면 준비가 끝난 거예요.</p>`;
      }
    },
    window: { title: () => '창밖 도시', html: () => cityEdit() },
    book: {
      small: 1, title: () => '책', html() {
        const b = book(arg.id), i = S.books.indexOf(b), s = subj(b.s), f = b.kind === 'file', ok = f ? b.file : safeUrl(b.url), pct = b.total ? Math.min(100, b.done / b.total * 100) : 0;
        return `<div class="bk"><div class="cv" style="--c:${s?.color}">${esc(b.title)}</div><div class="grow"><h3>${esc(b.title)}</h3><p class="hint">${esc([s?.name, b.author].filter(Boolean).join(', '))}</p><div class="row no gap2"><button class="btn" data-a="done" data-n="-1" aria-label="진도 하나 줄이기">−</button><b>${b.done}${b.total ? ` / ${b.total}` : ''}${esc(b.unit)}</b><button class="btn" data-a="done" data-n="1" aria-label="진도 하나 늘리기">+</button></div>${b.total ? `<div class="bar gap2" style="--c:${s?.color}"><i style="width:${pct}%"></i></div>` : ''}</div></div>
        <div class="gap2">${ok ? (f ? btn('파일 펼치기', 'read', 'go big') : link(b.url, `${KIND[b.kind]} 열기`)) : ''}${S.running ? '' : btn(`${esc(s?.name || '')} 타이머 시작`, 'start', 'big gap2', `data-i="${b.s}"`)}</div>
        <h3 class="gap">이 책을 누르면 열릴 것</h3><div class="seg">${Object.entries(KIND).map(([k, n]) => `<button data-a="kind" data-k="${k}" aria-pressed="${b.kind === k}">${n}</button>`).join('')}</div>
        <div class="gap2">${f ? `<div class="row">${fileBtn(b.file ? '다른 파일로 바꾸기' : 'PDF나 사진 고르기', 'book', 'application/pdf,.pdf,image/*')}<span class="hint grow">${esc(b.fileName)}</span></div>` : `${inp(`books.${i}.url`, `placeholder="${b.kind === 'ebook' ? 'e북 주소나 앱 주소' : '강의 주소'}를 붙여 넣어 주세요" aria-label="주소" inputmode="url" autocapitalize="off" data-re`)}`}</div>
        <div class="row gap">${btn('책 정보 고치기', 'open', '', 'data-p="settings" data-t="books"')}</div>`;
      }
    },
    settings: {
      title: () => '설정', html() { const t = arg.t ||= 'room'; return TABS[t][1](); },
      tabs: () => `<div class="tabs" role="group" aria-label="설정 종류">${Object.entries(TABS).map(([k, [n]]) => `<button data-a="tab" data-k="${k}" aria-pressed="${(arg.t || 'room') === k}">${n}</button>`).join('')}</div>`
    }
  };
  const row = (a, ...b) => `<div class="row no gap2">${a}${b.join('')}</div>`;
  // 시간은 고르는 순간 끝나는 목록으로 받는다: 아이패드의 시간 휠은 돌리는 도중에 화면이 바뀌면 닫힌다
  const pick = (id, part, v, name) => { const n = part === 'h' ? 24 : 12, l = Array.from({ length: n }, (_, i) => part === 'h' ? i : i * 5); if (!l.includes(v)) l.push(v); return `<select id="t-${id}-${part}" data-tm="${id}" aria-label="${name} ${part === 'h' ? '시' : '분'}">${l.sort((a, b) => a - b).map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${pad(x)}${part === 'h' ? '시' : '분'}</option>`).join('')}</select>`; };
  const timeRows = k => {
    const list = k ? S.days[k].table : S.timetable, base = k ? `days.${k}.table.` : 'timetable.', all = slots(k), study = all.reduce((a, t) => a + (t.s ? Math.max(0, mins(t.b) - mins(t.a)) : 0), 0);
    return `<div class="row"><b class="grow">공부 ${hm(study)}</b><label class="sw"><input type="checkbox" id="shift-o" data-shift ${arg.shift ? 'checked' : ''}>뒤 일정도 같이 밀기</label></div>` + all.map((t, n) => {
      const p = `${base}${list.indexOf(t)}.`, a = mins(t.a), b = mins(t.b), prev = all[n - 1], bad = b <= a ? '끝나는 시각이 시작보다 빨라요.' : prev && mins(prev.b) > a ? '앞 일정과 시간이 겹쳐요.' : '';
      return `<div class="trow"><div class="tm">${pick(`${t.id}-a`, 'h', a / 60 | 0, '시작')}${pick(`${t.id}-a`, 'm', a % 60, '시작')}<span>~</span>${pick(`${t.id}-b`, 'h', b / 60 | 0, '끝')}${pick(`${t.id}-b`, 'm', b % 60, '끝')}</div><div class="row no">${sel(p + 's', subOpts('공부 아님')).replace('data-b', `data-tsub="${t.id}" data-re aria-label="과목" data-b`)}${t.s ? '' : inp(p + 'label', 'placeholder="이름" aria-label="칸 이름"')}<button class="del" data-a="tdel" data-i="${t.id}" aria-label="${t.a} 칸 지우기">${X}</button></div>${bad ? `<p class="bad">${bad}</p>` : ''}</div>`;
    }).join('') + `<div class="gap2">${btn('칸 추가', 'tadd')}</div>`;
  };
  const tkey = () => cur === 'planner' ? arg.k : null, tlist = () => tkey() ? S.days[tkey()].table : S.timetable;
  function setTime(id, end) {
    const t = tlist().find(x => x.id === id), v = +$(`t-${id}-${end}-h`).value * 60 + +$(`t-${id}-${end}-m`).value, old = mins(t[end]), by = v - old; if (!by) return;
    if (!arg.shift) { t[end] = clock(v); return; }
    // 시작을 옮기면 이 칸과 뒤 칸이, 끝을 옮기면 뒤 칸만 같은 만큼 움직인다
    const from = mins(t.a), move = tlist().filter(x => x !== t && (mins(x.a) > from)), ends = [...move, ...(end === 'a' ? [t] : [])];
    if (ends.some(x => mins(x.b) + by > 1439 || mins(x.a) + by < 0)) return toast('밀면 하루를 넘어가서 바꾸지 않았어요.');
    ends.forEach(x => { x.a = clock(mins(x.a) + by); x.b = clock(mins(x.b) + by); }); if (end === 'b') t.b = clock(v);
  }
  const linkEdit = () => S.links.map((l, i) => row(inp(`links.${i}.name`, 'placeholder="이름" aria-label="이름" style="flex:1"'), inp(`links.${i}.url`, 'placeholder="주소" aria-label="주소" inputmode="url" autocapitalize="off" style="flex:2"'), del('links', l.id, l.name))).join('') + `<div class="gap2">${btn('바로가기 추가', 'add', '', 'data-l="links"')}</div><p class="hint gap2">사이트는 주소를 그대로 넣어요. 아이패드 앱은 단축어 앱에서 앱 열기 단축어를 만든 뒤 shortcuts://run-shortcut?name=단축어이름 으로 넣으면 열려요.</p>`;
  const lpFields = i => { const l = S.lps[i], p = `lps.${i}.`; return `<div class="two">${field('앨범 이름', p + 'title')}${field('가수', p + 'artist')}</div>${l.kind === 'synth' ? '' : `<label class="f gap2">소리 내는 방법${sel(p + 'kind', [['apple', 'Apple Music 앱에서 재생 (단축어)'], ['embed', 'Apple Music 방 안에서 재생 (시험 중)'], ['file', '내 음악 파일']]).replace('data-b', 'data-re data-b')}</label>${l.kind === 'file' ? `<div class="row gap2">${fileBtn(l.file ? '음악 바꾸기' : '음악 파일 고르기', 'music', 'audio/*,.mp3,.m4a,.aac,.wav', `data-i="${l.id}"`)}<span class="hint">${esc(l.fileName || '')}</span></div>` : l.kind === 'embed' ? `<div class="gap2">${field('앨범 주소', p + 'url', 'placeholder="https://music.apple.com/" inputmode="url" autocapitalize="off" data-re')}</div>${l.url && !embedUrl(l.url) ? '<p class="bad gap2">이 주소로는 틀 수 없어요. 앨범이나 플레이리스트의 공유 링크를 넣어 주세요.</p>' : HOWLINK}` : `<div class="gap2">${field('보관함에 보이는 이름이 다르면', p + 'album', 'placeholder="비우면 앨범 이름으로 찾아요"')}</div><div class="gap2">${field('앨범 주소 (없어도 돼요)', p + 'url', 'placeholder="https://music.apple.com/" inputmode="url" autocapitalize="off"')}</div>`}`}<div class="row gap2">${fileBtn('재킷 사진 넣기', 'cover', 'image/*', `data-i="${l.id}"`)}<button class="btn" data-a="del" data-l="lps" data-i="${l.id}">이 LP 빼기</button></div>`; };
  const lpEdit = () => S.lps.map((l, i) => l.kind === 'synth' ? '' : `<div class="item">${lpFields(i)}</div>`).join('') + `<div class="row gap2">${btn('앨범 추가', 'add', 'deep', 'data-l="lps"')}${btn('Apple Music 바로 재생 준비', 'open', '', 'data-p="applesetup"')}</div>`;
  const cityEdit = () => {
    const w = S.window, t = z => { try { return new Intl.DateTimeFormat('ko-KR', { timeZone: z, hour: 'numeric', minute: '2-digit' }).format(new Date()); } catch { return ''; } };
    return `<p class="hint">창밖이 그 도시의 지금 시각을 따라가요.</p><div class="cities gap2">${[...Object.entries(CITIES).map(([k, c]) => [k, c.name, t(c.tz)]), ['custom', w.custom.name || '직접 정하기', w.custom.name ? t(w.custom.tz) : '다른 도시']].map(([k, n, s]) => `<button data-a="city" data-k="${k}" aria-pressed="${w.city === k}">${esc(n)}<small>${s}</small></button>`).join('')}</div>
    ${w.city === 'custom' ? `<div class="two gap2">${field('도시 이름', 'window.custom.name')}<label class="f">시간대${sel('window.custom.tz', (Intl.supportedValuesOf?.('timeZone') || ['Asia/Seoul', 'Europe/Paris', 'America/New_York']).map(z => [z, z]))}</label>${field('위도', 'window.custom.lat', 'data-n type="number" step="any"')}${field('경도', 'window.custom.lon', 'data-n type="number" step="any"')}</div>` : ''}
    ${w.city === 'custom' ? '' : `<label class="f gap">창밖 모습${sel('window.look', [['photo', '실제 도시 사진'], ['draw', '일러스트']])}</label>${w.look === 'photo' ? `<p class="hint gap2">낮, 노을, 밤 사진이 그 도시의 해를 따라 바뀌어요. 사진: Unsplash의 ${CITIES[w.city].by}</p>` : ''}`}
    <label class="f gap">날씨${sel('window.weather', [['auto', '실제 날씨 따라가기'], ...Object.entries(WEATHER)])}</label><p class="hint gap2">${w.weather !== 'auto' ? '고른 날씨로 보여요.' : City.info().isLive ? '실제 날씨를 받아왔어요.' : '지금은 실제 날씨를 받아오지 못해 맑은 하늘로 보여요.'}</p>
    <h3 class="gap">내 사진으로 바꾸기</h3><p class="hint">직접 고른 사진을 넣으면 창밖에 그 사진이 보여요. 밤 사진까지 넣으면 그 도시가 밤일 때 바뀌어요.</p><div class="row gap2">${fileBtn(w.photoDay ? '낮 사진 바꾸기' : '낮 사진 넣기', 'photoDay', 'image/*')}${fileBtn(w.photoNight ? '밤 사진 바꾸기' : '밤 사진 넣기', 'photoNight', 'image/*')}${w.photoDay || w.photoNight ? btn('내 사진 빼기', 'nophoto') : ''}</div>`;
  };
  const TABS = {
    room: ['방', () => `<div class="two">${field('방 이름', 'room.name')}<label class="f">스탠드${sel('room.lamp', [['auto', '밤이면 켜기'], ['on', '항상 켜기'], ['off', '끄기']])}</label></div><div class="row gap2"><label class="sw">벽 색${inp('room.wall', 'type="color"')}</label><label class="sw">나무 색${inp('room.wood', 'type="color"')}</label></div>${sw('물건 이름표 보이기', 'room.labels')}${sw('책을 누르면 바로 열기', 'room.openDirect')}<h3 class="gap">액자 사진</h3><div class="row">${fileBtn(S.frame ? '사진 바꾸기' : '사진 고르기', 'frame', 'image/*')}${S.frame ? btn('빼기', 'unframe') : ''}</div>`],
    goal: ['시험과 목표', () => `<div class="two">${field('시험 이름', 'exam.name')}${field('시험 날짜', 'exam.date', 'type="date"')}${field('최소 목표 (시간)', 'goal.min', 'data-n type="number" min="0" max="24" step="0.5"')}${field('도전 목표 (시간)', 'goal.max', 'data-n type="number" min="0" max="24" step="0.5"')}</div><p class="hint gap2">최소 목표를 채우면 그날은 성공으로 표시돼요.</p>`],
    subjects: ['과목', () => S.subjects.map((s, i) => row(inp(`subjects.${i}.color`, 'type="color" aria-label="색"'), inp(`subjects.${i}.name`, 'aria-label="과목 이름"'), del('subjects', s.id, s.name))).join('') + `<div class="gap2">${btn('과목 추가', 'add', '', 'data-l="subjects"')}</div>`],
    time: ['시간표', () => `<p class="hint">매일 쓰는 시간표예요. 하루만 다르게 하려면 플래너에서 그날의 시간 바꾸기를 눌러요.</p>${timeRows(null)}`],
    books: ['책장', () => '<p class="hint">숫자 칸은 끝낸 양, 전체 양, 단위 순서예요. 전체 양을 넣으면 책등과 책 화면에 진도 막대가 생겨요.</p>' + S.books.map((b, i) => { const p = `books.${i}.`; return `<div class="item"><div class="row no">${inp(p + 'title', 'aria-label="책 이름" style="flex:2"')}${inp(p + 'author', 'placeholder="선생님" aria-label="선생님" style="flex:1"')}${del('books', b.id, b.title)}</div><div class="row no gap2"><div class="grow">${sel(p + 's', subOpts()).replace('data-b', 'aria-label="과목" data-b')}</div><div class="grow">${inp(p + 'done', 'data-n type="number" min="0" aria-label="끝낸 양"')}</div><span>/</span><div class="grow">${inp(p + 'total', 'data-n type="number" min="0" aria-label="전체 양"')}</div><div class="grow">${inp(p + 'unit', 'aria-label="단위"')}</div></div><div class="row">${sw('지금 하는 책', p + 'active')}<span class="grow"></span>${btn('열릴 것 정하기', 'open', '', `data-p="book" data-i="${b.id}"`)}</div></div>`; }).join('') + `<div class="gap2">${btn('책 추가', 'add', 'deep', 'data-l="books"')}</div>`],
    lp: ['LP', () => `<label class="f">소리 크기<input type="range" id="f-volume" data-b="volume" data-n min="0" max="1" step="0.05" value="${S.volume}"></label>${sw('지직거리는 바늘 소리', 'crackle')}${lpEdit()}<h3 class="gap">기본 소리</h3>${S.lps.filter(l => l.kind === 'synth').map(l => row(`<span class="grow">${esc(l.title)}</span>`, del('lps', l.id, l.title))).join('')}`],
    window: ['창문', cityEdit], links: ['바로가기', linkEdit],
    backup: ['백업', () => `${!PREVIEW && !INSTALLED && navigator.maxTouchPoints > 1 ? '<p><b>먼저 홈 화면에 추가해 주세요.</b> 사파리에서 공유, 홈 화면에 추가를 누르면 돼요. 사파리에서 적은 기록은 홈 화면 앱으로 옮겨지지 않으니, 아이콘으로 연 뒤에 쓰기 시작하는 게 좋아요.</p>' : ''}<p>기록은 이 기기의 이 브라우저에만 저장돼요. 가끔 백업해 두면 기기를 바꾸거나 기록이 지워져도 되돌릴 수 있어요. 넣은 사진, PDF, 음악은 백업에 들어가지 않아요.</p><p class="hint gap2">${S.lastBackup ? `마지막 백업: ${kdate(S.lastBackup)}` : '아직 백업한 적이 없어요.'}</p><div class="row gap2">${btn('백업 글자 복사', 'copy', 'deep')}${PREVIEW ? '' : btn('파일로 저장', 'export')}</div><h3 class="gap">되돌리기</h3><textarea id="restore-o" placeholder="복사해 둔 백업 글자를 붙여 넣어 주세요" aria-label="백업 글자"></textarea><div class="row gap2">${btn('이 내용으로 되돌리기', 'restore')}${fileBtn('백업 파일 고르기', 'restore', '.json,application/json')}</div>`]
  };

  function render(keep = true) {
    const p = P[cur]; if (!p) return; const top = keep ? $('body')?.scrollTop : 0, f = keep && document.activeElement?.id; sheet.className = p.small ? 'small' : '';
    sheet.innerHTML = `<header>${back ? '<button class="btn" data-a="back">뒤로</button>' : ''}<h2 id="stitle">${esc(p.title())}</h2><button class="x" data-a="x" aria-label="닫기">${X}</button></header>${p.tabs ? p.tabs() : ''}<div id="body">${p.html()}</div>`;
    $('body').scrollTop = top || 0; if (f) $(f)?.focus({ preventScroll: true }); sheet.querySelectorAll('[data-cover]').forEach(c => { const l = S.lps.find(l => l.id === c.dataset.cover), x = c.getContext('2d'); Room.paintCover(x, l, 260); if (l.cover) Files.get(l.cover).then(f => f && createImageBitmap(f.blob)).then(im => im && x.drawImage(im, 0, 0, 260, 260)).catch(() => { }); }); live();
  }
  let from = null;
  function open(id, a = {}, b = null) { if (!cur) from = document.activeElement; cur = id; arg = a; back = b; $('veil').hidden = sheet.hidden = false; render(false); sheet.focus({ preventScroll: true }); }
  function close() { if (!cur) return; document.activeElement?.blur?.(); cur = null; sheet.hidden = $('veil').hidden = true; sheet.innerHTML = ''; Room.putBack(); from?.focus?.({ preventScroll: true }); }
  function live() { const t = $('tick'); if (t && S.running) { const s = (Date.now() - S.running.a) / 1000; t.textContent = `${s / 3600 | 0}:${pad(s / 60 % 60 | 0)}:${pad(s % 60 | 0)}`; } }

  let rt; const refresh = () => { clearTimeout(rt); rt = setTimeout(() => { Room.restyle(); Room.redraw(); Hud(); }, 250); };
  const NEW = { links: () => ({ name: '', url: '' }), subjects: () => ({ name: '새 과목', color: '#4b8f9e' }), books: () => ({ s: S.subjects[0]?.id || '', title: '새 책', author: '', unit: '강', active: true, kind: 'lecture', url: '', file: '', fileName: '', page: 1, total: 0, done: 0 }), lps: () => ({ title: '새 앨범', artist: '', kind: 'apple', album: '', url: '', cover: '', file: '', c: [['#1f4a45', '#f0c36a'], ['#7a2e3a', '#f3d9c4'], ['#22335c', '#e7a0a8'], ['#a5522f', '#f7e3b8']][S.lps.length % 4] }) };
  const startT = s => { if (S.running) stopT(); S.running = { s, a: Date.now() }; save('time'); toast(`${subj(s)?.name || ''} 공부를 시작했어요.`); Room.papers(); Hud(); };
  const stopT = () => { const r = S.running; if (!r) return; S.running = null; const b = Date.now(); if (b - r.a > 2e4) { S.sessions.push({ ...r, b }); toast(`${subj(r.s)?.name || ''} ${hm((b - r.a) / 6e4)} 기록했어요.${b - r.a > 144e5 ? ' 4시간이 넘었으니 맞는지 확인해 주세요.' : ''}`); } else toast('너무 짧아서 기록하지 않았어요.'); save('time'); Room.papers(); Hud(); };
  const backupText = () => JSON.stringify({ app: 'studyroom', v: 1, at: dkey(), data: S });
  function restore(t) { try { const j = JSON.parse(t); if (j.app !== 'studyroom' || !Array.isArray(j.data?.books) || !Array.isArray(j.data?.subjects)) throw 0; const d = DEFAULTS(); for (const k in d) if (k in j.data && typeof j.data[k] === typeof d[k] || j.data[k] && d[k] === null) S[k] = j.data[k]; save(); refresh(); render(); toast('백업한 내용으로 되돌렸어요.'); } catch { toast('백업 내용을 읽지 못했어요. 글자가 모두 들어갔는지 확인해 주세요.'); } }

  let armed = null;
  const A = {
    x: close, back: () => { const b = back; open(b.id, b.arg); }, open: e => open(e.p, { k: e.k, t: e.t, id: e.i }, { id: cur, arg }), tab: e => { arg.t = e.k; render(false); },
    tedit: () => { day(arg.k).table ||= slots(arg.k).map(t => ({ ...t })); arg.edit = true; arg.shift = false; save(); render(false); },
    tdone: () => { const d = day(arg.k), same = JSON.stringify(slots(arg.k)) === JSON.stringify(slots(null)); if (same) delete d.table; arg.edit = arg.sure = false; save(); render(false); if (!same) toast('이날 시간표를 바꿨어요.'); },
    treset: () => { day(arg.k).table = slots(null).map(t => ({ ...t })); arg.sure = false; save(); render(); toast('매일 쓰는 시간표로 되돌렸어요.'); },
    tdefault: () => { if (!arg.sure) { arg.sure = true; return render(); } S.timetable = slots(arg.k).map(t => ({ ...t })); delete day(arg.k).table; arg.edit = arg.sure = false; save(); render(false); toast('이제 매일 이 시간표를 써요.'); },
    tadd: () => { const l = slots(tkey()).at(-1), a = Math.min(l ? mins(l.b) : 540, 1380), t = { id: uid(), a: clock(a), b: clock(Math.min(1439, a + 60)), s: S.subjects[0]?.id || '', label: '' }; tlist().push(t); save(); render(); refresh(); },
    tdel: e => {
      const k = tkey(), l = tlist(), n = l.findIndex(x => x.id === e.i), t = l[n]; if (n < 0) return; l.splice(n, 1);
      const v = k && peek(k).slots[t.id]; if (v?.text) { S.days[k].extra.push({ id: uid(), s: t.s, ...v }); delete S.days[k].slots[t.id]; toast('적어 둔 할 일은 더 할 일로 옮겼어요.'); }
      save(); render(); refresh();
    },
    day: e => { arg.k = addDays(arg.k, +e.n); arg.prop = null; render(false); },
    prop: () => { const p = propose(arg.k); if (!p.length) return toast('채울 빈칸이 없어요. 책장에서 지금 하는 책을 켜 두면 제안할 수 있어요.'); arg.prop = p; render(); },
    propYes: () => { const d = day(arg.k); arg.prop.forEach(p => d.slots[p.slot.id] = { text: p.text, book: p.book, done: false }); arg.prop = null; save(); render(); toast('계획을 넣었어요. 칸을 눌러 고칠 수 있어요.'); }, propNo: () => { arg.prop = null; render(); },
    xdel: e => { const d = day(arg.k); d.extra = d.extra.filter(x => x.id !== e.i); save(); render(); },
    close: () => { const d = day(arg.k), n = day(addDays(arg.k, 1)); let c = 0; tasksOf(arg.k).forEach(t => { if (!t.text || t.done || t.moved) return; const it = t.kind === 'slot' ? d.slots[t.id] : d.extra.find(x => x.id === t.id); it.moved = true; n.extra.push({ id: uid(), s: t.s, text: t.text, book: t.book, done: false }); c++; }); d.closed = true; save(); render(); toast(c ? `${c}개를 다음 날로 옮기고 마감했어요.` : '하루를 마감했어요. 수고했어요.'); }, reopen: () => { day(arg.k).closed = false; save(); render(); },
    start: e => { startT(e.i); render(); }, stop: () => { stopT(); render(); }, sdel: e => { S.sessions = S.sessions.filter(x => x.a !== +e.i); save(); render(); },
    mon: e => { const [y, m] = arg.m.split('-').map(Number); arg.m = dkey(new Date(y, m - 1 + +e.n, 1)).slice(0, 7); render(); }, pick: e => { arg.k = e.k; render(); }, npick: e => { arg.k = e.k; render(false); },
    unframe: () => { Files.del(S.frame)?.catch(() => { }); S.frame = ''; save(); render(); Room.frame(); },
    lp: e => { const l = S.lps.find(l => l.id === e.i); close(); play(l); }, lpstop: () => { stopLP(); render(); },
    city: e => { S.window.city = e.k; save(); render(); tickCity(); }, nophoto: () => { Files.del(S.window.photoDay)?.catch(() => { }); Files.del(S.window.photoNight)?.catch(() => { }); S.window.photoDay = S.window.photoNight = ''; save(); render(); tickCity(); },
    done: e => { const b = book(arg.id); b.done = Math.max(0, b.done + +e.n); if (b.total) b.done = Math.min(b.total, b.done); save(); render(); refresh(); }, kind: e => { book(arg.id).kind = e.k; save(); render(); }, read: () => Reader.open(book(arg.id)),
    cuttest: () => { const a = $('ta-o').value.trim(); if (!a) return toast('보관함에 있는 앨범 이름을 적어 주세요.'); go(shortcut(S.apple.play, a)); },
    cutcopy: async () => { const a = $('ta-o').value.trim(); if (!a) return toast('보관함에 있는 앨범 이름을 적어 주세요.'); const u = shortcut(S.apple.play, a); try { await navigator.clipboard.writeText(u); toast('주소를 복사했어요.'); } catch { $('ta-o').value = u; $('ta-o').select(); toast('칸에 나온 주소를 직접 복사해 주세요.'); } },
    add: e => { S[e.l].push({ id: uid(), ...NEW[e.l]() }); save(); render(); refresh(); },
    del: (e, el) => {                                            // 두 번 눌러야 지워진다
      if (armed !== el) { armed = el; el.style.background = 'var(--hot)'; el.style.color = '#fff'; toast('한 번 더 누르면 지워요.'); return setTimeout(() => { if (armed === el) { armed = null; el.style.background = el.style.color = ''; } }, 3000); }
      armed = null; const it = S[e.l].find(x => x.id === e.i); if (e.l === 'subjects') { if (S.subjects.length < 2) return toast('과목은 하나 이상 있어야 해요.'); if (S.books.some(b => b.s === e.i) || [S.timetable, ...Object.keys(S.days).filter(k => k >= dkey()).map(k => S.days[k].table || [])].some(l => l.some(t => t.s === e.i))) return toast('이 과목을 쓰는 책이나 시간표 칸을 먼저 바꿔 주세요.'); }
      if (e.l === 'lps' && Room.playing === e.i) stopLP(); [it.file, it.cover].forEach(f => f && Files.del(f).catch(() => { })); S[e.l] = S[e.l].filter(x => x !== it); save(); if (cur === 'lpcard') close(); else render(); refresh();
    },
    copy: async () => { try { await navigator.clipboard.writeText(backupText()); S.lastBackup = dkey(); save(); render(); toast('복사했어요. 메모 앱에 붙여 넣어 보관해 주세요.'); } catch { const t = $('restore-o'); t.value = backupText(); t.select(); toast('아래 칸의 글자를 직접 복사해 주세요.'); } },
    export: async () => {
      const f = new File([backupText()], `공부방-백업-${dkey()}.json`, { type: 'application/json' });
      if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); S.lastBackup = dkey(); save(); render(); } catch (e) { if (e.name !== 'AbortError') toast('저장 창을 열지 못했어요. 백업 글자 복사를 써 주세요.'); } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); S.lastBackup = dkey(); save(); render(); }, restore: () => restore($('restore-o').value)
  };
  sheet.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b.dataset, b); });
  sheet.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target.dataset.form, v = id => $(id).value.trim();
    if (f === 'extra' && v('xt')) { day(arg.k).extra.push({ id: uid(), s: '', text: v('xt'), done: false }); save(); render(); $('xt').focus(); }
    if (f === 'event' && v('et')) { S.events.push({ id: uid(), d: arg.k, t: v('et') }); save(); render(); $('et').focus(); }
    if (f === 'manual') { const m = +v('mm'); if (!(m > 0 && m <= 900)) return toast('몇 분 공부했는지 적어 주세요.'); const b = Date.now(); S.sessions.push({ s: $('ms').value, a: b - m * 6e4, b }); save(); render(); toast('기록에 넣었어요.'); }
  });
  sheet.addEventListener('input', e => {
    const t = e.target, d = t.dataset;
    if (d.note) { (S.notes[arg.k] ||= {})[d.note] = t.value; save('notes'); }
    else if (d.slot !== undefined && !t.readOnly) { const s = day(arg.k).slots[d.slot] ||= { text: '', done: false }; s.text = t.value; delete s.book; delete s.moved; save('plan'); refresh(); }
    else if (d.b && t.type !== 'checkbox' && t.tagName !== 'SELECT') { if ('n' in d) { if (t.value === '' || !isFinite(+t.value)) return; put(d.b, +t.value); } else { if (/exam\.date/.test(d.b) && !t.value) return; put(d.b, t.value); } save(); if (d.b === 'volume') Sound.volume(S.volume); else refresh(); if (d.b.startsWith('window')) tickCity(); }
  });
  // 아이패드 키보드가 닫힌 뒤 화면이 밀려 있지 않게 되돌린다
  sheet.addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) scrollTo(0, 0); }, 80));
  sheet.addEventListener('change', async e => {
    const t = e.target, d = t.dataset;
    if (d.tm) { const i = d.tm.lastIndexOf('-'); setTime(d.tm.slice(0, i), d.tm.slice(i + 1)); save(); render(); refresh(); return; }
    if ('shift' in d) { arg.shift = t.checked; return; }
    if (d.tsub && tkey()) { const v = peek(arg.k).slots[d.tsub]; if (v?.book && !v.done && book(v.book)?.s !== t.value) delete S.days[arg.k].slots[d.tsub]; }   // 자동으로 넣은 다른 과목 분량은 비운다
    if (d.chk) { const [kind, id] = d.chk.split(':'); setDone(arg.k || dkey(), { kind, id }, t.checked); render(); refresh(); }
    else if (d.b) { if (t.type === 'checkbox') put(d.b, t.checked); else if (t.tagName === 'SELECT') put(d.b, t.value); save(); refresh(); if (d.b.startsWith('window')) { tickCity(); if (t.tagName === 'SELECT') render(); } if ('re' in d) render(); }
    else if (d.u && t.files[0]) {
      let f = t.files[0]; if (!f.type && /\.pdf$/i.test(f.name)) f = new File([f], f.name, { type: 'application/pdf' }); try {
        if (d.u === 'restore') return restore(await f.text());
        if (d.u === 'book' && f.type !== 'application/pdf' && !f.type.startsWith('image/')) return toast('PDF나 사진 파일만 펼칠 수 있어요.');
        const id = await Files.put(d.u === 'book' || d.u === 'music' ? f : await shrink(f, d.u === 'cover' ? 700 : 2048)); navigator.storage?.persist?.().catch(() => { });
        const swap = (o, k) => { const old = o[k]; o[k] = id; if (old) { Files.del(old).catch(() => { }); Room.forget(old); } };
        if (d.u === 'frame') swap(S, 'frame'); else if (d.u.startsWith('photo')) swap(S.window, d.u); else if (d.u === 'book') { const b = book(arg.id); swap(b, 'file'); b.fileName = f.name; b.page = 1; } else { const l = S.lps.find(l => l.id === d.i); swap(l, d.u === 'music' ? 'file' : 'cover'); if (d.u === 'music') l.fileName = f.name; }
        save(); render(); refresh(); if (d.u.startsWith('photo')) tickCity(); toast('넣었어요.');
      } catch (err) { console.error(err); toast('파일을 저장하지 못했어요. 저장 공간이 넉넉한지 확인해 주세요.'); }
    }
  });
  async function shrink(f, max) { const u = URL.createObjectURL(f), im = new Image(); try { im.src = u; await im.decode(); } finally { URL.revokeObjectURL(u); } const k = Math.min(1, max / Math.max(im.width, im.height)), c = Object.assign(document.createElement('canvas'), { width: im.width * k | 0, height: im.height * k | 0 }); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('사진을 바꾸지 못함')), 'image/jpeg', .88)); }
  $('veil').addEventListener('click', close);
  sheet.addEventListener('keydown', e => { if (e.key === 'Tab') { const f = [...sheet.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled); if (!f.length) return; if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === sheet)) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } } });

  // 방 안 Apple Music 플레이어. 작게 줄여도 음악이 이어지도록 iframe은 지우거나 옮기지 않고 숨기기만 한다.
  const Player = (() => {
    const el = document.createElement('section'); el.id = 'player'; el.hidden = true; el.setAttribute('aria-label', '방 안 Apple Music 플레이어'); $('veil').before(el);
    const mini = on => { el.classList.toggle('mini', on); const b = el.querySelector('[data-m=mini]'), f = el.querySelector('.pl'); b.textContent = on ? '펼치기' : '작게'; b.setAttribute('aria-expanded', !on); f.inert = on; };
    el.addEventListener('click', e => { const m = e.target.closest('[data-m]')?.dataset.m; if (m === 'mini') mini(!el.classList.contains('mini')); else if (m === 'stop') stopLP(); });
    return {
      open(l) {
        el.innerHTML = `<header><b>${esc(l.title)}</b><button class="btn" data-m="mini"></button><button class="btn" data-m="stop">끄기</button></header><div class="pl"><iframe title="Apple Music ${esc(l.title)}" allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write" sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation" src="${esc(embedUrl(l.url))}"></iframe><p class="hint">재생 버튼을 눌러 주세요. 30초만 나오면 플레이어 안에서 로그인해요.</p></div>`;
        el.hidden = false; mini(false);
      },
      close() { el.hidden = true; el.innerHTML = ''; }
    };
  })();
  function play(l) {
    if (l.kind === 'embed') {
      if (!embedUrl(l.url)) return open('lpcard', { id: l.id });
      if (PREVIEW) return toast('이 미리보기에서는 방 안 플레이어를 열 수 없어요. 홈 화면의 공부방에서 눌러 주세요.');
      if (!navigator.onLine) return toast('인터넷이 연결되어야 Apple Music을 틀 수 있어요.');
    }
    Player.close(); Sound.stop(); Sound.wake(l.kind); Room.look('lp'); Room.playLP(l, () => {
    Sound.needle(); if (l.kind === 'embed') return Player.open(l); if (l.kind !== 'apple') return Sound.start(l);
    open('lpcard', { id: l.id }); if (canCut(l) && S.apple.auto) go(shortcut(S.apple.play, albumOf(l)));       // 넘어가지 못하면 카드의 재생 버튼을 누르면 된다
  }); }
  function stopLP() { const l = S.lps.find(l => l.id === Room.playing); if (l?.kind === 'apple' && S.apple.stop && !PREVIEW) go(shortcut(S.apple.stop)); Player.close(); Sound.stop(); Room.stopLP(); }
  function tapBook(id) {
    const b = book(id); Room.pull(id); if (S.room.openDirect && b.kind === 'file' && b.file) { open('book', { id }); return Reader.open(b); }
    open('book', { id }); if (S.room.openDirect && b.kind !== 'file' && safeUrl(b.url)) $('golink')?.click();
  }
  return { open, close, render, live, play, stopLP, tapBook, startT, stopT, get cur() { return cur; } };
})();

// 책에 넣은 PDF와 사진을 방 안에서 펼친다. 마지막으로 본 쪽을 기억한다.
const Reader = (() => {
  const el = $('reader'); let b, doc, page = 1, zoom = 1, task = null, run = 0, img = '';
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  async function open(x) {
    const my = ++run; b = x; zoom = 1; page = b.page || 1; el.hidden = false; Room.pause(true);
    el.innerHTML = `<header><button data-r="x">닫기</button><b>${esc(b.fileName || b.title)}</b><button data-r="out" aria-label="작게">−</button><button data-r="in" aria-label="크게">+</button><button data-r="prev">이전</button><input id="pg-o" inputmode="numeric" aria-label="쪽"><span id="pgn"></span><button data-r="next">다음</button></header><div id="pages"><p id="rwait">파일을 펼치는 중이에요.</p></div>`; el.focus();
    try {
      const f = await Files.get(b.file); if (my !== run) return; if (!f) throw new Error('파일 없음');
      if (f.type.startsWith('image/')) { img = URL.createObjectURL(f.blob); $('pages').innerHTML = '<img alt="">'; $('pages').firstChild.src = img; el.querySelectorAll('[data-r=prev],[data-r=next],#pg-o').forEach(e => e.hidden = true); return fitImg(); }
      if (!window.PDFR) await script('vendor/pdf.js'); const d = await PDFR.open(new Uint8Array(await f.blob.arrayBuffer())); if (my !== run) return d.destroy(); doc = d; page = Math.min(page, doc.numPages); show();
    } catch (e) { console.error(e); if (my === run) $('pages').innerHTML = '<p>파일을 펼치지 못했어요. 암호가 걸려 있거나 손상된 파일인지 확인하고 다시 넣어 주세요.</p>'; }
  }
  const fitImg = () => { const i = $('pages').querySelector('img'); if (i) i.style.width = `${zoom * 100}%`; };
  async function show() {
    const d = doc, n = page, my = run; $('pg-o').value = n; $('pgn').textContent = `/ ${d.numPages}`; task?.cancel(); const p = await d.getPage(n); if (my !== run || n !== page) return;
    const box = $('pages'), v = p.getViewport({ scale: 1 }), s = Math.min((box.clientWidth - 24) / v.width, 1.7) * zoom, r = Math.min(devicePixelRatio || 1, 2, 4000 / (v.width * s), 4000 / (v.height * s)), vp = p.getViewport({ scale: s * r }), c = Object.assign(document.createElement('canvas'), { width: vp.width | 0, height: vp.height | 0 }); c.style.width = `${v.width * s}px`;
    task = p.render({ canvasContext: c.getContext('2d'), viewport: vp }); try { await task.promise; } catch (e) { if (e.name === 'RenderingCancelledException') return; throw e; } if (my !== run || n !== page) return; box.replaceChildren(c); box.scrollTop = 0; if (b.page !== n) { b.page = n; save('page'); }
  }
  const go = n => { if (!doc) return; page = Math.max(1, Math.min(doc.numPages, n || 1)); show(); };
  function close() { run++; task?.cancel(); task = null; doc?.destroy(); doc = null; if (img) URL.revokeObjectURL(img); img = ''; el.hidden = true; el.innerHTML = ''; Room.pause(false); $('sheet').focus(); }
  const z = k => { zoom = Math.max(.5, Math.min(3, zoom * k)); doc ? show() : fitImg(); };
  el.addEventListener('click', e => ({ x: close, prev: () => go(page - 1), next: () => go(page + 1), in: () => z(1.25), out: () => z(.8) })[e.target.closest('[data-r]')?.dataset.r]?.());
  el.addEventListener('change', e => { if (e.target.id === 'pg-o') go(parseInt(e.target.value)); });
  el.addEventListener('keydown', e => { if (e.target.id === 'pg-o') return; if (e.key === 'ArrowRight') go(page + 1); if (e.key === 'ArrowLeft') go(page - 1); });
  return { open, close, get on() { return !el.hidden; } };
})();
