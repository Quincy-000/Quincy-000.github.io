(function () {
  var canvas = document.getElementById('stars');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var half = canvas.getAttribute('data-stars') === 'half';
  var bandFaint = canvas.getAttribute('data-band') === 'faint';

  var width = 0;
  var height = 0;
  var dpr = 1;
  var stars = [];
  var rafId = null;
  var last = 0;

  var bandLayer = null;
  var bandPad = 60;
  var bandW = 0;
  var bandH = 0;

  // Shooting star: home page only.
  var shootEnabled = !half;
  var shoot = null;
  var shootAt = performance.now() + 4000;
  var hiddenAt = 0;

  function makeStars() {
    var isPhone = width < 640;
    var density = half ? 0.5 : 1;
    var count = Math.round(((width * height) / (isPhone ? 20000 : 15000)) * density);
    var n = Math.max(8, Math.min(isPhone ? 40 : 110, count));
    stars = [];
    for (var i = 0; i < n; i++) {
      var twinkle = Math.random() < 0.22;
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() < 0.12 ? 1.25 : (Math.random() < 0.5 ? 0.85 : 0.55),
        a: 0.18 + Math.random() * 0.42,
        twinkle: twinkle,
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.7,
        vx: (Math.random() - 0.5) * 1.6,
        vy: 0.45 + Math.random() * 0.9
      });
    }
  }

  // Milky Way: a soft diagonal band with clustered tiny stars, drawn once
  // to an offscreen canvas and then only blitted (with a slow drift) per frame.
  function makeBand() {
    bandW = width + bandPad * 2;
    bandH = height + bandPad * 2;
    var oc = document.createElement('canvas');
    oc.width = Math.round(bandW * dpr);
    oc.height = Math.round(bandH * dpr);
    var b = oc.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);

    var isPhone = width < 640;
    var bandScale = (bandFaint ? 0.45 : 1) * (isPhone ? 0.7 : 1);

    b.save();
    b.translate(bandW / 2, bandH / 2);
    b.rotate(-0.52);

    var bw = Math.max(bandW, bandH) * 0.26;
    var g = b.createLinearGradient(0, -bw, 0, bw);
    g.addColorStop(0, 'rgba(100, 110, 180, 0)');
    g.addColorStop(0.35, 'rgba(110, 120, 190, ' + (0.038 * bandScale).toFixed(4) + ')');
    g.addColorStop(0.5, 'rgba(91, 106, 240, ' + (0.055 * bandScale).toFixed(4) + ')');
    g.addColorStop(0.65, 'rgba(120, 118, 185, ' + (0.035 * bandScale).toFixed(4) + ')');
    g.addColorStop(1, 'rgba(100, 110, 180, 0)');
    b.fillStyle = g;
    b.fillRect(-bandW, -bw, bandW * 2, bw * 2);

    var clusters = Math.round((isPhone ? 26 : 90) * (half ? 0.5 : 1));
    var len = bandW * 1.4;
    for (var i = 0; i < clusters; i++) {
      var gy = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      var y = gy * bw * 0.62;
      var x = (Math.random() - 0.5) * len;
      var r = Math.random() < 0.08 ? 0.85 : 0.35 + Math.random() * 0.35;
      var a = (0.08 + Math.random() * 0.22) * (bandFaint ? 0.6 : 1);
      b.beginPath();
      b.fillStyle = 'rgba(190, 200, 235, ' + a.toFixed(3) + ')';
      b.arc(x, y, r, 0, Math.PI * 2);
      b.fill();
    }
    b.restore();
    bandLayer = oc;
  }

  function drawBand(time, isStatic) {
    if (!bandLayer) return;
    var t = isStatic ? 0 : time;
    // Very slow wander inside the padding; edges never enter the viewport.
    var dx = Math.sin(t / 55) * 26;
    var dy = Math.cos(t / 70) * 22;
    ctx.drawImage(bandLayer, -bandPad + dx, -bandPad + dy, bandW, bandH);
  }

  function startShoot(now) {
    var isPhone = width < 640;
    var len = (isPhone ? 0.38 : 0.55) * Math.min(width, height);
    var ang = 0.56;
    var dx = Math.cos(ang) * len;
    var dy = Math.sin(ang) * len;
    var maxX = width * 0.55 - dx;
    var x = 4 + Math.random() * Math.max(0, maxX - 8);
    var maxY = Math.min(height * 0.35, height - dy - 12);
    var y = 8 + Math.random() * Math.max(0, maxY - 16);
    shoot = { start: now, duration: 1000, x: x, y: y, dx: dx, dy: dy, len: len };
  }

  function drawShoot(now, isStatic) {
    if (!shoot || isStatic) return;
    var p = (now - shoot.start) / shoot.duration;
    if (p <= 0 || p >= 1) return;
    var isPhone = width < 640;
    var alpha = Math.pow(Math.sin(Math.PI * p), 0.75);
    var hx = shoot.x + shoot.dx * p;
    var hy = shoot.y + shoot.dy * p;
    var tail = Math.min(shoot.len * 0.4, isPhone ? 34 : 82);
    var ux = shoot.dx / shoot.len;
    var uy = shoot.dy / shoot.len;
    var tx = hx - ux * tail;
    var ty = hy - uy * tail;
    var g = ctx.createLinearGradient(hx, hy, tx, ty);
    g.addColorStop(0, 'rgba(235, 242, 255, ' + (0.9 * alpha).toFixed(3) + ')');
    g.addColorStop(0.35, 'rgba(190, 205, 255, ' + (0.42 * alpha).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(160, 175, 255, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = isPhone ? 1.1 : 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    var glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 6);
    glow.addColorStop(0, 'rgba(235, 242, 255, ' + (0.55 * alpha).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(190, 205, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hx, hy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(now, isStatic) {
    var time = now / 1000;
    ctx.clearRect(0, 0, width, height);

    // One very faint indigo glow.
    var cx = width * 0.72;
    var cy = height * 0.22;
    var radius = Math.max(width, height) * 0.75;
    var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    glow.addColorStop(0, 'rgba(91, 106, 240, 0.055)');
    glow.addColorStop(0.55, 'rgba(91, 106, 240, 0.02)');
    glow.addColorStop(1, 'rgba(91, 106, 240, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    drawBand(time, isStatic);

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var alpha = s.a;
      if (s.twinkle) {
        alpha *= isStatic ? 0.8 : (0.68 + 0.32 * Math.sin(time * s.speed + s.phase));
      }
      ctx.beginPath();
      ctx.fillStyle = 'rgba(205, 218, 255, ' + alpha.toFixed(3) + ')';
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawShoot(now, isStatic);
  }

  function step(now) {
    if (document.hidden || reduce.matches) {
      rafId = null;
      return;
    }
    if (!last) last = now;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y > height + 2) {
        s.y = -2;
        s.x = Math.random() * width;
      }
      if (s.x < -2) s.x = width + 2;
      else if (s.x > width + 2) s.x = -2;
    }
    if (shootEnabled && !reduce.matches && !shoot && now >= shootAt) startShoot(now);
    draw(now, false);
    if (shoot && now - shoot.start >= shoot.duration) {
      shoot = null;
      shootAt = now + 15000 + Math.random() * 15000;
    }
    rafId = requestAnimationFrame(step);
  }

  function start() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    last = 0;
    if (reduce.matches || document.hidden) {
      if (reduce.matches) {
        shoot = null;
        shootAt = performance.now() + 4000;
      }
      draw(0, true);
      return;
    }
    rafId = requestAnimationFrame(step);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeStars();
    makeBand();
    draw(0, true);
  }

  resize();
  start();
  window.addEventListener('resize', function () {
    resize();
    start();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      hiddenAt = performance.now();
    } else {
      if (hiddenAt) {
        var delta = performance.now() - hiddenAt;
        shootAt += delta;
        if (shoot) shoot.start += delta;
        hiddenAt = 0;
      }
      start();
    }
  });
  if (reduce.addEventListener) reduce.addEventListener('change', start);
  else if (reduce.addListener) reduce.addListener(start);
})();
