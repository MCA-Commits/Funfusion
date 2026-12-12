(function (global) {
  'use strict';

  var DIALOG_ID = 'ff-video-player-dialog';
  var DURATION_SEC = 24;
  var CHAPTERS = [
    { start: 0, label: '01 · Title Sequence' },
    { start: 6, label: '02 · Story & Tone' },
    { start: 12, label: '03 · Cast & Critics' },
    { start: 18, label: '04 · Now Streaming' }
  ];

  var activeSession = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hexToRgba(hex, alpha) {
    var clean = String(hex || '#f20c18').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var num = parseInt(clean, 16);
    if (isNaN(num)) return 'rgba(242, 12, 24, ' + alpha + ')';
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [];
    var current = '';
    for (var i = 0; i < words.length; i++) {
      var test = current ? current + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = words[i];
        if (maxLines && lines.length >= maxLines) break;
      }
    }
    if (current && (!maxLines || lines.length < maxLines)) {
      lines.push(current);
    }
    if (maxLines && lines.length === maxLines && words.length > 0) {
      var joined = lines.join(' ');
      if (joined.length < String(text || '').length - 2) {
        lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]*$/, '') + '…';
      }
    }
    return lines;
  }

  function getCaptionForTime(item, sec) {
    if (sec < 6) {
      return '[Cinematic synth pulse] FunFusion Originals presents "' + item.title + '" (' + item.year + ') — ' + item.genre + '.';
    }
    if (sec < 12) {
      return 'Directed by ' + item.director + ': ' + item.synopsis;
    }
    if (sec < 18) {
      var castStr = (item.cast || []).join(', ');
      return 'Starring ' + (castStr || 'ensemble cast') + '. Critic rating: ' + item.rating.toFixed(1) + ' out of 5 stars.';
    }
    return '[Crescendo fades] Now streaming in 4K HDR on FunFusion (' + item.duration + ').';
  }

  function buildTranscriptHtml(item) {
    var castStr = (item.cast || []).join(', ');
    return (
      '<p><strong>00:00 – 00:06:</strong> [Ambient cinema pulse] FunFusion Originals presents <em>' +
        escapeHtml(item.title) + '</em> (' + escapeHtml(item.year) + ', ' + escapeHtml(item.genre) + ').</p>' +
      '<p><strong>00:06 – 00:12:</strong> Directed by ' + escapeHtml(item.director) + '. ' + escapeHtml(item.synopsis) + '</p>' +
      '<p><strong>00:12 – 00:18:</strong> Starring ' + escapeHtml(castStr || 'featured cast') +
        '. Rated ' + escapeHtml(item.rating.toFixed(1)) + '/5 (' + escapeHtml(item.badge) + ').</p>' +
      '<p><strong>00:18 – 00:24:</strong> [Final chord] Full ' + escapeHtml(item.type) + ' preview complete (' + escapeHtml(item.duration) + ').</p>'
    );
  }

  function createAudioEngine(preferStreamOnly) {
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      var ctx = new AudioCtx();
      var masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      var streamDest = typeof ctx.createMediaStreamDestination === 'function'
        ? ctx.createMediaStreamDestination()
        : null;
      if (streamDest && preferStreamOnly) {
        masterGain.connect(streamDest);
      } else {
        masterGain.connect(ctx.destination);
      }

      var freqs = [110, 164.81, 220, 277.18];
      var oscs = freqs.map(function (freq, idx) {
        var osc = ctx.createOscillator();
        var oscGain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        oscGain.gain.value = idx === 0 ? 0.14 : 0.05;
        osc.connect(oscGain);
        oscGain.connect(masterGain);
        osc.start();
        return osc;
      });

      return {
        ctx: ctx,
        masterGain: masterGain,
        stream: streamDest ? streamDest.stream : null,
        setPlaying: function (playing, muted) {
          if (ctx.state === 'suspended' && playing) {
            ctx.resume().catch(function () {});
          }
          var target = playing && !muted ? 0.12 : 0.0001;
          masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
        },
        dispose: function () {
          try {
            oscs.forEach(function (o) { o.stop(); });
            ctx.close();
          } catch (_) {
            // Ignore cleanup errors.
          }
        }
      };
    } catch (_) {
      return null;
    }
  }

  function drawScene(ctx, width, height, item, elapsedSec, isPlaying) {
    var palette = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
    var t = elapsedSec;
    var progress = Math.min(1, Math.max(0, t / DURATION_SEC));

    // Backdrop gradient
    var bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, palette.from || '#0b0e14');
    bg.addColorStop(0.55, palette.via || '#1a2132');
    bg.addColorStop(1, '#07090f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Animated radial cinema glow
    var glowX = width * (0.68 + Math.sin(t * 0.55) * 0.08);
    var glowY = height * (0.36 + Math.cos(t * 0.45) * 0.08);
    var glow = ctx.createRadialGradient(glowX, glowY, 20, glowX, glowY, width * 0.55);
    glow.addColorStop(0, hexToRgba(palette.accent, 0.42));
    glow.addColorStop(0.55, hexToRgba(palette.accent, 0.12));
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Ambient floating cinema particles
    for (var i = 0; i < 18; i++) {
      var px = ((i * 97 + t * (16 + (i % 4) * 6)) % (width + 40)) - 20;
      var py = ((i * 61 + Math.sin(t * 0.8 + i) * 28) % height + height) % height;
      var pr = 1.2 + (i % 3) * 1.1;
      ctx.fillStyle = i % 3 === 0 ? hexToRgba(palette.accent, 0.55) : 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated motif emblem on the right
    ctx.save();
    ctx.translate(width * 0.77, height * 0.46);
    ctx.rotate(Math.sin(t * 0.4) * 0.08);
    ctx.strokeStyle = hexToRgba(palette.accent, 0.72);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 96 + Math.sin(t * 1.4) * 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 145, 42, -0.3 + t * 0.12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = hexToRgba(palette.accent, 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cinema letterbox bars
    ctx.fillStyle = 'rgba(4, 6, 10, 0.88)';
    ctx.fillRect(0, 0, width, 44);
    ctx.fillRect(0, height - 52, width, 52);

    // Top HUD
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = '700 13px Inter, Segoe UI, sans-serif';
    ctx.fillText('FUNFUSION ORIGINALS · PREVIEW STREAM', 34, 27);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('★ ' + item.rating.toFixed(1) + '  ·  ' + item.badge.toUpperCase(), width - 34, 27);
    ctx.textAlign = 'left';

    // Scene Content (4 Chapters)
    var leftX = 48;
    var maxTextW = width * 0.56;
    if (t < 6) {
      var fadeIn = Math.min(1, t / 0.8);
      ctx.save();
      ctx.globalAlpha = fadeIn;
      ctx.fillStyle = palette.accent || '#f20c18';
      ctx.font = '700 15px Inter, Segoe UI, sans-serif';
      ctx.fillText((item.type + ' · ' + item.genre + ' · ' + item.year).toUpperCase(), leftX, 170);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 46px Inter, Segoe UI, sans-serif';
      var titleLines = wrapLines(ctx, item.title, maxTextW, 2);
      titleLines.forEach(function (line, idx) {
        ctx.fillText(line, leftX, 232 + idx * 54);
      });

      ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
      ctx.font = '500 18px Inter, Segoe UI, sans-serif';
      ctx.fillText('Directed by ' + item.director + '  •  ' + item.duration, leftX, 340);
      ctx.restore();
    } else if (t < 12) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 14px Inter, Segoe UI, sans-serif';
      ctx.fillText('CHAPTER 02 · THE STORY', leftX, 155);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px Inter, Segoe UI, sans-serif';
      ctx.fillText(item.title, leftX, 198);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.font = '400 20px Inter, Segoe UI, sans-serif';
      var synLines = wrapLines(ctx, item.synopsis, maxTextW + 40, 4);
      synLines.forEach(function (line, idx) {
        ctx.fillText(line, leftX, 248 + idx * 32);
      });
    } else if (t < 18) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 14px Inter, Segoe UI, sans-serif';
      ctx.fillText('CHAPTER 03 · STARRING & TAGS', leftX, 155);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 32px Inter, Segoe UI, sans-serif';
      ctx.fillText('Featuring', leftX, 204);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
      ctx.font = '600 22px Inter, Segoe UI, sans-serif';
      (item.cast || []).slice(0, 3).forEach(function (actor, idx) {
        ctx.fillText('•  ' + actor, leftX, 250 + idx * 36);
      });

      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 16px Inter, Segoe UI, sans-serif';
      ctx.fillText((item.tags || []).map(function (tag) { return '#' + tag; }).join('   '), leftX, 385);
    } else {
      ctx.fillStyle = '#34d399';
      ctx.font = '700 14px Inter, Segoe UI, sans-serif';
      ctx.fillText('NOW STREAMING ON FUNFUSION', leftX, 165);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 42px Inter, Segoe UI, sans-serif';
      var endLines = wrapLines(ctx, item.title, maxTextW + 40, 2);
      endLines.forEach(function (line, idx) {
        ctx.fillText(line, leftX, 222 + idx * 50);
      });

      ctx.fillStyle = 'rgba(203, 213, 225, 0.9)';
      ctx.font = '500 18px Inter, Segoe UI, sans-serif';
      ctx.fillText('Add to Watchlist, rate, and share your review.', leftX, 340);
    }

    // Bottom audio equalizer + timecode bar
    for (var b = 0; b < 24; b++) {
      var amp = isPlaying
        ? 4 + Math.abs(Math.sin(t * 4.5 + b * 0.6)) * 16
        : 4;
      ctx.fillStyle = hexToRgba(palette.accent, 0.78);
      ctx.fillRect(width - 34 - (24 - b) * 8, height - 26 - amp / 2, 4, amp);
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(34, height - 28, width - 270, 4);
    ctx.fillStyle = palette.accent || '#f20c18';
    ctx.fillRect(34, height - 28, (width - 270) * progress, 4);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '600 12px Inter, Segoe UI, sans-serif';
    var curSec = Math.floor(t);
    var pad = curSec < 10 ? '0' : '';
    ctx.fillText('00:' + pad + curSec + ' / 00:' + DURATION_SEC, 34, height - 10);
  }

  function ensureDialogElement() {
    var existing = document.getElementById(DIALOG_ID);
    if (existing) return existing;

    var dialog = document.createElement('dialog');
    dialog.id = DIALOG_ID;
    dialog.className = 'ff-player-dialog';
    dialog.setAttribute('aria-labelledby', 'ffPlayerTitle');
    dialog.setAttribute('closedby', 'any');

    // Light-dismiss fallback when <dialog closedby> is not supported
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      var pressedOutside = false;
      var isOutside = function (e) {
        var r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialog.addEventListener('pointerdown', function (e) {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener('pointerup', function (e) {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      });
    }

    dialog.addEventListener('close', function () {
      dialog.returnValue = '';
      stopActivePlayback();
    });

    document.body.appendChild(dialog);
    return dialog;
  }

  function stopActivePlayback() {
    if (!activeSession) return;
    if (activeSession.rafId) {
      global.cancelAnimationFrame(activeSession.rafId);
    }
    if (activeSession.videoEl) {
      try {
        activeSession.videoEl.pause();
        activeSession.videoEl.srcObject = null;
      } catch (_) {
        // Ignore cleanup errors.
      }
    }
    if (activeSession.stream) {
      try {
        activeSession.stream.getTracks().forEach(function (track) { track.stop(); });
      } catch (_) {
        // Ignore cleanup errors.
      }
    }
    if (activeSession.audio) {
      activeSession.audio.dispose();
    }
    activeSession = null;
  }

  function open(item) {
    if (!item || typeof document === 'undefined') return;
    stopActivePlayback();

    var dialog = ensureDialogElement();
    var chaptersHtml = CHAPTERS.map(function (ch, idx) {
      return (
        '<button type="button" class="ff-player-chapter' + (idx === 0 ? ' is-active' : '') + '" ' +
        'data-ff-player="chapter" data-start="' + ch.start + '">' +
          escapeHtml(ch.label) +
        '</button>'
      );
    }).join('');

    dialog.innerHTML =
      '<div class="ff-player-shell">' +
        '<header class="ff-player-head">' +
          '<div class="ff-player-heading">' +
            '<span class="ff-player-eyebrow">' + escapeHtml(item.type) + ' · ' + escapeHtml(item.genre) + ' · ' + escapeHtml(item.year) + '</span>' +
            '<h1 id="ffPlayerTitle" class="ff-player-title">' + escapeHtml(item.title) + '</h1>' +
          '</div>' +
          '<button type="button" class="ff-player-close ff-icon" data-ff-player="close" aria-label="Close video player" autofocus></button>' +
        '</header>' +
        '<div class="ff-player-stage">' +
          '<video id="ffPlayerVideo" class="ff-player-video" controls playsinline></video>' +
          '<canvas id="ffPlayerCanvas" class="ff-player-canvas" width="960" height="540" aria-hidden="true"></canvas>' +
          '<p id="ffPlayerCaptions" class="ff-player-captions" aria-live="off"></p>' +
        '</div>' +
        '<div class="ff-player-controls">' +
          '<div class="ff-player-transport">' +
            '<button type="button" class="ff-player-btn ff-player-btn--primary" data-ff-player="toggle-play" aria-pressed="true">Pause</button>' +
            '<button type="button" class="ff-player-btn" data-ff-player="restart">Restart</button>' +
            '<button type="button" class="ff-player-btn" data-ff-player="toggle-mute" aria-pressed="false">Mute Audio</button>' +
            '<button type="button" class="ff-player-btn" data-ff-player="toggle-captions" aria-pressed="true">Captions: On</button>' +
          '</div>' +
          '<div class="ff-player-chapters" role="group" aria-label="Preview chapters">' + chaptersHtml + '</div>' +
        '</div>' +
        '<details class="ff-player-transcript">' +
          '<summary>View Video Transcript</summary>' +
          '<div class="ff-player-transcript-body">' + buildTranscriptHtml(item) + '</div>' +
        '</details>' +
      '</div>';

    var videoEl = dialog.querySelector('#ffPlayerVideo');
    var canvasEl = dialog.querySelector('#ffPlayerCanvas');
    var captionsEl = dialog.querySelector('#ffPlayerCaptions');
    var playBtn = dialog.querySelector('[data-ff-player="toggle-play"]');
    var muteBtn = dialog.querySelector('[data-ff-player="toggle-mute"]');
    var captionsBtn = dialog.querySelector('[data-ff-player="toggle-captions"]');
    var closeBtn = dialog.querySelector('[data-ff-player="close"]');
    var chapterBtns = Array.prototype.slice.call(dialog.querySelectorAll('[data-ff-player="chapter"]'));

    var ctx = canvasEl.getContext('2d');
    var supportsCapture = typeof canvasEl.captureStream === 'function';
    var audio = createAudioEngine(supportsCapture);
    var state = {
      isPlaying: true,
      isMuted: false,
      showCaptions: true,
      elapsedSec: 0,
      lastFrameTs: performance.now(),
      rafId: 0,
      videoEl: videoEl,
      audio: audio,
      stream: null
    };
    activeSession = state;

    drawScene(ctx, canvasEl.width, canvasEl.height, item, 0, true);
    captionsEl.textContent = getCaptionForTime(item, 0);

    if (supportsCapture) {
      var videoStream = canvasEl.captureStream(30);
      if (audio && audio.stream) {
        audio.stream.getAudioTracks().forEach(function (t) {
          videoStream.addTrack(t);
        });
      }
      state.stream = videoStream;
      videoEl.srcObject = videoStream;
      videoEl.muted = false;
      canvasEl.hidden = true;
      var playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function () {
          videoEl.muted = true;
          state.isMuted = true;
          muteBtn.textContent = 'Unmute Audio';
          muteBtn.setAttribute('aria-pressed', 'true');
          videoEl.play().catch(function () {});
        });
      }
    } else {
      // Fallback: show animated canvas directly if captureStream is unavailable
      videoEl.hidden = true;
      canvasEl.hidden = false;
    }

    if (audio) {
      audio.setPlaying(true, state.isMuted);
    }

    function syncPlayUi() {
      playBtn.textContent = state.isPlaying ? 'Pause' : (state.elapsedSec >= DURATION_SEC ? 'Replay' : 'Play');
      playBtn.setAttribute('aria-pressed', state.isPlaying ? 'true' : 'false');
    }

    function syncChapters() {
      var activeIdx = 0;
      for (var i = 0; i < CHAPTERS.length; i++) {
        if (state.elapsedSec >= CHAPTERS[i].start) activeIdx = i;
      }
      chapterBtns.forEach(function (btn, idx) {
        btn.classList.toggle('is-active', idx === activeIdx);
      });
    }

    function tick(now) {
      if (activeSession !== state) return;
      var dt = Math.min(0.1, (now - state.lastFrameTs) / 1000);
      state.lastFrameTs = now;

      if (state.isPlaying) {
        state.elapsedSec += dt;
        if (state.elapsedSec >= DURATION_SEC) {
          state.elapsedSec = DURATION_SEC;
          state.isPlaying = false;
          if (!videoEl.hidden) videoEl.pause();
          if (audio) audio.setPlaying(false, state.isMuted);
          syncPlayUi();
        }
      }

      drawScene(ctx, canvasEl.width, canvasEl.height, item, state.elapsedSec, state.isPlaying);
      if (state.showCaptions) {
        var nextCaption = getCaptionForTime(item, state.elapsedSec);
        if (captionsEl.textContent !== nextCaption) {
          captionsEl.textContent = nextCaption;
        }
      }
      syncChapters();
      state.rafId = global.requestAnimationFrame(tick);
    }

    state.rafId = global.requestAnimationFrame(tick);

    videoEl.addEventListener('pause', function () {
      if (activeSession !== state) return;
      if (state.isPlaying) {
        state.isPlaying = false;
        if (audio) audio.setPlaying(false, state.isMuted);
        syncPlayUi();
      }
    });

    videoEl.addEventListener('play', function () {
      if (activeSession !== state) return;
      if (state.elapsedSec >= DURATION_SEC) state.elapsedSec = 0;
      state.isPlaying = true;
      state.lastFrameTs = performance.now();
      if (audio) audio.setPlaying(true, state.isMuted);
      syncPlayUi();
    });

    videoEl.addEventListener('volumechange', function () {
      if (activeSession !== state) return;
      state.isMuted = videoEl.muted;
      muteBtn.textContent = state.isMuted ? 'Unmute Audio' : 'Mute Audio';
      muteBtn.setAttribute('aria-pressed', state.isMuted ? 'true' : 'false');
      if (audio) audio.setPlaying(state.isPlaying, state.isMuted);
    });

    closeBtn.addEventListener('click', function () {
      dialog.close();
    });

    playBtn.addEventListener('click', function () {
      if (state.elapsedSec >= DURATION_SEC) {
        state.elapsedSec = 0;
      }
      state.isPlaying = !state.isPlaying;
      state.lastFrameTs = performance.now();
      if (!videoEl.hidden) {
        if (state.isPlaying) {
          videoEl.play().catch(function () {});
        } else {
          videoEl.pause();
        }
      }
      if (audio) audio.setPlaying(state.isPlaying, state.isMuted);
      syncPlayUi();
    });

    dialog.querySelector('[data-ff-player="restart"]').addEventListener('click', function () {
      state.elapsedSec = 0;
      state.isPlaying = true;
      state.lastFrameTs = performance.now();
      if (!videoEl.hidden) videoEl.play().catch(function () {});
      if (audio) audio.setPlaying(true, state.isMuted);
      syncPlayUi();
    });

    muteBtn.addEventListener('click', function () {
      state.isMuted = !state.isMuted;
      if (!videoEl.hidden) videoEl.muted = state.isMuted;
      muteBtn.textContent = state.isMuted ? 'Unmute Audio' : 'Mute Audio';
      muteBtn.setAttribute('aria-pressed', state.isMuted ? 'true' : 'false');
      if (audio) audio.setPlaying(state.isPlaying, state.isMuted);
    });

    captionsBtn.addEventListener('click', function () {
      state.showCaptions = !state.showCaptions;
      captionsEl.hidden = !state.showCaptions;
      captionsBtn.textContent = state.showCaptions ? 'Captions: On' : 'Captions: Off';
      captionsBtn.setAttribute('aria-pressed', state.showCaptions ? 'true' : 'false');
    });

    chapterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.elapsedSec = Number(btn.getAttribute('data-start')) || 0;
        state.isPlaying = true;
        state.lastFrameTs = performance.now();
        if (!videoEl.hidden) videoEl.play().catch(function () {});
        if (audio) audio.setPlaying(true, state.isMuted);
        syncPlayUi();
        syncChapters();
      });
    });

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  global.FunFusionPlayer = {
    open: open,
    close: function () {
      var dialog = document.getElementById(DIALOG_ID);
      if (dialog && dialog.open) dialog.close();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
