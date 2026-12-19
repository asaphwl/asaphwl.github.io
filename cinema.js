/* 아사프워십랩 홈페이지 : 시네마틱 장면
   장면 1 = 첫 화면 인트로 (검은 화면 → 작은 빛 → 장막 → 하늘로 오르는 빛 → 로고)
   장면 2 = 히스기야 수로 (스크롤을 내리면 영상처럼 진행)
   외부 라이브러리 없이 캔버스로 그립니다. '움직임 줄이기' 설정을 켠 분에게는 정지 화면을 보여 줍니다. */
(function () {
  'use strict';

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = window.requestAnimationFrame.bind(window);

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function eout(t) { return 1 - Math.pow(1 - t, 3); }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  function fit(cv) {
    var r = cv.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w * h * dpr * dpr > 3.6e6) dpr = Math.sqrt(3.6e6 / (w * h));
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: w, h: h, ctx: ctx, dpr: dpr };
  }
  function offscreen(S) {
    var c = document.createElement('canvas');
    c.width = Math.round(S.w * S.dpr); c.height = Math.round(S.h * S.dpr);
    var x = c.getContext('2d'); x.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    return { c: c, ctx: x };
  }
  function glow(ctx, x, y, r, color, a) {
    if (r <= 0 || a <= 0) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('A', a));
    g.addColorStop(1, color.replace('A', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* 공식 로고 심볼 (장막 + 문 + 빛줄기 5개), 좌표는 로고 원본과 같습니다 */
  var TENT = new Path2D('M100 47.5C116.67 114.17 150 170.83 200 217.5L0 217.5C50 170.83 83.33 114.17 100 47.5Z');
  var DOOR = new Path2D('M100 112.5C106.67 152.5 120 187.5 140 217.5L60 217.5C80 187.5 93.33 152.5 100 112.5Z');
  var CORE = new Path2D('M100 126C103.5 160 110 190 120 217.5L80 217.5C90 190 96.5 160 100 126Z');
  var RAYS = [[100, 22.5, 100, 0], [111.5, 26.1, 124.4, 7.6], [88.5, 26.1, 75.6, 7.6], [118.75, 35.6, 140, 28], [81.25, 35.6, 60, 28]];

  function drawMark(ctx, k, tentA, rays, doorA) {
    // ctx 는 이미 로고 좌표계로 옮겨져 있어야 합니다
    if (tentA > 0) {
      ctx.globalAlpha = tentA;
      ctx.fillStyle = '#111111'; ctx.fill(TENT);
      ctx.lineWidth = 1.3 / k; ctx.strokeStyle = '#5A5C61'; ctx.stroke(TENT);
      ctx.globalAlpha = 1;
    }
    if (doorA > 0) {
      ctx.globalAlpha = doorA;
      var g = ctx.createLinearGradient(0, 112.5, 0, 217.5);
      g.addColorStop(0, '#FFF6D6'); g.addColorStop(.55, '#EDC25A'); g.addColorStop(1, '#C9962E');
      ctx.fillStyle = g; ctx.fill(DOOR);
      var c = ctx.createLinearGradient(0, 126, 0, 217.5);
      c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(.55, 'rgba(255,243,204,.8)'); c.addColorStop(1, 'rgba(255,243,204,0)');
      ctx.fillStyle = c; ctx.fill(CORE);
      ctx.globalAlpha = 1;
    }
    if (rays > 0) {
      ctx.lineCap = 'round'; ctx.lineWidth = 11.25; ctx.strokeStyle = '#C9962E';
      for (var i = 0; i < RAYS.length; i++) {
        var r = RAYS[i], t = eout(seg(rays, i * .12, i * .12 + .5));
        if (t <= 0) continue;
        ctx.beginPath(); ctx.moveTo(r[0], r[1]); ctx.lineTo(mix(r[0], r[2], t), mix(r[1], r[3], t)); ctx.stroke();
      }
    }
  }

  /* =====================================================================
     장면 1 : 첫 화면 인트로
     ===================================================================== */
  function Intro(el) {
    var cv = el.querySelector('canvas'), words = el.querySelectorAll('.intro-words p'), box = el.querySelector('.intro-words');
    var S, t0 = null, ending = false, playing = false, END = 11.2;
    var R = rnd(7), stars = [], dots = [], i;
    for (i = 0; i < 240; i++) stars.push({ x: R() * 2 - 1, y: R() * 2 - 1, b: .25 + R() * .75, r: .4 + R() * 1.1, tw: R() * 6 });
    for (i = 0; i < 140; i++) { var a = (R() * 2 - 1); dots.push({ a: a * Math.abs(a) * .9 + a * .1, d: R(), b: .4 + R() * .6, tw: R() * 6 }); }

    function layout() {
      S = fit(cv);
      var kF = Math.min(S.h * .34, S.w * .56) / 234;
      box.style.top = (S.h * .36 + (217.5 - 110) * kF + Math.max(18, S.h * .035)) + 'px';
    }

    function draw(t) {
      var w = S.w, h = S.h, c = S.ctx;
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h);

      var kF = Math.min(h * .34, w * .56) / 234;
      var fx = w / 2, fy = h * .36 + (175 - 110) * kF;       // 마지막에 문이 놓일 자리
      var z = ease(seg(t, 1.7, 4.9));                          // 다가가기
      var settle = ease(seg(t, 4.9, 7.0));                     // 로고 자리로
      var k = kF * 1.45 * Math.pow(.012 / 1.45, 1 - z);
      k = mix(k, kF, settle);
      var ax = mix(w / 2, fx, settle), ay = mix(h * .5, fy, settle);

      // 별 : 다가갈 때 바깥으로 흘러갑니다
      var sa = seg(t, .6, 2.2) * (1 - .55 * seg(t, 5, 7));
      if (sa > 0) {
        var zp = ease(seg(t - .14, 1.7, 4.9)), warp0 = 1 + Math.pow(z, 2) * 2.6, warp1 = 1 + Math.pow(zp, 2) * 2.6;
        var span = Math.max(w, h) * .62;
        c.lineCap = 'round';
        for (i = 0; i < stars.length; i++) {
          var s = stars[i], tw = .7 + .3 * Math.sin(t * 2 + s.tw);
          var x0 = w / 2 + s.x * span * warp1, y0 = h / 2 + s.y * span * warp1;
          var x1 = w / 2 + s.x * span * warp0, y1 = h / 2 + s.y * span * warp0;
          c.strokeStyle = 'rgba(230,225,210,' + (s.b * sa * tw).toFixed(3) + ')';
          c.lineWidth = s.r;
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + .01, y1); c.stroke();
        }
      }

      // 땅(세상) : 아래쪽 둥근 지평선
      var ea = seg(t, 5.0, 6.4);
      var Rr = Math.max(w, h) * 1.7, ecx = w / 2, ecy = h * .9 + Rr;
      if (ea > 0) {
        c.globalAlpha = ea;
        var eg = c.createLinearGradient(0, h * .9, 0, h);
        eg.addColorStop(0, '#101318'); eg.addColorStop(1, '#050608');
        c.fillStyle = eg; c.beginPath(); c.arc(ecx, ecy, Rr, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
      }

      // 하늘로 오르는 빛과 퍼지는 빛
      c.globalCompositeOperation = 'lighter';
      var apexX = ax + (100 - 100) * k, apexY = ay + (47.5 - 175) * k;
      var bh = ease(seg(t, 4.5, 5.9)), bfade = 1 - .7 * seg(t, 7.2, 9.4);
      if (bh > 0) {
        var base = apexY - 16 * k, top = mix(base, -40, bh), bw = Math.max(6, 26 * k);
        var bg = c.createLinearGradient(0, base, 0, top);
        bg.addColorStop(0, 'rgba(255,236,180,0)');
        bg.addColorStop(.12, 'rgba(255,236,180,' + (.7 * bfade) + ')');
        bg.addColorStop(1, 'rgba(255,214,120,' + (.12 * bfade) + ')');
        c.fillStyle = bg;
        c.beginPath(); c.moveTo(apexX - bw * .2, base); c.lineTo(apexX - bw, top); c.lineTo(apexX + bw, top); c.lineTo(apexX + bw * .2, base); c.closePath(); c.fill();
        glow(c, apexX, apexY - 14 * k, 46 * k, 'rgba(255,225,150,A)', .32 * bh * bfade);
      }
      var bloom = ease(seg(t, 5.5, 7.6));
      if (bloom > 0) {
        c.save(); c.translate(w / 2, 0); c.scale(1 + bloom * 2.4, 1);
        glow(c, 0, 0, h * .7, 'rgba(201,150,46,A)', .38 * bloom * (1 - .45 * seg(t, 8, 10)));
        c.restore();
      }
      // 지평선을 따라 번지는 빛과 세상 곳곳의 불빛
      var spread = ease(seg(t, 6.0, 8.2));
      if (spread > 0 && ea > 0) {
        var maxA = Math.asin(Math.min(1, (w / 2 + 40) / Rr)), A = spread * maxA;
        c.lineWidth = 2; c.strokeStyle = 'rgba(242,200,91,' + (.75 * ea) + ')';
        c.beginPath(); c.arc(ecx, ecy, Rr, -Math.PI / 2 - A, -Math.PI / 2 + A); c.stroke();
        c.save(); c.beginPath(); c.arc(ecx, ecy, Rr, 0, Math.PI * 2); c.clip();
        c.translate(w / 2, h * .9); c.scale(1 + spread * 3, 1);
        glow(c, 0, 0, h * .14, 'rgba(242,200,91,A)', .35 * spread);
        c.restore();
        for (i = 0; i < dots.length; i++) {
          var d = dots[i], ang = d.a * maxA;
          var on = seg(spread * maxA - Math.abs(ang), 0, .08);
          if (on <= 0) continue;
          var rr = Rr - 4 - d.d * d.d * h * .09;
          var px = ecx + Math.sin(ang) * rr, py = ecy - Math.cos(ang) * rr;
          var tw2 = .65 + .35 * Math.sin(t * 3 + d.tw);
          glow(c, px, py, 7, 'rgba(255,210,120,A)', on * d.b * tw2 * .9);
          c.fillStyle = 'rgba(255,240,200,' + (on * d.b * tw2) + ')';
          c.fillRect(px - .8, py - .8, 1.6, 1.6);
        }
      }

      // 문에서 나오는 빛 (처음의 작은 점)
      var pa = seg(t, .6, 1.6);
      var tw3 = 1 + .12 * Math.sin(t * 5.3) * (1 - z);
      var dr = Math.max(14 * pa * tw3, 120 * k * (.6 + .4 * z));
      glow(c, ax, ay, dr * 1.9, 'rgba(255,214,120,A)', .55 * pa);
      glow(c, ax, ay, Math.max(3.2 * pa, 14 * k), 'rgba(255,255,245,A)', .95 * pa * (1 - .6 * seg(k / kF, .3, 1)));
      c.globalCompositeOperation = 'source-over';

      // 장막
      var ta = seg(k / kF, .05, .4);
      if (ta > 0 || z > 0) {
        c.save(); c.translate(ax, ay); c.scale(k, k); c.translate(-100, -175);
        drawMark(c, k, ta, seg(t, 5.0, 6.6), seg(k / kF, .02, .2));
        c.restore();
      }

      // 글자
      var st = [7.0, 7.5, 8.3];
      for (i = 0; i < words.length; i++) {
        var q = eout(seg(t, st[i], st[i] + 1.1));
        words[i].style.opacity = q.toFixed(3);
        words[i].style.transform = 'translateY(' + ((1 - q) * 14).toFixed(1) + 'px)';
      }
    }

    function frame(now) {
      if (!playing) return;
      if (t0 === null) t0 = now;
      // 열자마자 빛이 보이도록 1.4초 지점부터, 조금 빠르게(1.1배) 재생합니다
      var t = 1.4 + (now - t0) / 1000 * 1.1;
      draw(t);
      if (t >= END) finish();
      if (playing) raf(frame);
    }
    function finish() {
      if (ending) return;
      ending = true;
      try { sessionStorage.setItem('awl-intro', '1'); } catch (e) {}
      el.classList.add('out');
      document.documentElement.classList.remove('intro-on');
      setTimeout(function () { playing = false; el.hidden = true; el.classList.remove('out'); }, 950);
    }
    function onInput(e) {
      if (!playing || ending) return;
      if (e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift')) return;
      finish();
    }
    function play() {
      el.hidden = false; ending = false; t0 = null; playing = true;
      document.documentElement.classList.add('intro-on');
      layout(); raf(frame);
    }
    el.querySelector('.intro-skip').addEventListener('click', finish);
    el.addEventListener('click', onInput);
    ['wheel', 'touchmove', 'keydown'].forEach(function (n) { window.addEventListener(n, onInput, { passive: true }); });
    window.addEventListener('resize', function () { if (playing) layout(); });

    return { play: play, close: finish, still: function (t) { el.hidden = false; layout(); draw(t); } };
  }

  /* =====================================================================
     장면 2 : 히스기야 수로
     지도 좌표 600 x 1000 (북쪽이 위). 모양은 실제 지형을 단순하게 옮긴 그림입니다.
     ===================================================================== */
  var CITY = [[250, 110], [335, 100], [395, 140], [418, 230], [424, 330], [410, 450], [396, 560], [372, 680], [334, 790], [288, 868], [246, 902], [214, 868], [218, 760], [232, 640], [238, 520], [228, 400], [222, 260], [228, 165]];
  var GIHON = [462, 338], SILOAM = [250, 872];
  var ROUTE_PTS = [[462, 338], [410, 332], [362, 346], [332, 394], [340, 458], [370, 520], [362, 590], [318, 640], [300, 700], [322, 762], [300, 816], [262, 860], [250, 872]];
  var MEET = .56;

  function catmull(pts, n) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (var j = 0; j < n; j++) {
        var t = j / n, t2 = t * t, t3 = t2 * t;
        out.push([
          .5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        ]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  var ROUTE = catmull(ROUTE_PTS, 16), CUM = [0];
  for (var ri = 1; ri < ROUTE.length; ri++) CUM.push(CUM[ri - 1] + Math.hypot(ROUTE[ri][0] - ROUTE[ri - 1][0], ROUTE[ri][1] - ROUTE[ri - 1][1]));
  var LEN = CUM[CUM.length - 1];
  function at(l) {
    l = clamp(l, 0, LEN);
    var i = 1; while (i < CUM.length - 1 && CUM[i] < l) i++;
    var a = ROUTE[i - 1], b = ROUTE[i], f = (l - CUM[i - 1]) / ((CUM[i] - CUM[i - 1]) || 1);
    return [mix(a[0], b[0], f), mix(a[1], b[1], f)];
  }
  function routePath(ctx, l0, l1, M) {
    var p = at(l0); ctx.moveTo(M.x(p[0]), M.y(p[1]));
    for (var i = 0; i < ROUTE.length; i++) if (CUM[i] > l0 && CUM[i] < l1) ctx.lineTo(M.x(ROUTE[i][0]), M.y(ROUTE[i][1]));
    p = at(l1); ctx.lineTo(M.x(p[0]), M.y(p[1]));
  }
  function inPoly(x, y, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function flick(t, s) { return 1 + .07 * Math.sin(t * 13 + s) + .05 * Math.sin(t * 7.3 + s * 2) + .04 * Math.sin(t * 23.7 + s * 3); }

  function Tunnel(sec) {
    var stage = sec.querySelector('.tn-stage'), cv = sec.querySelector('canvas');
    var caps = [].slice.call(sec.querySelectorAll('.tn-cap')), cnt = sec.querySelector('.tn-count'), cntN = sec.querySelector('.tn-count b'), cntR = sec.querySelector('.tn-count .rest');
    var S, M, mapL, rockL, R = rnd(11), houses = [], people = [], cityDots = [], frags = [], sparks = [];
    var p = 0, target = 0, visible = false, looping = false, lastT = 0, lastSwing = 0, shake = 0, stillMode = false;
    var i;

    // 성 안 불빛 자리
    while (cityDots.length < 70) { var x = 215 + R() * 215, y = 100 + R() * 800; if (inPoly(x, y, CITY) && !(y > 170 && y < 260 && x > 270 && x < 380)) cityDots.push([x, y, R()]); }
    for (i = 0; i < 26; i++) frags.push({ a: (R() - .5) * 2.6, v: .5 + R(), s: 3 + R() * 7, r: R() * 6 });

    function landscape() { return S.w / S.h > 1.05; }

    function layout() {
      S = fit(cv);
      var w = S.w, h = S.h, ax, ay, aw, ah;
      if (landscape()) { ax = w * .42; ay = h * .05; aw = w * .55; ah = h * .9; }
      else { ax = w * .04; ay = h * .03; aw = w * .92; ah = h * .64; }
      if (sec.classList.contains('static')) { ax = w * .05; ay = h * .05; aw = w * .9; ah = h * .9; }
      var m = Math.min(aw / 600, ah / 1000);
      var ox = ax + (aw - 600 * m) / 2, oy = ay + (ah - 1000 * m) / 2;
      M = { m: m, x: function (v) { return ox + v * m; }, y: function (v) { return oy + v * m; } };
      buildMap(); buildRock();
      houses = []; people = [];
      var hx = -10, r2 = rnd(5);
      while (hx < w + 20) { var hw = 26 + r2() * 46, hh = 16 + r2() * 34; houses.push([hx, hw, hh, r2()]); hx += hw + 2 + r2() * 6; }
      for (i = 0; i < 9; i++) people.push([r2() * w, (r2() - .5) * 18, .7 + r2() * .5]);
    }

    function buildMap() {
      mapL = offscreen(S); var c = mapL.ctx, w = S.w, h = S.h, m = M.m, k;
      var bg = c.createRadialGradient(M.x(320), M.y(480), 0, M.x(320), M.y(480), Math.max(w, h) * .8);
      bg.addColorStop(0, '#1C1711'); bg.addColorStop(1, '#070605');
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      // 등고선
      for (k = 6; k >= 1; k--) {
        var sc = 1 + k * .16;
        c.beginPath();
        CITY.forEach(function (q, j) { var X = M.x(325 + (q[0] - 325) * sc), Y = M.y(500 + (q[1] - 500) * (1 + k * .06)); j ? c.lineTo(X, Y) : c.moveTo(X, Y); });
        c.closePath(); c.strokeStyle = 'rgba(201,150,46,' + (.05 + .015 * (6 - k)) + ')'; c.lineWidth = 1; c.stroke();
      }
      // 기드론 골짜기
      c.beginPath(); c.moveTo(M.x(470), M.y(40));
      c.bezierCurveTo(M.x(500), M.y(300), M.x(470), M.y(600), M.x(330), M.y(960));
      c.strokeStyle = 'rgba(110,140,165,.28)'; c.lineWidth = Math.max(2, 8 * m); c.stroke();
      // 성벽
      c.beginPath(); CITY.forEach(function (q, j) { j ? c.lineTo(M.x(q[0]), M.y(q[1])) : c.moveTo(M.x(q[0]), M.y(q[1])); }); c.closePath();
      c.fillStyle = 'rgba(233,185,73,.05)'; c.fill();
      c.setLineDash([6, 4]); c.strokeStyle = 'rgba(233,185,73,.5)'; c.lineWidth = 1.4; c.stroke(); c.setLineDash([]);
      // 글자
      var fs = Math.max(11, Math.min(16, 26 * m));
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 ' + (fs + 3) + "px 'Noto Sans KR', sans-serif"; c.fillStyle = 'rgba(237,236,232,.82)';
      c.fillText('다윗성', M.x(322), M.y(230));
      c.font = '500 ' + (fs - 1) + "px 'Noto Sans KR', sans-serif"; c.fillStyle = 'rgba(237,236,232,.45)';
      c.fillText('예루살렘', M.x(322), M.y(230) - fs * 1.4);
      c.fillText('↑ 북쪽 · 성전산', M.x(322), M.y(48));
      c.save(); c.translate(M.x(500), M.y(560)); c.rotate(1.62); c.fillStyle = 'rgba(150,175,200,.55)'; c.fillText('기드론 골짜기', 0, 0); c.restore();
      c.font = '700 ' + fs + "px 'Noto Sans KR', sans-serif"; c.fillStyle = '#9FD3EA';
      c.textAlign = 'left'; c.fillText('기혼샘', M.x(GIHON[0]) + 12, M.y(GIHON[1]) - 2);
      c.font = '500 ' + (fs - 2) + "px 'Noto Sans KR', sans-serif"; c.fillStyle = 'rgba(159,211,234,.6)';
      c.fillText('성 밖 골짜기의 샘', M.x(GIHON[0]) + 12, M.y(GIHON[1]) + fs);
      c.font = '700 ' + fs + "px 'Noto Sans KR', sans-serif"; c.fillStyle = '#9FD3EA'; c.textAlign = 'right';
      c.fillText('실로암 못', M.x(SILOAM[0]) - 14, M.y(SILOAM[1]) + 2);
    }

    function buildRock() {
      rockL = offscreen(S); var c = rockL.ctx, w = S.w, h = S.h, r = rnd(3);
      c.fillStyle = '#1B1611'; c.fillRect(0, 0, w, h);
      for (var n = 0; n < 900; n++) {
        var x = r() * w, y = r() * h, l = 4 + r() * 10, a = -.9 + r() * .5;
        c.strokeStyle = 'rgba(' + (r() < .5 ? '0,0,0' : '120,96,66') + ',' + (.12 + r() * .25) + ')';
        c.lineWidth = .8 + r() * 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      }
      for (n = 0; n < 14; n++) {
        var yy = r() * h; c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(0, yy);
        for (var xx = 0; xx <= w; xx += 30) c.lineTo(xx, yy + Math.sin(xx * .01 + n) * 10 + (r() - .5) * 6);
        c.stroke();
      }
    }

    function torch(c, x, y, t, s, a) {
      var f = flick(t, s);
      c.globalCompositeOperation = 'lighter';
      glow(c, x, y, 34 * f * Math.max(.6, M.m * 1.4), 'rgba(255,150,50,A)', .55 * a);
      glow(c, x, y, 8 * f, 'rgba(255,235,180,A)', .95 * a);
      c.globalCompositeOperation = 'source-over';
    }

    /* 지도 장면 : 파 들어가기 (dig) 와 물 흐름 (water) */
    function drawMap(t, dig, water, lights, intro) {
      var c = S.ctx, m = M.m;
      c.drawImage(mapL.c, 0, 0, S.w, S.h);
      // 샘과 못
      var gx = M.x(GIHON[0]), gy = M.y(GIHON[1]), sx = M.x(SILOAM[0]), sy = M.y(SILOAM[1]);
      c.globalCompositeOperation = 'lighter';
      glow(c, gx, gy, 30 + 6 * Math.sin(t * 2), 'rgba(110,190,235,A)', .55 * intro);
      glow(c, sx, sy, 18 + 40 * water, 'rgba(110,190,235,A)', .25 + .5 * seg(water, .85, 1));
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#9FD3EA'; c.beginPath(); c.arc(gx, gy, 4.5, 0, 7); c.fill();
      c.strokeStyle = '#9FD3EA'; c.lineWidth = 1.4; c.beginPath(); c.arc(sx, sy, 6, 0, 7); c.stroke();

      // 판 길
      var n = LEN * MEET * dig, s0 = LEN - LEN * (1 - MEET) * dig;
      var lw = Math.max(3, 7 * m);
      c.lineCap = 'round'; c.lineJoin = 'round';
      if (dig > 0) {
        c.strokeStyle = water > 0 ? 'rgba(150,110,60,.9)' : 'rgba(226,150,70,.95)'; c.lineWidth = lw;
        c.beginPath(); routePath(c, 0, n, M); c.stroke();
        if (dig < 1) { c.beginPath(); routePath(c, s0, LEN, M); c.stroke(); }
        if (dig < 1) {
          // 아직 모르는 남은 길 : 흐린 점선과 물음표
          var mid = at((n + s0) / 2);
          c.setLineDash([2, 7]); c.strokeStyle = 'rgba(237,236,232,.14)'; c.lineWidth = 1.5;
          c.beginPath(); routePath(c, n, s0, M); c.stroke(); c.setLineDash([]);
          c.font = '700 ' + Math.max(18, 40 * m) + "px 'Noto Sans KR', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = 'rgba(242,200,91,' + (.35 + .25 * Math.sin(t * 2.2)) * seg(dig, .02, .15) + ')';
          c.fillText('?', M.x(mid[0]) + 34 * m, M.y(mid[1]));
          var a = at(n), b = at(s0);
          torch(c, M.x(a[0]), M.y(a[1]), t, 1, seg(dig, 0, .05));
          torch(c, M.x(b[0]), M.y(b[1]), t, 4, seg(dig, 0, .05));
        }
      }
      // 물
      if (water > 0) {
        var wl = LEN * water;
        c.strokeStyle = 'rgba(110,190,235,.95)'; c.lineWidth = lw + 1;
        c.beginPath(); routePath(c, 0, wl, M); c.stroke();
        c.setLineDash([6 * Math.max(1, m * 2), 16 * Math.max(1, m * 2)]); c.lineDashOffset = -t * 40;
        c.strokeStyle = 'rgba(230,248,255,.8)'; c.lineWidth = Math.max(1.5, lw * .35);
        c.beginPath(); routePath(c, 0, wl, M); c.stroke(); c.setLineDash([]);
        var hd = at(wl);
        c.globalCompositeOperation = 'lighter';
        glow(c, M.x(hd[0]), M.y(hd[1]), 26, 'rgba(160,220,250,A)', .7 * (1 - seg(water, .97, 1)));
        c.globalCompositeOperation = 'source-over';
      }
      // 성 안 불빛 : 사람들이 삽니다
      if (lights > 0) {
        c.globalCompositeOperation = 'lighter';
        for (var i = 0; i < cityDots.length; i++) {
          var d = cityDots[i], on = seg(lights * 1.4 - d[2] * .4, 0, .3) * (.75 + .25 * Math.sin(t * 2 + d[2] * 9));
          if (on <= 0) continue;
          glow(c, M.x(d[0]), M.y(d[1]), 10, 'rgba(255,200,110,A)', .7 * on);
        }
        c.globalCompositeOperation = 'source-over';
      }
    }

    /* 단면 장면 : 위에는 성과 사람들, 아래 깊은 바위 속에는 수로 */
    function drawSection(t, u) {
      var c = S.ctx, w = S.w, h = S.h, e = ease(u);
      var surf = mix(h * .46, -h * .12, e), depth = h * .92, ty = surf + depth;
      // 하늘
      var sk = c.createLinearGradient(0, surf - h * .5, 0, surf);
      sk.addColorStop(0, '#070A12'); sk.addColorStop(1, '#26304A');
      c.fillStyle = sk; c.fillRect(0, 0, w, Math.max(0, surf));
      // 바위
      c.save(); c.beginPath(); c.rect(0, surf, w, h * 2); c.clip();
      c.drawImage(rockL.c, 0, surf, w, h); c.drawImage(rockL.c, 0, surf + h, w, h);
      var dk = c.createLinearGradient(0, surf, 0, ty + 40);
      dk.addColorStop(0, 'rgba(0,0,0,.15)'); dk.addColorStop(1, 'rgba(0,0,0,.72)');
      c.fillStyle = dk; c.fillRect(0, surf, w, depth + 60);
      c.restore();
      // 성과 집들, 오가는 사람들
      if (surf > -60) {
        c.fillStyle = '#050608';
        for (var i = 0; i < houses.length; i++) {
          var hs = houses[i]; c.fillRect(hs[0], surf - hs[2], hs[1], hs[2] + 1);
          if (hs[3] > .45) { c.fillStyle = 'rgba(255,190,100,' + (.35 + .2 * Math.sin(t * 1.3 + i)) + ')'; c.fillRect(hs[0] + hs[1] * .4, surf - hs[2] * .6, 4, 5); c.fillStyle = '#050608'; }
        }
        for (i = 0; i < people.length; i++) {
          var pp = people[i], px = ((pp[0] + t * 12 * (i % 2 ? 1 : -1)) % (w + 40) + w + 40) % (w + 40) - 20, sc = pp[2];
          c.fillStyle = '#0A0B0E'; c.beginPath(); c.arc(px, surf - 15 * sc, 3.2 * sc, 0, 7); c.fill();
          c.fillRect(px - 2.4 * sc, surf - 12 * sc, 4.8 * sc, 12 * sc);
        }
        c.strokeStyle = 'rgba(233,185,73,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, surf + .5); c.lineTo(w, surf + .5); c.stroke();
      }
      // 수로
      var th = Math.max(16, h * .03), head = w * (landscape() ? .7 : .62) + Math.sin(t * .4) * 2;
      c.fillStyle = '#030202'; c.fillRect(-10, ty - th / 2, head + 10, th);
      c.setLineDash([3, 9]); c.strokeStyle = 'rgba(237,236,232,.18)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(head + 14, ty); c.lineTo(w + 10, ty); c.stroke(); c.setLineDash([]);
      c.font = "700 22px 'Noto Sans KR', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(242,200,91,' + (.4 + .2 * Math.sin(t * 2)) + ')'; c.fillText('?', head + (w - head) / 2, ty - 22);
      c.globalCompositeOperation = 'lighter';
      glow(c, head - th * .6, ty, th * 3.2 * flick(t, 2), 'rgba(255,150,50,A)', .7);
      glow(c, head - th * .6, ty, th * .6, 'rgba(255,230,170,A)', .9);
      c.globalCompositeOperation = 'source-over';
      // 깊이 표시
      var dx = landscape() ? w * .9 : w * .88;
      var top = Math.max(surf + 8, 8), bot = ty - th;
      if (bot > top + 30) {
        c.strokeStyle = 'rgba(242,200,91,.6)'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(dx, top); c.lineTo(dx, bot); c.moveTo(dx - 6, top); c.lineTo(dx + 6, top); c.moveTo(dx - 6, bot); c.lineTo(dx + 6, bot); c.stroke();
        c.save(); c.translate(dx - 12, (top + bot) / 2); c.rotate(-Math.PI / 2);
        c.font = "600 14px 'Noto Sans KR', sans-serif"; c.fillStyle = 'rgba(242,200,91,.85)'; c.fillText('바위 100규빗', 0, 0);
        c.restore();
      }
    }

    /* 가까이 : 등잔불 아래 석수 */
    function drawCutter(t, v, br, dt) {
      var c = S.ctx, w = S.w, h = S.h, land = landscape();
      var sc = Math.min(h / 640, w / (land ? 900 : 430));
      var floor = land ? h * .76 : h * .56, ceil = floor - 230 * sc;
      var face = land ? w * .80 : w * .84, cx = face - 92 * sc, lampX = cx - 150 * sc, lampY = floor - 6 * sc;
      var sh = shake > 0 ? (Math.random() - .5) * shake : 0;
      c.save(); c.translate(sh, sh * .5);
      c.drawImage(rockL.c, -10, -10, w + 20, h + 20);
      // 통로 (바위 속 좁은 길)
      c.fillStyle = '#5A4632';
      c.beginPath(); c.moveTo(-20, ceil + 20 * sc);
      for (var x = 0; x <= face; x += 24) c.lineTo(x, ceil + Math.sin(x * .05) * 6 * sc + Math.sin(x * .13) * 4 * sc);
      c.lineTo(face, ceil + 14 * sc);
      for (var y = ceil + 14 * sc; y <= floor; y += 18) c.lineTo(face + Math.sin(y * .2) * 5 * sc + Math.sin(y * .07) * 4 * sc, y);
      for (x = face; x >= -20; x -= 24) c.lineTo(x, floor + Math.sin(x * .07) * 3 * sc);
      c.closePath(); c.fill();
      c.save(); c.clip(); c.globalAlpha = .4; c.drawImage(rockL.c, 0, 0, w, h); c.globalAlpha = 1; c.restore();
      c.strokeStyle = 'rgba(255,170,90,.35)'; c.lineWidth = 2 * sc; c.beginPath(); for (y = ceil + 14 * sc; y <= floor; y += 18) { var fxx = face + Math.sin(y * .2) * 5 * sc + Math.sin(y * .07) * 4 * sc; y === ceil + 14 * sc ? c.moveTo(fxx, y) : c.lineTo(fxx, y); } c.stroke();
      // 물이 흐를 바닥 홈
      c.fillStyle = '#120E0A'; c.fillRect(-20, floor - 4 * sc, face + 20, 8 * sc);

      // 뚫리는 순간 : 바위 너머의 빛
      if (br > 0) {
        var crack = seg(br, 0, .45), open = ease(seg(br, .45, .75)), flash = seg(br, .55, .72) * (1 - seg(br, .72, 1) * .6);
        var my = floor - 95 * sc;
        c.globalCompositeOperation = 'lighter';
        if (crack > 0) {
          c.strokeStyle = 'rgba(255,220,150,' + (.4 + .5 * crack) * flick(t, 6) + ')'; c.lineWidth = 1.5 + 2 * crack;
          c.beginPath(); c.moveTo(face, my - 60 * sc * crack);
          c.lineTo(face - 4 * sc, my - 20 * sc * crack); c.lineTo(face + 2 * sc, my + 10 * sc * crack); c.lineTo(face - 3 * sc, my + 50 * sc * crack); c.stroke();
          glow(c, face, my, 70 * sc * crack * flick(t, 6), 'rgba(255,170,70,A)', .5 * crack);
        }
        if (open > 0) {
          glow(c, face, my, 260 * sc * open, 'rgba(255,215,140,A)', .9 * open);
          c.fillStyle = 'rgba(255,240,205,' + .9 * open + ')'; c.beginPath(); c.ellipse(face, my, 22 * sc * open, 60 * sc * open, 0, 0, 7); c.fill();
        }
        c.globalCompositeOperation = 'source-over';
        if (open > 0 && open < 1) {
          c.fillStyle = '#2A2119';
          for (var f = 0; f < frags.length; f++) {
            var fr = frags[f], d = open * 160 * sc * fr.v;
            c.save(); c.translate(face - Math.cos(fr.a) * d, my + Math.sin(fr.a) * d + open * open * 80 * sc * fr.v); c.rotate(fr.r + open * 5);
            c.fillRect(-fr.s * sc / 2, -fr.s * sc / 2, fr.s * sc, fr.s * sc * .7); c.restore();
          }
        }
        if (flash > 0) { c.fillStyle = 'rgba(255,244,215,' + (flash * .55) + ')'; c.fillRect(-20, -20, w + 40, h + 40); }
      }

      // 석수 (실루엣)
      var cyc = (t / 1.45) % 1, ang;
      if (br > .5) ang = -.4; else if (cyc < .7) ang = mix(.45, -2.1, ease(cyc / .7)); else ang = mix(-2.1, .45, Math.pow((cyc - .7) / .3, 2));
      if (br <= .5 && cyc >= .97 && t - lastSwing > .8) { lastSwing = t; strike(face, floor - 100 * sc, sc); }
      c.fillStyle = '#060504'; c.strokeStyle = '#060504'; c.lineCap = 'round'; c.lineJoin = 'round';
      var hipX = cx - 30 * sc, hipY = floor - 52 * sc, shX = cx + 6 * sc, shY = floor - 118 * sc;
      c.lineWidth = 20 * sc; c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(hipX + 28 * sc, floor - 8 * sc); c.lineTo(hipX + 52 * sc, floor - 4 * sc); c.stroke();     // 무릎 꿇은 다리
      c.lineWidth = 16 * sc; c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(hipX - 22 * sc, floor - 6 * sc); c.lineTo(hipX - 4 * sc, floor - 2 * sc); c.stroke();
      c.lineWidth = 30 * sc; c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(shX, shY); c.stroke();                                                                        // 몸
      c.beginPath(); c.arc(shX + 14 * sc, shY - 22 * sc, 14 * sc, 0, 7); c.fill();                                                                                       // 머리
      var hx = shX + Math.cos(ang) * 52 * sc, hy = shY + Math.sin(ang) * 52 * sc;
      c.lineWidth = 11 * sc; c.beginPath(); c.moveTo(shX, shY + 4 * sc); c.lineTo(mix(shX, hx, .55) - 6 * sc, mix(shY, hy, .55) + 10 * sc); c.lineTo(hx, hy); c.stroke(); // 팔
      var ha = ang + .35, ex = hx + Math.cos(ha) * 46 * sc, ey = hy + Math.sin(ha) * 46 * sc;
      c.lineWidth = 5 * sc; c.strokeStyle = '#100C08'; c.beginPath(); c.moveTo(hx - Math.cos(ha) * 10 * sc, hy - Math.sin(ha) * 10 * sc); c.lineTo(ex, ey); c.stroke();      // 자루
      c.lineWidth = 6 * sc; c.beginPath(); c.moveTo(ex - Math.cos(ha + 1.57) * 18 * sc, ey - Math.sin(ha + 1.57) * 18 * sc); c.lineTo(ex + Math.cos(ha + 1.57) * 12 * sc, ey + Math.sin(ha + 1.57) * 12 * sc); c.stroke(); // 곡괭이 날

      // 등잔
      c.fillStyle = '#3B2A1A'; c.beginPath(); c.ellipse(lampX, lampY, 14 * sc, 6 * sc, 0, 0, 7); c.fill();
      c.restore();

      // 빛과 어둠
      var fl = flick(t, 0), R0 = Math.max(w, h) * .62 * fl;
      var dkg = c.createRadialGradient(lampX, lampY - 30 * sc, 10 * sc, lampX, lampY - 30 * sc, R0);
      var dark = .94 - .25 * seg(br, .5, .8);
      dkg.addColorStop(0, 'rgba(0,0,0,0)'); dkg.addColorStop(.4, 'rgba(0,0,0,' + dark * .32 + ')'); dkg.addColorStop(1, 'rgba(0,0,0,' + dark + ')');
      c.fillStyle = dkg; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'lighter';
      glow(c, lampX, lampY - 20 * sc, 260 * sc * fl, 'rgba(255,140,50,A)', .22);
      glow(c, lampX + 4 * sc, lampY - 9 * sc, 14 * sc * fl, 'rgba(255,225,160,A)', .95);
      c.fillStyle = 'rgba(255,240,200,.95)'; c.beginPath(); c.ellipse(lampX + 4 * sc, lampY - 10 * sc, 2.6 * sc, 6 * sc * fl, 0, 0, 7); c.fill();
      // 불티
      for (var s = sparks.length - 1; s >= 0; s--) {
        var sp = sparks[s]; sp.life -= dt; if (sp.life <= 0) { sparks.splice(s, 1); continue; }
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 500 * sc * dt;
        c.fillStyle = 'rgba(255,' + (180 + 60 * sp.life) + ',90,' + Math.min(1, sp.life * 2.4) + ')';
        c.fillRect(sp.x, sp.y, 2.2 * sc, 2.2 * sc);
      }
      c.globalCompositeOperation = 'source-over';
      shake = Math.max(0, shake - dt * 30);
    }
    function strike(x, y, sc) {
      if (stillMode) return;
      shake = 5;
      for (var n = 0; n < 16; n++) sparks.push({ x: x - 4 * sc, y: y + (Math.random() - .5) * 20 * sc, vx: -(60 + Math.random() * 220) * sc, vy: -(Math.random() * 260 - 40) * sc, life: .3 + Math.random() * .5 });
    }

    // 장면 순서 (스크롤 진행 0 ~ 1)
    var SCENES = [[0, .43], [.43, .585], [.585, .865], [.865, 1.001]];
    // 맨 앞 H0 구간 = 새 오프닝 (석공 · '2,700년 전' · Chapter 1). 그 뒤는 예전 장면 그대로(진행값만 다시 계산)
    var H0 = .145, panel = Panels();
    function opening(P, t, dt) {
      var c = S.ctx, q = P / H0;
      drawCutter(t, .12 + .12 * q, 0, dt);
      var g = c.createLinearGradient(0, 0, 0, S.h); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(.5, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,.6)');
      c.fillStyle = g; c.fillRect(0, 0, S.w, S.h);
      var b = Math.max(.6 * (1 - seg(q, 0, .08)), seg(q, .9, 1));
      if (b > 0) { c.fillStyle = 'rgba(0,0,0,' + b + ')'; c.fillRect(0, 0, S.w, S.h); }
    }
    function spreadLight(u, t) { // 예루살렘 한 곳에서 넓게 퍼지는 빛 (u: 0~1)
      var c = S.ctx, ox = M.x(275), oy = M.y(360), R0 = Math.max(S.w, S.h), k;
      c.save(); c.globalCompositeOperation = 'lighter';
      glow(c, ox, oy, 60 + 80 * u, 'rgba(255,230,170,A)', .55 * seg(u, 0, .25));
      for (k = 0; k < 6; k++) { var st = .04 + k * .13, q = seg(u, st, st + .45); if (q <= 0 || q >= 1) continue; c.strokeStyle = 'rgba(255,210,120,' + (.45 * (1 - q)) + ')'; c.lineWidth = 1.5 + 4 * (1 - q); c.beginPath(); c.arc(ox, oy, 20 + q * R0, 0, 7); c.stroke(); }
      for (k = 0; k < sparks2.length; k++) { var s2 = sparks2[k], qq = (u - s2.d) / .55; if (qq <= 0 || qq > 1.2) continue; var r = qq * qq * R0 * .9 * s2.v + 6, r0 = Math.max(0, r - 22 * s2.v), al = Math.min(1, qq * 5) * (1 - Math.max(0, qq - .8) / .4);
        c.strokeStyle = s2.c > .7 ? 'rgba(170,220,255,' + (.7 * al) + ')' : 'rgba(255,215,130,' + (.8 * al) + ')'; c.lineWidth = s2.s; c.beginPath(); c.moveTo(ox + Math.cos(s2.a) * r0, oy + Math.sin(s2.a) * r0); c.lineTo(ox + Math.cos(s2.a) * r, oy + Math.sin(s2.a) * r); c.stroke(); }
      c.fillStyle = 'rgba(255,220,150,' + (.2 * seg(u, .6, 1)) + ')'; c.fillRect(0, 0, S.w, S.h);
      c.restore();
    }
    var sparks2 = [], r3 = rnd(17); for (i = 0; i < 220; i++) sparks2.push({ a: r3() * Math.PI * 2, v: .5 + r3() * 1.2, d: r3() * .45, s: .6 + r3() * 1.6, c: r3() });
    function draw(P, t, dt) {
      var c = S.ctx, k = 0, pp = clamp((P - H0) / (1 - H0), 0, 1);
      if (P < H0) { opening(P, t, dt); drawCaps(P, pp); return; }

      for (var j = 0; j < SCENES.length; j++) if (pp >= SCENES[j][0] && pp < SCENES[j][1]) k = j;
      var a0 = SCENES[k][0], a1 = SCENES[k][1];
      var fade = Math.min(k === 0 ? 1 : seg(pp, a0, a0 + .018), k === 3 ? 1 : 1 - seg(pp, a1 - .018, a1));
      var dig = ease(seg(pp, .2, .42)) * .9;
      if (k === 0) drawMap(t, dig, 0, 0, seg(pp, .0, .08));
      else if (k === 1) drawSection(t, seg(pp, .43, .585));
      else if (k === 2) drawCutter(t, seg(pp, .585, .865), seg(pp, .78, .86), dt);
      else drawMap(t, 1, ease(seg(pp, .875, .95)), seg(pp, .93, 1), 1);
      if (fade < 1) { c.fillStyle = 'rgba(0,0,0,' + (1 - fade) + ')'; c.fillRect(0, 0, S.w, S.h); }
      // 새 그림: 앗수르 군대 → 성 밖 기혼샘 / 통로 단면 / 퍼지는 빛
      var land = landscape();
      if (pp > .088 && pp < .172) {
        var fa = Math.min(seg(pp, .088, .102), 1 - seg(pp, .158, .172));
        panel('army', seg(pp, .09, .135), t, c, S.w, S.h, land, fa);
        panel('spring', seg(pp, .125, .17), t, c, S.w, S.h, land, fa * seg(pp, .124, .136));
      }
      if (pp > .598 && pp < .672) panel('section', seg(pp, .6, .67), t, c, S.w, S.h, land, Math.min(seg(pp, .598, .612), 1 - seg(pp, .656, .672)));
      if (pp > .915) spreadLight(seg(pp, .918, .985), t);
      drawCaps(P, pp);
    }
    function drawCaps(P, pp) {
      var j;
      // 글 (data-p 가 있는 새 글은 전체 진행값, 나머지는 예전 진행값 기준)
      for (j = 0; j < caps.length; j++) {
        var cp = caps[j], a = +cp.dataset.a, b = +cp.dataset.b;
        if (!cp.dataset.p) { a = H0 + a * (1 - H0); b = b >= 1 ? 1 : H0 + b * (1 - H0); }
        pp = P;

        var o = Math.min(seg(pp, a, a + .018), b >= 1 ? 1 : 1 - seg(pp, b - .018, b));
        cp.style.opacity = o.toFixed(3);
        cp.style.setProperty('--dy', ((1 - seg(pp, a, a + .025)) * 18 - seg(pp, b - .018, b) * 10).toFixed(1) + 'px');
        cp.style.visibility = o > 0 ? 'visible' : 'hidden';
      }
      pp = clamp((P - H0) / (1 - H0), 0, 1);
      var dig = ease(seg(pp, .2, .42)) * .9;
      if (cnt) {
        var co = Math.min(seg(pp, .2, .22), 1 - seg(pp, .41, .43)) + seg(pp, .95, .97);
        cnt.style.opacity = clamp(co, 0, 1).toFixed(3);
        var done = pp >= .9;
        cntN.textContent = done ? '533' : Math.round(533 * dig);
        cntR.innerHTML = done ? '<span class="q">이어졌습니다</span>' : '남은 거리 <span class="q">?</span>';
      }
    }

    function measure() {
      var r = sec.getBoundingClientRect(), tot = r.height - stage.offsetHeight;
      target = tot > 0 ? clamp(-r.top / tot, 0, 1) : 0;
      // 첫 장면 안내: 조금이라도 내려가면 사라지고, 다시 나오지 않습니다
      if (hintOn && target > .004) { hintOn = false; sec.classList.remove('hint-on'); sec.classList.add('hint-gone'); }
    }
    function loop(now) {
      if (!visible) { looping = false; return; }
      var t = now / 1000, dt = Math.min(.05, lastT ? t - lastT : .016); lastT = t;
      measure();
      p += (target - p) * Math.min(1, dt * 9);
      if (Math.abs(target - p) < .0003) p = target;
      draw(p, t, dt);
      raf(loop);
    }
    function start() { if (!looping) { looping = true; lastT = 0; raf(loop); } }

    var hintOn = false;
    function initLive() {
      sec.classList.add('live');
      try { if (matchMedia('(hover: none) and (pointer: coarse)').matches) document.documentElement.classList.add('awl-touch'); } catch (e) {}
      if (sec.querySelector('.tn-hint')) { hintOn = true; sec.classList.add('hint-on'); }
      layout();
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: '100px 0px' }).observe(sec);
      var to; window.addEventListener('resize', function () { clearTimeout(to); to = setTimeout(layout, 120); });
    }
    function initStatic() {
      sec.classList.add('static'); stillMode = true;
      var paint = function () { layout(); draw(1, 3, 0); caps.forEach(function (c) { c.style.opacity = ''; c.style.visibility = ''; }); };
      paint();
      if (document.fonts) document.fonts.ready.then(paint);
      window.addEventListener('resize', paint);
    }
    return {
      init: function () { reduce ? initStatic() : initLive(); if (document.fonts) document.fonts.ready.then(function () { if (!reduce) layout(); }); },
      still: function (pp, t) { stillMode = true; p = target = pp; draw(pp, t, 0); }
    };
  }


  /* ===== Chapter 1 추가 그림 (앗수르 군대 · 성 밖 기혼샘 · 통로 단면) =====
     세로 432 × 768 판에 그린 뒤 화면 크기에 맞춰 붙입니다. q = 그 장면 안에서의 진행(0~1), t = 시간(초) */
  function Panels() {
    var CW = 432, CH = 768, CX = 216, KR = "'Noto Sans KR', sans-serif", pc = null, o = null, rockC = null, res = 0;
    var r2 = rnd(5), SOLD = [], STARS = [], i;
    for (i = 0; i < 170; i++) SOLD.push({ x: i * 9 + r2() * 6, h: .85 + r2() * .3, sp: r2() > .35, ph: r2() * 6, row: i % 3 });
    for (i = 0; i < 120; i++) STARS.push([r2(), r2() * CH * .45, r2() * 1.2 + .3, r2()]);
    var lastCW = 0;
    function ensure(scale) {
      var k = Math.max(.5, Math.min(scale * Math.min(window.devicePixelRatio || 1, 2), 3));
      if (pc && Math.abs(k - res) < .01 && lastCW === CW) return;
      lastCW = CW;
      res = k; pc = document.createElement('canvas'); pc.width = Math.round(CW * k); pc.height = Math.round(CH * k);
      o = pc.getContext('2d');
      rockC = document.createElement('canvas'); rockC.width = pc.width; rockC.height = pc.height;
      var ro = rockC.getContext('2d'), rr = rnd(7); ro.setTransform(k, 0, 0, k, 0, 0);
      for (var n = 0; n < 5200; n++) { var x = rr() * CW, y = rr() * CH, rad = rr() * 2.2 + .3, l = 40 + rr() * 45; ro.fillStyle = 'rgba(' + Math.round(l + 38) + ',' + Math.round(l + 28) + ',' + Math.round(l + 14) + ',' + (.18 + rr() * .3) + ')'; ro.beginPath(); ro.arc(x, y, rad, 0, 7); ro.fill(); }
      for (n = 0; n < 260; n++) { x = rr() * CW; y = rr() * CH; ro.strokeStyle = 'rgba(20,14,8,' + (.25 + rr() * .3) + ')'; ro.lineWidth = .6 + rr(); ro.beginPath(); ro.moveTo(x, y); ro.lineTo(x + (rr() - .5) * 26, y + (rr() - .5) * 10); ro.stroke(); }
    }
    function spaced(text, x, y, ls) { var total = 0, ch, j; for (j = 0; j < text.length; j++) total += o.measureText(text[j]).width + ls; total -= ls; var cx = x - total / 2; o.textAlign = 'left'; for (j = 0; j < text.length; j++) { ch = text[j]; o.fillText(ch, cx, y); cx += o.measureText(ch).width + ls; } o.textAlign = 'center'; }
    function hills(y0, amp, seed, col) { o.fillStyle = col; o.beginPath(); o.moveTo(0, CH); for (var x = 0; x <= CW; x += 6) o.lineTo(x, y0 - amp * (Math.sin(x * .012 + seed) * .6 + Math.sin(x * .031 + seed * 2) * .3 + Math.sin(x * .07 + seed) * .1)); o.lineTo(CW, CH); o.fill(); }
    function sky(top, bot) { var g = o.createLinearGradient(0, 0, 0, CH * .75); g.addColorStop(0, top); g.addColorStop(1, bot); o.fillStyle = g; o.fillRect(0, 0, CW, CH); }
    function torch(x, y, t, k, s) { var f = .75 + .25 * Math.sin(t * 13 + k) * Math.sin(t * 7.3 + k * 2); var r = o.createRadialGradient(x, y, 0, x, y, Math.max(.1, 14 * s * f)); r.addColorStop(0, 'rgba(255,210,120,.95)'); r.addColorStop(.35, 'rgba(240,130,40,.5)'); r.addColorStop(1, 'rgba(240,120,40,0)'); o.fillStyle = r; o.beginPath(); o.arc(x, y, 14 * s, 0, 7); o.fill(); }
    function soldier(x, y, s, t, sd) {
      o.save(); o.translate(x, y); o.scale(s, s); var st = Math.sin(t * 5.2 + sd.ph) * 3.5; o.fillStyle = '#07060A'; o.strokeStyle = '#07060A'; o.lineCap = 'round';
      o.lineWidth = 3; o.beginPath(); o.moveTo(0, -14); o.lineTo(-st * .6, 0); o.moveTo(0, -14); o.lineTo(st * .6, 0); o.stroke();
      o.beginPath(); o.moveTo(-4, -30); o.lineTo(4, -30); o.lineTo(5, -14); o.lineTo(-5, -14); o.closePath(); o.fill();
      o.beginPath(); o.arc(0, -34, 3.6, 0, 7); o.fill(); o.beginPath(); o.moveTo(-3.6, -35); o.lineTo(0, -42); o.lineTo(3.6, -35); o.fill();
      o.beginPath(); o.ellipse(5, -22, 4, 7.5, 0, 0, 7); o.fill();
      if (sd.sp) { o.lineWidth = 1.3; o.beginPath(); o.moveTo(-3, -12); o.lineTo(-7, -58); o.stroke(); o.beginPath(); o.moveTo(-7, -58); o.lineTo(-8.6, -52); o.lineTo(-5.6, -52.6); o.fill(); }
      o.restore();
    }
    function army(q, t) {
      sky('#0B0E1A', '#3A2418');
      STARS.forEach(function (s) { o.fillStyle = 'rgba(255,250,235,' + (.25 + .5 * s[3]) + ')'; o.fillRect(s[0] * CW, s[1], s[2], s[2]); });
      var mg = o.createRadialGradient(CW * .82, CH * .5, 0, CW * .82, CH * .5, 220); mg.addColorStop(0, 'rgba(255,140,60,.35)'); mg.addColorStop(1, 'rgba(255,140,60,0)'); o.fillStyle = mg; o.fillRect(0, 0, CW, CH);
      hills(CH * .46, 26, 1.3, '#1A1414');
      o.fillStyle = '#120E0E'; var bx = CW * .62, k; o.fillRect(bx, CH * .40, 155, CH * .08); for (k = 0; k < 9; k++) o.fillRect(bx + k * 17, CH * .40 - 6, 9, 6); o.fillRect(bx + 40, CH * .36, 22, CH * .05); o.fillRect(bx + 110, CH * .37, 18, CH * .04);
      for (k = 0; k < 5; k++) torch(bx + 12 + k * 30, CH * .415, t, k, .55);
      o.globalAlpha = .85; o.fillStyle = '#F2C85B'; o.font = '700 12px ' + KR; o.textAlign = 'center'; o.textBaseline = 'alphabetic'; o.fillText('예루살렘', bx + 78, CH * .36 - 8); o.globalAlpha = 1;
      hills(CH * .58, 18, 4.1, '#0F0C0C');
      var rows = [[CH * .585, .62, .34], [CH * .63, .8, .27], [CH * .69, 1.05, .2]], u = q * 7 + t * .35;
      for (var r = 0; r < 3; r++) {
        var y = rows[r][0], sc = rows[r][1], off = -160 + u * rows[r][2] * 60;
        SOLD.forEach(function (sd) { if (sd.row !== r) return; var x = (sd.x * 1.3 * sc + off) % (CW + 120) - 60; soldier(x, y, sc * sd.h, t, sd); });
        for (k = 0; k < 4; k++) { var x2 = ((k * 120 + r * 40) * sc + off) % (CW + 120) - 60; torch(x2 - 6 * sc, y - 52 * sc, t, k + r * 3, .8 * sc); }
      }
      var dg = o.createLinearGradient(0, CH * .55, 0, CH * .75); dg.addColorStop(0, 'rgba(120,80,50,0)'); dg.addColorStop(1, 'rgba(90,60,40,.45)'); o.fillStyle = dg; o.fillRect(0, CH * .55, CW, CH * .2);
      o.fillStyle = 'rgba(10,8,8,.8)'; o.fillRect(0, CH * .72, CW, CH * .28);
      o.globalAlpha = seg(q, .1, .35); o.fillStyle = '#E9B949'; o.font = '700 13px ' + KR; spaced('기원전 701년 · 앗수르 산헤립', CX, CH * .12, 2); o.globalAlpha = 1;
    }
    function spring(q, t) {
      sky('#0A0D18', '#1B1712');
      STARS.forEach(function (s) { if (s[1] > CH * .3) return; o.fillStyle = 'rgba(255,250,235,' + (.2 + .4 * s[3]) + ')'; o.fillRect(s[0] * CW, s[1], s[2], s[2]); });
      o.save(); o.translate(0, -30 * q); var k;
      o.fillStyle = '#2A221B'; o.beginPath(); o.moveTo(0, CH * .36); o.lineTo(CW * .48, CH * .34); o.quadraticCurveTo(CW * .62, CH * .36, CW * .7, CH * .56); o.lineTo(CW * .78, CH * .64); o.lineTo(CW, CH * .64); o.lineTo(CW, CH * 1.1); o.lineTo(0, CH * 1.1); o.fill();
      o.fillStyle = '#4A3E31'; o.fillRect(CW * .5, CH * .24, 22, CH * .11); for (k = 0; k < 3; k++) o.fillRect(CW * .5 + k * 8 - 2, CH * .24 - 6, 5, 6);
      var nb = Math.max(6, Math.floor(CW * .42 / 28)); o.fillStyle = '#1E1914'; for (k = 0; k < nb; k++) o.fillRect(CW * .06 + k * 28, CH * .29 - ((k * 7) % 11), 20, CH * .05 + ((k * 7) % 11));
      for (k = 0; k < Math.round(nb * .66); k++) torch(CW * .08 + k * 45, CH * .29, t, k, .5); torch(CW * .5 + 11, CH * .235, t, 9, .6);
      var sx = CW * .76, sy = CH * .62; o.fillStyle = '#0A0806'; o.beginPath(); o.ellipse(sx, sy, 20, 11, 0, 0, 7); o.fill();
      var wg = o.createRadialGradient(sx, sy, 0, sx, sy, 46), pl = .7 + .3 * Math.sin(t * 2.2); wg.addColorStop(0, 'rgba(140,210,255,' + (.85 * pl) + ')'); wg.addColorStop(1, 'rgba(90,170,255,0)'); o.fillStyle = wg; o.beginPath(); o.arc(sx, sy, 46, 0, 7); o.fill();
      for (k = 0; k < 6; k++) { var ph = ((t * .6 + k / 6) % 1 + 1) % 1; o.strokeStyle = 'rgba(160,220,255,' + (.5 * (1 - ph)) + ')'; o.lineWidth = 1; o.beginPath(); o.ellipse(sx, sy + 3, 8 + ph * 30, 3 + ph * 8, 0, 0, 7); o.stroke(); }
      o.fillStyle = '#120F0D'; o.beginPath(); o.moveTo(CW * .8, CH * .64); o.quadraticCurveTo(CW * .95, CH * .5, CW * 1.1, CH * .48); o.lineTo(CW * 1.1, CH * 1.1); o.lineTo(CW * .8, CH * 1.1); o.fill();
      for (k = 0; k < 4; k++) { var x = CW * .86 + k * 12, y = CH * .53 + k * 3; o.fillStyle = '#070605'; o.beginPath(); o.moveTo(x - 7, y + 6); o.lineTo(x, y - 5); o.lineTo(x + 7, y + 6); o.fill(); torch(x + 3, y + 7, t, k + 20, .45); }
      o.globalAlpha = seg(q, .1, .3); o.textAlign = 'center'; o.textBaseline = 'alphabetic'; o.font = '700 13px ' + KR;
      o.fillStyle = '#E8D9B5'; o.fillText('예루살렘 성 (다윗성)', CW * .3, CH * .22);
      o.fillStyle = '#9ED6FF'; o.fillText('기혼샘', sx, sy + 32); o.font = '500 11px ' + KR; o.fillText('성벽 밖', sx, sy + 48);
      o.fillStyle = '#F2A35B'; o.font = '700 12px ' + KR; o.fillText('적군', CW * .9, CH * .49);
      o.setLineDash([3, 4]); o.strokeStyle = 'rgba(242,163,91,.8)'; o.lineWidth = 1.2; var k2 = seg(q, .3, .75); o.beginPath(); o.moveTo(CW * .88, CH * .55); o.lineTo(CW * .88 - (CW * .88 - sx - 18) * k2, CH * .55 + (sy - CH * .55 - 4) * k2); o.stroke(); o.setLineDash([]); o.globalAlpha = 1;
      o.restore();
    }
    // 통로 단면
    var K = 1.45, GY = 478, TW = 60 * K, TH = 200 * K, TX = 0, TT = GY - TH;
    function tunnelPath() { var p = new Path2D(), r = TW / 2; p.moveTo(TX, GY); p.lineTo(TX + 1, TT + r + 6); p.bezierCurveTo(TX - 1, TT + r * .2, TX + TW * .18, TT - 1, TX + TW / 2, TT); p.bezierCurveTo(TX + TW * .84, TT + 1, TX + TW + 1, TT + r * .3, TX + TW - 1, TT + r + 4); p.lineTo(TX + TW, GY); p.closePath(); return p; }
    var TP = null, TPX = -1;
    function man(a) {
      var h = 175 * K, ft = GY, top = ft - h, cx = CX - 3, sh = 46 * K / 2; o.save(); o.globalAlpha *= a; o.fillStyle = '#D9C79E'; o.beginPath();
      o.arc(cx, top + h * .065, h * .062, 0, 7); o.fill();
      o.beginPath(); o.moveTo(cx - h * .03, top + h * .12); o.lineTo(cx + h * .03, top + h * .12); o.lineTo(cx + h * .035, top + h * .15);
      o.quadraticCurveTo(cx + sh, top + h * .155, cx + sh, top + h * .2); o.lineTo(cx + sh * .95, top + h * .47); o.lineTo(cx + sh * .74, top + h * .47); o.lineTo(cx + sh * .72, top + h * .27);
      o.lineTo(cx + sh * .62, top + h * .53); o.lineTo(cx + sh * .6, ft); o.lineTo(cx + sh * .12, ft); o.lineTo(cx + 2, top + h * .56); o.lineTo(cx - 2, top + h * .56); o.lineTo(cx - sh * .12, ft);
      o.lineTo(cx - sh * .6, ft); o.lineTo(cx - sh * .62, top + h * .53); o.lineTo(cx - sh * .72, top + h * .27); o.lineTo(cx - sh * .74, top + h * .47); o.lineTo(cx - sh * .95, top + h * .47);
      o.lineTo(cx - sh, top + h * .2); o.quadraticCurveTo(cx - sh, top + h * .155, cx - h * .035, top + h * .15); o.closePath(); o.fill(); o.restore();
    }
    function dimV(x, y0, y1, p, label, sub, side) {
      o.strokeStyle = '#F2C85B'; o.fillStyle = '#F2C85B'; o.lineWidth = 1.3; var ym = y0 + (y1 - y0) * p;
      o.beginPath(); o.moveTo(x - 6, y0); o.lineTo(x + 6, y0); o.moveTo(x, y0); o.lineTo(x, ym); if (p >= 1) { o.moveTo(x - 6, y1); o.lineTo(x + 6, y1); } o.stroke();
      if (p >= 1) { o.textBaseline = 'middle'; o.textAlign = side < 0 ? 'right' : 'left'; var tx = x + side * 10, ty = (y0 + y1) / 2; o.font = '700 17px ' + KR; o.fillText(label, tx, ty - 9); o.font = '500 12px ' + KR; o.fillStyle = '#CFC6B2'; o.fillText(sub, tx, ty + 11); }
    }
    function dimH(y, x0, x1, p, label) {
      o.strokeStyle = '#F2C85B'; o.fillStyle = '#F2C85B'; o.lineWidth = 1.3; var xm = CX, hw = (x1 - x0) / 2 * p;
      o.beginPath(); o.moveTo(xm - hw, y); o.lineTo(xm + hw, y); if (p >= 1) { o.moveTo(x0, y - 6); o.lineTo(x0, y + 6); o.moveTo(x1, y - 6); o.lineTo(x1, y + 6); } o.stroke();
      if (p >= 1) { o.textAlign = 'center'; o.textBaseline = 'top'; o.font = '700 17px ' + KR; o.fillText(label, CX, y + 10); }
    }
    function section(q) {
      TX = CX - TW / 2; if (TPX !== TX) { TP = tunnelPath(); TPX = TX; }
      o.fillStyle = '#050403'; o.fillRect(0, 0, CW, CH);
      var RX = CX - 150, RY = TT - 58, RW = 300, RH = GY - RY + 22;
      o.save(); o.beginPath(); o.rect(RX, RY, RW, RH); o.clip();
      o.fillStyle = '#3A3128'; o.fillRect(RX, RY, RW, RH); o.drawImage(rockC, 0, 0, CW, CH);
      var vg = o.createRadialGradient(CX, GY - 120, 40, CX, GY - 120, 230); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); o.fillStyle = vg; o.fillRect(RX, RY, RW, RH);
      o.fillStyle = '#07060A'; o.fill(TP);
      var lg = o.createRadialGradient(CX + 16, GY - 120, 2, CX + 16, GY - 120, 70); lg.addColorStop(0, 'rgba(242,180,80,' + (.35 * seg(q, .1, .3)) + ')'); lg.addColorStop(1, 'rgba(242,180,80,0)'); o.save(); o.clip(TP); o.fillStyle = lg; o.fillRect(RX, RY, RW, RH); o.restore();
      o.strokeStyle = 'rgba(232,217,181,.35)'; o.lineWidth = 1; o.stroke(TP); o.restore();
      o.strokeStyle = 'rgba(242,200,91,.25)'; o.lineWidth = 1; o.strokeRect(RX, RY, RW, RH);
      man(seg(q, .08, .25));
      o.textAlign = 'center'; o.textBaseline = 'alphabetic'; o.fillStyle = '#E9B949'; o.font = '700 13px ' + KR; spaced('통로 단면 · 실제 비율', CX, RY - 40, 2);
      o.fillStyle = '#EDECE8'; o.font = '700 22px ' + KR; o.fillText('어른 한 사람이 겨우 지나는 폭', CX, RY - 14);
      dimH(GY + 36, TX, TX + TW, seg(q, .22, .38), '폭 약 60cm');
      dimV(TX + TW + 30, TT, GY, seg(q, .34, .5), '높이 약 2m', '대부분 구간 기준', 1);
      dimV(TX - 30, GY - 175 * K, GY, seg(q, .46, .62), '성인 남성', '키 175cm 기준', -1);
    }
    var BG = { army: '#0b0b12', spring: '#0b0c14', section: '#050403' };
    // c: 화면 캔버스, w·h: 화면 크기, land: 가로 화면 여부
    return function (name, q, t, c, w, h, land, alpha) {
      if (alpha <= 0) return;
      var sc, x, y;
      if (land) { sc = h / (CH * .82); CW = Math.round(w / sc); x = 0; y = 0; CX = CW * .66; }
      else { CW = 432; sc = Math.min(w / CW, h / CH * 1.02); x = (w - CW * sc) / 2; y = 0; CX = CW / 2; }
      ensure(sc);
      o.setTransform(res, 0, 0, res, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
      if (name === 'army') army(q, t); else if (name === 'spring') spring(q, t); else section(q);
      c.save(); c.globalAlpha = alpha;
      c.fillStyle = BG[name]; c.fillRect(0, 0, w, h);
      c.drawImage(pc, x, y, CW * sc, CH * sc);
      if (!land) { // 판 아래쪽을 배경으로 부드럽게
        var f = 60 * sc, g = c.createLinearGradient(0, y + CH * sc, 0, y + CH * sc - f); g.addColorStop(0, BG[name]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, y + CH * sc - f, w, f + 1);
      }
      c.restore();
    };
  }

  /* ===== 시작 ===== */
  var introEl = document.getElementById('intro');
  var intro = introEl ? Intro(introEl) : null;
  window.AWLIntro = intro || {};
  if (intro && !introEl.hidden) intro.play();
  var rp = document.querySelector('[data-intro-replay]');
  if (rp && intro && !reduce) { rp.hidden = false; rp.addEventListener('click', function () { window.scrollTo(0, 0); intro.play(); }); }

  var tnEl = document.getElementById('tunnel');
  if (tnEl) { var tn = Tunnel(tnEl); tn.init(); window.AWLTunnel = tn; }
})();
