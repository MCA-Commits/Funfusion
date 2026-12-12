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

  var LANGUAGE_PROFILES = {
    English: {
      code: 'en-US',
      native: 'English',
      presents: 'FUNFUSION ORIGINALS PRESENTS',
      storyLabel: 'THE STORY',
      castLabel: 'STARRING',
      streamingLabel: 'NOW STREAMING ON FUNFUSION',
      directedBy: 'Directed by',
      outro: 'Add to Watchlist, rate, and share your review.'
    },
    Tamil: {
      code: 'ta-IN',
      native: 'தமிழ் (Tamil)',
      presents: 'ஃபன்ஃபியூஷன் வழங்கும் (TAMIL)',
      storyLabel: 'கதைச் சுருக்கம் · STORY',
      castLabel: 'நடிப்பு · STARRING',
      streamingLabel: 'இப்போது ஸ்ட்ரீமிங் · NOW STREAMING',
      directedBy: 'இயக்கம் / Directed by',
      outro: 'Watchlist-ல் சேர்த்து உங்கள் விமர்சனத்தைப் பகிருங்கள்.'
    },
    Hindi: {
      code: 'hi-IN',
      native: 'हिन्दी (Hindi)',
      presents: 'फनफ्यूज़न ओरिजिनल्स (HINDI)',
      storyLabel: 'कहानी · THE STORY',
      castLabel: 'मुख्य कलाकार · STARRING',
      streamingLabel: 'अब स्ट्रीमिंग · NOW STREAMING',
      directedBy: 'निर्देशक / Directed by',
      outro: 'वॉचलिस्ट में जोड़ें और अपनी समीक्षा साझा करें।'
    },
    Telugu: {
      code: 'te-IN',
      native: 'తెలుగు (Telugu)',
      presents: 'ఫన్‌ఫ్యూజన్ సమర్పణ (TELUGU)',
      storyLabel: 'కథ · THE STORY',
      castLabel: 'తారాగణం · STARRING',
      streamingLabel: 'ఇప్పుడు స్ట్రీమింగ్ · NOW STREAMING',
      directedBy: 'దర్శకత్వం / Directed by',
      outro: 'Watchlist లో చేర్చి మీ రివ్యూను పంచుకోండి.'
    },
    Malayalam: {
      code: 'ml-IN',
      native: 'മലയാളം (Malayalam)',
      presents: 'ഫൺഫ്യൂഷൻ ഒറിജിനൽസ് (MALAYALAM)',
      storyLabel: 'കഥ · THE STORY',
      castLabel: 'അഭിനേതാക്കൾ · STARRING',
      streamingLabel: 'ഇപ്പോൾ സ്ട്രീമിംഗ് · NOW STREAMING',
      directedBy: 'സംവിധാനം / Directed by',
      outro: 'Watchlist-ൽ ചേർത്ത് നിങ്ങളുടെ റിവ്യൂ പങ്കിടൂ.'
    },
    Kannada: {
      code: 'kn-IN',
      native: 'ಕನ್ನಡ (Kannada)',
      presents: 'ಫನ್‌ಫ್ಯೂಷನ್ ಪ್ರಸ್ತುತಿ (KANNADA)',
      storyLabel: 'ಕಥೆ · THE STORY',
      castLabel: 'ತಾರಾಗಣ · STARRING',
      streamingLabel: 'ಈಗ ಸ್ಟ್ರೀಮಿಂಗ್ · NOW STREAMING',
      directedBy: 'ನಿರ್ದೇಶನ / Directed by',
      outro: 'Watchlist ಗೆ ಸೇರಿಸಿ ಮತ್ತು ನಿಮ್ಮ ವಿಮರ್ಶೆಯನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.'
    },
    Korean: {
      code: 'ko-KR',
      native: '한국어 (Korean)',
      presents: '펀퓨전 오리지널 (KOREAN)',
      storyLabel: '줄거리 · THE STORY',
      castLabel: '출연 · STARRING',
      streamingLabel: '지금 스트리밍 중 · NOW STREAMING',
      directedBy: '감독 / Directed by',
      outro: '관심 목록에 추가하고 리뷰를 남겨보세요.'
    },
    Japanese: {
      code: 'ja-JP',
      native: '日本語 (Japanese)',
      presents: 'ファンフュージョン提供 (JAPANESE)',
      storyLabel: 'ストーリー · THE STORY',
      castLabel: '出演 · STARRING',
      streamingLabel: '配信中 · NOW STREAMING',
      directedBy: '監督 / Directed by',
      outro: 'ウォッチリストに追加してレビューを共有しましょう。'
    },
    Spanish: {
      code: 'es-ES',
      native: 'Español (Spanish)',
      presents: 'FUNFUSION PRESENTA (ESPAÑOL)',
      storyLabel: 'LA HISTORIA · STORY',
      castLabel: 'REPARTO · STARRING',
      streamingLabel: 'DISPONIBLE AHORA · STREAMING',
      directedBy: 'Dirigida por',
      outro: 'Añádela a tu lista y comparte tu reseña.'
    },
    French: {
      code: 'fr-FR',
      native: 'Français (French)',
      presents: 'FUNFUSION PRÉSENTE (FRANÇAIS)',
      storyLabel: 'L’HISTOIRE · STORY',
      castLabel: 'AVEC · STARRING',
      streamingLabel: 'EN STREAMING · NOW STREAMING',
      directedBy: 'Réalisé par',
      outro: 'Ajoutez à votre liste et partagez votre avis.'
    }
  };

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

  function getLangProfile(lang) {
    return LANGUAGE_PROFILES[lang] || LANGUAGE_PROFILES.English;
  }

  function getAvailableLanguages() {
    if (global.FunFusionCatalog && typeof global.FunFusionCatalog.getLanguages === 'function') {
      return global.FunFusionCatalog.getLanguages();
    }
    return Object.keys(LANGUAGE_PROFILES);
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

  function getCaptionForTime(item, sec, lang) {
    var profile = getLangProfile(lang);
    var tag = '[' + (lang || item.language || 'English') + '] ';
    if (sec < 6) {
      return tag + profile.presents + ' — "' + item.title + '" (' + item.year + ', ' + item.genre + ').';
    }
    if (sec < 12) {
      return tag + profile.directedBy + ' ' + item.director + ': ' + item.synopsis;
    }
    if (sec < 18) {
      var castStr = (item.cast || []).join(', ');
      return tag + profile.castLabel + ': ' + (castStr || 'featured cast') + ' · ★ ' + item.rating.toFixed(1) + '/5.';
    }
    return tag + profile.streamingLabel + ' — ' + profile.outro;
  }

  function buildTranscriptHtml(item, lang) {
    var castStr = (item.cast || []).join(', ');
    var profile = getLangProfile(lang);
    return (
      '<p><strong>00:00 – 00:06 (' + escapeHtml(lang) + '):</strong> [Genre Score: ' + escapeHtml(item.genre) + '] ' +
        escapeHtml(profile.presents) + ' — <em>' + escapeHtml(item.title) + '</em> (' + escapeHtml(item.year) + ').</p>' +
      '<p><strong>00:06 – 00:12:</strong> ' + escapeHtml(profile.directedBy) + ' ' + escapeHtml(item.director) + '. ' + escapeHtml(item.synopsis) + '</p>' +
      '<p><strong>00:12 – 00:18:</strong> ' + escapeHtml(profile.castLabel) + ': ' + escapeHtml(castStr || 'featured cast') +
        '. Rated ' + escapeHtml(item.rating.toFixed(1)) + '/5 (' + escapeHtml(item.badge) + ').</p>' +
      '<p><strong>00:18 – 00:24:</strong> ' + escapeHtml(profile.streamingLabel) + ' — ' + escapeHtml(profile.outro) + '</p>'
    );
  }

  function speakText(text, lang) {
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== 'function') return;
    try {
      global.speechSynthesis.cancel();
      var utterance = new global.SpeechSynthesisUtterance(text);
      utterance.lang = getLangProfile(lang).code || 'en-US';
      utterance.rate = 0.98;
      global.speechSynthesis.speak(utterance);
    } catch (_) {
      // Ignore speech synthesis errors cleanly.
    }
  }

  function stopSpeech() {
    if (global.speechSynthesis && typeof global.speechSynthesis.cancel === 'function') {
      try {
        global.speechSynthesis.cancel();
      } catch (_) {
        // Ignore cleanup errors.
      }
    }
  }

  function getGenreFrequencies(genre) {
    switch (String(genre || '').toLowerCase()) {
      case 'action':
        return [98.0, 146.83, 196.0, 293.66];
      case 'thriller':
      case 'mystery':
      case 'crime':
        return [110.0, 130.81, 164.81, 246.94];
      case 'sci-fi':
        return [87.31, 130.81, 174.61, 261.63];
      default:
        return [110.0, 164.81, 220.0, 277.18];
    }
  }

  function createAudioEngine(preferStreamOnly, genre) {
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

      var freqs = getGenreFrequencies(genre);
      var oscs = freqs.map(function (freq, idx) {
        var osc = ctx.createOscillator();
        var oscGain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        oscGain.gain.value = idx === 0 ? 0.14 : 0.045;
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

  function drawMotifCinemaScene(ctx, width, height, item, t) {
    var palette = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
    var accent = palette.accent || '#f20c18';
    var motif = item.motif || 'saturn';

    ctx.save();
    switch (motif) {
      case 'eclipse': {
        // Desert dunes + solar eclipse + ornithopter/ship silhouette
        var sunX = width * 0.74;
        var sunY = height * 0.34;
        ctx.fillStyle = hexToRgba(accent, 0.92);
        ctx.beginPath();
        ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.from || '#1c1208';
        ctx.beginPath();
        ctx.arc(sunX - 10 + Math.sin(t * 0.35) * 8, sunY - 4, 56, 0, Math.PI * 2);
        ctx.fill();

        // Sweeping sand dunes
        ctx.fillStyle = 'rgba(15, 10, 4, 0.55)';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.78);
        ctx.quadraticCurveTo(width * 0.3, height * 0.62, width * 0.62, height * 0.76);
        ctx.quadraticCurveTo(width * 0.85, height * 0.84, width, height * 0.7);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();

        // Gliding craft silhouette
        var craftX = ((t * 42) % (width + 120)) - 60;
        var craftY = height * 0.44 + Math.sin(t * 2) * 8;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(craftX - 24, craftY);
        ctx.lineTo(craftX + 24, craftY);
        ctx.moveTo(craftX - 10, craftY - Math.sin(t * 14) * 10);
        ctx.lineTo(craftX, craftY);
        ctx.lineTo(craftX + 10, craftY - Math.sin(t * 14) * 10);
        ctx.stroke();
        break;
      }

      case 'crosshair': {
        // Tactical espionage radar & lock-on reticle
        var cx = width * 0.76;
        var cy = height * 0.48;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        for (var gx = 0; gx < width; gx += 48) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, height);
          ctx.stroke();
        }
        ctx.strokeStyle = hexToRgba(accent, 0.7);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 52 + Math.sin(t * 3) * 4, 0, Math.PI * 2);
        ctx.stroke();

        // Radar sweep wedge
        var ang = t * 1.8;
        ctx.fillStyle = hexToRgba(accent, 0.24);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, 92, ang, ang + 0.55);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cx - 110, cy);
        ctx.lineTo(cx - 65, cy);
        ctx.moveTo(cx + 65, cy);
        ctx.lineTo(cx + 110, cy);
        ctx.moveTo(cx, cy - 110);
        ctx.lineTo(cx, cy - 65);
        ctx.moveTo(cx, cy + 65);
        ctx.lineTo(cx, cy + 110);
        ctx.stroke();
        break;
      }

      case 'corridor': {
        // Zooming infinite corridor / tunnel frames
        var centerX = width * 0.74;
        var centerY = height * 0.5;
        for (var f = 0; f < 6; f++) {
          var scale = ((f / 6 + (t * 0.22)) % 1);
          var w = 40 + scale * 320;
          var h = 30 + scale * 240;
          ctx.strokeStyle = hexToRgba(accent, (1 - scale * 0.65) * 0.75);
          ctx.lineWidth = 2.2;
          ctx.strokeRect(centerX - w / 2, centerY - h / 2, w, h);
        }
        break;
      }

      case 'matrix': {
        // Cyberpunk rain skyline & falling digital cipher bars
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        var towers = [560, 620, 690, 750, 820, 880];
        towers.forEach(function (tx, idx) {
          var th = 150 + (idx % 3) * 55;
          ctx.fillRect(tx, height - th - 52, 46, th);
        });
        for (var col = 0; col < 14; col++) {
          var mx = 520 + col * 30;
          var my = ((t * (70 + (col % 4) * 24) + col * 55) % height);
          ctx.fillStyle = hexToRgba(accent, 0.65);
          ctx.fillRect(mx, my, 3, 28);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.fillRect(mx, my + 30, 3, 6);
        }
        break;
      }

      case 'noir': {
        // 1950s Venetian blind light beams + falling diagonal rain
        ctx.fillStyle = hexToRgba(accent, 0.14);
        for (var sl = 0; sl < 6; sl++) {
          var y0 = 90 + sl * 56;
          ctx.beginPath();
          ctx.moveTo(width * 0.48, y0);
          ctx.lineTo(width, y0 - 40);
          ctx.lineTo(width, y0 - 16);
          ctx.lineTo(width * 0.48, y0 + 24);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.2;
        for (var rn = 0; rn < 28; rn++) {
          var rx = ((rn * 47 + t * 140) % width);
          var ry = ((rn * 39 + t * 320) % height);
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 10, ry + 22);
          ctx.stroke();
        }
        break;
      }

      case 'flame': {
        // Rising kinetic embers & fire/water glow
        for (var em = 0; em < 24; em++) {
          var ex = width * 0.62 + Math.sin(t * 2 + em) * 110 + (em % 5) * 28;
          var ey = height - ((t * (65 + (em % 4) * 18) + em * 34) % (height - 80));
          var er = 3 + (em % 4) * 2;
          ctx.fillStyle = em % 2 === 0 ? hexToRgba(accent, 0.72) : 'rgba(253, 224, 71, 0.6)';
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'horizon': {
        // Synthwave / aerial sunset + scrolling perspective grid
        var hzY = height * 0.6;
        ctx.fillStyle = hexToRgba(accent, 0.7);
        ctx.beginPath();
        ctx.arc(width * 0.75, hzY, 74, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(accent, 0.45);
        ctx.lineWidth = 1.5;
        for (var row = 0; row < 6; row++) {
          var ry2 = hzY + (((row / 6 + t * 0.35) % 1) * (height - hzY - 52));
          ctx.beginPath();
          ctx.moveTo(0, ry2);
          ctx.lineTo(width, ry2);
          ctx.stroke();
        }
        break;
      }

      case 'chevron': {
        // Desert highway speed chase lines
        var vpX = width * 0.74;
        var vpY = height * 0.52;
        ctx.strokeStyle = hexToRgba(accent, 0.65);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(vpX - 18, vpY);
        ctx.lineTo(vpX - 230, height);
        ctx.moveTo(vpX + 18, vpY);
        ctx.lineTo(vpX + 230, height);
        ctx.stroke();
        ctx.setLineDash([18, 16]);
        ctx.lineDashOffset = -t * 180;
        ctx.strokeStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(vpX, vpY);
        ctx.lineTo(vpX, height);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }

      case 'crown': {
        // Royal golden crest & floating embers
        var crX = width * 0.76;
        var crY = height * 0.48;
        ctx.fillStyle = hexToRgba(accent, 0.25);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(crX - 75, crY + 40);
        ctx.lineTo(crX - 58, crY - 36);
        ctx.lineTo(crX, crY + 4);
        ctx.lineTo(crX + 58, crY - 36);
        ctx.lineTo(crX + 75, crY + 40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'spotlight': {
        // Sweeping theatrical stage spotlights
        var sw = Math.sin(t * 1.1) * 90;
        ctx.fillStyle = hexToRgba(accent, 0.22);
        ctx.beginPath();
        ctx.moveTo(width * 0.66, 44);
        ctx.lineTo(width * 0.5 + sw, height - 52);
        ctx.lineTo(width * 0.8 + sw, height - 52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = hexToRgba(accent, 0.65);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(width * 0.74, height * 0.54, 48 + Math.sin(t * 3) * 10, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'pillar': {
        // Monumental towering silhouettes with mist beams
        [620, 700, 780, 860].forEach(function (px, idx) {
          ctx.fillStyle = hexToRgba(accent, 0.18 + idx * 0.05);
          ctx.fillRect(px, 120 + (idx % 2) * 35, 34, height - 172);
        });
        break;
      }

      default: {
        // Deep-space Saturn / Orbital scene
        var sx = width * 0.76;
        var sy = height * 0.46;
        ctx.strokeStyle = hexToRgba(accent, 0.75);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 84 + Math.sin(t * 1.2) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 146, 40, -0.3 + t * 0.1, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  function drawScene(ctx, width, height, item, elapsedSec, isPlaying, lang) {
    var palette = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
    var t = elapsedSec;
    var progress = Math.min(1, Math.max(0, t / DURATION_SEC));
    var profile = getLangProfile(lang);

    var bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, palette.from || '#0b0e14');
    bg.addColorStop(0.55, palette.via || '#1a2132');
    bg.addColorStop(1, '#07090f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    var glowX = width * (0.72 + Math.sin(t * 0.5) * 0.06);
    var glowY = height * (0.4 + Math.cos(t * 0.45) * 0.07);
    var glow = ctx.createRadialGradient(glowX, glowY, 18, glowX, glowY, width * 0.56);
    glow.addColorStop(0, hexToRgba(palette.accent, 0.36));
    glow.addColorStop(0.55, hexToRgba(palette.accent, 0.1));
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Draw the movie-specific animated scene!
    drawMotifCinemaScene(ctx, width, height, item, t);

    // Subtle left scrim so kinetic typography is always razor-sharp
    var scrim = ctx.createLinearGradient(0, 0, width * 0.68, 0);
    scrim.addColorStop(0, 'rgba(5, 7, 12, 0.78)');
    scrim.addColorStop(0.75, 'rgba(5, 7, 12, 0.42)');
    scrim.addColorStop(1, 'rgba(5, 7, 12, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width * 0.68, height);

    // Cinema letterbox bars
    ctx.fillStyle = 'rgba(4, 6, 10, 0.9)';
    ctx.fillRect(0, 0, width, 46);
    ctx.fillRect(0, height - 54, width, 54);

    // Top HUD
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '700 12px Inter, Segoe UI, sans-serif';
    ctx.fillText(profile.presents, 34, 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('★ ' + item.rating.toFixed(1) + '  ·  ' + (lang || item.language || 'English').toUpperCase(), width - 34, 28);
    ctx.textAlign = 'left';

    // Scene Content (4 Chapters)
    var leftX = 46;
    var maxTextW = width * 0.54;
    if (t < 6) {
      var fadeIn = Math.min(1, t / 0.7);
      ctx.save();
      ctx.globalAlpha = fadeIn;
      ctx.fillStyle = palette.accent || '#f20c18';
      ctx.font = '700 14px Inter, Segoe UI, sans-serif';
      ctx.fillText((item.type + ' · ' + item.genre + ' · ' + (item.language || 'English') + ' · ' + item.year).toUpperCase(), leftX, 162);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px Inter, Segoe UI, sans-serif';
      var titleLines = wrapLines(ctx, item.title, maxTextW, 2);
      titleLines.forEach(function (line, idx) {
        ctx.fillText(line, leftX, 224 + idx * 52);
      });

      ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.font = '500 17px Inter, Segoe UI, sans-serif';
      ctx.fillText(profile.directedBy + ' ' + item.director + '  •  ' + item.duration, leftX, 344);
      ctx.restore();
    } else if (t < 12) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 13px Inter, Segoe UI, sans-serif';
      ctx.fillText(profile.storyLabel, leftX, 148);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 28px Inter, Segoe UI, sans-serif';
      ctx.fillText(item.title, leftX, 190);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
      ctx.font = '400 19px Inter, Segoe UI, sans-serif';
      var synLines = wrapLines(ctx, item.synopsis, maxTextW + 30, 5);
      synLines.forEach(function (line, idx) {
        ctx.fillText(line, leftX, 236 + idx * 30);
      });
    } else if (t < 18) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 13px Inter, Segoe UI, sans-serif';
      ctx.fillText(profile.castLabel, leftX, 150);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 30px Inter, Segoe UI, sans-serif';
      ctx.fillText(item.title, leftX, 194);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.95)';
      ctx.font = '600 21px Inter, Segoe UI, sans-serif';
      (item.cast || []).slice(0, 3).forEach(function (actor, idx) {
        ctx.fillText('•  ' + actor, leftX, 244 + idx * 36);
      });

      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 15px Inter, Segoe UI, sans-serif';
      ctx.fillText((item.tags || []).map(function (tag) { return '#' + tag; }).join('   '), leftX, 384);
    } else {
      ctx.fillStyle = '#34d399';
      ctx.font = '700 13px Inter, Segoe UI, sans-serif';
      ctx.fillText(profile.streamingLabel, leftX, 158);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 40px Inter, Segoe UI, sans-serif';
      var endLines = wrapLines(ctx, item.title, maxTextW + 30, 2);
      endLines.forEach(function (line, idx) {
        ctx.fillText(line, leftX, 214 + idx * 48);
      });

      ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.font = '500 17px Inter, Segoe UI, sans-serif';
      var outroLines = wrapLines(ctx, profile.outro, maxTextW + 30, 2);
      outroLines.forEach(function (line, idx) {
        ctx.fillText(line, leftX, 326 + idx * 26);
      });
    }

    // Bottom audio equalizer + timecode bar
    for (var b = 0; b < 24; b++) {
      var amp = isPlaying ? 4 + Math.abs(Math.sin(t * 4.5 + b * 0.6)) * 16 : 4;
      ctx.fillStyle = hexToRgba(palette.accent, 0.8);
      ctx.fillRect(width - 34 - (24 - b) * 8, height - 27 - amp / 2, 4, amp);
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(34, height - 29, width - 270, 4);
    ctx.fillStyle = palette.accent || '#f20c18';
    ctx.fillRect(34, height - 29, (width - 270) * progress, 4);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = '600 12px Inter, Segoe UI, sans-serif';
    var curSec = Math.floor(t);
    var pad = curSec < 10 ? '0' : '';
    ctx.fillText('00:' + pad + curSec + ' / 00:' + DURATION_SEC + '  ·  ' + (lang || item.language || 'English'), 34, height - 10);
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
    stopSpeech();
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
    var allLangs = getAvailableLanguages();
    var initialLang = item.language && LANGUAGE_PROFILES[item.language] ? item.language : 'English';

    var langOptionsHtml = allLangs.map(function (lang) {
      var profile = getLangProfile(lang);
      return (
        '<option value="' + escapeHtml(lang) + '"' + (lang === initialLang ? ' selected' : '') + '>' +
          escapeHtml(profile.native) +
        '</option>'
      );
    }).join('');

    var chaptersHtml = CHAPTERS.map(function (ch, idx) {
      return (
        '<button type="button" class="ff-player-chapter' + (idx === 0 ? ' is-active' : '') + '" ' +
        'data-ff-player="chapter" data-start="' + ch.start + '">' +
          escapeHtml(ch.label) +
        '</button>'
      );
    }).join('');

    var youtubeSearchUrl =
      'https://www.youtube.com/results?search_query=' +
      encodeURIComponent(item.title + ' ' + item.year + ' ' + initialLang + ' official trailer');

    dialog.innerHTML =
      '<div class="ff-player-shell">' +
        '<header class="ff-player-head">' +
          '<div class="ff-player-heading">' +
            '<span class="ff-player-eyebrow">' + escapeHtml(item.type) + ' · ' + escapeHtml(item.genre) + ' · ' + escapeHtml(initialLang) + ' · ' + escapeHtml(item.year) + '</span>' +
            '<h1 id="ffPlayerTitle" class="ff-player-title">' + escapeHtml(item.title) + '</h1>' +
          '</div>' +
          '<div class="ff-player-head-actions">' +
            '<a id="ffPlayerTrailerLink" href="' + escapeHtml(youtubeSearchUrl) + '" target="_blank" rel="noopener noreferrer" class="ff-player-btn ff-player-trailer-link">Official Trailer ↗</a>' +
            '<button type="button" class="ff-player-close ff-icon" data-ff-player="close" aria-label="Close video player" autofocus></button>' +
          '</div>' +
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
            '<button type="button" class="ff-player-btn" data-ff-player="toggle-voice" aria-pressed="false">Voice: Off</button>' +
            '<select id="ffPlayerLang" class="ff-player-select" name="playerLanguage" aria-label="Video language">' + langOptionsHtml + '</select>' +
          '</div>' +
          '<div class="ff-player-chapters" role="group" aria-label="Preview chapters">' + chaptersHtml + '</div>' +
        '</div>' +
        '<details class="ff-player-transcript">' +
          '<summary>View Video Transcript</summary>' +
          '<div id="ffPlayerTranscriptBody" class="ff-player-transcript-body">' + buildTranscriptHtml(item, initialLang) + '</div>' +
        '</details>' +
      '</div>';

    var videoEl = dialog.querySelector('#ffPlayerVideo');
    var canvasEl = dialog.querySelector('#ffPlayerCanvas');
    var captionsEl = dialog.querySelector('#ffPlayerCaptions');
    var transcriptBodyEl = dialog.querySelector('#ffPlayerTranscriptBody');
    var trailerLinkEl = dialog.querySelector('#ffPlayerTrailerLink');
    var langSelectEl = dialog.querySelector('#ffPlayerLang');
    var playBtn = dialog.querySelector('[data-ff-player="toggle-play"]');
    var muteBtn = dialog.querySelector('[data-ff-player="toggle-mute"]');
    var captionsBtn = dialog.querySelector('[data-ff-player="toggle-captions"]');
    var voiceBtn = dialog.querySelector('[data-ff-player="toggle-voice"]');
    var closeBtn = dialog.querySelector('[data-ff-player="close"]');
    var chapterBtns = Array.prototype.slice.call(dialog.querySelectorAll('[data-ff-player="chapter"]'));

    var ctx = canvasEl.getContext('2d');
    var supportsCapture = typeof canvasEl.captureStream === 'function';
    var audio = createAudioEngine(supportsCapture, item.genre);
    var state = {
      isPlaying: true,
      isMuted: false,
      showCaptions: true,
      voiceEnabled: false,
      lastSpokenChapter: -1,
      language: initialLang,
      elapsedSec: 0,
      lastFrameTs: performance.now(),
      rafId: 0,
      videoEl: videoEl,
      audio: audio,
      stream: null
    };
    activeSession = state;

    drawScene(ctx, canvasEl.width, canvasEl.height, item, 0, true, state.language);
    captionsEl.textContent = getCaptionForTime(item, 0, state.language);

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

    function getChapterIndex(sec) {
      var idx = 0;
      for (var i = 0; i < CHAPTERS.length; i++) {
        if (sec >= CHAPTERS[i].start) idx = i;
      }
      return idx;
    }

    function syncChapters() {
      var activeIdx = getChapterIndex(state.elapsedSec);
      chapterBtns.forEach(function (btn, idx) {
        btn.classList.toggle('is-active', idx === activeIdx);
      });
      if (state.voiceEnabled && state.isPlaying && activeIdx !== state.lastSpokenChapter) {
        state.lastSpokenChapter = activeIdx;
        speakText(getCaptionForTime(item, state.elapsedSec, state.language), state.language);
      }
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

      drawScene(ctx, canvasEl.width, canvasEl.height, item, state.elapsedSec, state.isPlaying, state.language);
      if (state.showCaptions) {
        var nextCaption = getCaptionForTime(item, state.elapsedSec, state.language);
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
        stopSpeech();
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
        state.lastSpokenChapter = -1;
      }
      state.isPlaying = !state.isPlaying;
      state.lastFrameTs = performance.now();
      if (!state.isPlaying) stopSpeech();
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
      state.lastSpokenChapter = -1;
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

    voiceBtn.addEventListener('click', function () {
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
    });

    langSelectEl.addEventListener('change', function () {
      state.language = langSelectEl.value || initialLang;
      state.lastSpokenChapter = -1;
      transcriptBodyEl.innerHTML = buildTranscriptHtml(item, state.language);
      captionsEl.textContent = getCaptionForTime(item, state.elapsedSec, state.language);
      trailerLinkEl.href =
        'https://www.youtube.com/results?search_query=' +
        encodeURIComponent(item.title + ' ' + item.year + ' ' + state.language + ' official trailer');
      if (state.voiceEnabled && state.isPlaying) {
        state.lastSpokenChapter = getChapterIndex(state.elapsedSec);
        speakText(getCaptionForTime(item, state.elapsedSec, state.language), state.language);
      }
    });

    chapterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.elapsedSec = Number(btn.getAttribute('data-start')) || 0;
        state.lastSpokenChapter = -1;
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
