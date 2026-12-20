/* سما الصفحة: لونها من وقتك الحقيقي (الشروق والغروب ينحسبون من التاريخ لخط عرض بغداد)، والنجوم بالليل */
(() => {
  const KEYS = [ // ساعة معدّلة (٦ شروق، ١٨ غروب)، فوق، وسط، الأفق، نجوم
    [0, '#060A20', '#10173C', '#26295A', 1], [4.6, '#060A20', '#10173C', '#26295A', 1], [5.6, '#141E4C', '#4A3D77', '#C97A78', 0.35],
    [6.8, '#1E447A', '#4C6794', '#CF9777', 0], [9, '#124E88', '#2A6AA3', '#7FAAC8', 0], [12, '#0C4A88', '#1F649F', '#6A9FC6', 0],
    [15.5, '#164A82', '#33628F', '#B98F72', 0], [17.3, '#2B3A78', '#8A4F78', '#E98F58', 0], [18.2, '#171B50', '#57315F', '#C25A50', 0.3],
    [19.4, '#0A0F2E', '#1E1D4E', '#473763', 0.85], [20.4, '#060A20', '#10173C', '#26295A', 1], [24, '#060A20', '#10173C', '#26295A', 1]];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
  function solar(d) {
    const n = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5;
    const dec = 0.4093 * Math.sin((2 * Math.PI * (n - 81)) / 365), B = (2 * Math.PI * (n - 81)) / 364;
    const eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    const half = (Math.acos(-Math.tan(0.581) * Math.tan(dec)) * 12) / Math.PI;
    const noon = 12 - eq / 60 + (-d.getTimezoneOffset() / 60 - 44.4 / 15);
    const h = d.getHours() + d.getMinutes() / 60, up = noon - half, dn = noon + half;
    return h < up ? (h / up) * 6 : h > dn ? 18 + ((h - dn) / (24 - dn)) * 6 : 6 + ((h - up) / (dn - up)) * 12;
  }
  const cv = document.getElementById('stars'), g = cv.getContext('2d'), root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let stars = [], alpha = 0, W = 0, H = 0;
  function size() {
    const r = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
    let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    stars = Array.from({ length: Math.round((W * H) / 3600) }, () => { const y = rnd(); return { x: rnd() * W, y: y * y * H * 0.9, r: 0.35 + rnd() ** 4 * 1.25, p: rnd() * 6.3, s: 0.4 + rnd() * 1.2 }; });
    stars.forEach((s) => { s.a = (0.35 + s.r * 0.5) * (1 - s.y / H); });
    draw(0);
  }
  function draw(t) {
    g.clearRect(0, 0, W, H); if (!alpha) return;
    g.fillStyle = '#fff';
    for (const s of stars) { g.globalAlpha = Math.min(1, s.a * alpha * (0.72 + 0.28 * Math.sin(s.p + t * 0.001 * s.s))); g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.3); g.fill(); }
    g.globalAlpha = 1;
  }
  window.paintSky = (now) => {
    const h = solar(new Date(now)); let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < h) i++;
    const a = KEYS[i - 1], b = KEYS[i], t = Math.min(1, (h - a[0]) / (b[0] - a[0]));
    root.style.setProperty('--s1', mix(a[1], b[1], t)); root.style.setProperty('--s2', mix(a[2], b[2], t)); root.style.setProperty('--s3', mix(a[3], b[3], t));
    alpha = a[4] + (b[4] - a[4]) * t; draw(0);
    document.querySelector('meta[name=theme-color]').content = mix(a[1], b[1], t);
  };
  let last = 0;
  const loop = (t) => { if (t - last > 60 && alpha && scrollY < H) { last = t; draw(t); } requestAnimationFrame(loop); };
  addEventListener('resize', () => { if (cv.clientWidth !== W || Math.abs(cv.clientHeight - H) > 120) size(); });
  size(); if (!still) requestAnimationFrame(loop);
})();
