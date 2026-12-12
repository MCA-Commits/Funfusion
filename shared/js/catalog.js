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
    'English',
    'Tamil',
    'Hindi',
    'Telugu',
    'Malayalam',
    'Kannada',
    'Korean',
    'Japanese',
    'Spanish',
    'French'
  ];

  var ITEMS = [
    {
      id: 'shadow-protocol',
      title: 'Shadow Protocol',
      type: 'Movies',
      year: 2026,
      genre: 'Action',
      language: 'English',
      tags: ['Espionage', 'Action', '4K HDR'],
      rating: 4.7,
      duration: '2h 14m',
      badge: 'Original',
      director: 'Julian Vance',
      cast: ['Daniel Brooks', 'Nadia Volkov', 'Kenji Sato'],
      synopsis:
        'When a covert intelligence cipher leaks across three European capitals, a disavowed field operative has twelve hours to uncover the mole inside his own agency.',
      palette: { from: '#0f172a', via: '#1e3a5f', accent: '#f20c18' },
      motif: 'crosshair',
      reviewQuery: 'Dune'
    },
    {
      id: 'dune-part-two',
      title: 'Dune: Part Two',
      type: 'Movies',
      year: 2024,
      genre: 'Sci-Fi',
      language: 'English',
      tags: ['Sci-Fi', 'Epic', 'IMAX'],
      rating: 4.9,
      duration: '2h 46m',
      badge: 'Critics Pick',
      director: 'Denis Villeneuve',
      cast: ['Timothee Chalamet', 'Zendaya', 'Rebecca Ferguson'],
      synopsis:
        'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family, facing a tragic choice between love and fate.',
      palette: { from: '#1c1208', via: '#78350f', accent: '#f59e0b' },
      motif: 'eclipse',
      blogId: 'blog-dune-soundscape',
      reviewQuery: 'Dune: Part Two'
    },
    {
      id: 'vikram-ghost-squad',
      title: 'Vikram: Ghost Squad',
      type: 'Movies',
      year: 2024,
      genre: 'Action',
      language: 'Tamil',
      tags: ['Action', 'Thriller', 'Lokiverse'],
      rating: 4.8,
      duration: '2h 55m',
      badge: 'Blockbuster',
      director: 'Lokesh Kanagaraj',
      cast: ['Kamal Haasan', 'Vijay Sethupathi', 'Fahadh Faasil'],
      synopsis:
        'A black-ops commander investigates a chain of masked cartel hits across Chennai, uncovering an underground syndicate armed with military contraband.',
      palette: { from: '#17090b', via: '#4c0f18', accent: '#f20c18' },
      motif: 'crosshair',
      reviewQuery: 'Action'
    },
    {
      id: 'ponniyin-selvan-crown',
      title: 'Ponniyin Selvan: Chola Crown',
      type: 'Movies',
      year: 2024,
      genre: 'Drama',
      language: 'Tamil',
      tags: ['Historical', 'Epic', 'IMAX'],
      rating: 4.7,
      duration: '2h 47m',
      badge: 'Critics Pick',
      director: 'Mani Ratnam',
      cast: ['Vikram', 'Aishwarya Rai', 'Karthi'],
      synopsis:
        'As rival nobles plot to fracture the Chola empire from within, a daring messenger rides across rivers and royal courts to warn the crown prince.',
      palette: { from: '#1f1206', via: '#6b3a08', accent: '#fbbf24' },
      motif: 'crown',
      reviewQuery: 'Drama'
    },
    {
      id: 'pathaan-protocol',
      title: 'Pathaan: Skyfall Mission',
      type: 'Movies',
      year: 2025,
      genre: 'Action',
      language: 'Hindi',
      tags: ['Spy', 'Action', '4K HDR'],
      rating: 4.6,
      duration: '2h 26m',
      badge: 'Trending',
      director: 'Siddharth Anand',
      cast: ['Shah Rukh Khan', 'Deepika Padukone', 'John Abraham'],
      synopsis:
        'An exiled intelligence agent races across frozen mountain railways and desert airspaces to disarm a rogue mercenary group targeting orbital satellites.',
      palette: { from: '#0b1628', via: '#1d3c6e', accent: '#38bdf8' },
      motif: 'horizon',
      reviewQuery: 'Movies'
    },
    {
      id: 'panchayat-phulera',
      title: 'Panchayat: Phulera Diaries',
      type: 'TV Shows',
      year: 2025,
      genre: 'Drama',
      language: 'Hindi',
      tags: ['Comedy', 'Slice of Life', 'Series'],
      rating: 4.8,
      duration: '8 Episodes',
      badge: 'Critics Pick',
      director: 'Deepak Kumar Mishra',
      cast: ['Jitendra Kumar', 'Raghubir Yadav', 'Neena Gupta'],
      synopsis:
        'An engineering graduate reluctantly takes a village council secretary post in rural Phulera, finding unexpected warmth, rivalries, and wisdom.',
      palette: { from: '#141a0d', via: '#365314', accent: '#a3e635' },
      motif: 'pillar',
      reviewQuery: 'Comedy'
    },
    {
      id: 'rrr-fire-water',
      title: 'RRR: Fire & Water',
      type: 'Movies',
      year: 2024,
      genre: 'Action',
      language: 'Telugu',
      tags: ['Epic', 'Action', 'Dolby Atmos'],
      rating: 4.9,
      duration: '3h 02m',
      badge: 'Critics Pick',
      director: 'S. S. Rajamouli',
      cast: ['N. T. Rama Rao Jr.', 'Ram Charan', 'Alia Bhatt'],
      synopsis:
        'Two legendary revolutionaries forged in fire and water form an unbreakable brotherhood before discovering their sworn duties pit them against each other.',
      palette: { from: '#1c0c06', via: '#7c2d12', accent: '#fb923c' },
      motif: 'flame',
      reviewQuery: 'Action'
    },
    {
      id: 'kalki-2898-horizon',
      title: 'Kalki: 2898 Horizon',
      type: 'Movies',
      year: 2025,
      genre: 'Sci-Fi',
      language: 'Telugu',
      tags: ['Sci-Fi', 'Mythic', 'IMAX'],
      rating: 4.7,
      duration: '2h 58m',
      badge: 'Featured',
      director: 'Nag Ashwin',
      cast: ['Prabhas', 'Amitabh Bachchan', 'Kamal Haasan'],
      synopsis:
        'In a desert megacity ruled from a floating inverted pyramid, a bounty hunter collides with ancient guardians protecting the dawn of a new era.',
      palette: { from: '#141024', via: '#3b246b', accent: '#f59e0b' },
      motif: 'eclipse',
      reviewQuery: 'Sci-Fi'
    },
    {
      id: 'manjummel-abyss',
      title: 'Manjummel Abyss',
      type: 'Movies',
      year: 2024,
      genre: 'Thriller',
      language: 'Malayalam',
      tags: ['Survival', 'Thriller', 'True Story'],
      rating: 4.8,
      duration: '2h 15m',
      badge: 'Critics Pick',
      director: 'Chidambaram',
      cast: ['Soubin Shahir', 'Sreenath Bhasi', 'Balu Varghese'],
      synopsis:
        'A carefree group of friends exploring mist-covered caves faces a desperate subterranean rescue mission when one slips into an uncharted chasm.',
      palette: { from: '#071418', via: '#134e4a', accent: '#2dd4bf' },
      motif: 'corridor',
      reviewQuery: 'Thriller'
    },
    {
      id: 'aavesham-nights',
      title: 'Aavesham Nights',
      type: 'Movies',
      year: 2025,
      genre: 'Action',
      language: 'Malayalam',
      tags: ['Action', 'Comedy', 'Soundtrack'],
      rating: 4.6,
      duration: '2h 38m',
      badge: 'Trending',
      director: 'Jithu Madhavan',
      cast: ['Fahadh Faasil', 'Hipzster', 'Sajin Gopu'],
      synopsis:
        'Three college newcomers enlist an eccentric local gangster in white-and-gold neon Bengaluru, sparking chaotic loyalty and explosive set pieces.',
      palette: { from: '#1b0b24', via: '#581c87', accent: '#f472b6' },
      motif: 'spotlight',
      reviewQuery: 'Comedy'
    },
    {
      id: 'kantara-forest-spirit',
      title: 'Kantara: Forest Spirit',
      type: 'Movies',
      year: 2024,
      genre: 'Mystery',
      language: 'Kannada',
      tags: ['Folklore', 'Mystery', 'Drama'],
      rating: 4.8,
      duration: '2h 28m',
      badge: 'Critics Pick',
      director: 'Rishab Shetty',
      cast: ['Rishab Shetty', 'Sapthami Gowda', 'Kishore'],
      synopsis:
        'Along the torch-lit edges of a coastal forest, ancestral traditions clash with land greed until a fiery guardian ritual awakens.',
      palette: { from: '#180a05', via: '#661d09', accent: '#f59e0b' },
      motif: 'flame',
      reviewQuery: 'Drama'
    },
    {
      id: 'kgf-gold-empire',
      title: 'KGF: Gold Empire',
      type: 'Movies',
      year: 2024,
      genre: 'Crime',
      language: 'Kannada',
      tags: ['Crime', 'Action', '4K HDR'],
      rating: 4.7,
      duration: '2h 48m',
      badge: 'Blockbuster',
      director: 'Prashanth Neel',
      cast: ['Yash', 'Srinidhi Shetty', 'Sanjay Dutt'],
      synopsis:
        'Rising from dust-choked gold mines to forge an untouchable empire, an ambitious outlaw defends his territory against relentless syndicates.',
      palette: { from: '#171207', via: '#4d3808', accent: '#fbbf24' },
      motif: 'pillar',
      reviewQuery: 'Crime'
    },
    {
      id: 'parasite-basement-echo',
      title: 'Parasite: Basement Echo',
      type: 'Movies',
      year: 2024,
      genre: 'Thriller',
      language: 'Korean',
      tags: ['Satire', 'Thriller', 'Oscar Winner'],
      rating: 4.9,
      duration: '2h 12m',
      badge: 'Critics Pick',
      director: 'Bong Joon-ho',
      cast: ['Song Kang-ho', 'Choi Woo-shik', 'Park So-dam'],
      synopsis:
        'A razor-sharp social thriller where one resourceful family infiltrates a glass-walled hillside mansion, triggering an unforgettable collision of worlds.',
      palette: { from: '#0b1218', via: '#1e293b', accent: '#38bdf8' },
      motif: 'corridor',
      reviewQuery: 'Thriller'
    },
    {
      id: 'squid-protocol-s2',
      title: 'Squid Protocol (Season 2)',
      type: 'TV Shows',
      year: 2025,
      genre: 'Thriller',
      language: 'Korean',
      tags: ['Survival', 'Mystery', 'Series'],
      rating: 4.7,
      duration: '9 Episodes',
      badge: 'Trending',
      director: 'Hwang Dong-hyuk',
      cast: ['Lee Jung-jae', 'Wi Ha-joon', 'Lee Byung-hun'],
      synopsis:
        'Returning to the neon labyrinth of high-stakes games, Player 456 infiltrates the command hierarchy to dismantle the island from within.',
      palette: { from: '#1a0916', via: '#6b1046', accent: '#ec4899' },
      motif: 'matrix',
      reviewQuery: 'Series'
    },
    {
      id: 'spirited-skies',
      title: 'Spirited Skies',
      type: 'Movies',
      year: 2024,
      genre: 'Sci-Fi',
      language: 'Japanese',
      tags: ['Animation', 'Fantasy', 'Dolby Atmos'],
      rating: 4.9,
      duration: '2h 05m',
      badge: 'Critics Pick',
      director: 'Hayao Miyazaki',
      cast: ['Rumi Hiiragi', 'Miyu Irino', 'Mari Natsuki'],
      synopsis:
        'Drifting beyond twilight clouds into a bustling spirit bathhouse and skybound train line, a young traveler discovers courage and memory.',
      palette: { from: '#0b1528', via: '#1e3a8a', accent: '#60a5fa' },
      motif: 'saturn',
      reviewQuery: 'Animation'
    },
    {
      id: 'shogun-crimson-blade',
      title: 'Shogun: Crimson Blade',
      type: 'TV Shows',
      year: 2025,
      genre: 'Drama',
      language: 'Japanese',
      tags: ['Historical', 'Samurai', 'Series'],
      rating: 4.9,
      duration: '10 Episodes',
      badge: 'Critics Pick',
      director: 'Frederick E. O. Toye',
      cast: ['Hiroyuki Sanada', 'Anna Sawai', 'Cosmo Jarvis'],
      synopsis:
        'Amidst feudal alliances in 1600 Osaka, a master strategist and a bilingual noblewoman navigate court intrigue and looming civil war.',
      palette: { from: '#1a0a0a', via: '#5c1414', accent: '#f20c18' },
      motif: 'crown',
      reviewQuery: 'Drama'
    },
    {
      id: 'la-casa-vault-zero',
      title: 'La Casa: Vault Zero',
      type: 'TV Shows',
      year: 2025,
      genre: 'Crime',
      language: 'Spanish',
      tags: ['Heist', 'Crime', 'Series'],
      rating: 4.7,
      duration: '8 Episodes',
      badge: 'Trending',
      director: 'Alex Pina',
      cast: ['Alvaro Morte', 'Ursula Corbero', 'Pedro Alonso'],
      synopsis:
        'Armed with red jumpsuits and an airtight acoustic blueprint, a mastermind crew engineers a zero-casualty breach inside Madrid’s central vault.',
      palette: { from: '#19080b', via: '#6b0f1a', accent: '#f20c18' },
      motif: 'noir',
      reviewQuery: 'Crime'
    },
    {
      id: 'lupin-velvet-shadow',
      title: 'Lupin: Velvet Shadow',
      type: 'TV Shows',
      year: 2025,
      genre: 'Mystery',
      language: 'French',
      tags: ['Heist', 'Mystery', 'Paris'],
      rating: 4.6,
      duration: '7 Episodes',
      badge: 'Featured',
      director: 'Louis Leterrier',
      cast: ['Omar Sy', 'Ludivine Sagnier', 'Herve Pierre'],
      synopsis:
        'Inspired by gentleman-thief novels, a master of disguise outwits Paris investigators through museum rooftops, opera houses, and hidden catacombs.',
      palette: { from: '#0c1122', via: '#232f5c', accent: '#a78bfa' },
      motif: 'noir',
      reviewQuery: 'Mystery'
    },
    {
      id: 'severance-s2',
      title: 'Severance (Season 2)',
      type: 'TV Shows',
      year: 2025,
      genre: 'Thriller',
      language: 'English',
      tags: ['Mystery', 'Sci-Fi', 'Series'],
      rating: 4.9,
      duration: '10 Episodes',
      badge: 'Critics Pick',
      director: 'Ben Stiller & Dan Erickson',
      cast: ['Adam Scott', 'Britt Lower', 'Zach Cherry'],
      synopsis:
        'Mark and the Macrodata Refinement team confront the chilling consequences of tampering with the severance barrier as Lumon tightens its grip on every corridor.',
      palette: { from: '#0a1622', via: '#0f3b4c', accent: '#14b8a6' },
      motif: 'corridor',
      reviewQuery: 'Severance'
    },
    {
      id: 'neon-cipher',
      title: 'Neon Cipher',
      type: 'Movies',
      year: 2026,
      genre: 'Sci-Fi',
      language: 'English',
      tags: ['Cyberpunk', 'Thriller', 'Synth'],
      rating: 4.6,
      duration: '2h 05m',
      badge: 'Original',
      director: 'Sora Takahashi',
      cast: ['Lucas Kane', 'Mira Chen', 'Viktor Orlov'],
      synopsis:
        'In a rain-soaked megacity wired by neural contracts, an underground data courier intercepts an unencrypted memory fragment worth starting a corporate war over.',
      palette: { from: '#061414', via: '#064e3b', accent: '#10b981' },
      motif: 'matrix',
      reviewQuery: 'Sci-Fi'
    },
    {
      id: 'andor-s2',
      title: 'Andor (Season 2)',
      type: 'TV Shows',
      year: 2025,
      genre: 'Sci-Fi',
      language: 'English',
      tags: ['Espionage', 'Drama', 'Series'],
      rating: 4.8,
      duration: '12 Episodes',
      badge: 'Trending',
      director: 'Tony Gilroy',
      cast: ['Diego Luna', 'Stellan Skarsgard', 'Genevieve O’Reilly'],
      synopsis:
        'As political tension escalates toward open rebellion, Cassian Andor navigates shifting alliances and impossible sacrifices across four pivotal years.',
      palette: { from: '#1a1114', via: '#4c1d24', accent: '#f20c18' },
      motif: 'orbit',
      reviewQuery: 'Andor'
    },
    {
      id: 'celestial-voyage',
      title: 'Celestial Voyage',
      type: 'Movies',
      year: 2025,
      genre: 'Sci-Fi',
      language: 'English',
      tags: ['Space', 'Adventure', 'Dolby Atmos'],
      rating: 4.8,
      duration: '2h 28m',
      badge: 'Featured',
      director: 'Elena Vance',
      cast: ['Maya Sterling', 'Owen Reid', 'Amina Diallo'],
      synopsis:
        'An isolated deep-space surveyor detects a resonant radio pulse beneath Saturn’s rings, forcing a solitary astronaut to chart beyond mapped telemetry.',
      palette: { from: '#090d1d', via: '#1e2b58', accent: '#f59e0b' },
      motif: 'saturn',
      blogId: 'blog-practical-effects-revival',
      reviewQuery: 'Sci-Fi'
    },
    {
      id: 'sinners',
      title: 'Sinners',
      type: 'Movies',
      year: 2025,
      genre: 'Thriller',
      language: 'English',
      tags: ['Thriller', 'Music', 'Period Drama'],
      rating: 4.5,
      duration: '2h 17m',
      badge: 'Trending',
      director: 'Ryan Coogler',
      cast: ['Michael B. Jordan', 'Hailee Steinfeld', 'Delroy Lindo'],
      synopsis:
        'Trying to leave their troubled lives behind, twin brothers return to their hometown to start again, only to discover an even greater evil waiting to welcome them.',
      palette: { from: '#1a0a0d', via: '#5b131d', accent: '#fb7185' },
      motif: 'spotlight',
      reviewQuery: 'Sinners'
    },
    {
      id: 'black-ledger',
      title: 'Black Ledger',
      type: 'Movies',
      year: 2025,
      genre: 'Mystery',
      language: 'English',
      tags: ['Neo-Noir', 'Detective', 'Drama'],
      rating: 4.5,
      duration: '1h 58m',
      badge: 'Original',
      director: 'Arthur Pendelton',
      cast: ['Gabriel Cross', 'Claire Fontaine', 'Hector Silva'],
      synopsis:
        'A weary harbor investigator follows a trail of burned accounting books through 1950s rain-lashed alleys, where every witness owes the same syndicate.',
      palette: { from: '#111318', via: '#272b36', accent: '#e5e7eb' },
      motif: 'noir',
      reviewQuery: 'Noir'
    },
    {
      id: 'the-bear-s3',
      title: 'The Bear (Season 3)',
      type: 'TV Shows',
      year: 2024,
      genre: 'Drama',
      language: 'English',
      tags: ['Drama', 'Culinary', 'Series'],
      rating: 4.4,
      duration: '10 Episodes',
      badge: 'Critics Pick',
      director: 'Christopher Storer',
      cast: ['Jeremy Allen White', 'Ayo Edebiri', 'Ebon Moss-Bachrach'],
      synopsis:
        'Carmy, Sydney, and Richie push their newly elevated Chicago kitchen toward perfection while wrestling with grief, ambition, and relentless standards.',
      palette: { from: '#101521', via: '#24304a', accent: '#60a5fa' },
      motif: 'flame',
      blogId: 'blog-prestige-tv-episodes',
      reviewQuery: 'The Bear'
    },
    {
      id: 'the-syndicate',
      title: 'The Syndicate',
      type: 'TV Shows',
      year: 2025,
      genre: 'Crime',
      language: 'English',
      tags: ['Crime', 'Drama', 'Series'],
      rating: 4.6,
      duration: '8 Episodes',
      badge: 'Original',
      director: 'Marco Bellini',
      cast: ['Vincent Moretti', 'Sofia Conti', 'David Mercer'],
      synopsis:
        'After forty years steering maritime trade and municipal power, a patriarch watches loyalty fracture across three competing families in one brutal winter.',
      palette: { from: '#170d09', via: '#451a03', accent: '#d97706' },
      motif: 'pillar',
      blogId: 'blog-prestige-tv-episodes',
      reviewQuery: 'Drama'
    },
    {
      id: 'chrono-88',
      title: 'Chrono 88',
      type: 'TV Shows',
      year: 2026,
      genre: 'Sci-Fi',
      language: 'English',
      tags: ['Retro', 'Synthwave', 'Adventure'],
      rating: 4.4,
      duration: '8 Episodes',
      badge: 'Original',
      director: 'Maxine Holloway',
      cast: ['Devon Cole', 'Tessa Park', 'Leo Ramirez'],
      synopsis:
        'Two late-night radio engineers tune an analog console that rewinds local time by 24 hours—each reset rewriting the neon skyline outside their studio.',
      palette: { from: '#190a2b', via: '#4c1d95', accent: '#ec4899' },
      motif: 'horizon',
      reviewQuery: 'Comedy'
    },
    {
      id: 'dust-fury',
      title: 'Dust Fury',
      type: 'Movies',
      year: 2026,
      genre: 'Action',
      language: 'English',
      tags: ['Action', 'Chase', 'IMAX'],
      rating: 4.3,
      duration: '1h 54m',
      badge: 'Original',
      director: 'Troy Callahan',
      cast: ['Jax Ryder', 'Kira Voss', 'Marcus Bell'],
      synopsis:
        'Across a sun-scorched desert highway, an armored convoy carrying clean-water reserves becomes the target of rival motor gangs in a nonstop practical-stunt showdown.',
      palette: { from: '#1c1008', via: '#7c2d12', accent: '#fb923c' },
      motif: 'chevron',
      blogId: 'blog-practical-effects-revival',
      reviewQuery: 'Movies'
    }
  ];

  function renderMotifSvg(motif, accent) {
    var color = escapeHtml(accent || '#f20c18');
    switch (motif) {
      case 'saturn':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<circle cx="60" cy="56" r="24" fill="' + color + '" fill-opacity="0.24" stroke="' + color + '" stroke-width="2" />' +
            '<ellipse cx="60" cy="56" rx="48" ry="13" transform="rotate(-18 60 56)" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="2" />' +
            '<circle cx="94" cy="24" r="2" fill="#fff" />' +
            '<circle cx="24" cy="30" r="1.5" fill="#fff" />' +
          '</svg>'
        );
      case 'crosshair':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<circle cx="60" cy="60" r="32" fill="none" stroke="' + color + '" stroke-width="2" stroke-opacity="0.7" />' +
            '<circle cx="60" cy="60" r="16" fill="' + color + '" fill-opacity="0.18" stroke="#fff" stroke-width="1.5" />' +
            '<path d="M60 16v18M60 86v18M16 60h18M86 60h18" stroke="rgba(255,255,255,0.6)" stroke-width="2" />' +
          '</svg>'
        );
      case 'horizon':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<circle cx="60" cy="52" r="26" fill="' + color + '" fill-opacity="0.35" />' +
            '<path d="M12 68h96M20 78h80M28 88h64M38 98h44" stroke="rgba(255,255,255,0.55)" stroke-width="2" />' +
          '</svg>'
        );
      case 'corridor':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<rect x="24" y="20" width="72" height="80" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2" />' +
            '<rect x="38" y="32" width="44" height="56" fill="none" stroke="' + color + '" stroke-width="2" />' +
            '<rect x="49" y="44" width="22" height="32" fill="' + color + '" fill-opacity="0.26" />' +
          '</svg>'
        );
      case 'matrix':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<path d="M30 22v76M48 16v88M66 28v64M84 18v84" stroke="' + color + '" stroke-width="2.5" stroke-dasharray="6 5" stroke-opacity="0.7" />' +
            '<rect x="36" y="42" width="48" height="36" rx="6" fill="rgba(11,14,20,0.6)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" />' +
          '</svg>'
        );
      case 'crown':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<path d="M24 80 32 42l28 18 28-18 8 38H24Z" fill="' + color + '" fill-opacity="0.26" stroke="' + color + '" stroke-width="2.2" stroke-linejoin="round" />' +
            '<circle cx="60" cy="30" r="4" fill="#fff" />' +
            '<path d="M26 88h68" stroke="rgba(255,255,255,0.6)" stroke-width="2.5" stroke-linecap="round" />' +
          '</svg>'
        );
      case 'flame':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<path d="M62 20c14 18 26 30 26 48a28 28 0 1 1-56 0c0-14 8-24 16-32 2 10 8 14 12 14-2-10 0-20 2-30Z" fill="' + color + '" fill-opacity="0.28" stroke="' + color + '" stroke-width="2" />' +
          '</svg>'
        );
      case 'noir':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<path d="M22 26h76M22 42h76M22 58h76M22 74h76M22 90h76" stroke="rgba(255,255,255,0.28)" stroke-width="2.5" />' +
            '<circle cx="76" cy="48" r="18" fill="' + color + '" fill-opacity="0.28" />' +
          '</svg>'
        );
      case 'spotlight':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<polygon points="60,18 24,96 96,96" fill="' + color + '" fill-opacity="0.22" />' +
            '<circle cx="60" cy="76" r="18" fill="none" stroke="' + color + '" stroke-width="2" />' +
          '</svg>'
        );
      case 'pillar':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<rect x="28" y="28" width="14" height="64" rx="2" fill="' + color + '" fill-opacity="0.28" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />' +
            '<rect x="53" y="20" width="14" height="72" rx="2" fill="' + color + '" fill-opacity="0.4" stroke="' + color + '" stroke-width="1.5" />' +
            '<rect x="78" y="34" width="14" height="58" rx="2" fill="' + color + '" fill-opacity="0.28" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />' +
          '</svg>'
        );
      case 'chevron':
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<path d="M26 78 60 32l34 46M36 90l24-32 24 32" fill="none" stroke="' + color + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />' +
          '</svg>'
        );
      default:
        return (
          '<svg viewBox="0 0 120 120" class="ff-poster-svg" aria-hidden="true">' +
            '<circle cx="60" cy="58" r="30" fill="' + color + '" fill-opacity="0.22" />' +
            '<polygon points="50,42 80,58 50,74" fill="rgba(255,255,255,0.85)" />' +
          '</svg>'
        );
    }
  }

  function renderPosterVisual(item) {
    var palette = item.palette || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
    var style =
      'background: radial-gradient(circle at 80% 18%, ' +
      escapeHtml(palette.accent) +
      '40 0%, transparent 55%), linear-gradient(155deg, ' +
      escapeHtml(palette.from) +
      ' 0%, ' +
      escapeHtml(palette.via) +
      ' 100%);';

    var langText = item.language ? ' · ' + escapeHtml(item.language) : '';

    return (
      '<div class="ff-poster-art" style="' + style + '">' +
        renderMotifSvg(item.motif, palette.accent) +
        '<div class="ff-poster-title-overlay">' +
          '<span class="ff-poster-year">' + escapeHtml(item.year) + ' · ' + escapeHtml(item.genre) + langText + '</span>' +
          '<span class="ff-poster-wordmark">' + escapeHtml(item.title) + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function getAll() {
    return ITEMS.slice();
  }

  function getById(id) {
    return ITEMS.find(function (item) {
      return item.id === id;
    }) || null;
  }

  function getGenres() {
    var seen = {};
    var genres = [];
    ITEMS.forEach(function (item) {
      if (!seen[item.genre]) {
        seen[item.genre] = true;
        genres.push(item.genre);
      }
    });
    return genres;
  }

  function getLanguages() {
    var seen = {};
    var langs = [];
    ALL_LANGUAGES.forEach(function (lang) {
      if (!seen[lang]) {
        seen[lang] = true;
        langs.push(lang);
      }
    });
    ITEMS.forEach(function (item) {
      if (item.language && !seen[item.language]) {
        seen[item.language] = true;
        langs.push(item.language);
      }
    });
    return langs;
  }

  var api = {
    ITEMS: ITEMS,
    ALL_LANGUAGES: ALL_LANGUAGES,
    getAll: getAll,
    getById: getById,
    getGenres: getGenres,
    getLanguages: getLanguages,
    renderPosterVisual: renderPosterVisual,
    escapeHtml: escapeHtml
  };

  global.FunFusionCatalog = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
