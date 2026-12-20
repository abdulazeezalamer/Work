(() => {
  const D = window.Dawam, $ = (id) => document.getElementById(id), KEY = 'dawam:v1';
  const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const WEEK = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const weekday = (n) => WEEK[D.toDate(n).getUTCDay()];
  const date = (n) => `${ar(D.toDate(n).getUTCDate())} ${MONTHS[D.toDate(n).getUTCMonth()]}`;
  const days = (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${ar(n)} أيام` : `${ar(n)} يوم`);
  const GOES = { join: 'تنزل', leave: 'تلتحق' }, NAME = { join: 'دوام', leave: 'إجازة' };

  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (cfg && !(Number.isFinite(cfg.date) && cfg.on > 0 && cfg.off > 0)) cfg = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };
  let today = D.dayOf(new Date());
  let shown = null; // الشهر المعروض: [سنة، شهر]

  /* ---------- البداية ---------- */
  const SYS = [[10, 10], [7, 7], [15, 15]];
  $('s-sys').innerHTML = SYS.map(([a, b]) => `<label><input type="radio" name="sys" value="${a},${b}"><span>${ar(a)} و${ar(b)}</span></label>`).join('') + '<label><input type="radio" name="sys" value="own"><span>غيره</span></label>';
  const form = $('setup');
  const ownShown = () => { const own = form.sys.value === 'own'; $('s-own').hidden = !own; $('s-on').required = $('s-off').required = own; };
  $('s-sys').addEventListener('change', ownShown);
  // الضغط على «التحقت» أو «نزلت» يحط تاريخ اليوم، إلا لو اختار تاريخ بنفسه
  let picked = false;
  $('s-date').addEventListener('input', () => { picked = true; });
  form.querySelector('.pick').addEventListener('click', () => { if (!picked) $('s-date').value = D.iso(today); });
  function openSetup() {
    picked = false; $('undo').hidden = true;
    const p = cfg && D.phase(cfg, today);
    form.kind.value = p ? p.kind : 'join';
    $('s-date').value = p ? D.iso(p.start) : '';
    $('s-date').max = D.iso(today + 60);
    const v = cfg ? `${cfg.on},${cfg.off}` : '10,10';
    form.sys.value = SYS.some((s) => s.join() === v) ? v : 'own';
    $('s-on').value = cfg ? cfg.on : 10; $('s-off').value = cfg ? cfg.off : 10;
    ownShown();
    $('s-back').hidden = !cfg;
    form.hidden = false; $('home').hidden = true; scrollTo(0, 0);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const [on, off] = form.sys.value === 'own' ? [+$('s-on').value, +$('s-off').value] : form.sys.value.split(',').map(Number);
    cfg = { date: D.fromIso($('s-date').value), kind: form.kind.value, on, off, edits: {} };
    save(); shown = null; draw(); scrollTo(0, 0);
  });
  $('s-back').onclick = () => { draw(); scrollTo(0, 0); };
  $('reset').onclick = openSetup;

  /* ---------- الرئيسية ---------- */
  function beads(a, b) {
    // a الدوام و b الإجازة اللي معه: المسبحة دورة كاملة، وحبة لكل يوم
    const n = b.end - a.start, R = 146, r = Math.min(17, (Math.PI * R) / n - 2.6);
    let s = '';
    for (let i = 0; i < n; i++) {
      const d = a.start + i, t = (i / n) * 2 * Math.PI - Math.PI / 2;
      const x = 170 + R * Math.cos(t), y = 170 + R * Math.sin(t);
      const turn = d === a.start || d === b.start, col = turn ? 'var(--gold)' : d < b.start ? 'var(--work)' : 'var(--rest)';
      const c = `cx="${x.toFixed(1)}" cy="${y.toFixed(1)}"`;
      if (d === today) s += `<circle class="bead" ${c} r="${r.toFixed(1)}" fill="${col}"/><circle ${c} r="${(r + 4.5).toFixed(1)}" fill="none" stroke="var(--sand)" stroke-width="3.5"/>`;
      else if (d < today) s += `<circle class="bead" ${c} r="${r.toFixed(1)}" fill="${col}"/>`;
      else s += `<circle class="bead" ${c} r="${(r - 1.5).toFixed(1)}" fill="${col}" fill-opacity=".14" stroke="${col}" stroke-width="2.2"/>`;
    }
    $('beads').innerHTML = s;
  }

  function draw() {
    if (!cfg) return openSetup();
    form.hidden = true; $('home').hidden = false;
    const p = D.phase(cfg, today), q = D.phase(cfg, p.end), left = p.end - today;
    document.documentElement.dataset.now = p.kind;
    document.querySelector('meta[name=theme-color]').content = p.kind === 'join' ? '#2B170E' : '#0B2A21';
    p.kind === 'join' ? beads(p, q) : beads(D.phase(cfg, p.start - 1), p);

    // العداد
    const box = document.querySelector('.count');
    const put = (a, n, b, word) => { $('c-a').textContent = a; $('c-n').textContent = n; $('c-b').textContent = b; box.classList.toggle('word', word); };
    if (today === p.start) put('اليوم', p.kind === 'join' ? 'تلتحق' : 'تنزل', `و${GOES[p.kind]} بعد ${days(left)}`, true);
    else if (left === 1) put('بكرة', GOES[p.kind], '', true);
    else if (left === 2) put('باقي', 'يومين', `و${GOES[p.kind]}`, true);
    else put('باقي', ar(left), `${left <= 10 ? 'أيام' : 'يوم'} و${GOES[p.kind]}`, false);
    $('today').textContent = `اليوم ${weekday(today)} ${date(today)}، يوم ${ar(today - p.start + 1)} من ${ar(p.end - p.start)} ${NAME[p.kind]}`;

    const row = (kind, d) => `<div class="${kind}"><span>${kind === 'join' ? 'تلتحق' : 'تنزل'}</span><b>${weekday(d)}</b><small>${date(d)}، بعد ${days(d - today)}</small></div>`;
    $('dates').innerHTML = row(q.kind, p.end) + row(p.kind, q.end);

    for (const k of ['join', 'leave']) $(`now-${k}`).hidden = p.kind === k && p.start === today;

    // تغيير الموعد
    const diff = p.end - p.planned;
    $('mv-what').textContent = GOES[p.kind];
    $('mv-date').textContent = `${weekday(p.end)} ${date(p.end)}`;
    $('mv-diff').textContent = diff ? `${diff > 0 ? 'متأخر' : 'بدري'} ${days(Math.abs(diff))}` : '';
    $('less').disabled = left <= 1;

    // رمضان والأعياد
    const f = D.seasons(today);
    $('feasts').hidden = f.length === 0;
    $('f-list').innerHTML = f.map((x) => {
      let off = 0; for (let i = 0; i < x.days; i++) off += !D.isWork(cfg, x.start + i);
      const say = off === x.days ? '<span class="in in-leave">كله إجازة</span>' : off === 0 ? '<span class="in in-join">كله دوام</span>' : `<span class="in">${days(off)} إجازة<br><span class="in-join">${days(x.days - off)} دوام</span></span>`;
      return `<li><span><b>${x.name}</b><small>${x.start <= today ? 'الحين' : `${weekday(x.start)} ${date(x.start)}`}</small></span>${say}</li>`;
    }).join('');

    if (!shown) { const t = D.toDate(today); shown = [t.getUTCFullYear(), t.getUTCMonth()]; }
    month(); ask();
  }

  const monthDays = ([y, m]) => [Math.round(Date.UTC(y, m, 1) / 864e5), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()];
  const lead = (first) => (D.toDate(first).getUTCDay() + 1) % 7; // الأسبوع يبدأ السبت
  function month() {
    const [first, n] = monthDays(shown), pad = lead(first);
    $('m-name').textContent = `${MONTHS[shown[1]]} ${ar(shown[0])}`;
    let h = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map((w) => `<span>${w}</span>`).join('');
    for (let i = 0; i < pad; i++) h += '<div></div>';
    for (let i = 0; i < n; i++) {
      const d = first + i, p = D.phase(cfg, d), col = (pad + i) % 7;
      const c = [p.kind];
      if (d === p.start) c.push('turn');
      if (d === today) c.push('now');
      if (d === p.start || col === 0 || i === 0) c.push('first');
      if (d === p.end - 1 || col === 6 || i === n - 1) c.push('last');
      const what = d === p.start ? (p.kind === 'join' ? 'تلتحق' : 'تنزل') : NAME[p.kind];
      h += `<div class="${c.join(' ')}" aria-label="${date(d)} ${what}${d === today ? '، اليوم' : ''}"><i style="font-style:normal">${ar(i + 1)}</i></div>`;
    }
    $('grid').innerHTML = h;
  }
  const flip = (by) => { const t = new Date(Date.UTC(shown[0], shown[1] + by, 1)); shown = [t.getUTCFullYear(), t.getUTCMonth()]; month(); };
  $('prev').onclick = () => flip(-1);
  $('next').onclick = () => flip(1);
  $('m-name').onclick = () => { shown = null; draw(); };
  let sx = 0, sy = 0;
  $('grid').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  $('grid').addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) flip(dx > 0 ? 1 : -1); // عربي: السحب يمين = اللي بعده
  });

  function ask() {
    const v = $('ask').value, out = $('answer');
    if (!v) { out.textContent = ''; return; }
    const d = D.fromIso(v), p = D.phase(cfg, d), k = p.kind;
    const main = d === p.start ? (k === 'join' ? 'يوم التحاقك' : 'يوم نزولك') : k === 'join' ? 'دوام' : 'إجازة';
    out.innerHTML = `<span class="in-${k}">${main}</span><small>${weekday(d)} ${date(d)}، يوم ${ar(d - p.start + 1)} من ${ar(p.end - p.start)}. ${GOES[k]} ${weekday(p.end)} ${date(p.end)}</small>`;
  }
  $('ask').addEventListener('input', ask);

  let before = null;
  const now = (kind) => {
    before = cfg; cfg = D.startToday(cfg, kind, today); save(); shown = null; draw();
    $('undo').firstElementChild.textContent = kind === 'join' ? 'انحسب اليوم أول يوم دوام.' : 'انحسب اليوم أول يوم إجازة.';
    $('undo').hidden = false;
  };
  $('now-join').onclick = () => now('join');
  $('now-leave').onclick = () => now('leave');
  $('undo').querySelector('button').onclick = () => { cfg = before; save(); shown = null; $('undo').hidden = true; draw(); };

  const move = (by) => { $('undo').hidden = true; cfg = D.moveNext(cfg, today, D.phase(cfg, today).end + by); save(); draw(); };
  $('less').onclick = () => move(-1);
  $('more').onclick = () => move(1);

  /* ---------- صورة الشهر ---------- */
  $('share').onclick = async () => {
    await document.fonts.ready;
    const C = { join: '#F0893A', leave: '#45BD86', gold: '#F4CF6A', sand: '#F6EBDC', soft: '#CDB49F', ink: '#1D0F08' };
    const [first, n] = monthDays(shown), pad = lead(first), rows = Math.ceil((pad + n) / 7);
    const W = 1080, cell = 140, top = 290, H = top + rows * 130 + 130;
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d');
    g.fillStyle = '#2B170E'; g.fillRect(0, 0, W, H);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = (s, x, y, size, color, w = 600) => { g.font = `${w} ${size}px Readex, sans-serif`; g.fillStyle = color; g.fillText(s, x, y); };
    text(`دوامي، ${MONTHS[shown[1]]} ${ar(shown[0])}`, W / 2, 110, 64, C.sand, 700);
    ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].forEach((w, i) => text(w, W - 50 - cell * (i + 0.5), 225, 30, C.soft, 400));
    for (let i = 0; i < n; i++) {
      const d = first + i, p = D.phase(cfg, d), k = pad + i, x = W - 50 - cell * ((k % 7) + 0.5), y = top + Math.floor(k / 7) * 130 + 50;
      const turn = d === p.start;
      g.fillStyle = turn ? C.gold : C[p.kind];
      g.beginPath(); g.arc(x, y, 54, 0, 7); g.fill();
      text(ar(i + 1), x, turn ? y - 12 : y, 44, C.ink);
      if (turn) text(p.kind === 'join' ? 'ألتحق' : 'أنزل', x, y + 26, 24, C.ink, 600);
    }
    const ky = H - 70;
    [['دوام', C.join, 260], ['إجازة', C.leave, 0], ['أنزل أو ألتحق', C.gold, -260]].forEach(([s, c, dx]) => { g.textAlign = 'right'; text(s, W / 2 + dx + 60, ky, 32, C.sand, 400); g.fillStyle = c; g.beginPath(); g.arc(W / 2 + dx + 88, ky, 14, 0, 7); g.fill(); });
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    const file = new File([blob], `dawam-${shown[0]}-${shown[1] + 1}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch {} return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  /* ---------- يوم جديد والصفحة مفتوحة ---------- */
  const tick = () => { const t = D.dayOf(new Date()); if (t !== today) { today = t; shown = null; if (form.hidden) draw(); } };
  document.addEventListener('visibilitychange', tick); setInterval(tick, 60000);
  draw();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
