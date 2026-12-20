/* حساب الدوام والإجازة. كل تاريخ هنا رقم يوم (أيام من ١٩٧٠) عشان ما تأثر الساعات.
   cfg = { date: يوم, kind: 'join' | 'leave', on: أيام الدوام, off: أيام الإجازة, edits: { يوم_المفروض: يوم_الفعلي } }
   يوم الالتحاق أول يوم دوام، ويوم النزول أول يوم إجازة. */
(function (root) {
  const DAY = 864e5;
  const dayOf = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  const toDate = (n) => new Date(n * DAY);
  const iso = (n) => toDate(n).toISOString().slice(0, 10);
  const fromIso = (s) => Math.round(Date.parse(s + 'T00:00:00Z') / DAY);
  const other = (k) => (k === 'join' ? 'leave' : 'join');
  const len = (cfg, k) => (k === 'join' ? cfg.on : cfg.off);

  /** الفترة اللي فيها هاليوم: { kind, start, end } و end هو يوم الموعد اللي بعده */
  function phase(cfg, day) {
    if (day < cfg.date) {
      let kind = cfg.kind, start = cfg.date;
      while (day < start) { kind = other(kind); start -= len(cfg, kind); }
      let end = start + len(cfg, kind);
      return { kind, start, end, planned: end };
    }
    let kind = cfg.kind, start = cfg.date;
    for (;;) {
      const planned = start + len(cfg, kind);
      const moved = cfg.edits && cfg.edits[planned];
      const end = moved && moved > start ? moved : planned;
      if (day < end) return { kind, start, end, planned };
      start = end; kind = other(kind);
    }
  }
  const isWork = (cfg, day) => phase(cfg, day).kind === 'join';

  /** يحرّك الموعد الجاي لتاريخ ثاني، واللي بعده ينزاح معه */
  function moveNext(cfg, today, to) {
    const p = phase(cfg, today);
    if (to <= today) return cfg;
    const edits = {};
    for (const k in cfg.edits || {}) if (+k < p.planned) edits[k] = cfg.edits[k];
    if (to !== p.planned) edits[p.planned] = to;
    return { ...cfg, edits };
  }

  /** «التحقت اليوم» أو «نزلت اليوم»: الفترة تبدأ من اليوم. لو الفرق أيام بسيطة يبقى اللي قبل بالتقويم مثل ما هو */
  function startToday(cfg, kind, today) {
    const p = phase(cfg, today), fresh = { ...cfg, date: today, kind, edits: {} };
    if (p.kind === kind && p.start === today) return cfg;
    let q = p; // الفترة اللي تنتهي اليوم
    if (p.kind === kind) { if (p.start <= cfg.date || today - p.start > 5) return fresh; q = phase(cfg, p.start - 1); }
    if (q.start < cfg.date || q.start >= today) return fresh;
    const edits = {};
    for (const k in cfg.edits || {}) if (+k < q.planned) edits[k] = cfg.edits[k];
    if (q.planned !== today) edits[q.planned] = today;
    return { ...cfg, edits };
  }

  /** لحظة الموعد بالملي ثانية: النزول الساعة tl والالتحاق الساعة tj (دقايق من نص الليل، و١٢ الظهر لو ما انحطت) */
  const clock = (cfg, kind) => { const m = kind === 'leave' ? cfg.tl : cfg.tj; return Number.isFinite(m) ? m : 720; };
  const moment = (cfg, day, kind) => { const t = toDate(day); return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 0, clock(cfg, kind)).getTime(); };

  /** الفترة الحين بالساعة: يوم النزول قبل ١٢ الظهر لسا دوام. cfg.done = يوم ضغط فيه «نزلت اليوم» أو «التحقت اليوم» فخلص قبل وقته */
  function current(cfg, now) {
    const day = dayOf(new Date(now));
    let p = phase(cfg, day);
    if (p.start === day && cfg.done !== day && now < moment(cfg, day, p.kind)) p = { ...phase(cfg, day - 1), end: day };
    return { ...p, from: moment(cfg, p.start, p.kind), to: moment(cfg, p.end, other(p.kind)) };
  }

  /** يحرّك نهاية الفترة الحالية لتاريخ ثاني */
  function moveEnd(cfg, p, to) {
    if (to <= p.start) return cfg;
    if (p.end <= cfg.date) return { ...cfg, date: to, edits: {} };
    const edits = {};
    for (const k in cfg.edits || {}) if (+k < p.planned) edits[k] = cfg.edits[k];
    if (to !== p.planned) edits[p.planned] = to;
    return { ...cfg, edits };
  }

  /** الأعياد ورمضان الجايين من تقويم أم القرى (تقريبي) */
  function seasons(from) {
    let fmt;
    try { fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'UTC' }); } catch { return []; }
    if (!/umalqura/.test(fmt.resolvedOptions().calendar)) return [];
    const md = (n) => { const p = Object.fromEntries(fmt.formatToParts(toDate(n)).map((x) => [x.type, x.value])); return [+p.month, +p.day]; };
    const out = [];
    for (let n = from; n < from + 385 && out.length < 3; n++) {
      const [m, d] = md(n);
      if (m === 9 && (d === 1 || n === from) && !out.some((x) => x.id === 'ramadan')) {
        let e = n; while (md(e)[0] === 9) e++;
        out.push({ id: 'ramadan', name: 'رمضان', start: n, days: e - n });
      }
      if (m === 10 && d === 1) out.push({ id: 'fitr', name: 'عيد الفطر', start: n, days: 3 });
      if (m === 12 && d === 10) out.push({ id: 'adha', name: 'عيد الأضحى', start: n, days: 4 });
    }
    return out;
  }
  root.Dawam = { dayOf, toDate, iso, fromIso, phase, isWork, moveNext, startToday, moment, clock, current, moveEnd, seasons, other };
})(typeof module !== 'undefined' ? module.exports : window);
