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
  const hour = (kind) => {
    const m = D.clock(cfg, kind), h = Math.floor(m / 60), q = m % 60;
    if (m === 720) return '١٢ الظهر';
    return `${ar(h % 12 || 12)}${q ? ':' + ar(String(q).padStart(2, '0')) : ''} ${h < 4 ? 'بالليل' : h < 12 ? 'الصبح' : h < 15 ? 'الظهر' : h < 18 ? 'العصر' : 'بالليل'}`;
  };
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const mins = (v) => { const [a, b] = v.split(':').map(Number); return a * 60 + b; };
  let shown = null; // الشهر المعروض: [سنة، شهر]

  /* ---------- البداية ---------- */
  const SYS = [[10, 10], [7, 7], [15, 15]];
  $('s-sys').innerHTML = SYS.map(([a, b]) => `<label><input type="radio" name="sys" value="${a},${b}"><span>${ar(a)} و${ar(b)}</span></label>`).join('') + '<label><input type="radio" name="sys" value="own"><span>غيره</span></label>';
  const form = $('setup');
  const ownShown = () => { const own = form.sys.value === 'own'; $('s-own').hidden = !own; $('s-on').required = $('s-off').required = own; };
  $('s-sys').addEventListener('change', ownShown);
  // الضغط على «التحقت» أو «نزلت» يحط تاريخ اليوم، إلا لو اختار تاريخ بنفسه
  let picked = false, was = '';
  $('s-date').addEventListener('input', () => { picked = true; });
  form.querySelector('.pick').addEventListener('click', () => { if (!picked) $('s-date').value = D.iso(today); });
  function openSetup() {
    picked = false; $('undo').hidden = true;
    const p = cfg && D.current(cfg, Date.now());
    form.kind.value = p ? p.kind : 'join';
    $('s-date').value = p ? D.iso(p.start) : '';
    was = p ? form.kind.value + $('s-date').value : '';
    $('s-date').max = D.iso(today + 60);
    const v = cfg ? `${cfg.on},${cfg.off}` : '10,10';
    form.sys.value = SYS.some((s) => s.join() === v) ? v : 'own';
    $('s-on').value = cfg ? cfg.on : 10; $('s-off').value = cfg ? cfg.off : 10;
    $('s-tl').value = hm(cfg ? D.clock(cfg, 'leave') : 720); $('s-tj').value = hm(cfg ? D.clock(cfg, 'join') : 720);
    ownShown();
    $('s-back').hidden = !cfg;
    form.hidden = false; $('home').hidden = true; scrollTo(0, 0);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const [on, off] = form.sys.value === 'own' ? [+$('s-on').value, +$('s-off').value] : form.sys.value.split(',').map(Number);
const day = D.fromIso($('s-date').value), kind = form.kind.value, same = cfg && was === kind + $('s-date').value && cfg.on === on && cfg.off === off;
    cfg = { ...(same ? cfg : { date: day, kind, on, off, edits: {} }), tl: mins($('s-tl').value), tj: mins($('s-tj').value) };
    if (!same && day === today) cfg.done = today;
    save(); shown = null; draw(); scrollTo(0, 0);
  });
  $('s-back').onclick = () => { draw(); scrollTo(0, 0); };
  $('reset').onclick = openSetup;

  /* ---------- الرئيسية ---------- */
  let cur = null, unit = 2;
  const UNITS = [[36e5, 'ساعة', 'ساعات'], [6e4, 'دقيقة', 'دقايق'], [1e3, 'ثانية', 'ثواني']];
  const name = (n, one, few) => (n >= 3 && n <= 10 ? few : one);
  const big = (n) => ar(String(n).replace(/\B(?=(\d{3})+$)/g, '٬'));
  const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };

  /** العدّاد: ينحسب من الساعة نفسها كل ثانية */
  function beat() {
    const now = Date.now(), left = Math.max(0, Math.ceil((cur.to - now) / 1000));
    if (now >= cur.to || D.dayOf(new Date(now)) !== today) { today = D.dayOf(new Date(now)); shown = null; return draw(); }
    const d = Math.floor(left / 86400), v = [Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
    const top = d ? [d, name(d, 'يوم', 'أيام')] : v[0] ? [v[0], name(v[0], 'ساعة', 'ساعات')] : v[1] ? [v[1], name(v[1], 'دقيقة', 'دقايق')] : [v[2], name(v[2], 'ثانية', 'ثواني')];
    set($('n0'), ar(top[0])); set($('u0'), top[1]);
    const from = d ? 0 : v[0] ? 1 : v[1] ? 2 : 3;
    if ($('clock').dataset.from !== String(from)) {
      $('clock').dataset.from = from;
      $('clock').innerHTML = ['ساعة', 'دقيقة', 'ثانية'].slice(from).map((u) => `<div><b><i></i><i></i></b><span>${u}</span></div>`).join('');
    }
    $('clock').querySelectorAll('div').forEach((box, i) => {
      const t = String(v[from + i]).padStart(2, '0');
      box.querySelectorAll('i').forEach((c, k) => { if (c.textContent !== ar(t[k])) { c.textContent = ar(t[k]); if (c.animate && !calm) c.animate([{ transform: 'translateY(-.16em)', opacity: 0.25 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' }); } });
    });
    const part = Math.min(1, Math.max(0, (now - cur.from) / (cur.to - cur.from)));
    ring(part);
    ageLive(now);
    set($('done'), `خلص ${ar(Math.floor(part * 100))}٪ من ${cur.kind === 'join' ? 'دوامك' : 'إجازتك'}`);
    const [size, one, few] = UNITS[unit], n = Math.floor((left * 1000) / size);
    set($('total'), `يعني ${big(n)} ${name(n, one, few)}`);
  }
  /** الحلقة: قطعة لكل يوم، واللي خلص ملوّن، وقطعة اليوم تتعبى مع الساعات */
  function ring(part) {
    const n = cur.end - cur.start, g = $('segs');
    if (g.childElementCount !== n * 2) {
      const R = 161, gap = Math.min(0.085, 1.6 / n), step = (2 * Math.PI) / n;
      const at = (t) => `${(170 + R * Math.sin(t)).toFixed(2)} ${(170 - R * Math.cos(t)).toFixed(2)}`;
      g.innerHTML = Array.from({ length: n }, (_, i) => {
        const a = i * step + gap / 2, b = (i + 1) * step - gap / 2, d = `M${at(a)}A${R} ${R} 0 ${b - a > Math.PI ? 1 : 0} 1 ${at(b)}`;
        return `<path class="seg" d="${d}"/><path class="seg on" d="${d}" pathLength="100"/>`;
      }).join('');
      g.style.strokeWidth = n > 45 ? 9 : 13;
    }
    g.querySelectorAll('.on').forEach((e, i) => {
      const f = Math.min(1, Math.max(0, part * n - i)), v = `${(f * 100).toFixed(1)} 200`;
      if (e.getAttribute('stroke-dasharray') !== v) { e.setAttribute('stroke-dasharray', v); e.style.visibility = f > 0.002 ? '' : 'hidden'; }
    });
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  $('total').onclick = () => { unit = (unit + 1) % 3; beat(); };

  function draw() {
    if (!cfg) return openSetup();
    form.hidden = true; $('home').hidden = false;
    const p = cur = D.current(cfg, Date.now()), q = D.phase(cfg, p.end);
    document.documentElement.dataset.now = p.kind;
    window.paintSky(Date.now());
    $('what').textContent = `باقي و${GOES[p.kind]}`;

    const row = (kind, d) => `<div class="${kind}"><span>${kind === 'join' ? 'تلتحق' : 'تنزل'}</span><b>${weekday(d)} ${date(d)}</b><small>الساعة ${hour(kind)}</small></div>`;
    $('dates').innerHTML = row(q.kind, p.end) + row(p.kind, q.end);

    for (const k of ['join', 'leave']) $(`now-${k}`).hidden = p.kind === k && p.start === today;
    const diff = p.end - p.planned;
    $('mv-what').textContent = GOES[p.kind];
    $('mv-date').textContent = `${weekday(p.end)} ${date(p.end)}`;
    $('mv-diff').textContent = diff ? `${diff > 0 ? 'متأخر' : 'بدري'} ${days(Math.abs(diff))}` : '';
    $('less').disabled = p.end - 1 <= p.start || D.moment(cfg, p.end - 1, D.other(p.kind)) <= Date.now();

    // رمضان والأعياد
    const f = D.seasons(today);
    $('feasts').hidden = f.length === 0;
    $('f-list').innerHTML = f.map((x) => {
      let off = 0; for (let i = 0; i < x.days; i++) off += !D.isWork(cfg, x.start + i);
      const say = off === x.days ? 'كله إجازة' : off === 0 ? 'كله دوام' : `${days(off)} إجازة و${days(x.days - off)} دوام`;
      const bar = Array.from({ length: x.days }, (_, i) => `<i class="${D.isWork(cfg, x.start + i) ? 'work' : 'rest'}"></i>`).join('');
      return `<li><span><b>${x.name}</b><small>${x.start <= today ? 'الحين' : `${weekday(x.start)} ${date(x.start)}`}</small></span><div class="bar" aria-hidden="true">${bar}</div><p>${say}</p></li>`;
    }).join('');

    if (!shown) { const t = D.toDate(today); shown = [t.getUTCFullYear(), t.getUTCMonth()]; }
    month(); drawAge(); beat();
  }

  /* ---------- عمري ---------- */
  const BORN = 'dawam:born';
  let born = null;
  try { const v = localStorage.getItem(BORN); if (/^\d{4}-\d\d-\d\d$/.test(v || '')) born = D.fromIso(v); } catch {}
  const count = (n, one, two, few) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${ar(n)} ${few}` : `${ar(n)} ${one}`);
  const years = (n) => count(n, 'سنة', 'سنتين', 'سنين');
  const full = (n) => `${date(n)} ${ar(D.toDate(n).getUTCFullYear())}`;
  function drawAge() {
    const a = born !== null && born <= today ? D.age(born, today) : null;
    $('b-form').hidden = !!a; $('b-out').hidden = !a; $('b-date').max = D.iso(today);
    $('hail').hidden = !(a && a.birthday);
    if (!a) return;
    if (a.birthday) $('hail').textContent = `كل عام وأنت بخير! كمّلت ${years(a.years)}`;
    const parts = [a.years && years(a.years), a.months && count(a.months, 'شهر', 'شهرين', 'شهور'), a.days && days(a.days)].filter(Boolean);
    $('b-age').textContent = parts.join(' و') || 'أول يوم لك بالدنيا';
    const p = D.phase(cfg, a.next), where = a.next === p.start ? (p.kind === 'join' ? 'يوم التحاقك' : 'يوم نزولك') : p.kind === 'join' ? 'بتكون بالدوام' : 'بتكون بالإجازة';
    $('b-next').innerHTML = `<span>عيد ميلادك الجاي بعد ${days(a.next - today)}</span><b>${weekday(a.next)} ${full(a.next)}</b><small>تكمّل ${years(a.years + 1)}، و<span class="in-${p.kind}">${where}</span></small>`;
    const f = [['انولدت يوم', weekday(born)], ['عشت', `${big(a.lived)} يوم`], [`تكمّل ${big(a.mile)} يوم`, full(born + a.mile)]];
    if (a.hijri !== null && a.hijri > 0) f.splice(1, 0, ['عمرك بالهجري', years(a.hijri)]);
    $('b-facts').innerHTML = f.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }
  function ageLive(now) {
    if ($('b-out').hidden) return;
    const t = new Date(now);
    set($('b-live'), `و${ar(t.getHours())} ساعة و${ar(t.getMinutes())} دقيقة و${ar(t.getSeconds())} ثانية`);
  }
  $('b-form').addEventListener('submit', (e) => {
    e.preventDefault(); born = D.fromIso($('b-date').value);
    try { localStorage.setItem(BORN, $('b-date').value); } catch {}
    drawAge(); ageLive(Date.now());
  });
  $('b-edit').onclick = () => { $('b-date').value = D.iso(born); $('b-form').hidden = false; $('b-out').hidden = true; };

  let asked = null;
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
      if (d === asked) c.push('asked');
      h += `<button data-d="${d}" class="${c.join(' ')}" aria-label="${date(d)} ${what}${d === today ? '، اليوم' : ''}"><i style="font-style:normal">${ar(i + 1)}</i></button>`;
    }
    $('grid').innerHTML = h; ask();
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
    const out = $('answer'), [first, n] = monthDays(shown);
    if (asked === null || asked < first || asked >= first + n) { out.textContent = 'اضغط أي يوم وأقول لك أنت وين فيه.'; return; }
    const d = asked, p = D.phase(cfg, d), k = p.kind;
    const main = d === p.start ? (k === 'join' ? 'يوم التحاقك' : 'يوم نزولك') : k === 'join' ? 'دوام' : 'إجازة';
    out.innerHTML = `<span class="in-${k}">${main}</span><small>${weekday(d)} ${date(d)}، يوم ${ar(d - p.start + 1)} من ${ar(p.end - p.start)}. ${GOES[k]} ${weekday(p.end)} ${date(p.end)}</small>`;
  }
  $('grid').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; asked = asked === +b.dataset.d ? null : +b.dataset.d; month(); const f = $('grid').querySelector(`[data-d="${b.dataset.d}"]`); if (f) f.focus({ preventScroll: true }); });

  let before = null;
  const now = (kind) => {
    before = cfg; cfg = { ...D.startToday(cfg, kind, today), done: today }; save(); shown = null; draw();
    $('undo').firstElementChild.textContent = kind === 'join' ? 'انحسب اليوم أول يوم دوام.' : 'انحسب اليوم أول يوم إجازة.';
    $('undo').hidden = false;
  };
  $('now-join').onclick = () => now('join');
  $('now-leave').onclick = () => now('leave');
  $('undo').querySelector('button').onclick = () => { cfg = before; save(); shown = null; $('undo').hidden = true; draw(); };

  const move = (by) => { $('undo').hidden = true; cfg = D.moveEnd(cfg, cur, cur.end + by); save(); draw(); };
  $('less').onclick = () => move(-1);
  $('more').onclick = () => move(1);

  /* ---------- صورة الشهر ---------- */
  $('share').onclick = async () => {
    await document.fonts.ready;
    const C = { join: '#F2B06A', leave: '#7FCDB0', gold: '#FFFFFF', sand: '#F4F6FB', soft: '#A9B3D0', ink: '#0B1130' };
    const [first, n] = monthDays(shown), pad = lead(first), rows = Math.ceil((pad + n) / 7);
    const W = 1080, cell = 140, top = 290, H = top + rows * 130 + 130;
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d');
    g.fillStyle = '#0B1130'; g.fillRect(0, 0, W, H);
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
  let timer = 0;
  const run = () => { clearTimeout(timer); if (document.hidden) return; if (!$('home').hidden) beat(); timer = setTimeout(run, 1000 - (Date.now() % 1000) + 5); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window.paintSky(Date.now()); run(); });
  setInterval(() => window.paintSky(Date.now()), 60000);
  window.paintSky(Date.now());
  draw(); run();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
