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

  var persistent = [];
  var glitter = [];
  var bgParticles = [];

  (function buildParticles() {
    // Background minimal particles
    for (var i = 0; i < 150; i++) {
      bgParticles.push({
        x: Math.random(),
        y: Math.random(),
        size: rand(0.5, 1.8),
        speed: rand(0.0001, 0.0004),
        alphaBase: rand(0.1, 0.4),
        twinkleSpeed: rand(0.0005, 0.002),
        twinklePhase: rand(0, 2 * PI)
      });
    }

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
          twinkleSpeed: rand(0.00015, 0.00035) // slow, gentle glaze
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
          speed: rand(0.0008, 0.0025) // faster twinkle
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
          speed: rand(0.001, 0.003)
        });
      }
    }
  })();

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

  var startTime = null;

  function render(ts) {
    if (startTime === null) startTime = ts;
    var elapsed = ts - startTime;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // Draw minimal background
    var rgbBg = hsvToRgb(baseHue, 0.3, 0.6);
    ctx.fillStyle = 'rgb(' + rgbBg[0] + ',' + rgbBg[1] + ',' + rgbBg[2] + ')';
    for (var b = 0; b < bgParticles.length; b++) {
      var bg = bgParticles[b];
      bg.y -= bg.speed;
      if (bg.y < 0) bg.y = 1;
      var bgAlpha = bg.alphaBase + 0.15 * sin(bg.twinklePhase + elapsed * bg.twinkleSpeed);
      ctx.globalAlpha = Math.max(0, Math.min(1, bgAlpha));
      ctx.beginPath();
      ctx.arc(bg.x * W, bg.y * H, bg.size, 0, 2 * PI);
      ctx.fill();
    }

    var phase = (elapsed % BEAT_PERIOD) / BEAT_PERIOD;
    var deformPhase = (elapsed % DEFORM_PERIOD) / DEFORM_PERIOD;
    var dynamicMorphBase = 0.5 + 0.4 * Math.sin(deformPhase * 2 * PI);
    var u = Math.max(0, Math.min(1, dynamicMorphBase + MORPH_RANGE * beatWave(phase)));
    var shape = shapeParams(u);

    var minDim = Math.min(W, H);
    var baseScale = minDim / 400;
    var cx = W / 2;
    var cy = H / 2;

    var hue = baseHue;
    var rgb, px, py;

    for (var i = 0; i < persistent.length; i++) {
      var p = persistent[i];
      px = heartX(p.t, shape.scalex + p.offS) * baseScale + cx;
      py = -heartY(p.t, shape.a, shape.b, shape.c, shape.d, shape.scaley + p.offS) * baseScale + cy;
      rgb = hsvToRgb(hue, p.sat, 1);
      var shimmer = 0.85 + 0.15 * sin(p.twinklePhase + elapsed * p.twinkleSpeed);
      ctx.globalAlpha = Math.min(1, (p.baseAlpha / 255) * shimmer);
      ctx.fillStyle = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
      ctx.beginPath();
      ctx.arc(px, py, p.size * baseScale * 0.5, 0, 2 * PI);
      ctx.fill();
    }

    for (var m = 0; m < glitter.length; m++) {
      var g = glitter[m];
      px = (heartX(g.t, shape.scalex) + g.offX) * baseScale + cx;
      py = -(heartY(g.t, shape.a, shape.b, shape.c, shape.d, shape.scaley) + g.offY) * baseScale + cy;
      rgb = hsvToRgb(hue, g.sat, 1);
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
    baseHue = h;
  });

  requestAnimationFrame(render);
})();