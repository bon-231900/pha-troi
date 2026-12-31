/* ============================================================================
 * 1812Be TECHNICAL ART LAB (phatroi.com) — 100% Client-Side Browser Utilities
 * Tool 1: Sprite Sheet & Flipbook Auditor (Canvas 2D + Alpha Halo Scanner)
 * Tool 2: 2D -> 2.5D Sobel Normal Map Generator & WebGL Real-Time Relighter
 * Tool 3: Web Audio Procedural SFX & Percussion Synth + 16-bit PCM WAV Export
 * Zero server uploads · Zero tracking · Zero external dependencies
 * ============================================================================ */
(function () {
  'use strict';

  function $(id) {
    return document.getElementById(id);
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 300);
  }

  function loadImageUrl(url, onLoad, onError) {
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () { onLoad(img); };
    img.onerror = function (e) { if (onError) onError(e); };
    img.src = url;
  }

  function readFileAsImage(file, onLoad) {
    if (!file || !file.type.startsWith('image/')) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      onLoad(img, file.name);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  // ==========================================================================
  // TAB SWITCHER (Tools Lab)
  // ==========================================================================
  var tabButtons = document.querySelectorAll('[data-tool-tab]');
  var tabPanels = document.querySelectorAll('[data-tool-panel]');
  var activeToolId = 'sprite';
  var onTabActivated = {};

  function activateToolTab(toolId) {
    activeToolId = toolId;
    tabButtons.forEach(function (btn) {
      var match = btn.getAttribute('data-tool-tab') === toolId;
      btn.setAttribute('aria-selected', String(match));
      btn.classList.toggle('is-active', match);
    });
    tabPanels.forEach(function (panel) {
      var match = panel.getAttribute('data-tool-panel') === toolId;
      panel.hidden = !match;
    });
    if (onTabActivated[toolId]) onTabActivated[toolId]();
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activateToolTab(btn.getAttribute('data-tool-tab'));
    });
  });

  // Expose helper for Tech Notes "Try in Lab" jump links
  window.__openLabTool = function (toolId) {
    activateToolTab(toolId);
    var el = $('tools');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ==========================================================================
  // TOOL 1: SPRITE SHEET & FLIPBOOK AUDITOR
  // ==========================================================================
  (function initSpriteAuditor() {
    var canvas = $('sprite-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var scratch = document.createElement('canvas');
    var sctx = scratch.getContext('2d', { willReadFrequently: true });

    var state = {
      img: null,
      name: 'hero_8pose_strip.webp',
      cols: 8,
      rows: 1,
      fps: 8,
      playing: true,
      frame: 0,
      lastStepMs: 0,
      baselinePct: 92,
      showBaseline: true,
      onionSkin: false,
      haloHeatmap: false,
      additivePreview: false,
      bgMode: 'dark', // dark | checker | light
      haloCacheFrame: -1,
      haloScore: 0,
      haloEdgePx: 0,
      haloBrightPx: 0,
      footPct: 0,
      haloOverlayCanvas: document.createElement('canvas'),
    };

    var elCols = $('sp-cols');
    var elRows = $('sp-rows');
    var elFps = $('sp-fps');
    var elFpsVal = $('sp-fps-val');
    var elBase = $('sp-baseline');
    var elBaseVal = $('sp-baseline-val');
    var elScrub = $('sp-scrub');
    var elPlayBtn = $('sp-play');
    var elPrevBtn = $('sp-prev');
    var elNextBtn = $('sp-next');
    var elChkBase = $('sp-show-baseline');
    var elChkOnion = $('sp-onion');
    var elChkHalo = $('sp-halo');
    var elChkAdd = $('sp-additive');
    var elBgSel = $('sp-bg');
    var elFile = $('sp-file');
    var elDrop = $('sp-drop');

    var elStatFrame = $('sp-stat-frame');
    var elStatCell = $('sp-stat-cell');
    var elStatFoot = $('sp-stat-foot');
    var elStatHalo = $('sp-stat-halo');
    var elStatVerdict = $('sp-stat-verdict');

    function totalFrames() {
      return Math.max(1, state.cols * state.rows);
    }

    function syncControls() {
      elCols.value = String(state.cols);
      elRows.value = String(state.rows);
      elFps.value = String(state.fps);
      elFpsVal.textContent = state.fps + ' FPS';
      elBase.value = String(state.baselinePct);
      elBaseVal.textContent = state.baselinePct + '%';
      elScrub.max = String(totalFrames() - 1);
      elScrub.value = String(state.frame % totalFrames());
      elChkBase.checked = state.showBaseline;
      elChkOnion.checked = state.onionSkin;
      elChkHalo.checked = state.haloHeatmap;
      elChkAdd.checked = state.additivePreview;
      elPlayBtn.textContent = state.playing ? '⏸ Pause' : '▶ Play';
      state.haloCacheFrame = -1;
    }

    function auditFramePixels(frameIdx) {
      if (!state.img || state.haloCacheFrame === frameIdx) return;
      state.haloCacheFrame = frameIdx;

      var cw = state.img.naturalWidth / state.cols;
      var ch = state.img.naturalHeight / state.rows;
      var col = frameIdx % state.cols;
      var row = Math.floor(frameIdx / state.cols);

      var scale = Math.min(1, 384 / Math.max(cw, ch));
      var sw = Math.max(1, Math.round(cw * scale));
      var sh = Math.max(1, Math.round(ch * scale));
      scratch.width = sw;
      scratch.height = sh;
      sctx.clearRect(0, 0, sw, sh);
      sctx.drawImage(state.img, col * cw, row * ch, cw, ch, 0, 0, sw, sh);

      var data = sctx.getImageData(0, 0, sw, sh).data;
      var hCanvas = state.haloOverlayCanvas;
      hCanvas.width = sw;
      hCanvas.height = sh;
      var hctx = hCanvas.getContext('2d');
      var hImg = hctx.createImageData(sw, sh);
      var hd = hImg.data;

      var edgePx = 0;
      var brightHaloPx = 0;
      var maxY = 0;

      for (var y = 0; y < sh; y++) {
        for (var x = 0; x < sw; x++) {
          var i = (y * sw + x) * 4;
          var a = data[i + 3];
          if (a >= 16 && y > maxY) maxY = y;
          if (a >= 8 && a <= 220) {
            edgePx++;
            var lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
            if (lum > 0.72) {
              brightHaloPx++;
              hd[i] = 255;
              hd[i + 1] = 35;
              hd[i + 2] = 155;
              hd[i + 3] = 230;
            }
          }
        }
      }
      hctx.putImageData(hImg, 0, 0);

      state.haloEdgePx = edgePx;
      state.haloBrightPx = brightHaloPx;
      state.haloScore = edgePx > 0 ? brightHaloPx / edgePx : 0;
      state.footPct = sh > 0 ? ((maxY + 1) / sh) * 100 : 0;

      elStatCell.textContent = Math.round(cw) + '×' + Math.round(ch) + ' px';
      elStatFoot.textContent = state.footPct.toFixed(1) + '%';
      elStatHalo.textContent = state.haloScore.toFixed(4);
      var pass = state.haloScore <= 0.08;
      elStatVerdict.textContent = pass ? 'PASS (< 0.08)' : 'HALO WARN';
      elStatVerdict.className = 'audit-badge ' + (pass ? 'is-pass' : 'is-warn');
    }

    function drawBg(w, h) {
      if (state.bgMode === 'light') {
        ctx.fillStyle = '#e7e2d8';
        ctx.fillRect(0, 0, w, h);
        return;
      }
      if (state.bgMode === 'checker') {
        var sz = 16;
        for (var y = 0; y < h; y += sz) {
          for (var x = 0; x < w; x += sz) {
            ctx.fillStyle = ((x / sz + y / sz) % 2 === 0) ? '#252321' : '#181614';
            ctx.fillRect(x, y, sz, sz);
          }
        }
        return;
      }
      var g = ctx.createRadialGradient(w * 0.5, h * 0.52, 24, w * 0.5, h * 0.5, w * 0.65);
      g.addColorStop(0, '#1c1813');
      g.addColorStop(1, '#080706');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    function render(nowMs) {
      requestAnimationFrame(render);
      if (activeToolId !== 'sprite') return;

      var total = totalFrames();
      if (state.playing && state.img) {
        var stepMs = 1000 / Math.max(1, state.fps);
        if (nowMs - state.lastStepMs >= stepMs) {
          state.lastStepMs = nowMs;
          state.frame = (state.frame + 1) % total;
          elScrub.value = String(state.frame);
        }
      }

      var w = canvas.width;
      var h = canvas.height;
      drawBg(w, h);

      if (!state.img) return;
      var f = state.frame % total;
      auditFramePixels(f);
      elStatFrame.textContent = (f + 1) + ' / ' + total;

      var cw = state.img.naturalWidth / state.cols;
      var ch = state.img.naturalHeight / state.rows;
      var pad = 28;
      var fitScale = Math.min((w - pad * 2) / cw, (h - pad * 2) / ch);
      var dw = cw * fitScale;
      var dh = ch * fitScale;
      var dx = (w - dw) * 0.5;
      var dy = (h - dh) * 0.5;

      // Cell box outline
      ctx.strokeStyle = 'rgba(200, 162, 90, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx, dy, dw, dh);

      // Onion skin previous frame
      if (state.onionSkin && total > 1) {
        var pf = (f - 1 + total) % total;
        var pcol = pf % state.cols;
        var prow = Math.floor(pf / state.cols);
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.filter = 'sepia(1) saturate(2.5) hue-rotate(-15deg)';
        ctx.drawImage(state.img, pcol * cw, prow * ch, cw, ch, dx, dy, dw, dh);
        ctx.restore();
      }

      // Active frame
      var col = f % state.cols;
      var row = Math.floor(f / state.cols);
      ctx.save();
      if (state.additivePreview) ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(state.img, col * cw, row * ch, cw, ch, dx, dy, dw, dh);
      ctx.restore();

      // Alpha Halo Heatmap overlay
      if (state.haloHeatmap) {
        ctx.drawImage(state.haloOverlayCanvas, dx, dy, dw, dh);
      }

      // Baseline & center guides
      if (state.showBaseline) {
        var baseY = dy + dh * (state.baselinePct / 100);
        ctx.save();
        ctx.strokeStyle = '#e51e18';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(dx - 16, baseY);
        ctx.lineTo(dx + dw + 16, baseY);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(235, 208, 150, 0.35)';
        ctx.beginPath();
        ctx.moveTo(dx + dw * 0.5, dy - 10);
        ctx.lineTo(dx + dw * 0.5, dy + dh + 10);
        ctx.stroke();
        ctx.restore();
      }
    }

    function loadPreset(url, name, cols, rows, fps, baselinePct, additive) {
      loadImageUrl(url, function (img) {
        state.img = img;
        state.name = name;
        state.cols = cols;
        state.rows = rows;
        state.fps = fps;
        state.frame = 0;
        state.baselinePct = baselinePct;
        state.additivePreview = !!additive;
        syncControls();
      });
    }

    $('sp-preset-hero').addEventListener('click', function () {
      loadPreset('./samples/hero_8pose_strip.webp', 'hero_8pose_strip.webp', 8, 1, 8, 92, false);
    });
    $('sp-preset-vfx').addEventListener('click', function () {
      loadPreset('./samples/vfx_4x4_burst.webp', 'vfx_4x4_burst.webp', 4, 4, 16, 50, true);
    });

    elCols.addEventListener('input', function () {
      state.cols = Math.max(1, Math.min(16, parseInt(elCols.value, 10) || 1));
      state.frame = 0;
      syncControls();
    });
    elRows.addEventListener('input', function () {
      state.rows = Math.max(1, Math.min(16, parseInt(elRows.value, 10) || 1));
      state.frame = 0;
      syncControls();
    });
    elFps.addEventListener('input', function () {
      state.fps = Math.max(1, Math.min(30, parseInt(elFps.value, 10) || 8));
      elFpsVal.textContent = state.fps + ' FPS';
    });
    elBase.addEventListener('input', function () {
      state.baselinePct = parseInt(elBase.value, 10) || 92;
      elBaseVal.textContent = state.baselinePct + '%';
    });
    elScrub.addEventListener('input', function () {
      state.playing = false;
      state.frame = parseInt(elScrub.value, 10) || 0;
      elPlayBtn.textContent = '▶ Play';
    });
    elPlayBtn.addEventListener('click', function () {
      state.playing = !state.playing;
      elPlayBtn.textContent = state.playing ? '⏸ Pause' : '▶ Play';
    });
    elPrevBtn.addEventListener('click', function () {
      state.playing = false;
      state.frame = (state.frame - 1 + totalFrames()) % totalFrames();
      syncControls();
    });
    elNextBtn.addEventListener('click', function () {
      state.playing = false;
      state.frame = (state.frame + 1) % totalFrames();
      syncControls();
    });
    elChkBase.addEventListener('change', function () { state.showBaseline = elChkBase.checked; });
    elChkOnion.addEventListener('change', function () { state.onionSkin = elChkOnion.checked; });
    elChkHalo.addEventListener('change', function () { state.haloHeatmap = elChkHalo.checked; });
    elChkAdd.addEventListener('change', function () { state.additivePreview = elChkAdd.checked; });
    elBgSel.addEventListener('change', function () { state.bgMode = elBgSel.value; });

    function handleUpload(file) {
      readFileAsImage(file, function (img, name) {
        state.img = img;
        state.name = name;
        // Auto-guess grid layout from aspect ratio
        var ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        if (Math.abs(ratio - 8) < 0.8) { state.cols = 8; state.rows = 1; }
        else if (Math.abs(ratio - 6) < 0.8) { state.cols = 6; state.rows = 1; }
        else if (Math.abs(ratio - 4) < 0.5) { state.cols = 4; state.rows = 1; }
        else if (Math.abs(ratio - 1) < 0.15) { state.cols = 4; state.rows = 4; }
        else { state.cols = Math.max(1, Math.round(ratio)); state.rows = 1; }
        state.frame = 0;
        syncControls();
      });
    }

    elFile.addEventListener('change', function () {
      if (elFile.files && elFile.files[0]) handleUpload(elFile.files[0]);
    });
    elDrop.addEventListener('dragover', function (e) {
      e.preventDefault();
      elDrop.classList.add('is-drag');
    });
    elDrop.addEventListener('dragleave', function () { elDrop.classList.remove('is-drag'); });
    elDrop.addEventListener('drop', function (e) {
      e.preventDefault();
      elDrop.classList.remove('is-drag');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleUpload(e.dataTransfer.files[0]);
      }
    });

    loadPreset('./samples/hero_8pose_strip.webp', 'hero_8pose_strip.webp', 8, 1, 8, 92, false);
    requestAnimationFrame(render);
  })();

  // ==========================================================================
  // TOOL 2: 2D -> 2.5D SOBEL NORMAL MAP GENERATOR & WEBGL REAL-TIME RELIGHTER
  // ==========================================================================
  (function initRelighter() {
    var canvas = $('relight-canvas');
    if (!canvas) return;

    var srcCanvas = document.createElement('canvas');
    var srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    var normalCanvas = document.createElement('canvas');
    var normalCtx = normalCanvas.getContext('2d');

    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true });
    var fallback2d = gl ? null : canvas.getContext('2d');

    var state = {
      sourceReady: false,
      strength: 2.6,
      smooth: 1,
      invertY: false,
      specular: 0.45,
      rim: 0.38,
      ambient: 0.56,
      viewMode: 'relit', // relit | normal | split
      autoOrbit: true,
      lightX: 0.58,
      lightY: 0.38,
      lightHex: '#ffbe6e',
      imgW: 512,
      imgH: 512,
    };

    var elStrength = $('rl-strength');
    var elStrengthVal = $('rl-strength-val');
    var elSmooth = $('rl-smooth');
    var elSmoothVal = $('rl-smooth-val');
    var elSpec = $('rl-spec');
    var elRim = $('rl-rim');
    var elAmb = $('rl-amb');
    var elInvY = $('rl-invert-y');
    var elOrbit = $('rl-orbit');
    var elColor = $('rl-color');
    var elMode = $('rl-mode');
    var elFile = $('rl-file');
    var elDrop = $('rl-drop');
    var elExport = $('rl-export');
    var elRes = $('rl-res');

    var prog = null;
    var texDiffuse = null;
    var texNormal = null;
    var uniforms = {};

    function hexToRgb(hex) {
      var c = hex.replace('#', '');
      var n = parseInt(c.length === 3 ? c.replace(/(.)/g, '$1$1') : c, 16) || 0xffbe6e;
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }

    function compileShader(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Relight shader error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }

    function initGL() {
      if (!gl) return;
      var vs = compileShader(gl.VERTEX_SHADER, [
        'attribute vec2 aPos;',
        'varying vec2 vUv;',
        'void main() {',
        '  vUv = aPos * 0.5 + 0.5;',
        '  gl_Position = vec4(aPos, 0.0, 1.0);',
        '}',
      ].join('\n'));

      var fs = compileShader(gl.FRAGMENT_SHADER, [
        'precision highp float;',
        'uniform sampler2D uDiffuse;',
        'uniform sampler2D uNormal;',
        'uniform vec2 uLightPos;',
        'uniform vec3 uLightCol;',
        'uniform float uSpec;',
        'uniform float uRim;',
        'uniform float uAmb;',
        'uniform int uMode;',
        'uniform vec2 uScale;',
        'varying vec2 vUv;',
        'void main() {',
        '  vec2 uv = (vUv - 0.5) / uScale + 0.5;',
        '  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;',
        '  vec4 base = texture2D(uDiffuse, uv);',
        '  if (base.a < 0.03) discard;',
        '  vec3 nTex = texture2D(uNormal, uv).rgb;',
        '  if (uMode == 1) {',
        '    gl_FragColor = vec4(nTex, base.a);',
        '    return;',
        '  }',
        '  if (uMode == 2 && vUv.x < 0.5) {',
        '    gl_FragColor = base;',
        '    return;',
        '  }',
        '  vec3 n = normalize(nTex * 2.0 - 1.0);',
        '  vec3 lightVec = normalize(vec3((uLightPos.x - vUv.x) * 2.2, (uLightPos.y - vUv.y) * 2.2, 0.72));',
        '  float diff = max(dot(n, lightVec), 0.0);',
        '  float dist = length(uLightPos - vUv);',
        '  float atten = 1.0 / (1.0 + dist * dist * 1.45);',
        '  vec3 halfV = normalize(lightVec + vec3(0.0, 0.0, 1.0));',
        '  float spec = pow(max(dot(n, halfV), 0.0), 22.0) * uSpec;',
        '  float lum = dot(base.rgb, vec3(0.299, 0.587, 0.114));',
        '  float rim = pow(1.0 - max(n.z, 0.0), 2.2) * uRim;',
        '  vec3 col = base.rgb * (uAmb + diff * atten * 1.18 * uLightCol);',
        '  col += uLightCol * spec * atten * smoothstep(0.15, 0.75, lum) * 1.35;',
        '  col += uLightCol * rim * (0.45 + diff * 0.6);',
        '  if (uMode == 2 && abs(vUv.x - 0.5) < 0.004) col = vec3(0.92, 0.76, 0.42);',
        '  gl_FragColor = vec4(col, base.a);',
        '}',
      ].join('\n'));

      if (!vs || !fs) return;
      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.useProgram(prog);

      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      uniforms = {
        uDiffuse: gl.getUniformLocation(prog, 'uDiffuse'),
        uNormal: gl.getUniformLocation(prog, 'uNormal'),
        uLightPos: gl.getUniformLocation(prog, 'uLightPos'),
        uLightCol: gl.getUniformLocation(prog, 'uLightCol'),
        uSpec: gl.getUniformLocation(prog, 'uSpec'),
        uRim: gl.getUniformLocation(prog, 'uRim'),
        uAmb: gl.getUniformLocation(prog, 'uAmb'),
        uMode: gl.getUniformLocation(prog, 'uMode'),
        uScale: gl.getUniformLocation(prog, 'uScale'),
      };

      texDiffuse = createGlTexture();
      texNormal = createGlTexture();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    function createGlTexture() {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }

    function uploadTexture(tex, sourceCanvas) {
      if (!gl || !tex) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    }

    function generateSobelNormalMap() {
      if (!state.sourceReady) return;
      var w = srcCanvas.width;
      var h = srcCanvas.height;
      var srcData = srcCtx.getImageData(0, 0, w, h).data;

      // Luminance height buffer
      var height = new Float32Array(w * h);
      for (var i = 0, p = 0; i < srcData.length; i += 4, p++) {
        var a = srcData[i + 3] / 255;
        height[p] = ((0.299 * srcData[i] + 0.587 * srcData[i + 1] + 0.114 * srcData[i + 2]) / 255) * a;
      }

      // Optional separable box-blur passes to soften high-frequency texture noise
      var passes = state.smooth;
      if (passes > 0) {
        var tmp = new Float32Array(w * h);
        for (var pass = 0; pass < passes; pass++) {
          for (var y = 0; y < h; y++) {
            var rowOff = y * w;
            for (var x = 0; x < w; x++) {
              var xm = x > 0 ? x - 1 : 0;
              var xp = x < w - 1 ? x + 1 : w - 1;
              tmp[rowOff + x] = (height[rowOff + xm] + height[rowOff + x] * 2 + height[rowOff + xp]) * 0.25;
            }
          }
          for (var y2 = 0; y2 < h; y2++) {
            var ym = y2 > 0 ? y2 - 1 : 0;
            var yp = y2 < h - 1 ? y2 + 1 : h - 1;
            for (var x2 = 0; x2 < w; x2++) {
              height[y2 * w + x2] = (tmp[ym * w + x2] + tmp[y2 * w + x2] * 2 + tmp[yp * w + x2]) * 0.25;
            }
          }
        }
      }

      normalCanvas.width = w;
      normalCanvas.height = h;
      var out = normalCtx.createImageData(w, h);
      var od = out.data;
      var str = state.strength;
      var ySign = state.invertY ? -1 : 1;

      function sampleH(x, y) {
        var cx = x < 0 ? 0 : x >= w ? w - 1 : x;
        var cy = y < 0 ? 0 : y >= h ? h - 1 : y;
        return height[cy * w + cx];
      }

      for (var ny = 0; ny < h; ny++) {
        for (var nx = 0; nx < w; nx++) {
          var tl = sampleH(nx - 1, ny - 1);
          var t = sampleH(nx, ny - 1);
          var tr = sampleH(nx + 1, ny - 1);
          var l = sampleH(nx - 1, ny);
          var r = sampleH(nx + 1, ny);
          var bl = sampleH(nx - 1, ny + 1);
          var b = sampleH(nx, ny + 1);
          var br = sampleH(nx + 1, ny + 1);

          var dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
          var dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

          var vx = -dx * str;
          var vy = dy * str * ySign;
          var vz = 1.0;
          var invLen = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz);

          var idx = (ny * w + nx) * 4;
          od[idx] = Math.round((vx * invLen * 0.5 + 0.5) * 255);
          od[idx + 1] = Math.round((vy * invLen * 0.5 + 0.5) * 255);
          od[idx + 2] = Math.round((vz * invLen * 0.5 + 0.5) * 255);
          od[idx + 3] = srcData[idx + 3];
        }
      }
      normalCtx.putImageData(out, 0, 0);
      uploadTexture(texNormal, normalCanvas);
    }

    function setSourceImage(img, cropFirstEighth) {
      var sx = 0, sy = 0;
      var sw = cropFirstEighth ? Math.floor(img.naturalWidth / 8) : img.naturalWidth;
      var sh = img.naturalHeight;
      var maxDim = 768;
      var scale = Math.min(1, maxDim / Math.max(sw, sh));
      var dw = Math.max(2, Math.round(sw * scale));
      var dh = Math.max(2, Math.round(sh * scale));

      srcCanvas.width = dw;
      srcCanvas.height = dh;
      srcCtx.clearRect(0, 0, dw, dh);
      srcCtx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
      state.imgW = dw;
      state.imgH = dh;
      state.sourceReady = true;
      elRes.textContent = dw + '×' + dh + ' px';

      uploadTexture(texDiffuse, srcCanvas);
      generateSobelNormalMap();
    }

    function render(nowMs) {
      requestAnimationFrame(render);
      if (activeToolId !== 'relight' || !state.sourceReady) return;

      if (state.autoOrbit) {
        var t = nowMs * 0.0011;
        state.lightX = 0.5 + Math.cos(t) * 0.34;
        state.lightY = 0.55 + Math.sin(t * 1.3) * 0.28;
      }

      if (gl && prog) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0.04, 0.035, 0.03, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog);

        var cAspect = canvas.width / Math.max(1, canvas.height);
        var iAspect = state.imgW / Math.max(1, state.imgH);
        var scaleX = iAspect > cAspect ? 0.90 : (0.90 * iAspect) / cAspect;
        var scaleY = iAspect > cAspect ? (0.90 * cAspect) / iAspect : 0.90;

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texDiffuse);
        gl.uniform1i(uniforms.uDiffuse, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texNormal);
        gl.uniform1i(uniforms.uNormal, 1);

        var rgb = hexToRgb(state.lightHex);
        gl.uniform2f(uniforms.uLightPos, state.lightX, state.lightY);
        gl.uniform3f(uniforms.uLightCol, rgb[0], rgb[1], rgb[2]);
        gl.uniform1f(uniforms.uSpec, state.specular);
        gl.uniform1f(uniforms.uRim, state.rim);
        gl.uniform1f(uniforms.uAmb, state.ambient);
        gl.uniform1i(uniforms.uMode, state.viewMode === 'normal' ? 1 : state.viewMode === 'split' ? 2 : 0);
        gl.uniform2f(uniforms.uScale, scaleX, scaleY);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (fallback2d) {
        fallback2d.fillStyle = '#090807';
        fallback2d.fillRect(0, 0, canvas.width, canvas.height);
        var target = state.viewMode === 'normal' ? normalCanvas : srcCanvas;
        var s = Math.min((canvas.width - 24) / target.width, (canvas.height - 24) / target.height);
        fallback2d.drawImage(
          target,
          (canvas.width - target.width * s) * 0.5,
          (canvas.height - target.height * s) * 0.5,
          target.width * s,
          target.height * s
        );
      }
    }

    function updatePointerLight(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      state.autoOrbit = false;
      elOrbit.checked = false;
      state.lightX = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      state.lightY = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / Math.max(1, rect.height)));
    }

    canvas.addEventListener('pointermove', function (e) {
      if (e.buttons > 0 || e.pointerType === 'mouse') {
        updatePointerLight(e.clientX, e.clientY);
      }
    });
    canvas.addEventListener('pointerdown', function (e) {
      updatePointerLight(e.clientX, e.clientY);
    });

    elStrength.addEventListener('input', function () {
      state.strength = parseFloat(elStrength.value) || 2.5;
      elStrengthVal.textContent = state.strength.toFixed(1);
      generateSobelNormalMap();
    });
    elSmooth.addEventListener('input', function () {
      state.smooth = parseInt(elSmooth.value, 10) || 0;
      elSmoothVal.textContent = String(state.smooth);
      generateSobelNormalMap();
    });
    elInvY.addEventListener('change', function () {
      state.invertY = elInvY.checked;
      generateSobelNormalMap();
    });
    elSpec.addEventListener('input', function () { state.specular = parseFloat(elSpec.value) || 0; });
    elRim.addEventListener('input', function () { state.rim = parseFloat(elRim.value) || 0; });
    elAmb.addEventListener('input', function () { state.ambient = parseFloat(elAmb.value) || 0.4; });
    elOrbit.addEventListener('change', function () { state.autoOrbit = elOrbit.checked; });
    elColor.addEventListener('input', function () { state.lightHex = elColor.value; });
    elMode.addEventListener('change', function () { state.viewMode = elMode.value; });

    $('rl-preset-mask').addEventListener('click', function () {
      loadImageUrl('./showcase/boss_vault1_taotie.webp', function (img) { setSourceImage(img, false); });
    });
    $('rl-preset-emperor').addEventListener('click', function () {
      loadImageUrl('./showcase/boss_vault3_thunder_emperor.webp', function (img) { setSourceImage(img, false); });
    });
    $('rl-preset-monk').addEventListener('click', function () {
      loadImageUrl('./samples/hero_8pose_strip.webp', function (img) { setSourceImage(img, true); });
    });

    elExport.addEventListener('click', function () {
      if (!state.sourceReady) return;
      normalCanvas.toBlob(function (blob) {
        if (blob) downloadBlob(blob, '1812be_normal_map.png');
      }, 'image/png');
    });

    function handleUpload(file) {
      readFileAsImage(file, function (img) { setSourceImage(img, false); });
    }
    elFile.addEventListener('change', function () {
      if (elFile.files && elFile.files[0]) handleUpload(elFile.files[0]);
    });
    elDrop.addEventListener('dragover', function (e) { e.preventDefault(); elDrop.classList.add('is-drag'); });
    elDrop.addEventListener('dragleave', function () { elDrop.classList.remove('is-drag'); });
    elDrop.addEventListener('drop', function (e) {
      e.preventDefault();
      elDrop.classList.remove('is-drag');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleUpload(e.dataTransfer.files[0]);
    });

    initGL();
    onTabActivated.relight = function () {
      if (!state.sourceReady) {
        loadImageUrl('./showcase/boss_vault1_taotie.webp', function (img) { setSourceImage(img, false); });
      }
    };
    requestAnimationFrame(render);
  })();

  // ==========================================================================
  // TOOL 3: WEB AUDIO PROCEDURAL SFX & PERCUSSION SYNTH + 16-BIT WAV EXPORT
  // ==========================================================================
  (function initSfxSynth() {
    var waveCanvas = $('sfx-canvas');
    if (!waveCanvas) return;
    var wctx = waveCanvas.getContext('2d');

    var PRESETS = {
      anvil:   { pitch: 440, decay: 680, metal: 0.85, sub: 0.55, grit: 0.42, drop: 0.25 },
      drum:    { pitch: 138, decay: 460, metal: 0.14, sub: 0.92, grit: 0.35, drop: 0.78 },
      bell:    { pitch: 528, decay: 1350, metal: 0.94, sub: 0.30, grit: 0.08, drop: 0.04 },
      whoosh:  { pitch: 290, decay: 340, metal: 0.10, sub: 0.18, grit: 0.95, drop: 0.65 },
      shatter: { pitch: 920, decay: 540, metal: 0.90, sub: 0.28, grit: 0.88, drop: 0.38 },
      click:   { pitch: 660, decay: 55,  metal: 0.35, sub: 0.45, grit: 0.24, drop: 0.60 },
    };

    var params = Object.assign({}, PRESETS.anvil);
    var liveCtx = null;
    var lastBuffer = null;

    var elPitch = $('sfx-pitch');
    var elDecay = $('sfx-decay');
    var elMetal = $('sfx-metal');
    var elSub = $('sfx-sub');
    var elGrit = $('sfx-grit');
    var elDrop = $('sfx-drop');

    var elPitchVal = $('sfx-pitch-val');
    var elDecayVal = $('sfx-decay-val');
    var elMetalVal = $('sfx-metal-val');
    var elSubVal = $('sfx-sub-val');
    var elGritVal = $('sfx-grit-val');
    var elDropVal = $('sfx-drop-val');

    function syncSliders() {
      elPitch.value = String(params.pitch);
      elDecay.value = String(params.decay);
      elMetal.value = String(Math.round(params.metal * 100));
      elSub.value = String(Math.round(params.sub * 100));
      elGrit.value = String(Math.round(params.grit * 100));
      elDrop.value = String(Math.round(params.drop * 100));

      elPitchVal.textContent = params.pitch + ' Hz';
      elDecayVal.textContent = params.decay + ' ms';
      elMetalVal.textContent = Math.round(params.metal * 100) + '%';
      elSubVal.textContent = Math.round(params.sub * 100) + '%';
      elGritVal.textContent = Math.round(params.grit * 100) + '%';
      elDropVal.textContent = Math.round(params.drop * 100) + '%';
    }

    function renderOfflineBuffer() {
      var OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OfflineCtx) return Promise.resolve(null);
      var sampleRate = 44100;
      var durSec = Math.max(0.08, Math.min(2.0, (params.decay + 90) / 1000));
      var off = new OfflineCtx(1, Math.ceil(sampleRate * durSec), sampleRate);

      var master = off.createGain();
      master.gain.setValueAtTime(0.85, 0);
      master.connect(off.destination);

      var decaySec = Math.max(0.04, params.decay / 1000);
      var baseHz = params.pitch;

      // 1. Sub / Body Membrane Oscillator with configurable Pitch Drop
      if (params.sub > 0.01) {
        var subOsc = off.createOscillator();
        var subGain = off.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(baseHz * (0.55 + params.drop * 0.9), 0);
        subOsc.frequency.exponentialRampToValueAtTime(
          Math.max(32, baseHz * (0.5 - params.drop * 0.28)),
          Math.min(decaySec, 0.22)
        );
        subGain.gain.setValueAtTime(params.sub * 0.72, 0);
        subGain.gain.exponentialRampToValueAtTime(0.0008, decaySec * 0.85);
        subOsc.connect(subGain);
        subGain.connect(master);
        subOsc.start(0);
        subOsc.stop(durSec);
      }

      // 2. Inharmonic Bronze / Bell Metallic Partials
      if (params.metal > 0.01) {
        var ratios = [1.0, 1.414, 2.09, 2.756, 3.89];
        for (var r = 0; r < ratios.length; r++) {
          var osc = off.createOscillator();
          var g = off.createGain();
          osc.type = r % 2 === 0 ? 'triangle' : 'sine';
          var f0 = Math.min(14000, baseHz * ratios[r]);
          osc.frequency.setValueAtTime(f0, 0);
          if (params.drop > 0.15) {
            osc.frequency.exponentialRampToValueAtTime(
              Math.max(40, f0 * (1 - params.drop * 0.22)),
              decaySec
            );
          }
          var amp = (params.metal * 0.42) / (1 + r * 0.72);
          g.gain.setValueAtTime(amp, 0);
          g.gain.exponentialRampToValueAtTime(0.0006, decaySec / (1 + r * 0.28));
          osc.connect(g);
          g.connect(master);
          osc.start(0);
          osc.stop(durSec);
        }
      }

      // 3. Filtered Transient / Air / Shard Noise Grit
      if (params.grit > 0.01) {
        var len = Math.ceil(sampleRate * durSec);
        var noiseBuf = off.createBuffer(1, len, sampleRate);
        var ch = noiseBuf.getChannelData(0);
        // Deterministic PRNG for clean repeatable waveforms
        var seed = 181203;
        for (var i = 0; i < len; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          ch[i] = (seed / 2147483648) - 1;
        }
        var noise = off.createBufferSource();
        noise.buffer = noiseBuf;
        var filter = off.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(Math.min(11000, baseHz * 3.4), 0);
        filter.frequency.exponentialRampToValueAtTime(Math.max(180, baseHz * 0.9), decaySec * 0.9);
        filter.Q.value = 1.4 + params.metal * 3.2;

        var ng = off.createGain();
        ng.gain.setValueAtTime(params.grit * 0.65, 0);
        ng.gain.exponentialRampToValueAtTime(0.0008, decaySec * 0.65);
        noise.connect(filter);
        filter.connect(ng);
        ng.connect(master);
        noise.start(0);
        noise.stop(durSec);
      }

      return off.startRendering().then(function (buf) {
        // Soft peak normalization so exported WAV never clips
        var d = buf.getChannelData(0);
        var peak = 0.001;
        for (var j = 0; j < d.length; j++) {
          var v = Math.abs(d[j]);
          if (v > peak) peak = v;
        }
        if (peak > 0.92) {
          var norm = 0.92 / peak;
          for (var k = 0; k < d.length; k++) d[k] *= norm;
        }
        lastBuffer = buf;
        drawWaveform(buf);
        return buf;
      });
    }

    function drawWaveform(buf) {
      var w = waveCanvas.width;
      var h = waveCanvas.height;
      wctx.fillStyle = '#090807';
      wctx.fillRect(0, 0, w, h);

      // Subtle oscilloscope grid
      wctx.strokeStyle = 'rgba(243, 234, 216, 0.08)';
      wctx.lineWidth = 1;
      wctx.beginPath();
      wctx.moveTo(0, h * 0.5);
      wctx.lineTo(w, h * 0.5);
      wctx.stroke();

      if (!buf) return;
      var data = buf.getChannelData(0);
      var step = Math.max(1, Math.floor(data.length / w));

      var grad = wctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#e51e18');
      grad.addColorStop(0.28, '#ebd096');
      grad.addColorStop(1, '#c8a25a');

      wctx.strokeStyle = grad;
      wctx.lineWidth = 1.6;
      wctx.beginPath();
      for (var x = 0; x < w; x++) {
        var idx = x * step;
        var minV = 1, maxV = -1;
        for (var s = 0; s < step && idx + s < data.length; s++) {
          var val = data[idx + s];
          if (val < minV) minV = val;
          if (val > maxV) maxV = val;
        }
        var y1 = (0.5 - maxV * 0.44) * h;
        var y2 = (0.5 - minV * 0.44) * h;
        wctx.moveTo(x + 0.5, y1);
        wctx.lineTo(x + 0.5, Math.max(y1 + 1, y2));
      }
      wctx.stroke();

      $('sfx-meta').textContent = (buf.duration * 1000).toFixed(0) + ' ms · 44.1 kHz · 16-bit Mono PCM';
    }

    function playCurrentBuffer() {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!liveCtx) liveCtx = new AudioCtx();
      if (liveCtx.state === 'suspended') liveCtx.resume();
      renderOfflineBuffer().then(function (buf) {
        if (!buf) return;
        var src = liveCtx.createBufferSource();
        src.buffer = buf;
        src.connect(liveCtx.destination);
        src.start(0);
      });
    }

    function encodeWav16(audioBuffer) {
      var samples = audioBuffer.getChannelData(0);
      var sampleRate = audioBuffer.sampleRate;
      var byteLen = 44 + samples.length * 2;
      var view = new DataView(new ArrayBuffer(byteLen));
      function writeStr(off, s) {
        for (var i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
      }
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + samples.length * 2, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, samples.length * 2, true);
      var offset = 44;
      for (var i = 0; i < samples.length; i++) {
        var clamped = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
        offset += 2;
      }
      return new Blob([view.buffer], { type: 'audio/wav' });
    }

    function onSliderChange() {
      params.pitch = parseInt(elPitch.value, 10) || 440;
      params.decay = parseInt(elDecay.value, 10) || 400;
      params.metal = (parseInt(elMetal.value, 10) || 0) / 100;
      params.sub = (parseInt(elSub.value, 10) || 0) / 100;
      params.grit = (parseInt(elGrit.value, 10) || 0) / 100;
      params.drop = (parseInt(elDrop.value, 10) || 0) / 100;
      syncSliders();
      renderOfflineBuffer();
    }

    [elPitch, elDecay, elMetal, elSub, elGrit, elDrop].forEach(function (el) {
      el.addEventListener('input', onSliderChange);
    });

    document.querySelectorAll('[data-sfx-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sfx-preset');
        if (PRESETS[key]) {
          params = Object.assign({}, PRESETS[key]);
          syncSliders();
          playCurrentBuffer();
        }
      });
    });

    $('sfx-play').addEventListener('click', playCurrentBuffer);
    $('sfx-export').addEventListener('click', function () {
      var ready = lastBuffer ? Promise.resolve(lastBuffer) : renderOfflineBuffer();
      ready.then(function (buf) {
        if (buf) downloadBlob(encodeWav16(buf), '1812be_procedural_sfx.wav');
      });
    });

    syncSliders();
    renderOfflineBuffer();
  })();

  // ==========================================================================
  // TECHNICAL NOTES READER MODAL
  // ==========================================================================
  (function initTechNotesModal() {
    var modal = $('note-modal');
    if (!modal) return;
    var bodySlot = $('note-modal-body');
    var closeBtn = $('note-modal-close');

    document.querySelectorAll('[data-open-note]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var noteId = btn.getAttribute('data-open-note');
        var tpl = $('tpl-note-' + noteId);
        if (!tpl) return;
        bodySlot.innerHTML = '';
        bodySlot.appendChild(tpl.content.cloneNode(true));
        bodySlot.querySelectorAll('[data-jump-tool]').forEach(function (jbtn) {
          jbtn.addEventListener('click', function () {
            var target = jbtn.getAttribute('data-jump-tool');
            modal.classList.remove('open');
            window.__openLabTool(target);
          });
        });
        modal.classList.add('open');
      });
    });

    function closeModal() {
      modal.classList.remove('open');
    }
    closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
    });
  })();
})();
