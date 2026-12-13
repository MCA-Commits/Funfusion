export const DURATION_SEC = 24;

export const CHAPTERS = [
  { start: 0, label: '01 · Title Sequence' },
  { start: 6, label: '02 · Story & Tone' },
  { start: 12, label: '03 · Cast & Critics' },
  { start: 18, label: '04 · Now Streaming' }
];

export const LANG_DATA = {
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

export const PROMO_SEARCH_TOPICS = [
  { key: 'Official Trailer', filterCat: 'Trailers', query: 'official trailer' },
  { key: 'Official Teaser', filterCat: 'Trailers', query: 'official teaser' },
  { key: 'Movie Songs & OST', filterCat: 'Songs', query: 'official video song soundtrack' },
  { key: 'Behind the Scenes', filterCat: 'BTS', query: 'behind the scenes featurette' },
  { key: 'Cast Interviews', filterCat: 'Interviews', query: 'cast director interview' }
];

function hexToRgba(hex, alpha) {
  let clean = String(hex || '#f20c18').replace('#', '');
  if (clean.length === 3) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return `rgba(242, 12, 24, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

export function getLangProfile(lang) {
  const row = LANG_DATA[lang] || LANG_DATA.English;
  return {
    code: row[0],
    native: row[1],
    presents: row[2],
    story: row[3],
    cast: row[4],
    streaming: row[5],
    dir: row[6],
    outro: row[7]
  };
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const next = cur ? `${cur} ${words[i]}` : words[i];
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
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:\s]*$/, '')}…`;
  }
  return lines;
}

export function getCaptionForTime(item, sec, lang) {
  const p = getLangProfile(lang);
  const tag = `[${lang || item.language || 'English'}] `;
  if (sec < 6) return `${tag}${p.presents} — "${item.title}" (${item.year}, ${item.genre}).`;
  if (sec < 12) return `${tag}${p.dir} ${item.director}: ${item.synopsis}`;
  if (sec < 18) return `${tag}${p.cast}: ${(item.cast || []).join(', ') || 'featured cast'} · ★ ${Number(item.rating).toFixed(1)}/5.`;
  return `${tag}${p.streaming} — ${p.outro}`;
}

export function speakText(text, lang) {
  if (typeof window === 'undefined' || !window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') return;
  try {
    window.speechSynthesis.cancel();
    const u = new window.SpeechSynthesisUtterance(text);
    u.lang = getLangProfile(lang).code;
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore speech synthesis errors.
  }
}

export function stopSpeech() {
  if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors.
    }
  }
}

export function createAudioEngine(preferStreamOnly, genre) {
  const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AudioCtx) return null;
  try {
    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    const streamDest = typeof ctx.createMediaStreamDestination === 'function' ? ctx.createMediaStreamDestination() : null;
    masterGain.connect(streamDest && preferStreamOnly ? streamDest : ctx.destination);

    const map = {
      action: [98, 146.83, 196, 293.66],
      thriller: [110, 130.81, 164.81, 246.94],
      mystery: [110, 130.81, 164.81, 246.94],
      crime: [110, 130.81, 164.81, 246.94],
      'sci-fi': [87.31, 130.81, 174.61, 261.63]
    };
    const freqs = map[String(genre || '').toLowerCase()] || [110, 164.81, 220, 277.18];
    const oscs = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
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
      setPlaying(playing, muted) {
        if (ctx.state === 'suspended' && playing) ctx.resume().catch(() => {});
        masterGain.gain.setTargetAtTime(playing && !muted ? 0.12 : 0.0001, ctx.currentTime, 0.08);
      },
      dispose() {
        try {
          oscs.forEach((o) => o.stop());
          ctx.close();
        } catch {
          // Ignore double-dispose.
        }
      }
    };
  } catch {
    return null;
  }
}

function strokeLine(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawMotifCinemaScene(ctx, w, h, item, t) {
  const p = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
  const a = p.accent || '#f20c18';
  const cx = w * 0.75;
  const cy = h * 0.48;
  let i;
  ctx.save();
  switch (item.motif) {
    case 'eclipse': {
      ctx.fillStyle = hexToRgba(a, 0.92);
      ctx.beginPath();
      ctx.arc(cx, h * 0.34, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.from || '#1c1208';
      ctx.beginPath();
      ctx.arc(cx - 10 + Math.sin(t * 0.35) * 8, h * 0.34 - 4, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 10, 4, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.78);
      ctx.quadraticCurveTo(w * 0.3, h * 0.62, w * 0.62, h * 0.76);
      ctx.quadraticCurveTo(w * 0.85, h * 0.84, w, h * 0.7);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      const sx = ((t * 42) % (w + 120)) - 60;
      const sy = h * 0.44 + Math.sin(t * 2) * 8;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      strokeLine(ctx, sx - 24, sy, sx + 24, sy);
      strokeLine(ctx, sx - 10, sy - Math.sin(t * 14) * 10, sx, sy);
      strokeLine(ctx, sx, sy, sx + 10, sy - Math.sin(t * 14) * 10);
      break;
    }
    case 'crosshair':
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (i = 0; i < w; i += 48) strokeLine(ctx, i, 0, i, h);
      ctx.strokeStyle = hexToRgba(a, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 52 + Math.sin(t * 3) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = hexToRgba(a, 0.24);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 92, t * 1.8, t * 1.8 + 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff';
      strokeLine(ctx, cx - 110, cy, cx - 65, cy);
      strokeLine(ctx, cx + 65, cy, cx + 110, cy);
      strokeLine(ctx, cx, cy - 110, cx, cy - 65);
      strokeLine(ctx, cx, cy + 65, cx, cy + 110);
      break;
    case 'corridor':
      for (i = 0; i < 6; i++) {
        const s = (i / 6 + t * 0.22) % 1;
        const rw = 40 + s * 320;
        const rh = 30 + s * 240;
        ctx.strokeStyle = hexToRgba(a, (1 - s * 0.65) * 0.75);
        ctx.lineWidth = 2.2;
        ctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
      }
      break;
    case 'matrix':
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      [560, 620, 690, 750, 820, 880].forEach((tx, idx) => {
        const th = 150 + (idx % 3) * 55;
        ctx.fillRect(tx, h - th - 52, 46, th);
      });
      for (i = 0; i < 14; i++) {
        const mx = 520 + i * 30;
        const my = (t * (70 + (i % 4) * 24) + i * 55) % h;
        ctx.fillStyle = hexToRgba(a, 0.65);
        ctx.fillRect(mx, my, 3, 28);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(mx, my + 30, 3, 6);
      }
      break;
    case 'noir':
      ctx.fillStyle = hexToRgba(a, 0.14);
      for (i = 0; i < 6; i++) {
        const y0 = 90 + i * 56;
        ctx.beginPath();
        ctx.moveTo(w * 0.48, y0);
        ctx.lineTo(w, y0 - 40);
        ctx.lineTo(w, y0 - 16);
        ctx.lineTo(w * 0.48, y0 + 24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.2;
      for (i = 0; i < 28; i++) {
        const rx = (i * 47 + t * 140) % w;
        const ry = (i * 39 + t * 320) % h;
        strokeLine(ctx, rx, ry, rx - 10, ry + 22);
      }
      break;
    case 'flame':
      for (i = 0; i < 24; i++) {
        ctx.fillStyle = i % 2 === 0 ? hexToRgba(a, 0.72) : 'rgba(253,224,71,0.6)';
        ctx.beginPath();
        ctx.arc(
          w * 0.62 + Math.sin(t * 2 + i) * 110 + (i % 5) * 28,
          h - ((t * (65 + (i % 4) * 18) + i * 34) % (h - 80)),
          3 + (i % 4) * 2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      break;
    case 'horizon':
      ctx.fillStyle = hexToRgba(a, 0.7);
      ctx.beginPath();
      ctx.arc(cx, h * 0.6, 74, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(a, 0.45);
      ctx.lineWidth = 1.5;
      for (i = 0; i < 6; i++) {
        const ry2 = h * 0.6 + ((i / 6 + t * 0.35) % 1) * (h - h * 0.6 - 52);
        strokeLine(ctx, 0, ry2, w, ry2);
      }
      break;
    case 'chevron':
      ctx.strokeStyle = hexToRgba(a, 0.65);
      ctx.lineWidth = 3;
      strokeLine(ctx, cx - 18, h * 0.52, cx - 230, h);
      strokeLine(ctx, cx + 18, h * 0.52, cx + 230, h);
      ctx.setLineDash([18, 16]);
      ctx.lineDashOffset = -t * 180;
      ctx.strokeStyle = '#fbbf24';
      strokeLine(ctx, cx, h * 0.52, cx, h);
      ctx.setLineDash([]);
      break;
    case 'crown':
      ctx.fillStyle = hexToRgba(a, 0.25);
      ctx.strokeStyle = a;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 75, cy + 40);
      ctx.lineTo(cx - 58, cy - 36);
      ctx.lineTo(cx, cy + 4);
      ctx.lineTo(cx + 58, cy - 36);
      ctx.lineTo(cx + 75, cy + 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'spotlight': {
      const sw = Math.sin(t * 1.1) * 90;
      ctx.fillStyle = hexToRgba(a, 0.22);
      ctx.beginPath();
      ctx.moveTo(w * 0.66, 44);
      ctx.lineTo(w * 0.5 + sw, h - 52);
      ctx.lineTo(w * 0.8 + sw, h - 52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hexToRgba(a, 0.65);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, h * 0.54, 48 + Math.sin(t * 3) * 10, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'pillar':
      [620, 700, 780, 860].forEach((px, idx) => {
        ctx.fillStyle = hexToRgba(a, 0.18 + idx * 0.05);
        ctx.fillRect(px, 120 + (idx % 2) * 35, 34, h - 172);
      });
      break;
    default:
      ctx.strokeStyle = hexToRgba(a, 0.75);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 84 + Math.sin(t * 1.2) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 146, 40, -0.3 + t * 0.1, 0, Math.PI * 2);
      ctx.stroke();
  }
  ctx.restore();
}

export function drawScene(ctx, w, h, item, t, isPlaying, lang) {
  const p = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
  const prof = getLangProfile(lang);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, p.from || '#0b0e14');
  bg.addColorStop(0.55, p.via || '#1a2132');
  bg.addColorStop(1, '#07090f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const gx = w * (0.72 + Math.sin(t * 0.5) * 0.06);
  const gy = h * (0.4 + Math.cos(t * 0.45) * 0.07);
  const glow = ctx.createRadialGradient(gx, gy, 18, gx, gy, w * 0.56);
  glow.addColorStop(0, hexToRgba(p.accent, 0.36));
  glow.addColorStop(0.55, hexToRgba(p.accent, 0.1));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  drawMotifCinemaScene(ctx, w, h, item, t);

  const scrim = ctx.createLinearGradient(0, 0, w * 0.68, 0);
  scrim.addColorStop(0, 'rgba(5,7,12,0.78)');
  scrim.addColorStop(0.75, 'rgba(5,7,12,0.42)');
  scrim.addColorStop(1, 'rgba(5,7,12,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w * 0.68, h);

  ctx.fillStyle = 'rgba(4,6,10,0.9)';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillRect(0, h - 54, w, 54);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 12px Inter, Segoe UI, sans-serif';
  ctx.fillText(prof.presents, 34, 28);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText(`★ ${Number(item.rating).toFixed(1)}  ·  ${(lang || item.language || 'English').toUpperCase()}`, w - 34, 28);
  ctx.textAlign = 'left';

  const lx = 46;
  const maxW = w * 0.54;
  if (t < 6) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, t / 0.7);
    ctx.fillStyle = p.accent || '#f20c18';
    ctx.font = '700 14px Inter, Segoe UI, sans-serif';
    ctx.fillText(`${item.type} · ${item.genre} · ${item.language || 'English'} · ${item.year}`.toUpperCase(), lx, 162);
    ctx.fillStyle = '#fff';
    ctx.font = '800 44px Inter, Segoe UI, sans-serif';
    wrapLines(ctx, item.title, maxW, 2).forEach((l, i) => ctx.fillText(l, lx, 224 + i * 52));
    ctx.fillStyle = 'rgba(226,232,240,0.92)';
    ctx.font = '500 17px Inter, Segoe UI, sans-serif';
    ctx.fillText(`${prof.dir} ${item.director}  •  ${item.duration}`, lx, 344);
    ctx.restore();
  } else if (t < 12) {
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 13px Inter, Segoe UI, sans-serif';
    ctx.fillText(prof.story, lx, 148);
    ctx.fillStyle = '#fff';
    ctx.font = '800 28px Inter, Segoe UI, sans-serif';
    ctx.fillText(item.title, lx, 190);
    ctx.fillStyle = 'rgba(241,245,249,0.94)';
    ctx.font = '400 19px Inter, Segoe UI, sans-serif';
    wrapLines(ctx, item.synopsis, maxW + 30, 5).forEach((l, i) => ctx.fillText(l, lx, 236 + i * 30));
  } else if (t < 18) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 13px Inter, Segoe UI, sans-serif';
    ctx.fillText(prof.cast, lx, 150);
    ctx.fillStyle = '#fff';
    ctx.font = '800 30px Inter, Segoe UI, sans-serif';
    ctx.fillText(item.title, lx, 194);
    ctx.fillStyle = 'rgba(241,245,249,0.95)';
    ctx.font = '600 21px Inter, Segoe UI, sans-serif';
    (item.cast || []).slice(0, 3).forEach((actor, i) => ctx.fillText(`•  ${actor}`, lx, 244 + i * 36));
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 15px Inter, Segoe UI, sans-serif';
    ctx.fillText((item.tags || []).map((tag) => `#${tag}`).join('   '), lx, 384);
  } else {
    ctx.fillStyle = '#34d399';
    ctx.font = '700 13px Inter, Segoe UI, sans-serif';
    ctx.fillText(prof.streaming, lx, 158);
    ctx.fillStyle = '#fff';
    ctx.font = '800 40px Inter, Segoe UI, sans-serif';
    wrapLines(ctx, item.title, maxW + 30, 2).forEach((l, i) => ctx.fillText(l, lx, 214 + i * 48));
    ctx.fillStyle = 'rgba(226,232,240,0.92)';
    ctx.font = '500 17px Inter, Segoe UI, sans-serif';
    wrapLines(ctx, prof.outro, maxW + 30, 2).forEach((l, i) => ctx.fillText(l, lx, 326 + i * 26));
  }

  for (let b = 0; b < 24; b++) {
    const amp = isPlaying ? 4 + Math.abs(Math.sin(t * 4.5 + b * 0.6)) * 16 : 4;
    ctx.fillStyle = hexToRgba(p.accent, 0.8);
    ctx.fillRect(w - 34 - (24 - b) * 8, h - 27 - amp / 2, 4, amp);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(34, h - 29, w - 270, 4);
  ctx.fillStyle = p.accent || '#f20c18';
  ctx.fillRect(34, h - 29, (w - 270) * Math.min(1, Math.max(0, t / DURATION_SEC)), 4);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 12px Inter, Segoe UI, sans-serif';
  const sec = Math.floor(t);
  ctx.fillText(`00:${sec < 10 ? '0' : ''}${sec} / 00:${DURATION_SEC}  ·  ${lang || item.language || 'English'}`, 34, h - 10);
}
