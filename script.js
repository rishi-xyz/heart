(function () {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var picker = document.getElementById('picker');
  var W, H;

  var PI = Math.PI;
  var sin = Math.sin;
  var cos = Math.cos;
  var pow = Math.pow;

  var rand = function (a, b) { return Math.random() * (b - a) + a; };
  var randn = function () {
    var u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * cos(2 * PI * v);
  };

  function hsvToRgb(h, s, v) {
    var i = Math.floor(h * 6);
    var f = h * 6 - i;
    var p = v * (1 - s);
    var q = v * (1 - s * f);
    var t = v * (1 - s * (1 - f));
    var r, g, b;
    switch (i % 6) {
      case 0: r = v; g = t; b = p; break;
      case 1: r = q; g = v; b = p; break;
      case 2: r = p; g = v; b = t; break;
      case 3: r = p; g = q; b = v; break;
      case 4: r = t; g = p; b = v; break;
      case 5: r = v; g = p; b = q; break;
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  // --- Parametric heart curve -------------------------------------------
  function heartX(t, sx) { return 16 * pow(sin(t), 3) * sx; }
  function heartY(t, a, b, c, d, sy) {
    return (a * cos(t) + b * cos(2 * t) + c * cos(3 * t) + d * cos(4 * t)) * (sy || 1);
  }

  // Returns the heart's shape coefficients for a continuous morph value
  // u in [0, 1]. u = 0 is the "resting" shape, u = 1 the "fullest" shape.
  function shapeParams(u) {
    return {
      a: 13,
      b: -5 + u * 1.7,
      c: -2 - u * 0.4,
      d: -1 + u * 0.84,
      scalex: (1 + u * 0.18) * 8,
      scaley: (1 + u * 0.18) * 9
    };
  }

  var baseHue = 0.95;
  var baseHueTarget = 0.95;
  var colorChangeTime = -99999;

  var persistent = [];
  var glitter = [];
  var sparkles = [];
  var heartRadii = new Float64Array(360);

  function precomputeHeartRadii(shape, cx, cy, baseScale) {
    for (var i = 0; i < 360; i++) heartRadii[i] = 0;
    var samples = 500;
    for (var i = 0; i < samples; i++) {
      var t = (i / samples) * 2 * PI;
      var hx = heartX(t, shape.scalex) * baseScale + cx;
      var hy = -heartY(t, shape.a, shape.b, shape.c, shape.d, shape.scaley) * baseScale + cy;
      var dx = hx - cx;
      var dy = hy - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var angle = Math.atan2(dy, dx);
      var deg = Math.round(((angle + PI) / (2 * PI)) * 360) % 360;
      if (dist > heartRadii[deg]) heartRadii[deg] = dist;
    }
  }

  (function buildParticles() {
    // Solid outline particles that trace the heart shape
    for (var rep = 0; rep < 3; rep++) {
      var ts = [];
      var step = (PI - 0.36) / 1000;
      for (var t = 0.18; t <= PI - 0.18; t += step) ts.push(t);
      for (var t2 = PI + 0.18; t2 <= 2 * PI - 0.18; t2 += step) ts.push(t2);
      for (var j = 0; j < ts.length; j++) {
        persistent.push({
          t: ts[j],
          offS: -Math.random() * 1.8 * (1 + Math.random()),
          size: rand(1.5, 2.5),
          sat: rand(0.2, 0.7),
          baseAlpha: rand(60, 255),
          twinklePhase: rand(0, 2 * PI),
          twinkleSpeed: rand(0.00015, 0.00035),
          hueOff: rand(-0.03, 0.03),
          hueCurrent: baseHue + rand(-0.03, 0.03),
          hueFrom: baseHue,
          colorDelay: (ts[j] / (2 * PI)) * 2500,
          colorDur: rand(500, 1200)
        });
      }
    }

    // Loose sparkle particles floating just around the outline
    for (var rep2 = 0; rep2 < 6; rep2++) {
      var ts2 = [];
      var step2 = (PI - 0.4) / 1000;
      for (var t3 = 0.2; t3 <= PI - 0.2; t3 += step2) ts2.push(t3);
      for (var t4 = PI + 0.2; t4 <= 2 * PI - 0.2; t4 += step2) ts2.push(t4);
      for (var k = 0; k < ts2.length; k++) {
        glitter.push({
          t: ts2[k],
          offX: randn() * 3.5,
          offY: randn() * 3.5,
          offS: randn() * 2.5 - 1.8,
          size: rand(1.5, 3.5),
          sat: rand(0.5, 1.0),
          phi: rand(0, 2 * PI),
          speed: rand(0.0008, 0.0025),
          hueOff: rand(-0.03, 0.03),
          hueCurrent: baseHue + rand(-0.03, 0.03),
          hueFrom: baseHue,
          colorDelay: (ts2[k] / (2 * PI)) * 2500,
          colorDur: rand(500, 1200)
        });
      }
    }

    // Extra glitter particles pushed further outside
    for (var rep3 = 0; rep3 < 4; rep3++) {
      var ts3 = [];
      var step3 = (PI - 0.4) / 300;
      for (var t5 = 0.2; t5 <= PI - 0.2; t5 += step3) ts3.push(t5);
      for (var t6 = PI + 0.2; t6 <= 2 * PI - 0.2; t6 += step3) ts3.push(t6);
      for (var k2 = 0; k2 < ts3.length; k2++) {
        glitter.push({
          t: ts3[k2],
          offX: randn() * 12,
          offY: randn() * 12,
          offS: randn() * 8,
          size: rand(1.0, 3.0),
          sat: rand(0.3, 0.8),
          phi: rand(0, 2 * PI),
          speed: rand(0.001, 0.003),
          hueOff: rand(-0.03, 0.03),
          hueCurrent: baseHue + rand(-0.03, 0.03),
          hueFrom: baseHue,
          colorDelay: (ts3[k2] / (2 * PI)) * 2500,
          colorDur: rand(500, 1200)
        });
      }
    }

    // Edge-to-heart sparkles
    for (var s = 0; s < 400; s++) {
      sparkles.push(createSparkle());
    }
  })();

  function createSparkle() {
    var edge = Math.floor(Math.random() * 4);
    var sx, sy;
    if (edge === 0) { sx = Math.random() * W; sy = -10; }
    else if (edge === 1) { sx = W + 10; sy = Math.random() * H; }
    else if (edge === 2) { sx = Math.random() * W; sy = H + 10; }
    else { sx = -10; sy = Math.random() * H; }

    var cx2 = W / 2 + randn() * 20;
    var cy2 = H / 2 + randn() * 20;
    var dx = cx2 - sx;
    var dy = cy2 - sy;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var maxSpeed = rand(0.06, 0.15);

    return {
      x: sx, y: sy,
      vx: (dx / len) * maxSpeed,
      vy: (dy / len) * maxSpeed,
      maxSpeed: maxSpeed,
      size: rand(0.5, 2.5),
      alphaBase: rand(0.4, 0.9),
      twinkleSpeed: rand(0.002, 0.006),
      twinklePhase: rand(0, 2 * PI),
      hueOff: rand(-0.03, 0.03),
      hueCurrent: baseHue + rand(-0.03, 0.03),
      hueFrom: baseHue,
      colorDelay: rand(0, 2000),
      colorDur: rand(500, 1000),
      bounced: 0
    };
  }

  // Soft two-lobed heartbeat waveform ("lub-dub") followed by a rest.
  // Returns a value in [0, 1] for phase in [0, 1).
  function beatWave(phase) {
    var p1 = Math.exp(-Math.pow((phase - 0.10) / 0.05, 2));
    var p2 = 0.55 * Math.exp(-Math.pow((phase - 0.26) / 0.07, 2));
    return Math.max(p1, p2);
  }

  var BEAT_PERIOD = 3200;  // ms per heartbeat cycle - slow and calm
  var MORPH_RANGE = 0.10;  // small range -> subtle pulse, not a big bloom/shrink
  var DEFORM_PERIOD = 15000; // ms for a full deform/reform cycle

  function lerpHue(from, to, t) {
    var diff = to - from;
    while (diff > 0.5) diff -= 1;
    while (diff < -0.5) diff += 1;
    return ((from + diff * t) % 1 + 1) % 1;
  }

  var startTime = null;
  var lastElapsed = 0;

  function render(ts) {
    if (startTime === null) startTime = ts;
    var elapsed = ts - startTime;
    lastElapsed = elapsed;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    var phase = (elapsed % BEAT_PERIOD) / BEAT_PERIOD;
    var deformPhase = (elapsed % DEFORM_PERIOD) / DEFORM_PERIOD;
    var dynamicMorphBase = 0.5 + 0.4 * Math.sin(deformPhase * 2 * PI);
    var u = Math.max(0, Math.min(1, dynamicMorphBase + MORPH_RANGE * beatWave(phase)));
    var shape = shapeParams(u);

    var minDim = Math.min(W, H);
    var baseScale = minDim / 400;
    var cx = W / 2;
    var cy = H / 2;

    // Pre-compute heart outline for collision
    precomputeHeartRadii(shape, cx, cy, baseScale);

    // --- Sparkles: physics + bounce ---
    for (var s = 0; s < sparkles.length; s++) {
      var sp = sparkles[s];
      sp.x += sp.vx;
      sp.y += sp.vy;

      // Heart collision check
      if (sp.bounced < 2) {
        var sdx = sp.x - cx;
        var sdy = sp.y - cy;
        var sDist = Math.sqrt(sdx * sdx + sdy * sdy);
        if (sDist > 1) {
          var sAngle = Math.atan2(sdy, sdx);
          var sDeg = Math.round(((sAngle + PI) / (2 * PI)) * 360) % 360;
          var outlineR = heartRadii[sDeg] * 0.92;
          if (sDist < outlineR + 12) {
            var nx = sdx / sDist;
            var ny = sdy / sDist;
            var dot = sp.vx * nx + sp.vy * ny;
            if (dot < 0) {
              sp.vx -= 2 * dot * nx;
              sp.vy -= 2 * dot * ny;
              sp.vx += randn() * 0.01;
              sp.vy += randn() * 0.01;
              sp.vx *= 0.75;
              sp.vy *= 0.75;
              sp.bounced++;
            }
          }
        }
      }

      // Off-screen → respawn
      if (sp.x < -60 || sp.x > W + 60 || sp.y < -60 || sp.y > H + 60) {
        sparkles[s] = createSparkle();
        continue;
      }

      // Gradual hue transition
      var spTimeSince = lastElapsed - colorChangeTime - sp.colorDelay;
      var spT = Math.max(0, Math.min(1, spTimeSince / sp.colorDur));
      sp.hueCurrent = lerpHue(sp.hueFrom, baseHueTarget + sp.hueOff, spT);

      var spRgb = hsvToRgb(sp.hueCurrent, 0.7, 1);
      var spAlpha = sp.alphaBase + 0.3 * sin(sp.twinklePhase + elapsed * sp.twinkleSpeed);
      // Fade near screen edges
      var fadeInX = Math.min(1, sp.x / 40, (W - sp.x) / 40);
      var fadeInY = Math.min(1, sp.y / 40, (H - sp.y) / 40);
      spAlpha = Math.max(0, Math.min(1, spAlpha * fadeInX * fadeInY));
      ctx.globalAlpha = spAlpha;
      ctx.fillStyle = 'rgb(' + spRgb[0] + ',' + spRgb[1] + ',' + spRgb[2] + ')';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, 2 * PI);
      ctx.fill();
    }

    ctx.globalAlpha = 1;

    var px, py, rgb;

    // --- Heart outline particles ---
    for (var i = 0; i < persistent.length; i++) {
      var p = persistent[i];
      px = heartX(p.t, shape.scalex + p.offS) * baseScale + cx;
      py = -heartY(p.t, shape.a, shape.b, shape.c, shape.d, shape.scaley + p.offS) * baseScale + cy;
      // Gradual hue
      var pTimeSince = elapsed - colorChangeTime - p.colorDelay;
      var pT = Math.max(0, Math.min(1, pTimeSince / p.colorDur));
      p.hueCurrent = lerpHue(p.hueFrom, baseHueTarget + p.hueOff, pT);
      rgb = hsvToRgb(p.hueCurrent, p.sat, 1);
      var shimmer = 0.85 + 0.15 * sin(p.twinklePhase + elapsed * p.twinkleSpeed);
      ctx.globalAlpha = Math.min(1, (p.baseAlpha / 255) * shimmer);
      ctx.fillStyle = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
      ctx.beginPath();
      ctx.arc(px, py, p.size * baseScale * 0.5, 0, 2 * PI);
      ctx.fill();
    }

    // --- Glitter particles ---
    for (var m = 0; m < glitter.length; m++) {
      var g = glitter[m];
      px = (heartX(g.t, shape.scalex) + g.offX) * baseScale + cx;
      py = -(heartY(g.t, shape.a, shape.b, shape.c, shape.d, shape.scaley) + g.offY) * baseScale + cy;
      // Gradual hue
      var gTimeSince = elapsed - colorChangeTime - g.colorDelay;
      var gT = Math.max(0, Math.min(1, gTimeSince / g.colorDur));
      g.hueCurrent = lerpHue(g.hueFrom, baseHueTarget + g.hueOff, gT);
      rgb = hsvToRgb(g.hueCurrent, g.sat, 1);
      var alpha = 0.5 * cos(g.phi + elapsed * g.speed) + 0.5;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
      ctx.beginPath();
      ctx.arc(px, py, g.size * baseScale * 0.5, 0, 2 * PI);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(render);
  }

  picker.addEventListener('input', function () {
    var hex = picker.value;
    var r = parseInt(hex.substring(1, 3), 16) / 255;
    var g = parseInt(hex.substring(3, 5), 16) / 255;
    var b = parseInt(hex.substring(5, 7), 16) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0;
    if (max !== min) {
      var d = max - min;
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    baseHueTarget = h;
    colorChangeTime = lastElapsed;
    for (var i = 0; i < persistent.length; i++) {
      persistent[i].hueFrom = persistent[i].hueCurrent;
      persistent[i].colorDelay = (persistent[i].t / (2 * PI)) * 2500;
    }
    for (var j = 0; j < glitter.length; j++) {
      glitter[j].hueFrom = glitter[j].hueCurrent;
      glitter[j].colorDelay = (glitter[j].t / (2 * PI)) * 2500;
    }
    for (var k = 0; k < sparkles.length; k++) {
      sparkles[k].hueFrom = sparkles[k].hueCurrent;
      sparkles[k].colorDelay = rand(0, 2000);
    }
  });

  requestAnimationFrame(render);
})();