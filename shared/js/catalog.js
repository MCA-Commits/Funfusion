(function (global) {
  'use strict';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var ALL_LANGUAGES = [
    'English', 'Tamil', 'Hindi', 'Telugu', 'Malayalam',
    'Kannada', 'Korean', 'Japanese', 'Spanish', 'French'
  ];

  function sanitizeImageUrl(rawUrl) {
    var val = String(rawUrl || '').trim();
    if (!val) return '';
    if (/^https:\/\//i.test(val) || /^http:\/\//i.test(val) || /^\/[^/]/.test(val) || /^\.\//.test(val) || /^\.\.\//.test(val)) {
      return val;
    }
    return '';
  }

  function sanitizeYoutubeId(rawId) {
    var val = String(rawId || '').trim();
    return /^[A-Za-z0-9_-]{11}$/.test(val) ? val : '';
  }

  function makeItem(id, title, type, year, genre, language, tags, rating, duration, badge, director, cast, synopsis, from, via, accent, motif, extra) {
    return Object.assign({
      id: id,
      title: title,
      type: type,
      year: year,
      genre: genre,
      language: language,
      tags: tags,
      rating: rating,
      duration: duration,
      badge: badge,
      director: director,
      cast: cast,
      synopsis: synopsis,
      palette: { from: from, via: via, accent: accent },
      motif: motif,
      posterUrl: '',
      backdropUrl: '',
      trailerYoutubeId: '',
      videos: [],
      tmdbId: null
    }, extra || {});
  }

  var SEED_ITEMS = [
    makeItem('shadow-protocol', 'Shadow Protocol', 'Movies', 2026, 'Action', 'English', ['Espionage', 'Action', '4K HDR'], 4.7, '2h 14m', 'Original', 'Julian Vance', ['Daniel Brooks', 'Nadia Volkov', 'Kenji Sato'],
      'When a covert intelligence cipher leaks across three European capitals, a disavowed field operative has twelve hours to uncover the mole inside his own agency.', '#0f172a', '#1e3a5f', '#f20c18', 'crosshair', { reviewQuery: 'Dune' }),
    makeItem('dune-part-two', 'Dune: Part Two', 'Movies', 2024, 'Sci-Fi', 'English', ['Sci-Fi', 'Epic', 'IMAX'], 4.9, '2h 46m', 'Critics Pick', 'Denis Villeneuve', ['Timothee Chalamet', 'Zendaya', 'Rebecca Ferguson'],
      'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family, facing a tragic choice between love and fate.', '#1c1208', '#78350f', '#f59e0b', 'eclipse', {
        blogId: 'blog-dune-soundscape',
        reviewQuery: 'Dune: Part Two',
        tmdbId: 693134,
        posterUrl: 'https://image.tmdb.org/t/p/w500/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg',
        trailerYoutubeId: 'Way9Dexny3w',
        videos: [
          { youtubeId: 'Way9Dexny3w', title: 'Dune: Part Two | Official Trailer 1', category: 'Official Trailer', channel: 'Warner Bros. Pictures' },
          { youtubeId: 'U2Qp5pL3ovA', title: 'Dune: Part Two | Official Trailer 3', category: 'Official Teaser', channel: 'Warner Bros. Pictures' },
          { youtubeId: 'TtDd91BCm-U', title: 'Deeper into the Desert: The Sounds of Dune: Part Two', category: 'Behind the Scenes', channel: 'WaterTower Music' }
        ]
      }),
    makeItem('vikram-ghost-squad', 'Vikram: Ghost Squad', 'Movies', 2024, 'Action', 'Tamil', ['Action', 'Thriller', 'Lokiverse'], 4.8, '2h 55m', 'Blockbuster', 'Lokesh Kanagaraj', ['Kamal Haasan', 'Vijay Sethupathi', 'Fahadh Faasil'],
      'A black-ops commander investigates a chain of masked cartel hits across Chennai, uncovering an underground syndicate armed with military contraband.', '#17090b', '#4c0f18', '#f20c18', 'crosshair', { reviewQuery: 'Action' }),
    makeItem('ponniyin-selvan-crown', 'Ponniyin Selvan: Chola Crown', 'Movies', 2024, 'Drama', 'Tamil', ['Historical', 'Epic', 'IMAX'], 4.7, '2h 47m', 'Critics Pick', 'Mani Ratnam', ['Vikram', 'Aishwarya Rai', 'Karthi'],
      'As rival nobles plot to fracture the Chola empire from within, a daring messenger rides across rivers and royal courts to warn the crown prince.', '#1f1206', '#6b3a08', '#fbbf24', 'crown', { reviewQuery: 'Drama' }),
    makeItem('pathaan-protocol', 'Pathaan: Skyfall Mission', 'Movies', 2025, 'Action', 'Hindi', ['Spy', 'Action', '4K HDR'], 4.6, '2h 26m', 'Trending', 'Siddharth Anand', ['Shah Rukh Khan', 'Deepika Padukone', 'John Abraham'],
      'An exiled intelligence agent races across frozen mountain railways and desert airspaces to disarm a rogue mercenary group targeting orbital satellites.', '#0b1628', '#1d3c6e', '#38bdf8', 'horizon', {
        reviewQuery: 'Movies',
        trailerYoutubeId: 'vqu4z34wENw',
        videos: [
          { youtubeId: 'vqu4z34wENw', title: 'Pathaan | Official Trailer', category: 'Official Trailer', channel: 'YRF' }
        ]
      }),
    makeItem('panchayat-phulera', 'Panchayat: Phulera Diaries', 'TV Shows', 2025, 'Drama', 'Hindi', ['Comedy', 'Slice of Life', 'Series'], 4.8, '8 Episodes', 'Critics Pick', 'Deepak Kumar Mishra', ['Jitendra Kumar', 'Raghubir Yadav', 'Neena Gupta'],
      'An engineering graduate reluctantly takes a village council secretary post in rural Phulera, finding unexpected warmth, rivalries, and wisdom.', '#141a0d', '#365314', '#a3e635', 'pillar', { reviewQuery: 'Comedy' }),
    makeItem('rrr-fire-water', 'RRR: Fire & Water', 'Movies', 2024, 'Action', 'Telugu', ['Epic', 'Action', 'Dolby Atmos'], 4.9, '3h 02m', 'Critics Pick', 'S. S. Rajamouli', ['N. T. Rama Rao Jr.', 'Ram Charan', 'Alia Bhatt'],
      'Two legendary revolutionaries forged in fire and water form an unbreakable brotherhood before discovering their sworn duties pit them against each other.', '#1c0c06', '#7c2d12', '#fb923c', 'flame', {
        reviewQuery: 'Action',
        tmdbId: 579974,
        posterUrl: 'https://image.tmdb.org/t/p/w500/nEuulQpdCdnLCRx9iwVbZmtjxnN.jpg',
        trailerYoutubeId: 'NgBoMJy386M',
        videos: [
          { youtubeId: 'NgBoMJy386M', title: 'RRR | Official Telugu Trailer', category: 'Official Trailer', channel: 'DVV Entertainment' },
          { youtubeId: 'OsU0CGZoV8E', title: 'Naatu Naatu — Full Video Song (Telugu)', category: 'Movie Song', channel: 'T-Series / DVV Entertainment' }
        ]
      }),
    makeItem('kalki-2898-horizon', 'Kalki: 2898 Horizon', 'Movies', 2025, 'Sci-Fi', 'Telugu', ['Sci-Fi', 'Mythic', 'IMAX'], 4.7, '2h 58m', 'Featured', 'Nag Ashwin', ['Prabhas', 'Amitabh Bachchan', 'Kamal Haasan'],
      'In a desert megacity ruled from a floating inverted pyramid, a bounty hunter collides with ancient guardians protecting the dawn of a new era.', '#141024', '#3b246b', '#f59e0b', 'eclipse', {
        reviewQuery: 'Sci-Fi',
        trailerYoutubeId: '7WYcMZXic_w',
        videos: [
          { youtubeId: '7WYcMZXic_w', title: 'Bhairava Anthem — Full Video Song (Kalki 2898 AD)', category: 'Movie Song', channel: 'Saregama / Vyjayanthi' }
        ]
      }),
    makeItem('manjummel-abyss', 'Manjummel Abyss', 'Movies', 2024, 'Thriller', 'Malayalam', ['Survival', 'Thriller', 'True Story'], 4.8, '2h 15m', 'Critics Pick', 'Chidambaram', ['Soubin Shahir', 'Sreenath Bhasi', 'Balu Varghese'],
      'A carefree group of friends exploring mist-covered caves faces a desperate subterranean rescue mission when one slips into an uncharted chasm.', '#071418', '#134e4a', '#2dd4bf', 'corridor', { reviewQuery: 'Thriller' }),
    makeItem('aavesham-nights', 'Aavesham Nights', 'Movies', 2025, 'Action', 'Malayalam', ['Action', 'Comedy', 'Soundtrack'], 4.6, '2h 38m', 'Trending', 'Jithu Madhavan', ['Fahadh Faasil', 'Hipzster', 'Sajin Gopu'],
      'Three college newcomers enlist an eccentric local gangster in white-and-gold neon Bengaluru, sparking chaotic loyalty and explosive set pieces.', '#1b0b24', '#581c87', '#f472b6', 'spotlight', { reviewQuery: 'Comedy' }),
    makeItem('kantara-forest-spirit', 'Kantara: Forest Spirit', 'Movies', 2024, 'Mystery', 'Kannada', ['Folklore', 'Mystery', 'Drama'], 4.8, '2h 28m', 'Critics Pick', 'Rishab Shetty', ['Rishab Shetty', 'Sapthami Gowda', 'Kishore'],
      'Along the torch-lit edges of a coastal forest, ancestral traditions clash with land greed until a fiery guardian ritual awakens.', '#180a05', '#661d09', '#f59e0b', 'flame', {
        reviewQuery: 'Drama',
        trailerYoutubeId: 'v1MOxexpA7Y',
        videos: [
          { youtubeId: 'v1MOxexpA7Y', title: 'Kantara | Official Trailer', category: 'Official Trailer', channel: 'Hombale Films' },
          { youtubeId: 'gH_RYRwVrVM', title: 'Varaha Roopam — Official Video Song', category: 'Movie Song', channel: 'Hombale Films' }
        ]
      }),
    makeItem('kgf-gold-empire', 'KGF: Gold Empire', 'Movies', 2024, 'Crime', 'Kannada', ['Crime', 'Action', '4K HDR'], 4.7, '2h 48m', 'Blockbuster', 'Prashanth Neel', ['Yash', 'Srinidhi Shetty', 'Sanjay Dutt'],
      'Rising from dust-choked gold mines to forge an untouchable empire, an ambitious outlaw defends his territory against relentless syndicates.', '#171207', '#4d3808', '#fbbf24', 'pillar', { reviewQuery: 'Crime' }),
    makeItem('parasite-basement-echo', 'Parasite: Basement Echo', 'Movies', 2024, 'Thriller', 'Korean', ['Satire', 'Thriller', 'Oscar Winner'], 4.9, '2h 12m', 'Critics Pick', 'Bong Joon-ho', ['Song Kang-ho', 'Choi Woo-shik', 'Park So-dam'],
      'A razor-sharp social thriller where one resourceful family infiltrates a glass-walled hillside mansion, triggering an unforgettable collision of worlds.', '#0b1218', '#1e293b', '#38bdf8', 'corridor', {
        reviewQuery: 'Thriller',
        tmdbId: 496243,
        posterUrl: 'https://image.tmdb.org/t/p/w500/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg',
        trailerYoutubeId: '5xH0HfJHsaY',
        videos: [
          { youtubeId: '5xH0HfJHsaY', title: 'Parasite | Official Trailer', category: 'Official Trailer', channel: 'NEON' }
        ]
      }),
    makeItem('squid-protocol-s2', 'Squid Protocol (Season 2)', 'TV Shows', 2025, 'Thriller', 'Korean', ['Survival', 'Mystery', 'Series'], 4.7, '9 Episodes', 'Trending', 'Hwang Dong-hyuk', ['Lee Jung-jae', 'Wi Ha-joon', 'Lee Byung-hun'],
      'Returning to the neon labyrinth of high-stakes games, Player 456 infiltrates the command hierarchy to dismantle the island from within.', '#1a0916', '#6b1046', '#ec4899', 'matrix', { reviewQuery: 'Series' }),
    makeItem('spirited-skies', 'Spirited Skies', 'Movies', 2024, 'Sci-Fi', 'Japanese', ['Animation', 'Fantasy', 'Dolby Atmos'], 4.9, '2h 05m', 'Critics Pick', 'Hayao Miyazaki', ['Rumi Hiiragi', 'Miyu Irino', 'Mari Natsuki'],
      'Drifting beyond twilight clouds into a bustling spirit bathhouse and skybound train line, a young traveler discovers courage and memory.', '#0b1528', '#1e3a8a', '#60a5fa', 'saturn', { reviewQuery: 'Animation', tmdbId: 129 }),
    makeItem('shogun-crimson-blade', 'Shogun: Crimson Blade', 'TV Shows', 2025, 'Drama', 'Japanese', ['Historical', 'Samurai', 'Series'], 4.9, '10 Episodes', 'Critics Pick', 'Frederick E. O. Toye', ['Hiroyuki Sanada', 'Anna Sawai', 'Cosmo Jarvis'],
      'Amidst feudal alliances in 1600 Osaka, a master strategist and a bilingual noblewoman navigate court intrigue and looming civil war.', '#1a0a0a', '#5c1414', '#f20c18', 'crown', { reviewQuery: 'Drama' }),
    makeItem('la-casa-vault-zero', 'La Casa: Vault Zero', 'TV Shows', 2025, 'Crime', 'Spanish', ['Heist', 'Crime', 'Series'], 4.7, '8 Episodes', 'Trending', 'Alex Pina', ['Alvaro Morte', 'Ursula Corbero', 'Pedro Alonso'],
      'Armed with red jumpsuits and an airtight acoustic blueprint, a mastermind crew engineers a zero-casualty breach inside Madrid’s central vault.', '#19080b', '#6b0f1a', '#f20c18', 'noir', { reviewQuery: 'Crime' }),
    makeItem('lupin-velvet-shadow', 'Lupin: Velvet Shadow', 'TV Shows', 2025, 'Mystery', 'French', ['Heist', 'Mystery', 'Paris'], 4.6, '7 Episodes', 'Featured', 'Louis Leterrier', ['Omar Sy', 'Ludivine Sagnier', 'Herve Pierre'],
      'Inspired by gentleman-thief novels, a master of disguise outwits Paris investigators through museum rooftops, opera houses, and hidden catacombs.', '#0c1122', '#232f5c', '#a78bfa', 'noir', { reviewQuery: 'Mystery' }),
    makeItem('severance-s2', 'Severance (Season 2)', 'TV Shows', 2025, 'Thriller', 'English', ['Mystery', 'Sci-Fi', 'Series'], 4.9, '10 Episodes', 'Critics Pick', 'Ben Stiller & Dan Erickson', ['Adam Scott', 'Britt Lower', 'Zach Cherry'],
      'Mark and the Macrodata Refinement team confront the chilling consequences of tampering with the severance barrier as Lumon tightens its grip on every corridor.', '#0a1622', '#0f3b4c', '#14b8a6', 'corridor', {
        reviewQuery: 'Severance',
        tmdbId: 95396,
        posterUrl: 'https://image.tmdb.org/t/p/w500/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg',
        trailerYoutubeId: '_UXKlYvLGJY',
        videos: [
          { youtubeId: '_UXKlYvLGJY', title: 'Severance — Season 2 Official Teaser / Trailer', category: 'Official Trailer', channel: 'Apple TV+' }
        ]
      }),
    makeItem('neon-cipher', 'Neon Cipher', 'Movies', 2026, 'Sci-Fi', 'English', ['Cyberpunk', 'Thriller', 'Synth'], 4.6, '2h 05m', 'Original', 'Sora Takahashi', ['Lucas Kane', 'Mira Chen', 'Viktor Orlov'],
      'In a rain-soaked megacity wired by neural contracts, an underground data courier intercepts an unencrypted memory fragment worth starting a corporate war over.', '#061414', '#064e3b', '#10b981', 'matrix', { reviewQuery: 'Sci-Fi' }),
    makeItem('andor-s2', 'Andor (Season 2)', 'TV Shows', 2025, 'Sci-Fi', 'English', ['Espionage', 'Drama', 'Series'], 4.8, '12 Episodes', 'Trending', 'Tony Gilroy', ['Diego Luna', 'Stellan Skarsgard', 'Genevieve O’Reilly'],
      'As political tension escalates toward open rebellion, Cassian Andor navigates shifting alliances and impossible sacrifices across four pivotal years.', '#1a1114', '#4c1d24', '#f20c18', 'orbit', { reviewQuery: 'Andor', tmdbId: 83867 }),
    makeItem('celestial-voyage', 'Celestial Voyage', 'Movies', 2025, 'Sci-Fi', 'English', ['Space', 'Adventure', 'Dolby Atmos'], 4.8, '2h 28m', 'Featured', 'Elena Vance', ['Maya Sterling', 'Owen Reid', 'Amina Diallo'],
      'An isolated deep-space surveyor detects a resonant radio pulse beneath Saturn’s rings, forcing a solitary astronaut to chart beyond mapped telemetry.', '#090d1d', '#1e2b58', '#f59e0b', 'saturn', { blogId: 'blog-practical-effects-revival', reviewQuery: 'Sci-Fi' }),
    makeItem('sinners', 'Sinners', 'Movies', 2025, 'Thriller', 'English', ['Thriller', 'Music', 'Period Drama'], 4.5, '2h 17m', 'Trending', 'Ryan Coogler', ['Michael B. Jordan', 'Hailee Steinfeld', 'Delroy Lindo'],
      'Trying to leave their troubled lives behind, twin brothers return to their hometown to start again, only to discover an even greater evil waiting to welcome them.', '#1a0a0d', '#5b131d', '#fb7185', 'spotlight', { reviewQuery: 'Sinners' }),
    makeItem('black-ledger', 'Black Ledger', 'Movies', 2025, 'Mystery', 'English', ['Neo-Noir', 'Detective', 'Drama'], 4.5, '1h 58m', 'Original', 'Arthur Pendelton', ['Gabriel Cross', 'Claire Fontaine', 'Hector Silva'],
      'A weary harbor investigator follows a trail of burned accounting books through 1950s rain-lashed alleys, where every witness owes the same syndicate.', '#111318', '#272b36', '#e5e7eb', 'noir', { reviewQuery: 'Noir' }),
    makeItem('the-bear-s3', 'The Bear (Season 3)', 'TV Shows', 2024, 'Drama', 'English', ['Drama', 'Culinary', 'Series'], 4.4, '10 Episodes', 'Critics Pick', 'Christopher Storer', ['Jeremy Allen White', 'Ayo Edebiri', 'Ebon Moss-Bachrach'],
      'Carmy, Sydney, and Richie push their newly elevated Chicago kitchen toward perfection while wrestling with grief, ambition, and relentless standards.', '#101521', '#24304a', '#60a5fa', 'flame', { blogId: 'blog-prestige-tv-episodes', reviewQuery: 'The Bear', tmdbId: 136315 }),
    makeItem('the-syndicate', 'The Syndicate', 'TV Shows', 2025, 'Crime', 'English', ['Crime', 'Drama', 'Series'], 4.6, '8 Episodes', 'Original', 'Marco Bellini', ['Vincent Moretti', 'Sofia Conti', 'David Mercer'],
      'After forty years steering maritime trade and municipal power, a patriarch watches loyalty fracture across three competing families in one brutal winter.', '#170d09', '#451a03', '#d97706', 'pillar', { blogId: 'blog-prestige-tv-episodes', reviewQuery: 'Drama' }),
    makeItem('chrono-88', 'Chrono 88', 'TV Shows', 2026, 'Sci-Fi', 'English', ['Retro', 'Synthwave', 'Adventure'], 4.4, '8 Episodes', 'Original', 'Maxine Holloway', ['Devon Cole', 'Tessa Park', 'Leo Ramirez'],
      'Two late-night radio engineers tune an analog console that rewinds local time by 24 hours—each reset rewriting the neon skyline outside their studio.', '#190a2b', '#4c1d95', '#ec4899', 'horizon', { reviewQuery: 'Comedy' }),
    makeItem('dust-fury', 'Dust Fury', 'Movies', 2026, 'Action', 'English', ['Action', 'Chase', 'IMAX'], 4.3, '1h 54m', 'Original', 'Troy Callahan', ['Jax Ryder', 'Kira Voss', 'Marcus Bell'],
      'Across a sun-scorched desert highway, an armored convoy carrying clean-water reserves becomes the target of rival motor gangs in a nonstop practical-stunt showdown.', '#1c1008', '#7c2d12', '#fb923c', 'chevron', { blogId: 'blog-practical-effects-revival', reviewQuery: 'Movies' })
  ];

  var items = SEED_ITEMS.slice();

  function renderMotifSvg(motif, accent) {
    var c = escapeHtml(accent || '#f20c18');
    var bodies = {
      saturn: '<circle cx="60" cy="56" r="24" fill="' + c + '" fill-opacity="0.24" stroke="' + c + '" stroke-width="2" /><ellipse cx="60" cy="56" rx="48" ry="13" transform="rotate(-18 60 56)" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="2" /><circle cx="94" cy="24" r="2" fill="#fff" /><circle cx="24" cy="30" r="1.5" fill="#fff" />',
      crosshair: '<circle cx="60" cy="60" r="32" fill="none" stroke="' + c + '" stroke-width="2" stroke-opacity="0.7" /><circle cx="60" cy="60" r="16" fill="' + c + '" fill-opacity="0.18" stroke="#fff" stroke-width="1.5" /><path d="M60 16v18M60 86v18M16 60h18M86 60h18" stroke="rgba(255,255,255,0.6)" stroke-width="2" />',
      horizon: '<circle cx="60" cy="52" r="26" fill="' + c + '" fill-opacity="0.35" /><path d="M12 68h96M20 78h80M28 88h64M38 98h44" stroke="rgba(255,255,255,0.55)" stroke-width="2" />',
      corridor: '<rect x="24" y="20" width="72" height="80" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2" /><rect x="38" y="32" width="44" height="56" fill="none" stroke="' + c + '" stroke-width="2" /><rect x="49" y="44" width="22" height="32" fill="' + c + '" fill-opacity="0.26" />',
      matrix: '<path d="M30 22v76M48 16v88M66 28v64M84 18v84" stroke="' + c + '" stroke-width="2.5" stroke-dasharray="6 5" stroke-opacity="0.7" /><rect x="36" y="42" width="48" height="36" rx="6" fill="rgba(11,14,20,0.6)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" />',
      crown: '<path d="M24 80 32 42l28 18 28-18 8 38H24Z" fill="' + c + '" fill-opacity="0.26" stroke="' + c + '" stroke-width="2.2" stroke-linejoin="round" /><circle cx="60" cy="30" r="4" fill="#fff" /><path d="M26 88h68" stroke="rgba(255,255,255,0.6)" stroke-width="2.5" stroke-linecap="round" />',
      flame: '<path d="M62 20c14 18 26 30 26 48a28 28 0 1 1-56 0c0-14 8-24 16-32 2 10 8 14 12 14-2-10 0-20 2-30Z" fill="' + c + '" fill-opacity="0.28" stroke="' + c + '" stroke-width="2" />',
      noir: '<path d="M22 26h76M22 42h76M22 58h76M22 74h76M22 90h76" stroke="rgba(255,255,255,0.28)" stroke-width="2.5" /><circle cx="76" cy="48" r="18" fill="' + c + '" fill-opacity="0.28" />',
      spotlight: '<polygon points="60,18 24,96 96,96" fill="' + c + '" fill-opacity="0.22" /><circle cx="60" cy="76" r="18" fill="none" stroke="' + c + '" stroke-width="2" />',
      pillar: '<rect x="28" y="28" width="14" height="64" rx="2" fill="' + c + '" fill-opacity="0.28" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" /><rect x="53" y="20" width="14" height="72" rx="2" fill="' + c + '" fill-opacity="0.4" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" /><rect x="78" y="34" width="14" height="58" rx="2" fill="' + c + '" fill-opacity="0.28" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />',
      chevron: '<path d="M26 78 60 32l34 46M36 90l24-32 24 32" fill="none" stroke="' + c + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />'
    };
    var fallback = '<circle cx="60" cy="58" r="30" fill="' + c + '" fill-opacity="0.22" /><polygon points="50,42 80,58 50,74" fill="rgba(255,255,255,0.85)" />';
    return '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' + (bodies[motif] || fallback) + '</svg>';
  }

  function renderPosterVisual(item) {
    var p = (item && item.palette) || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
    var style = 'background: radial-gradient(circle at 80% 18%, ' + escapeHtml(p.accent) + '40 0%, transparent 55%), linear-gradient(155deg, ' + escapeHtml(p.from) + ' 0%, ' + escapeHtml(p.via) + ' 100%);';
    var posterUrl = sanitizeImageUrl(item && item.posterUrl);
    var imgHtml = posterUrl
      ? '<img class="ff-poster-img" src="' + escapeHtml(posterUrl) + '" alt="' + escapeHtml(item.title) + ' official poster" loading="lazy" decoding="async" referrerpolicy="no-referrer" />' +
        '<span class="ff-poster-scrim" aria-hidden="true"></span>'
      : '';
    return (
      '<div class="ff-poster-art" style="' + style + '">' +
        renderMotifSvg(item && item.motif, p.accent) +
        imgHtml +
        '<div class="ff-poster-title-overlay">' +
          '<span class="ff-poster-year">' + escapeHtml(item.year) + ' · ' + escapeHtml(item.genre) + (item.language ? ' · ' + escapeHtml(item.language) : '') + '</span>' +
          '<span class="ff-poster-wordmark">' + escapeHtml(item.title) + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function getVerifiedVideos(item) {
    if (!item) return [];
    var raw = Array.isArray(item.videos) ? item.videos.slice() : [];
    var seen = {};
    var out = [];
    raw.forEach(function (v) {
      var yid = sanitizeYoutubeId(v && v.youtubeId);
      if (!yid || seen[yid]) return;
      seen[yid] = true;
      out.push({
        youtubeId: yid,
        title: String(v.title || item.title),
        category: String(v.category || 'Official Trailer'),
        channel: String(v.channel || 'Official Channel')
      });
    });
    var primaryId = sanitizeYoutubeId(item.trailerYoutubeId);
    if (primaryId && !seen[primaryId]) {
      out.unshift({
        youtubeId: primaryId,
        title: item.title + ' — Official Trailer',
        category: 'Official Trailer',
        channel: 'Official Channel'
      });
    }
    return out;
  }

  function buildYoutubeSearchUrl(item, topicLabel) {
    var lang = (item && item.language && item.language !== 'English') ? (' ' + item.language) : '';
    var q = (item ? item.title : '') + ' ' + (item ? item.year : '') + lang + ' ' + topicLabel;
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q.trim());
  }

  function getRelatedCatalogVideos(item, limit) {
    if (!item) return [];
    var max = Number(limit) || 6;
    return items
      .filter(function (candidate) {
        if (!candidate || candidate.id === item.id) return false;
        return candidate.genre === item.genre || candidate.language === item.language || getVerifiedVideos(candidate).length > 0;
      })
      .sort(function (a, b) {
        var aHas = getVerifiedVideos(a).length > 0 ? 1 : 0;
        var bHas = getVerifiedVideos(b).length > 0 ? 1 : 0;
        var aMatch = (a.genre === item.genre ? 2 : 0) + (a.language === item.language ? 1 : 0);
        var bMatch = (b.genre === item.genre ? 2 : 0) + (b.language === item.language ? 1 : 0);
        return (bHas - aHas) || (bMatch - aMatch) || (b.rating - a.rating);
      })
      .slice(0, max)
      .map(function (candidate) {
        var vids = getVerifiedVideos(candidate);
        return {
          item: candidate,
          primaryVideo: vids[0] || null
        };
      });
  }

  function uniqueList(seed, field) {
    var seen = {};
    var out = [];
    seed.concat(items.map(function (i) { return typeof field === 'string' ? i[field] : null; })).forEach(function (val) {
      if (val && !seen[val]) { seen[val] = true; out.push(val); }
    });
    return out;
  }

  function setItems(nextItems) {
    if (!Array.isArray(nextItems) || !nextItems.length) return items;
    items = nextItems.slice();
    try {
      if (typeof global.window !== 'undefined' && typeof global.CustomEvent === 'function') {
        global.window.dispatchEvent(new global.CustomEvent('funfusion:catalog-change', { detail: { items: items } }));
      }
    } catch (_) {}
    return items;
  }

  function syncFromServer() {
    if (typeof global.fetch !== 'function') return Promise.resolve(items);
    try {
      var loc = global.location || (global.window && global.window.location);
      if (!loc || (loc.protocol !== 'http:' && loc.protocol !== 'https:')) {
        return Promise.resolve(items);
      }
    } catch (_) {
      return Promise.resolve(items);
    }
    return global
      .fetch('/api/catalog', { method: 'GET', credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && data.ok && Array.isArray(data.items) && data.items.length) {
          return setItems(data.items);
        }
        return items;
      })
      .catch(function () { return items; });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('error', function (event) {
      var el = event && event.target;
      if (el && el.tagName === 'IMG' && el.classList && el.classList.contains('ff-poster-img')) {
        el.hidden = true;
      }
    }, true);
  }

  var api = {
    get ITEMS() { return items; },
    SEED_ITEMS: SEED_ITEMS,
    ALL_LANGUAGES: ALL_LANGUAGES,
    getAll: function () { return items.slice(); },
    getById: function (id) { return items.find(function (item) { return item.id === id; }) || null; },
    getGenres: function () { return uniqueList([], 'genre'); },
    getLanguages: function () { return uniqueList(ALL_LANGUAGES, 'language'); },
    setItems: setItems,
    syncFromServer: syncFromServer,
    renderPosterVisual: renderPosterVisual,
    getVerifiedVideos: getVerifiedVideos,
    getRelatedCatalogVideos: getRelatedCatalogVideos,
    buildYoutubeSearchUrl: buildYoutubeSearchUrl,
    sanitizeYoutubeId: sanitizeYoutubeId,
    sanitizeImageUrl: sanitizeImageUrl,
    escapeHtml: escapeHtml
  };

  global.FunFusionCatalog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
