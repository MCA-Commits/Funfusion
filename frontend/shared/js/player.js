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

  var LANG_DATA = {
    English: ['en-US', 'English', 'FUNFUSION ORIGINALS PRESENTS', 'THE STORY', 'STARRING', 'NOW STREAMING ON FUNFUSION', 'Directed by', 'Add to Watchlist, rate, and share your review.'],
    Tamil: ['ta-IN', 'தமிழ் (Tamil)', 'ஃபன்ஃபியூஷன் வழங்கும் (TAMIL)', 'கதைச் சுருக்கம் · STORY', 'நடிப்பு · STARRING', 'இப்போது ஸ்ட்ரீமிங் · NOW STREAMING', 'இயக்கம் / Directed by', 'Watchlist-ல் சேர்த்து உங்கள் விமர்சனத்தைப் பகிருங்கள்.'],
    Hindi: ['hi-IN', 'हिन्दी (Hindi)', 'फनफ्यूज़न ओरिजिनल्स (HINDI)', 'कहानी · THE STORY', 'मुख्य कलाकार · STARRING', 'अब स्ट्रीमिंग · NOW STREAMING', 'निर्देशक / Directed by', 'वॉचलिस्ट में जोड़ें और अपनी समीक्षा साझा करें।'],
    Telugu: ['te-IN', 'తెలుగు (Telugu)', 'ఫన్‌ఫ్యూజన్ సమర్పణ (TELUGU)', 'కథ · THE STORY', 'తారాగణం · STARRING', 'ఇప్పుడు స్ట్రీమింగ్ · NOW STREAMING', 'దర్శకత్వం / Directed by', 'Watchlist లో చేర్చి మీ రివ్యూను పంచుకోండి.'],
    Malayalam: ['ml-IN', 'മലയാളം (Malayalam)', 'ഫൺഫியூഷൻ ഒറിജിനൽസ് (MALAYALAM)', 'കഥ · THE STORY', 'അഭിനേതാക്കൾ · STARRING', 'ഇപ്പോൾ സ്ട്രീമിംഗ് · NOW STREAMING', 'സംവിധാനം / Directed by', 'Watchlist-ൽ ചേർത്ത് നിങ്ങളുടെ റിవ്യൂ പങ്കിടൂ.'],
    Kannada: ['kn-IN', 'ಕನ್ನಡ (Kannada)', 'ಫನ್‌ಫ್ಯೂಷನ್ ಪ್ರಸ್ತುತಿ (KANNADA)', 'ಕಥೆ · THE STORY', 'ತಾರಾಗಣ · STARRING', 'ಈಗ ಸ್ಟ್ರೀಮಿಂಗ್ · NOW STREAMING', 'ನಿರ್ದೇಶನ / Directed by', 'Watchlist ಗೆ ಸೇರಿಸಿ ಮತ್ತು ನಿಮ್ಮ ವಿಮರ್ಶೆಯನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.'],
    Korean: ['ko-KR', '한국어 (Korean)', '펀퓨전 오리지널 (KOREAN)', '줄거리 · THE STORY', '출연 · STARRING', '지금 스트리밍 중 · NOW STREAMING', '감독 / Directed by', '관심 목록에 추가하고 리뷰를 남겨보세요.'],
    Japanese: ['ja-JP', '日本語 (Japanese)', 'ファンフュージョン提供 (JAPANESE)', 'ストーリー · THE STORY', '出演 · STARRING', '配信中 · NOW STREAMING', '監督 / Directed by', 'ウォッチリストに追加してレビューを共有しましょう。'],
    Spanish: ['es-ES', 'Español (Spanish)', 'FUNFUSION PRESENTA (ESPAÑOL)', 'LA HISTORIA · STORY', 'REPARTO · STARRING', 'DISPONIBLE AHORA · STREAMING', 'Dirigida por', 'Añádela a tu lista y comparte tu reseña.'],
    French: ['fr-FR', 'Français (French)', 'FUNFUSION PRÉSENTE (FRANÇAIS)', 'L’HISTOIRE · STORY', 'AVEC · STARRING', 'EN STREAMING · NOW STREAMING', 'Réalisé par', 'Ajoutez à votre liste et partagez votre avis.']
  };

  var PROMO_SEARCH_TOPICS = [
    { key: 'Official Trailer', filterCat: 'Trailers', query: 'official trailer' },
    { key: 'Official Teaser', filterCat: 'Trailers', query: 'official teaser' },
    { key: 'Movie Songs & OST', filterCat: 'Songs', query: 'official video song soundtrack' },
    { key: 'Behind the Scenes', filterCat: 'BTS', query: 'behind the scenes featurette' },
    { key: 'Cast Interviews', filterCat: 'Interviews', query: 'cast director interview' }
  ];

  var activeSession = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function sanitizeYoutubeId(rawId) {
    var val = String(rawId || '').trim();
    return /^[A-Za-z0-9_-]{11}$/.test(val) ? val : '';
  }

  function hexToRgba(hex, alpha) {
    var clean = String(hex || '#f20c18').replace('#', '');
    if (clean.length === 3) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    var num = parseInt(clean, 16);
    if (isNaN(num)) return 'rgba(242, 12, 24, ' + alpha + ')';
    return 'rgba(' + ((num >> 16) & 255) + ', ' + ((num >> 8) & 255) + ', ' + (num & 255) + ', ' + alpha + ')';
  }

  function getLangProfile(lang) {
    var row = LANG_DATA[lang] || LANG_DATA.English;
    return { code: row[0], native: row[1], presents: row[2], story: row[3], cast: row[4], streaming: row[5], dir: row[6], outro: row[7] };
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var next = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(next).width <= maxWidth) {
        cur = next;
      } else {
        if (cur) lines.push(cur);
        cur = words[i];
        if (maxLines && lines.length >= maxLines) break;
      }
    }
    if (cur && (!maxLines || lines.length < maxLines)) lines.push(cur);
    if (maxLines && lines.length === maxLines && lines.join(' ').length < String(text || '').length - 2) {
      lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]*$/, '') + '…';
    }
    return lines;
  }

  function getCaptionForTime(item, sec, lang) {
    var p = getLangProfile(lang);
    var tag = '[' + (lang || item.language || 'English') + '] ';
    if (sec < 6) return tag + p.presents + ' — "' + item.title + '" (' + item.year + ', ' + item.genre + ').';
    if (sec < 12) return tag + p.dir + ' ' + item.director + ': ' + item.synopsis;
    if (sec < 18) return tag + p.cast + ': ' + ((item.cast || []).join(', ') || 'featured cast') + ' · ★ ' + item.rating.toFixed(1) + '/5.';
    return tag + p.streaming + ' — ' + p.outro;
  }

  function buildTranscriptHtml(item, lang) {
    var p = getLangProfile(lang);
    return (
      '<p><strong>00:00 – 00:06 (' + escapeHtml(lang) + '):</strong> [Genre Score: ' + escapeHtml(item.genre) + '] ' + escapeHtml(p.presents) + ' — <em>' + escapeHtml(item.title) + '</em> (' + escapeHtml(item.year) + ').</p>' +
      '<p><strong>00:06 – 00:12:</strong> ' + escapeHtml(p.dir) + ' ' + escapeHtml(item.director) + '. ' + escapeHtml(item.synopsis) + '</p>' +
      '<p><strong>00:12 – 00:18:</strong> ' + escapeHtml(p.cast) + ': ' + escapeHtml((item.cast || []).join(', ') || 'featured cast') + '. Rated ' + escapeHtml(item.rating.toFixed(1)) + '/5 (' + escapeHtml(item.badge) + ').</p>' +
      '<p><strong>00:18 – 00:24:</strong> ' + escapeHtml(p.streaming) + ' — ' + escapeHtml(p.outro) + '</p>'
    );
  }

  function speakText(text, lang) {
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== 'function') return;
    try {
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(text);
      u.lang = getLangProfile(lang).code;
      u.rate = 0.98;
      global.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function stopSpeech() {
    if (global.speechSynthesis && typeof global.speechSynthesis.cancel === 'function') {
      try { global.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function createAudioEngine(preferStreamOnly, genre) {
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      var ctx = new AudioCtx();
      var masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      var streamDest = typeof ctx.createMediaStreamDestination === 'function' ? ctx.createMediaStreamDestination() : null;
      masterGain.connect(streamDest && preferStreamOnly ? streamDest : ctx.destination);

      var map = { action: [98, 146.83, 196, 293.66], thriller: [110, 130.81, 164.81, 246.94], mystery: [110, 130.81, 164.81, 246.94], crime: [110, 130.81, 164.81, 246.94], 'sci-fi': [87.31, 130.81, 174.61, 261.63] };
      var freqs = map[String(genre || '').toLowerCase()] || [110, 164.81, 220, 277.18];
      var oscs = freqs.map(function (freq, idx) {
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        g.gain.value = idx === 0 ? 0.14 : 0.045;
        osc.connect(g);
        g.connect(masterGain);
        osc.start();
        return osc;
      });

      return {
        stream: streamDest ? streamDest.stream : null,
        setPlaying: function (playing, muted) {
          if (ctx.state === 'suspended' && playing) ctx.resume().catch(function () {});
          masterGain.gain.setTargetAtTime(playing && !muted ? 0.12 : 0.0001, ctx.currentTime, 0.08);
        },
        dispose: function () {
          try { oscs.forEach(function (o) { o.stop(); }); ctx.close(); } catch (_) {}
        }
      };
    } catch (_) {
      return null;
    }
  }

  function strokeLine(ctx, x1, y1, x2, y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawMotifCinemaScene(ctx, w, h, item, t) {
    var p = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
    var a = p.accent || '#f20c18';
    var cx = w * 0.75, cy = h * 0.48, i;
    ctx.save();
    switch (item.motif) {
      case 'eclipse': {
        ctx.fillStyle = hexToRgba(a, 0.92); ctx.beginPath(); ctx.arc(cx, h * 0.34, 64, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.from || '#1c1208'; ctx.beginPath(); ctx.arc(cx - 10 + Math.sin(t * 0.35) * 8, h * 0.34 - 4, 56, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(15, 10, 4, 0.55)'; ctx.beginPath(); ctx.moveTo(0, h * 0.78);
        ctx.quadraticCurveTo(w * 0.3, h * 0.62, w * 0.62, h * 0.76); ctx.quadraticCurveTo(w * 0.85, h * 0.84, w, h * 0.7);
        ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
        var sx = ((t * 42) % (w + 120)) - 60, sy = h * 0.44 + Math.sin(t * 2) * 8;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
        strokeLine(ctx, sx - 24, sy, sx + 24, sy); strokeLine(ctx, sx - 10, sy - Math.sin(t * 14) * 10, sx, sy); strokeLine(ctx, sx, sy, sx + 10, sy - Math.sin(t * 14) * 10);
        break;
      }
      case 'crosshair':
        ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
        for (i = 0; i < w; i += 48) strokeLine(ctx, i, 0, i, h);
        ctx.strokeStyle = hexToRgba(a, 0.7); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, 92, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 52 + Math.sin(t * 3) * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = hexToRgba(a, 0.24); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 92, t * 1.8, t * 1.8 + 0.55); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fff';
        strokeLine(ctx, cx - 110, cy, cx - 65, cy); strokeLine(ctx, cx + 65, cy, cx + 110, cy);
        strokeLine(ctx, cx, cy - 110, cx, cy - 65); strokeLine(ctx, cx, cy + 65, cx, cy + 110);
        break;
      case 'corridor':
        for (i = 0; i < 6; i++) {
          var s = ((i / 6 + t * 0.22) % 1), rw = 40 + s * 320, rh = 30 + s * 240;
          ctx.strokeStyle = hexToRgba(a, (1 - s * 0.65) * 0.75); ctx.lineWidth = 2.2;
          ctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
        }
        break;
      case 'matrix':
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        [560, 620, 690, 750, 820, 880].forEach(function (tx, idx) { var th = 150 + (idx % 3) * 55; ctx.fillRect(tx, h - th - 52, 46, th); });
        for (i = 0; i < 14; i++) {
          var mx = 520 + i * 30, my = (t * (70 + (i % 4) * 24) + i * 55) % h;
          ctx.fillStyle = hexToRgba(a, 0.65); ctx.fillRect(mx, my, 3, 28);
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(mx, my + 30, 3, 6);
        }
        break;
      case 'noir':
        ctx.fillStyle = hexToRgba(a, 0.14);
        for (i = 0; i < 6; i++) {
          var y0 = 90 + i * 56;
          ctx.beginPath(); ctx.moveTo(w * 0.48, y0); ctx.lineTo(w, y0 - 40); ctx.lineTo(w, y0 - 16); ctx.lineTo(w * 0.48, y0 + 24); ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.2;
        for (i = 0; i < 28; i++) {
          var rx = (i * 47 + t * 140) % w, ry = (i * 39 + t * 320) % h;
          strokeLine(ctx, rx, ry, rx - 10, ry + 22);
        }
        break;
      case 'flame':
        for (i = 0; i < 24; i++) {
          ctx.fillStyle = i % 2 === 0 ? hexToRgba(a, 0.72) : 'rgba(253,224,71,0.6)';
          ctx.beginPath(); ctx.arc(w * 0.62 + Math.sin(t * 2 + i) * 110 + (i % 5) * 28, h - ((t * (65 + (i % 4) * 18) + i * 34) % (h - 80)), 3 + (i % 4) * 2, 0, Math.PI * 2); ctx.fill();
        }
        break;
      case 'horizon':
        ctx.fillStyle = hexToRgba(a, 0.7); ctx.beginPath(); ctx.arc(cx, h * 0.6, 74, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = hexToRgba(a, 0.45); ctx.lineWidth = 1.5;
        for (i = 0; i < 6; i++) { var ry2 = h * 0.6 + (((i / 6 + t * 0.35) % 1) * (h - h * 0.6 - 52)); strokeLine(ctx, 0, ry2, w, ry2); }
        break;
      case 'chevron':
        ctx.strokeStyle = hexToRgba(a, 0.65); ctx.lineWidth = 3;
        strokeLine(ctx, cx - 18, h * 0.52, cx - 230, h); strokeLine(ctx, cx + 18, h * 0.52, cx + 230, h);
        ctx.setLineDash([18, 16]); ctx.lineDashOffset = -t * 180; ctx.strokeStyle = '#fbbf24';
        strokeLine(ctx, cx, h * 0.52, cx, h); ctx.setLineDash([]);
        break;
      case 'crown':
        ctx.fillStyle = hexToRgba(a, 0.25); ctx.strokeStyle = a; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - 75, cy + 40); ctx.lineTo(cx - 58, cy - 36); ctx.lineTo(cx, cy + 4); ctx.lineTo(cx + 58, cy - 36); ctx.lineTo(cx + 75, cy + 40); ctx.closePath();
        ctx.fill(); ctx.stroke();
        break;
      case 'spotlight':
        var sw = Math.sin(t * 1.1) * 90;
        ctx.fillStyle = hexToRgba(a, 0.22); ctx.beginPath(); ctx.moveTo(w * 0.66, 44); ctx.lineTo(w * 0.5 + sw, h - 52); ctx.lineTo(w * 0.8 + sw, h - 52); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = hexToRgba(a, 0.65); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, h * 0.54, 48 + Math.sin(t * 3) * 10, 0, Math.PI * 2); ctx.stroke();
        break;
      case 'pillar':
        [620, 700, 780, 860].forEach(function (px, idx) { ctx.fillStyle = hexToRgba(a, 0.18 + idx * 0.05); ctx.fillRect(px, 120 + (idx % 2) * 35, 34, h - 172); });
        break;
      default:
        ctx.strokeStyle = hexToRgba(a, 0.75); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 84 + Math.sin(t * 1.2) * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(cx, cy, 146, 40, -0.3 + t * 0.1, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawScene(ctx, w, h, item, t, isPlaying, lang) {
    var p = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
    var prof = getLangProfile(lang);
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, p.from || '#0b0e14'); bg.addColorStop(0.55, p.via || '#1a2132'); bg.addColorStop(1, '#07090f');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    var gx = w * (0.72 + Math.sin(t * 0.5) * 0.06), gy = h * (0.4 + Math.cos(t * 0.45) * 0.07);
    var glow = ctx.createRadialGradient(gx, gy, 18, gx, gy, w * 0.56);
    glow.addColorStop(0, hexToRgba(p.accent, 0.36)); glow.addColorStop(0.55, hexToRgba(p.accent, 0.1)); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

    drawMotifCinemaScene(ctx, w, h, item, t);

    var scrim = ctx.createLinearGradient(0, 0, w * 0.68, 0);
    scrim.addColorStop(0, 'rgba(5,7,12,0.78)'); scrim.addColorStop(0.75, 'rgba(5,7,12,0.42)'); scrim.addColorStop(1, 'rgba(5,7,12,0)');
    ctx.fillStyle = scrim; ctx.fillRect(0, 0, w * 0.68, h);

    ctx.fillStyle = 'rgba(4,6,10,0.9)'; ctx.fillRect(0, 0, w, 46); ctx.fillRect(0, h - 54, w, 54);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '700 12px Inter, Segoe UI, sans-serif'; ctx.fillText(prof.presents, 34, 28);
    ctx.textAlign = 'right'; ctx.fillStyle = '#f59e0b'; ctx.fillText('★ ' + item.rating.toFixed(1) + '  ·  ' + (lang || item.language || 'English').toUpperCase(), w - 34, 28);
    ctx.textAlign = 'left';

    var lx = 46, maxW = w * 0.54;
    if (t < 6) {
      ctx.save(); ctx.globalAlpha = Math.min(1, t / 0.7);
      ctx.fillStyle = p.accent || '#f20c18'; ctx.font = '700 14px Inter, Segoe UI, sans-serif';
      ctx.fillText((item.type + ' · ' + item.genre + ' · ' + (item.language || 'English') + ' · ' + item.year).toUpperCase(), lx, 162);
      ctx.fillStyle = '#fff'; ctx.font = '800 44px Inter, Segoe UI, sans-serif';
      wrapLines(ctx, item.title, maxW, 2).forEach(function (l, i) { ctx.fillText(l, lx, 224 + i * 52); });
      ctx.fillStyle = 'rgba(226,232,240,0.92)'; ctx.font = '500 17px Inter, Segoe UI, sans-serif';
      ctx.fillText(prof.dir + ' ' + item.director + '  •  ' + item.duration, lx, 344);
      ctx.restore();
    } else if (t < 12) {
      ctx.fillStyle = '#f59e0b'; ctx.font = '700 13px Inter, Segoe UI, sans-serif'; ctx.fillText(prof.story, lx, 148);
      ctx.fillStyle = '#fff'; ctx.font = '800 28px Inter, Segoe UI, sans-serif'; ctx.fillText(item.title, lx, 190);
      ctx.fillStyle = 'rgba(241,245,249,0.94)'; ctx.font = '400 19px Inter, Segoe UI, sans-serif';
      wrapLines(ctx, item.synopsis, maxW + 30, 5).forEach(function (l, i) { ctx.fillText(l, lx, 236 + i * 30); });
    } else if (t < 18) {
      ctx.fillStyle = '#38bdf8'; ctx.font = '700 13px Inter, Segoe UI, sans-serif'; ctx.fillText(prof.cast, lx, 150);
      ctx.fillStyle = '#fff'; ctx.font = '800 30px Inter, Segoe UI, sans-serif'; ctx.fillText(item.title, lx, 194);
      ctx.fillStyle = 'rgba(241,245,249,0.95)'; ctx.font = '600 21px Inter, Segoe UI, sans-serif';
      (item.cast || []).slice(0, 3).forEach(function (actor, i) { ctx.fillText('•  ' + actor, lx, 244 + i * 36); });
      ctx.fillStyle = '#f59e0b'; ctx.font = '700 15px Inter, Segoe UI, sans-serif';
      ctx.fillText((item.tags || []).map(function (tag) { return '#' + tag; }).join('   '), lx, 384);
    } else {
      ctx.fillStyle = '#34d399'; ctx.font = '700 13px Inter, Segoe UI, sans-serif'; ctx.fillText(prof.streaming, lx, 158);
      ctx.fillStyle = '#fff'; ctx.font = '800 40px Inter, Segoe UI, sans-serif';
      wrapLines(ctx, item.title, maxW + 30, 2).forEach(function (l, i) { ctx.fillText(l, lx, 214 + i * 48); });
      ctx.fillStyle = 'rgba(226,232,240,0.92)'; ctx.font = '500 17px Inter, Segoe UI, sans-serif';
      wrapLines(ctx, prof.outro, maxW + 30, 2).forEach(function (l, i) { ctx.fillText(l, lx, 326 + i * 26); });
    }

    for (var b = 0; b < 24; b++) {
      var amp = isPlaying ? 4 + Math.abs(Math.sin(t * 4.5 + b * 0.6)) * 16 : 4;
      ctx.fillStyle = hexToRgba(p.accent, 0.8);
      ctx.fillRect(w - 34 - (24 - b) * 8, h - 27 - amp / 2, 4, amp);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(34, h - 29, w - 270, 4);
    ctx.fillStyle = p.accent || '#f20c18'; ctx.fillRect(34, h - 29, (w - 270) * Math.min(1, Math.max(0, t / DURATION_SEC)), 4);
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.font = '600 12px Inter, Segoe UI, sans-serif';
    var sec = Math.floor(t);
    ctx.fillText('00:' + (sec < 10 ? '0' : '') + sec + ' / 00:' + DURATION_SEC + '  ·  ' + (lang || item.language || 'English'), 34, h - 10);
  }

  function ensureDialogElement() {
    var existing = document.getElementById(DIALOG_ID);
    if (existing) return existing;
    var dialog = document.createElement('dialog');
    dialog.id = DIALOG_ID;
    dialog.className = 'ff-player-dialog';
    dialog.setAttribute('aria-labelledby', 'ffPlayerTitle');
    dialog.setAttribute('closedby', 'any');

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      var pressedOut = false;
      var outside = function (e) {
        var r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialog.addEventListener('pointerdown', function (e) { pressedOut = outside(e); });
      dialog.addEventListener('pointerup', function (e) { if (pressedOut && outside(e)) dialog.close(); });
    }

    dialog.addEventListener('close', function () {
      dialog.returnValue = '';
      stopActivePlayback();
      dialog.innerHTML = '';
    });
    document.body.appendChild(dialog);
    return dialog;
  }

  function stopActivePlayback() {
    stopSpeech();
    if (!activeSession) return;
    if (activeSession.rafId) global.cancelAnimationFrame(activeSession.rafId);
    if (activeSession.loadTimeoutId) global.clearTimeout(activeSession.loadTimeoutId);
    if (activeSession.videoEl) {
      try { activeSession.videoEl.pause(); activeSession.videoEl.srcObject = null; } catch (_) {}
    }
    if (activeSession.stream) {
      try { activeSession.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
    }
    if (activeSession.audio) activeSession.audio.dispose();
    activeSession = null;
  }

  function open(item, requestedYoutubeId) {
    if (!item || typeof document === 'undefined') return;
    stopActivePlayback();

    var catalogApi = global.FunFusionCatalog;
    var dialog = ensureDialogElement();
    var allLangs = catalogApi && typeof catalogApi.getLanguages === 'function'
      ? catalogApi.getLanguages()
      : Object.keys(LANG_DATA);
    var initialLang = item.language && LANG_DATA[item.language] ? item.language : 'English';

    var verifiedVideos = catalogApi && typeof catalogApi.getVerifiedVideos === 'function'
      ? catalogApi.getVerifiedVideos(item)
      : [];
    var requestedClean = sanitizeYoutubeId(requestedYoutubeId);
    var initialVideo = null;
    if (requestedClean) {
      initialVideo = verifiedVideos.find(function (v) { return v.youtubeId === requestedClean; }) || {
        youtubeId: requestedClean,
        title: item.title + ' — Official Video',
        category: 'Official Trailer',
        channel: 'YouTube'
      };
    } else if (verifiedVideos.length > 0) {
      initialVideo = verifiedVideos[0];
    }

    var relatedCatalog = catalogApi && typeof catalogApi.getRelatedCatalogVideos === 'function'
      ? catalogApi.getRelatedCatalogVideos(item, 6)
      : [];

    var searchUrl = function (topic, lang) {
      if (catalogApi && typeof catalogApi.buildYoutubeSearchUrl === 'function') {
        return catalogApi.buildYoutubeSearchUrl(item, topic);
      }
      return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(item.title + ' ' + item.year + ' ' + lang + ' ' + topic);
    };

    var buildYoutubeWatchUrl = function (vid) {
      if (vid && sanitizeYoutubeId(vid.youtubeId)) {
        return 'https://www.youtube.com/watch?v=' + encodeURIComponent(vid.youtubeId);
      }
      return searchUrl('official trailer', initialLang);
    };

    var buildYoutubeEmbedUrl = function (videoId) {
      return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?rel=0&modestbranding=1&playsinline=1';
    };

    var initialMode = initialVideo ? 'youtube' : 'preview';

    dialog.innerHTML =
      '<div class="ff-player-shell">' +
        '<header class="ff-player-head">' +
          '<div class="ff-player-heading">' +
            '<span class="ff-player-eyebrow">' + escapeHtml(item.type) + ' · ' + escapeHtml(item.genre) + ' · ' + escapeHtml(initialLang) + ' · ' + escapeHtml(item.year) + '</span>' +
            '<h1 id="ffPlayerTitle" class="ff-player-title">' + escapeHtml(item.title) + '</h1>' +
          '</div>' +
          '<div class="ff-player-head-actions">' +
            (initialVideo
              ? '<button type="button" id="ffPlayerModeBtn" class="ff-player-btn ff-player-mode-btn" data-ff-player="toggle-mode">' +
                  (initialMode === 'youtube' ? 'Switch to Offline Preview' : 'Watch Official Video') +
                '</button>'
              : '') +
            '<a id="ffPlayerTrailerLink" href="' + escapeHtml(buildYoutubeWatchUrl(initialVideo)) + '" target="_blank" rel="noopener noreferrer" class="ff-player-btn ff-player-trailer-link">' +
              (initialVideo ? 'Watch on YouTube ↗' : 'Find Official Trailer ↗') +
            '</a>' +
            '<button type="button" class="ff-player-close ff-icon" data-ff-player="close" aria-label="Close video player" autofocus></button>' +
          '</div>' +
        '</header>' +

        '<div class="ff-player-stage">' +
          '<div id="ffYtContainer" class="ff-yt-wrap"' + (initialMode === 'youtube' ? '' : ' hidden') + '>' +
            '<div id="ffYtLoader" class="ff-yt-status" aria-live="polite">' +
              '<span class="ff-yt-spinner" aria-hidden="true"></span>' +
              '<span id="ffYtStatusText">Loading privacy-enhanced YouTube player…</span>' +
            '</div>' +
            '<iframe id="ffPlayerYtIframe" class="ff-yt-iframe" title="Official video player" loading="eager" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
          '</div>' +
          '<video id="ffPlayerVideo" class="ff-player-video" controls playsinline' + (initialMode === 'preview' ? '' : ' hidden') + '></video>' +
          '<canvas id="ffPlayerCanvas" class="ff-player-canvas" width="960" height="540" aria-hidden="true"' + (initialMode === 'preview' ? '' : ' hidden') + '></canvas>' +
          '<p id="ffPlayerCaptions" class="ff-player-captions" aria-live="off"' + (initialMode === 'preview' ? '' : ' hidden') + '></p>' +
        '</div>' +

        '<div id="ffYtNoticeBar" class="ff-player-yt-bar"' + (initialMode === 'youtube' ? '' : ' hidden') + '>' +
          '<span id="ffYtActiveMeta" class="ff-player-yt-meta"></span>' +
          '<div class="ff-player-yt-bar-actions">' +
            '<button type="button" class="ff-player-btn" data-ff-player="use-preview">Offline Canvas Preview</button>' +
          '</div>' +
        '</div>' +

        '<div id="ffPlayerControlsWrap" class="ff-player-controls"' + (initialMode === 'preview' ? '' : ' hidden') + '>' +
          '<div class="ff-player-scrub-row">' +
            '<label for="ffPlayerScrub" class="sr-only">Seek preview timeline</label>' +
            '<input id="ffPlayerScrub" class="ff-player-scrub" type="range" min="0" max="' + DURATION_SEC + '" step="0.5" value="0" />' +
            '<span id="ffPlayerTimeLabel" class="ff-player-time">00:00 / 00:' + DURATION_SEC + '</span>' +
          '</div>' +
          '<div class="ff-player-controls-row">' +
            '<div class="ff-player-transport">' +
              '<button type="button" class="ff-player-btn ff-player-btn--primary" data-ff-player="toggle-play" aria-pressed="true">Pause</button>' +
              '<button type="button" class="ff-player-btn" data-ff-player="restart">Restart</button>' +
              '<button type="button" class="ff-player-btn" data-ff-player="toggle-mute" aria-pressed="false">Mute Audio</button>' +
              '<button type="button" class="ff-player-btn" data-ff-player="toggle-captions" aria-pressed="true">Captions: On</button>' +
              '<button type="button" class="ff-player-btn" data-ff-player="toggle-voice" aria-pressed="false">Voice: Off</button>' +
              '<select id="ffPlayerLang" class="ff-player-select" name="playerLanguage" aria-label="Video language">' +
                allLangs.map(function (l) {
                  return '<option value="' + escapeHtml(l) + '"' + (l === initialLang ? ' selected' : '') + '>' + escapeHtml(getLangProfile(l).native) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
            '<div class="ff-player-chapters" role="group" aria-label="Preview chapters">' +
              CHAPTERS.map(function (ch, idx) {
                return '<button type="button" class="ff-player-chapter' + (idx === 0 ? ' is-active' : '') + '" data-ff-player="chapter" data-start="' + ch.start + '">' + escapeHtml(ch.label) + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<section id="ffPlayerRelatedRoot" class="ff-player-related" aria-label="Official videos and related clips"></section>' +

        '<details class="ff-player-transcript"><summary>View Interactive Preview Transcript</summary>' +
          '<div id="ffPlayerTranscriptBody" class="ff-player-transcript-body">' + buildTranscriptHtml(item, initialLang) + '</div>' +
        '</details>' +
      '</div>';

    var ytContainerEl = dialog.querySelector('#ffYtContainer');
    var ytLoaderEl = dialog.querySelector('#ffYtLoader');
    var ytStatusTextEl = dialog.querySelector('#ffYtStatusText');
    var ytIframeEl = dialog.querySelector('#ffPlayerYtIframe');
    var ytNoticeBarEl = dialog.querySelector('#ffYtNoticeBar');
    var ytActiveMetaEl = dialog.querySelector('#ffYtActiveMeta');
    var modeBtn = dialog.querySelector('#ffPlayerModeBtn');
    var controlsWrapEl = dialog.querySelector('#ffPlayerControlsWrap');
    var relatedRootEl = dialog.querySelector('#ffPlayerRelatedRoot');

    var videoEl = dialog.querySelector('#ffPlayerVideo');
    var canvasEl = dialog.querySelector('#ffPlayerCanvas');
    var captionsEl = dialog.querySelector('#ffPlayerCaptions');
    var scrubEl = dialog.querySelector('#ffPlayerScrub');
    var timeLabelEl = dialog.querySelector('#ffPlayerTimeLabel');
    var transcriptBodyEl = dialog.querySelector('#ffPlayerTranscriptBody');
    var trailerLinkEl = dialog.querySelector('#ffPlayerTrailerLink');
    var langSelectEl = dialog.querySelector('#ffPlayerLang');
    var playBtn = dialog.querySelector('[data-ff-player="toggle-play"]');
    var muteBtn = dialog.querySelector('[data-ff-player="toggle-mute"]');
    var captionsBtn = dialog.querySelector('[data-ff-player="toggle-captions"]');
    var voiceBtn = dialog.querySelector('[data-ff-player="toggle-voice"]');
    var chapterBtns = Array.prototype.slice.call(dialog.querySelectorAll('[data-ff-player="chapter"]'));

    var ctx = canvasEl.getContext('2d');
    var supportsCapture = typeof canvasEl.captureStream === 'function';
    var audio = createAudioEngine(supportsCapture, item.genre);

    var state = {
      mode: initialMode,
      activeVideo: initialVideo,
      verifiedVideos: verifiedVideos,
      relatedCatalog: relatedCatalog,
      relatedFilter: 'All',
      isPlaying: initialMode === 'preview',
      isMuted: false,
      showCaptions: true,
      voiceEnabled: false,
      lastSpokenChapter: -1,
      language: initialLang,
      elapsedSec: 0,
      lastFrameTs: performance.now(),
      rafId: 0,
      loadTimeoutId: 0,
      videoEl: videoEl,
      audio: audio,
      stream: null
    };
    activeSession = state;

    function formatTime(s) {
      var sec = Math.floor(Math.max(0, s));
      return '00:' + (sec < 10 ? '0' : '') + sec;
    }

    function loadYoutubeClip(videoObj) {
      if (!videoObj || !sanitizeYoutubeId(videoObj.youtubeId)) return;
      state.activeVideo = videoObj;
      state.mode = 'youtube';
      stopSpeech();
      if (state.audio) state.audio.setPlaying(false, true);
      state.isPlaying = false;
      if (!videoEl.hidden) { try { videoEl.pause(); } catch (_) {} }

      ytContainerEl.hidden = false;
      ytNoticeBarEl.hidden = false;
      videoEl.hidden = true;
      canvasEl.hidden = true;
      captionsEl.hidden = true;
      controlsWrapEl.hidden = true;

      if (modeBtn) modeBtn.textContent = 'Switch to Offline Preview';
      trailerLinkEl.href = buildYoutubeWatchUrl(videoObj);
      trailerLinkEl.textContent = 'Watch on YouTube ↗';
      ytActiveMetaEl.innerHTML = '<strong>' + escapeHtml(videoObj.category) + ':</strong> ' + escapeHtml(videoObj.title) + ' · ' + escapeHtml(videoObj.channel);

      if (state.loadTimeoutId) global.clearTimeout(state.loadTimeoutId);
      ytStatusTextEl.textContent = 'Loading official video from YouTube…';
      ytLoaderEl.hidden = false;
      ytIframeEl.title = videoObj.title || item.title;
      ytIframeEl.src = buildYoutubeEmbedUrl(videoObj.youtubeId);

      state.loadTimeoutId = global.setTimeout(function () {
        if (activeSession === state && !ytLoaderEl.hidden) {
          ytStatusTextEl.textContent = 'YouTube embed taking longer than usual. Use Watch on YouTube ↗ or Offline Preview below.';
        }
      }, 6500);

      renderRelatedSection();
    }

    function activatePreviewMode() {
      state.mode = 'preview';
      if (state.loadTimeoutId) global.clearTimeout(state.loadTimeoutId);
      ytIframeEl.src = 'about:blank';
      ytContainerEl.hidden = true;
      ytNoticeBarEl.hidden = true;
      controlsWrapEl.hidden = false;
      captionsEl.hidden = !state.showCaptions;
      if (modeBtn) modeBtn.textContent = 'Watch Official Video';

      if (supportsCapture) {
        if (!state.stream) {
          var videoStream = canvasEl.captureStream(30);
          if (audio && audio.stream) audio.stream.getAudioTracks().forEach(function (t) { videoStream.addTrack(t); });
          state.stream = videoStream;
          videoEl.srcObject = videoStream;
        }
        videoEl.hidden = false;
        canvasEl.hidden = true;
        videoEl.muted = state.isMuted;
        var playPromise = videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function () {
            videoEl.muted = true; state.isMuted = true;
            muteBtn.textContent = 'Unmute Audio'; muteBtn.setAttribute('aria-pressed', 'true');
            videoEl.play().catch(function () {});
          });
        }
      } else {
        videoEl.hidden = true;
        canvasEl.hidden = false;
      }

      syncPlaybackState(true);
      renderRelatedSection();
    }

    ytIframeEl.addEventListener('load', function () {
      if (activeSession === state && ytIframeEl.src && ytIframeEl.src.indexOf('youtube-nocookie.com') !== -1) {
        if (state.loadTimeoutId) global.clearTimeout(state.loadTimeoutId);
        ytLoaderEl.hidden = true;
      }
    });

    ytIframeEl.addEventListener('error', function () {
      if (activeSession !== state) return;
      ytStatusTextEl.textContent = 'Embedded video failed to load. Switching to offline preview or use Watch on YouTube ↗.';
      ytLoaderEl.hidden = false;
    });

    function renderRelatedSection() {
      if (!relatedRootEl) return;
      var cats = ['All', 'Trailers & Teasers', 'Songs & OST', 'Behind the Scenes', 'Interviews', 'Related Picks'];
      var catsHtml = cats.map(function (c) {
        return '<button type="button" class="ff-related-tab' + (state.relatedFilter === c ? ' is-active' : '') + '" data-ff-player="filter-related" data-filter="' + escapeHtml(c) + '">' + escapeHtml(c) + '</button>';
      }).join('');

      var filteredVideos = state.verifiedVideos.filter(function (v) {
        if (state.relatedFilter === 'All') return true;
        if (state.relatedFilter === 'Trailers & Teasers') return /trailer|teaser/i.test(v.category);
        if (state.relatedFilter === 'Songs & OST') return /song|ost|music/i.test(v.category);
        if (state.relatedFilter === 'Behind the Scenes') return /behind|featurette|promo/i.test(v.category);
        if (state.relatedFilter === 'Interviews') return /interview/i.test(v.category);
        return false;
      });

      var verifiedCardsHtml = filteredVideos.map(function (v) {
        var isActive = state.mode === 'youtube' && state.activeVideo && state.activeVideo.youtubeId === v.youtubeId;
        var thumbUrl = 'https://i.ytimg.com/vi/' + encodeURIComponent(v.youtubeId) + '/mqdefault.jpg';
        return (
          '<button type="button" class="ff-related-card' + (isActive ? ' is-active' : '') + '" data-ff-player="play-yt" data-yt-id="' + escapeHtml(v.youtubeId) + '">' +
            '<span class="ff-related-thumb">' +
              '<img class="ff-poster-img" src="' + escapeHtml(thumbUrl) + '" alt="' + escapeHtml(v.title) + '" loading="lazy" referrerpolicy="no-referrer" />' +
              '<span class="ff-related-badge">' + escapeHtml(v.category) + '</span>' +
            '</span>' +
            '<span class="ff-related-info">' +
              '<strong>' + escapeHtml(v.title) + '</strong>' +
              '<small>' + escapeHtml(v.channel) + '</small>' +
            '</span>' +
          '</button>'
        );
      }).join('');

      var showCatalog = state.relatedFilter === 'All' || state.relatedFilter === 'Related Picks';
      var relatedTitleCardsHtml = showCatalog ? state.relatedCatalog.map(function (entry) {
        var rel = entry.item;
        var hasVid = Boolean(entry.primaryVideo && entry.primaryVideo.youtubeId);
        return (
          '<button type="button" class="ff-related-card ff-related-card--catalog" data-ff-player="switch-item" data-item-id="' + escapeHtml(rel.id) + '">' +
            '<span class="ff-related-thumb ff-related-thumb--catalog">' +
              (catalogApi && typeof catalogApi.renderPosterVisual === 'function' ? catalogApi.renderPosterVisual(rel) : '') +
              '<span class="ff-related-badge">' + escapeHtml(hasVid ? entry.primaryVideo.category : rel.genre) + '</span>' +
            '</span>' +
            '<span class="ff-related-info">' +
              '<strong>' + escapeHtml(rel.title) + ' (' + escapeHtml(rel.year) + ')</strong>' +
              '<small>' + escapeHtml(hasVid ? entry.primaryVideo.channel : rel.language + ' · Interactive Preview') + '</small>' +
            '</span>' +
          '</button>'
        );
      }).join('') : '';

      var matchingTopics = PROMO_SEARCH_TOPICS.filter(function (t) {
        if (state.relatedFilter === 'All') return true;
        if (state.relatedFilter === 'Trailers & Teasers') return t.filterCat === 'Trailers';
        if (state.relatedFilter === 'Songs & OST') return t.filterCat === 'Songs';
        if (state.relatedFilter === 'Behind the Scenes') return t.filterCat === 'BTS';
        if (state.relatedFilter === 'Interviews') return t.filterCat === 'Interviews';
        return false;
      });

      var searchLinksHtml = matchingTopics.map(function (t) {
        return (
          '<a href="' + escapeHtml(searchUrl(t.query, state.language)) + '" target="_blank" rel="noopener noreferrer" class="ff-related-link-chip">' +
            escapeHtml(t.key) + ' on YouTube ↗' +
          '</a>'
        );
      }).join('');

      relatedRootEl.innerHTML =
        '<div class="ff-related-head">' +
          '<h2 class="ff-related-title">Trailers, Songs, BTS &amp; Related Videos</h2>' +
          '<div class="ff-related-tabs" role="group" aria-label="Filter related videos">' + catsHtml + '</div>' +
        '</div>' +
        (verifiedCardsHtml || relatedTitleCardsHtml
          ? '<div class="ff-related-grid">' + verifiedCardsHtml + relatedTitleCardsHtml + '</div>'
          : '<p class="ff-related-empty">No pre-verified embeds in this category yet. Use the official YouTube channel searches below or configure API keys in <code>.env</code>.</p>') +
        (searchLinksHtml ? '<div class="ff-related-links">' + searchLinksHtml + '</div>' : '');
    }

    function syncPlayUi() {
      playBtn.textContent = state.isPlaying ? 'Pause' : (state.elapsedSec >= DURATION_SEC ? 'Replay' : 'Play');
      playBtn.setAttribute('aria-pressed', state.isPlaying ? 'true' : 'false');
    }

    function getChapterIndex(sec) {
      var idx = 0;
      for (var i = 0; i < CHAPTERS.length; i++) if (sec >= CHAPTERS[i].start) idx = i;
      return idx;
    }

    function syncPlaybackState(playing) {
      state.isPlaying = playing;
      state.lastFrameTs = performance.now();
      if (!playing) stopSpeech();
      if (!videoEl.hidden) (playing ? videoEl.play().catch(function () {}) : videoEl.pause());
      if (audio) audio.setPlaying(playing && state.mode === 'preview', state.isMuted);
      syncPlayUi();
    }

    function syncChapters() {
      var activeIdx = getChapterIndex(state.elapsedSec);
      chapterBtns.forEach(function (btn, idx) { btn.classList.toggle('is-active', idx === activeIdx); });
      if (state.mode === 'preview' && state.voiceEnabled && state.isPlaying && activeIdx !== state.lastSpokenChapter) {
        state.lastSpokenChapter = activeIdx;
        speakText(getCaptionForTime(item, state.elapsedSec, state.language), state.language);
      }
    }

    function tick(now) {
      if (activeSession !== state) return;
      var dt = Math.min(0.1, (now - state.lastFrameTs) / 1000);
      state.lastFrameTs = now;
      if (state.mode === 'preview') {
        if (state.isPlaying) {
          state.elapsedSec += dt;
          if (state.elapsedSec >= DURATION_SEC) {
            state.elapsedSec = DURATION_SEC;
            syncPlaybackState(false);
          }
        }
        drawScene(ctx, canvasEl.width, canvasEl.height, item, state.elapsedSec, state.isPlaying, state.language);
        if (scrubEl && document.activeElement !== scrubEl) {
          scrubEl.value = String(state.elapsedSec.toFixed(1));
        }
        if (timeLabelEl) {
          timeLabelEl.textContent = formatTime(state.elapsedSec) + ' / 00:' + DURATION_SEC;
        }
        if (state.showCaptions) {
          var nextCap = getCaptionForTime(item, state.elapsedSec, state.language);
          if (captionsEl.textContent !== nextCap) captionsEl.textContent = nextCap;
        }
        syncChapters();
      }
      state.rafId = global.requestAnimationFrame(tick);
    }

    drawScene(ctx, canvasEl.width, canvasEl.height, item, 0, true, state.language);
    captionsEl.textContent = getCaptionForTime(item, 0, state.language);
    renderRelatedSection();

    if (initialMode === 'youtube') {
      loadYoutubeClip(initialVideo);
    } else {
      activatePreviewMode();
    }

    state.rafId = global.requestAnimationFrame(tick);

    // Fetch live server videos if running under HTTP server (captures TMDB/YouTube sync updates)
    try {
      var loc = global.location;
      if (loc && (loc.protocol === 'http:' || loc.protocol === 'https:') && typeof global.fetch === 'function') {
        global.fetch('/api/catalog/' + encodeURIComponent(item.id) + '/videos', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store'
        })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (data) {
            if (activeSession !== state || !data || !data.ok) return;
            if (Array.isArray(data.videos) && data.videos.length) {
              state.verifiedVideos = data.videos;
              renderRelatedSection();
            }
          })
          .catch(function () {});
      }
    } catch (_) {}

    if (scrubEl) {
      scrubEl.addEventListener('input', function () {
        if (activeSession !== state) return;
        state.elapsedSec = Math.min(DURATION_SEC, Math.max(0, Number(scrubEl.value) || 0));
        state.lastSpokenChapter = -1;
        drawScene(ctx, canvasEl.width, canvasEl.height, item, state.elapsedSec, state.isPlaying, state.language);
        syncChapters();
      });
    }

    videoEl.addEventListener('pause', function () {
      if (activeSession === state && state.mode === 'preview' && state.isPlaying) {
        state.isPlaying = false; stopSpeech();
        if (audio) audio.setPlaying(false, state.isMuted);
        syncPlayUi();
      }
    });
    videoEl.addEventListener('play', function () {
      if (activeSession === state && state.mode === 'preview') {
        if (state.elapsedSec >= DURATION_SEC) state.elapsedSec = 0;
        state.isPlaying = true; state.lastFrameTs = performance.now();
        if (audio) audio.setPlaying(true, state.isMuted);
        syncPlayUi();
      }
    });
    videoEl.addEventListener('volumechange', function () {
      if (activeSession !== state) return;
      state.isMuted = videoEl.muted;
      muteBtn.textContent = state.isMuted ? 'Unmute Audio' : 'Mute Audio';
      muteBtn.setAttribute('aria-pressed', state.isMuted ? 'true' : 'false');
      if (audio) audio.setPlaying(state.isPlaying && state.mode === 'preview', state.isMuted);
    });

    dialog.querySelector('.ff-player-shell').addEventListener('click', function (event) {
      var btn = event.target.closest('[data-ff-player]');
      if (!btn) return;
      var action = btn.getAttribute('data-ff-player');

      if (action === 'close') {
        dialog.close();
      } else if (action === 'toggle-mode') {
        if (state.mode === 'youtube') activatePreviewMode();
        else if (state.activeVideo) loadYoutubeClip(state.activeVideo);
      } else if (action === 'use-preview') {
        activatePreviewMode();
      } else if (action === 'play-yt') {
        var yid = btn.getAttribute('data-yt-id');
        var found = state.verifiedVideos.find(function (v) { return v.youtubeId === yid; });
        if (found) loadYoutubeClip(found);
      } else if (action === 'filter-related') {
        state.relatedFilter = btn.getAttribute('data-filter') || 'All';
        renderRelatedSection();
      } else if (action === 'switch-item') {
        var targetId = btn.getAttribute('data-item-id');
        var nextItem = catalogApi && typeof catalogApi.getById === 'function' ? catalogApi.getById(targetId) : null;
        if (nextItem) open(nextItem);
      } else if (action === 'toggle-play') {
        if (state.elapsedSec >= DURATION_SEC) { state.elapsedSec = 0; state.lastSpokenChapter = -1; }
        syncPlaybackState(!state.isPlaying);
      } else if (action === 'restart') {
        state.elapsedSec = 0; state.lastSpokenChapter = -1; syncPlaybackState(true);
      } else if (action === 'toggle-mute') {
        state.isMuted = !state.isMuted;
        if (!videoEl.hidden) videoEl.muted = state.isMuted;
        muteBtn.textContent = state.isMuted ? 'Unmute Audio' : 'Mute Audio';
        muteBtn.setAttribute('aria-pressed', state.isMuted ? 'true' : 'false');
        if (audio) audio.setPlaying(state.isPlaying && state.mode === 'preview', state.isMuted);
      } else if (action === 'toggle-captions') {
        state.showCaptions = !state.showCaptions;
        captionsEl.hidden = !state.showCaptions;
        captionsBtn.textContent = state.showCaptions ? 'Captions: On' : 'Captions: Off';
        captionsBtn.setAttribute('aria-pressed', state.showCaptions ? 'true' : 'false');
      } else if (action === 'toggle-voice') {
        state.voiceEnabled = !state.voiceEnabled;
        state.lastSpokenChapter = -1;
        voiceBtn.textContent = state.voiceEnabled ? 'Voice: On' : 'Voice: Off';
        voiceBtn.setAttribute('aria-pressed', state.voiceEnabled ? 'true' : 'false');
        if (state.voiceEnabled && state.isPlaying) {
          state.lastSpokenChapter = getChapterIndex(state.elapsedSec);
          speakText(getCaptionForTime(item, state.elapsedSec, state.language), state.language);
        } else {
          stopSpeech();
        }
      } else if (action === 'chapter') {
        state.elapsedSec = Number(btn.getAttribute('data-start')) || 0;
        state.lastSpokenChapter = -1;
        syncPlaybackState(true);
        syncChapters();
      }
    });

    langSelectEl.addEventListener('change', function () {
      state.language = langSelectEl.value || initialLang;
      state.lastSpokenChapter = -1;
      transcriptBodyEl.innerHTML = buildTranscriptHtml(item, state.language);
      captionsEl.textContent = getCaptionForTime(item, state.elapsedSec, state.language);
      if (!state.activeVideo) {
        trailerLinkEl.href = searchUrl('official trailer', state.language);
      }
      renderRelatedSection();
      if (state.mode === 'preview' && state.voiceEnabled && state.isPlaying) {
        state.lastSpokenChapter = getChapterIndex(state.elapsedSec);
        speakText(getCaptionForTime(item, state.elapsedSec, state.language), state.language);
      }
    });

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  global.FunFusionPlayer = {
    open: open,
    close: function () {
      var dialog = document.getElementById(DIALOG_ID);
      if (dialog && dialog.open) dialog.close();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
