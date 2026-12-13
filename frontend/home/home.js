(function () {
  'use strict';

  var catalogApi = window.FunFusionCatalog;
  var watchlistApi = window.FunFusionWatchlist;
  var sessionApi = window.FunFusionSession;
  var navbarApi = window.FunFusionNavbar;
  var uiApi = window.FunFusionUI;
  var playerApi = window.FunFusionPlayer;

  if (navbarApi) {
    navbarApi.mount({ basePath: '..', activePage: 'home' });
  }

  if (!catalogApi || !watchlistApi) return;

  var escapeHtml = catalogApi.escapeHtml;
  var allItems = catalogApi.getAll();
  var spotlightIds = ['dune-part-two', 'shadow-protocol', 'severance-s2', 'celestial-voyage'];
  var spotlightItems = spotlightIds
    .map(function (id) { return catalogApi.getById(id); })
    .filter(Boolean);

  function refreshCatalogReferences() {
    allItems = catalogApi.getAll();
    spotlightItems = spotlightIds
      .map(function (id) { return catalogApi.getById(id); })
      .filter(Boolean);
  }

  var prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var state = {
    spotlightIndex: 0,
    spotlightPaused: prefersReducedMotion,
    spotlightHoverOrFocus: false,
    typeFilter: 'All',
    genreFilter: 'All',
    languageFilter: 'All',
    searchQuery: '',
    sortBy: 'featured',
    activeDetailId: null
  };

  var spotlightTimer = null;

  var heroGreetingEl = document.getElementById('heroGreeting');
  var heroMetricsEl = document.getElementById('heroMetrics');
  var spotlightEl = document.getElementById('heroSpotlight');
  var modulesEl = document.getElementById('moduleHighlights');
  var catalogToolbarEl = document.getElementById('catalogToolbar');
  var catalogGridEl = document.getElementById('catalogGrid');
  var editorialGridEl = document.getElementById('editorialSpotlight');
  var modalRootEl = document.getElementById('detailModalRoot');
  var lastTriggerEl = null;

  function getScopedBlogsStorageKey() {
    if (sessionApi && typeof sessionApi.getScopedStorageKey === 'function') {
      return sessionApi.getScopedStorageKey('entertainment_blogs_reviews_v1');
    }
    return 'entertainment_blogs_reviews_v1';
  }

  function loadBlogsAndReviewsData() {
    var fallback = window.BlogsReviewsNS && window.BlogsReviewsNS.seedData
      ? window.BlogsReviewsNS.seedData
      : { blogs: [], reviews: [] };
    try {
      var raw = window.localStorage.getItem(getScopedBlogsStorageKey());
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.blogs) && Array.isArray(parsed.reviews)) {
        return parsed;
      }
    } catch (_) {
      // Fallback cleanly to seed data.
    }
    return fallback;
  }

  function syncBlogsAndReviewsFromServer() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
      return;
    }
    if (sessionApi && !sessionApi.isAuthenticated()) {
      return;
    }
    if (typeof window.fetch !== 'function') return;

    window
      .fetch('/api/blogs-reviews', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store'
      })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (payload) {
        if (payload && payload.ok && payload.data) {
          try {
            window.localStorage.setItem(getScopedBlogsStorageKey(), JSON.stringify(payload.data));
          } catch (_) {
            // Ignore quota errors.
          }
          renderGreetingAndMetrics();
          renderModuleHighlights();
          renderEditorialSpotlight();
        }
      })
      .catch(function () {
        // Ignore transient offline errors.
      });
  }

  function renderGreetingAndMetrics() {
    var session = sessionApi ? sessionApi.getSession() : null;
    if (heroGreetingEl) {
      if (session) {
        var displayName = sessionApi.getDisplayName(session);
        heroGreetingEl.textContent = 'Welcome back, ' + displayName + ' — your stream & watchlist are synced.';
        heroGreetingEl.hidden = false;
      } else {
        heroGreetingEl.hidden = true;
      }
    }

    if (!heroMetricsEl) return;
    var brData = loadBlogsAndReviewsData();
    var reviewCount = brData.reviews.length;
    var blogCount = brData.blogs.length;
    var avg = reviewCount
      ? (
          brData.reviews.reduce(function (acc, r) {
            return acc + (Number(r.rating) || 0);
          }, 0) / reviewCount
        ).toFixed(1)
      : '4.6';
    var counts = watchlistApi.getCounts();

    heroMetricsEl.innerHTML =
      '<div class="hf-metric"><span class="hf-metric-val">' + allItems.length + '</span><span class="hf-metric-label">Curated Titles</span></div>' +
      '<div class="hf-metric"><span class="hf-metric-val">' + escapeHtml(avg) + ' ★</span><span class="hf-metric-label">Avg Critic Score</span></div>' +
      '<div class="hf-metric"><span class="hf-metric-val">' + (blogCount + reviewCount) + '</span><span class="hf-metric-label">Essays &amp; Reviews</span></div>' +
      '<div class="hf-metric"><span class="hf-metric-val">' + counts.totalUnique + '</span><span class="hf-metric-label">Saved in Watchlist</span></div>';
  }

  function renderSpotlight() {
    if (!spotlightEl || !spotlightItems.length) return;
    var item = spotlightItems[state.spotlightIndex % spotlightItems.length];
    var inWatchlist = watchlistApi.isInWatchlist(item.id);
    var isFav = watchlistApi.isFavourite(item.id);

    var dotsHtml = spotlightItems
      .map(function (entry, idx) {
        var active = idx === state.spotlightIndex;
        return (
          '<button type="button" class="hf-dot' + (active ? ' is-active' : '') + '" ' +
          'data-hf-action="select-spotlight" data-index="' + idx + '" ' +
          'aria-label="Spotlight ' + escapeHtml(entry.title) + '"></button>'
        );
      })
      .join('');

    spotlightEl.innerHTML =
      '<div class="hf-spotlight-visual">' +
        '<div class="hf-spotlight-top-meta">' +
          '<span class="hf-pill-badge">' + escapeHtml(item.badge) + ' · ' + escapeHtml(item.type) + '</span>' +
          '<span class="hf-pill-badge hf-pill-badge--gold">★ ' + escapeHtml(item.rating.toFixed(1)) + '</span>' +
        '</div>' +
        catalogApi.renderPosterVisual(item) +
        '<button type="button" class="ff-poster-play-trigger" data-hf-action="play-video" data-id="' + escapeHtml(item.id) + '" aria-label="Play video preview for ' + escapeHtml(item.title) + '"></button>' +
        '<button type="button" class="hf-spotlight-collage" data-hf-action="open-detail" data-id="' + escapeHtml(item.id) + '" title="Inspect details &amp; official trailers for ' + escapeHtml(item.title) + '" aria-label="View details and official trailers for ' + escapeHtml(item.title) + '">' +
          '<img src="../login/assets/poster-collage.jpg" alt="FunFusion Originals movie poster collage" />' +
        '</button>' +
      '</div>' +
      '<div class="hf-spotlight-body">' +
        '<div class="hf-spotlight-meta">' + escapeHtml(item.duration) + ' · Directed by ' + escapeHtml(item.director) + '</div>' +
        '<p class="hf-spotlight-synopsis">' + escapeHtml(item.synopsis) + '</p>' +
        '<div class="hf-spotlight-actions">' +
          '<button type="button" class="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect" data-hf-action="play-video" data-id="' + escapeHtml(item.id) + '">Play Video</button>' +
          '<button type="button" class="hf-btn hf-btn--secondary hf-btn--sm" data-hf-action="open-detail" data-id="' + escapeHtml(item.id) + '">Details</button>' +
          '<button type="button" class="hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist' + (inWatchlist ? ' is-active' : '') + '" data-hf-action="toggle-watchlist" data-id="' + escapeHtml(item.id) + '">' +
            (inWatchlist ? 'In Watchlist' : 'Watchlist') +
          '</button>' +
          '<button type="button" class="hf-btn hf-btn--ghost hf-btn--sm is-fav hf-btn--fav' + (isFav ? ' is-active' : '') + '" data-hf-action="toggle-favourite" data-id="' + escapeHtml(item.id) + '" aria-label="Toggle favourite">' +
            (isFav ? 'Favourited' : 'Favourite') +
          '</button>' +
        '</div>' +
        '<div class="hf-spotlight-dots">' +
          '<div class="hf-dots-group" role="tablist" aria-label="Featured spotlight switcher">' + dotsHtml + '</div>' +
          '<div class="hf-spotlight-controls">' +
            '<button type="button" class="hf-btn hf-btn--ghost hf-btn--sm" data-hf-action="toggle-spotlight-autoplay" aria-pressed="' + (state.spotlightPaused ? 'true' : 'false') + '" title="' + (state.spotlightPaused ? 'Resume auto-rotation' : 'Pause auto-rotation') + '">' +
              (state.spotlightPaused ? '▶ Play' : '⏸ Pause') +
            '</button>' +
            '<button type="button" class="hf-btn hf-btn--ghost hf-btn--sm" data-hf-action="prev-spotlight" aria-label="Previous spotlight pick">←</button>' +
            '<button type="button" class="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next" data-hf-action="next-spotlight" aria-label="Next spotlight pick">Next</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function renderModuleHighlights() {
    if (!modulesEl) return;
    var brData = loadBlogsAndReviewsData();
    var counts = watchlistApi.getCounts();
    var session = sessionApi ? sessionApi.getSession() : null;

    modulesEl.innerHTML =
      '<a href="#catalog" class="hf-module-card">' +
        '<span class="hf-module-icon ff-icon hf-module-icon--catalog" aria-hidden="true"></span>' +
        '<h3>Curated Movie &amp; TV Catalog</h3>' +
        '<p>Filter ' + allItems.length + ' featured movies and series across Sci-Fi, Thriller, Action, Crime, and Drama.</p>' +
        '<span class="hf-module-cta">Browse titles ↓</span>' +
      '</a>' +
      '<a href="../blog-review/index.html" class="hf-module-card hf-module-card--gold">' +
        '<span class="hf-module-icon ff-icon hf-module-icon--editorial" aria-hidden="true"></span>' +
        '<h3>Editorial Blogs &amp; Reviews</h3>' +
        '<p>Explore ' + brData.blogs.length + ' cinema essays and ' + brData.reviews.length + ' spoiler-safe critic &amp; audience reviews.</p>' +
        '<span class="hf-module-cta">Open Blogs &amp; Reviews →</span>' +
      '</a>' +
      '<a href="../watchlist-favourites/index.html" class="hf-module-card hf-module-card--teal">' +
        '<span class="hf-module-icon ff-icon hf-module-icon--watchlist" aria-hidden="true"></span>' +
        '<h3>Watchlist &amp; Favourites</h3>' +
        '<p>Manage your personal queue (' + counts.totalUnique + ' saved) across Watchlist, Favourites, and Watched lists.</p>' +
        '<span class="hf-module-cta">View saved library →</span>' +
      '</a>' +
      '<button type="button" class="hf-module-card hf-module-card--violet hf-module-card--btn" data-hf-action="signout">' +
        '<span class="hf-module-icon ff-icon hf-module-icon--account" aria-hidden="true"></span>' +
        '<h3>Member Session</h3>' +
        '<p>' + (session ? 'Signed in as ' + escapeHtml(sessionApi.getDisplayName(session)) + ' via ' + escapeHtml(session.provider) + '.' : 'Authenticated FunFusion member session active.') + '</p>' +
        '<span class="hf-module-cta">Sign out of account →</span>' +
      '</button>';
  }

  function getFilteredCatalog() {
    var q = state.searchQuery.trim().toLowerCase();
    var list = allItems.filter(function (item) {
      if (state.typeFilter !== 'All' && item.type !== state.typeFilter) return false;
      if (state.genreFilter !== 'All' && item.genre !== state.genreFilter) return false;
      if (state.languageFilter !== 'All' && item.language !== state.languageFilter) return false;
      if (!q) return true;
      var haystack = [
        item.title,
        item.genre,
        item.language || '',
        item.director,
        item.synopsis,
        (item.cast || []).join(' '),
        (item.tags || []).join(' ')
      ]
        .join(' ')
        .toLowerCase();
      return haystack.indexOf(q) !== -1;
    });

    if (state.sortBy === 'rated') {
      return list.slice().sort(function (a, b) {
        return b.rating - a.rating || b.year - a.year;
      });
    }
    if (state.sortBy === 'newest') {
      return list.slice().sort(function (a, b) {
        return b.year - a.year || b.rating - a.rating;
      });
    }
    return list;
  }

  function renderPills(values, activeVal, action, extraClass, allLabel) {
    return values
      .map(function (val) {
        var label = val === 'All' && allLabel ? allLabel : val;
        return (
          '<button type="button" class="hf-pill' + (extraClass ? ' ' + extraClass : '') + (activeVal === val ? ' is-active' : '') + '" ' +
          'data-hf-action="' + action + '" data-value="' + escapeHtml(val) + '">' + escapeHtml(label) + '</button>'
        );
      })
      .join('');
  }

  function renderCatalogToolbar(preserveFocus) {
    if (!catalogToolbarEl) return;
    var activeEl = document.activeElement;
    var wasSearchFocused = preserveFocus && activeEl && activeEl.id === 'hfCatalogSearch';
    var selStart = wasSearchFocused ? activeEl.selectionStart : null;
    var selEnd = wasSearchFocused ? activeEl.selectionEnd : null;

    var languages = ['All'].concat(typeof catalogApi.getLanguages === 'function' ? catalogApi.getLanguages() : []);
    var languageOptionsHtml = languages
      .map(function (lang) {
        return '<option value="' + escapeHtml(lang) + '"' + (state.languageFilter === lang ? ' selected' : '') + '>' + escapeHtml(lang === 'All' ? 'Language: All' : 'Language: ' + lang) + '</option>';
      })
      .join('');

    catalogToolbarEl.innerHTML =
      '<div class="hf-toolbar-row">' +
        '<div class="hf-pills" role="group" aria-label="Media type filter">' + renderPills(['All', 'Movies', 'TV Shows'], state.typeFilter, 'filter-type') + '</div>' +
        '<div class="hf-controls-right">' +
          '<input type="search" id="hfCatalogSearch" class="hf-input" placeholder="Search titles, languages, directors..." value="' + escapeHtml(state.searchQuery) + '" aria-label="Search catalog" />' +
          '<select id="hfCatalogLanguage" class="hf-select" name="language" aria-label="Filter by language">' + languageOptionsHtml + '</select>' +
          '<select id="hfCatalogSort" class="hf-select" name="sort" aria-label="Sort catalog">' +
            '<option value="featured"' + (state.sortBy === 'featured' ? ' selected' : '') + '>Sort: Featured</option>' +
            '<option value="rated"' + (state.sortBy === 'rated' ? ' selected' : '') + '>Sort: Top Rated</option>' +
            '<option value="newest"' + (state.sortBy === 'newest' ? ' selected' : '') + '>Sort: Newest</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      '<div class="hf-pills" role="group" aria-label="Genre filter">' + renderPills(['All'].concat(catalogApi.getGenres()), state.genreFilter, 'filter-genre', 'hf-pill--genre', 'All Genres') + '</div>' +
      '<div class="hf-pills" role="group" aria-label="Language filter">' + renderPills(languages, state.languageFilter, 'filter-language', 'hf-pill--language', 'All Languages') + '</div>';

    if (wasSearchFocused) {
      var input = document.getElementById('hfCatalogSearch');
      if (input) {
        input.focus();
        if (selStart !== null && typeof input.setSelectionRange === 'function') input.setSelectionRange(selStart, selEnd);
      }
    }
  }

  function renderCatalogGrid() {
    if (!catalogGridEl) return;
    var items = getFilteredCatalog();
    if (!items.length) {
      catalogGridEl.innerHTML =
        '<div class="hf-empty" style="grid-column: 1 / -1;">' +
          '<p>No movies or series match your current filters.</p>' +
          '<button type="button" class="hf-btn hf-btn--secondary hf-btn--sm" data-hf-action="clear-catalog-filters">Clear All Filters</button>' +
        '</div>';
      return;
    }

    catalogGridEl.innerHTML = items
      .map(function (item) {
        var inWatchlist = watchlistApi.isInWatchlist(item.id);
        var isFav = watchlistApi.isFavourite(item.id);
        return (
          '<article class="hf-card">' +
            '<div class="hf-card-poster">' +
              '<div class="hf-card-badges">' +
                '<span class="hf-pill-badge">' + escapeHtml(item.badge) + '</span>' +
                '<span class="hf-pill-badge hf-pill-badge--gold">★ ' + escapeHtml(item.rating.toFixed(1)) + '</span>' +
              '</div>' +
              catalogApi.renderPosterVisual(item) +
              '<button type="button" class="ff-poster-play-trigger" data-hf-action="play-video" data-id="' + escapeHtml(item.id) + '" aria-label="Play video preview for ' + escapeHtml(item.title) + '"></button>' +
            '</div>' +
            '<div class="hf-card-body">' +
              '<div class="hf-card-meta">' +
                '<span>' + escapeHtml(item.type) + (item.language ? ' · ' + escapeHtml(item.language) : '') + '</span>' +
                '<span>' + escapeHtml(item.duration) + '</span>' +
              '</div>' +
              '<p class="hf-card-synopsis">' + escapeHtml(item.synopsis) + '</p>' +
              '<div class="hf-card-actions">' +
                '<button type="button" class="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect" data-hf-action="play-video" data-id="' + escapeHtml(item.id) + '">Play</button>' +
                '<button type="button" class="hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist' + (inWatchlist ? ' is-active' : '') + '" data-hf-action="toggle-watchlist" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (inWatchlist ? 'true' : 'false') + '">' +
                  'Watchlist' +
                '</button>' +
                '<button type="button" class="hf-btn hf-btn--ghost hf-btn--sm is-fav ff-icon hf-btn--fav-only' + (isFav ? ' is-active' : '') + '" data-hf-action="toggle-favourite" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (isFav ? 'true' : 'false') + '" aria-label="Toggle favourite for ' + escapeHtml(item.title) + '"></button>' +
                '<button type="button" class="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next" data-hf-action="open-detail" data-id="' + escapeHtml(item.id) + '" style="margin-left:auto;">Details</button>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      })
      .join('');
  }

  function renderEditorialSpotlight() {
    if (!editorialGridEl) return;
    var brData = loadBlogsAndReviewsData();
    var topBlogs = brData.blogs.slice(0, 2);
    var topReviews = brData.reviews.slice(0, 2);

    var blogsHtml = topBlogs
      .map(function (b) {
        var href = '../blog-review/index.html?blog=' + encodeURIComponent(b.id);
        return (
          '<article class="hf-feed-item">' +
            '<div class="hf-feed-meta">' +
              '<span>' + escapeHtml(b.category) + ' · ' + escapeHtml(b.subCategory) + '</span>' +
              '<span>' + escapeHtml(b.readTime) + '</span>' +
            '</div>' +
            '<h4 class="hf-feed-title"><a href="' + escapeHtml(href) + '">' + escapeHtml(b.title) + '</a></h4>' +
            '<p class="hf-feed-excerpt">' + escapeHtml(b.excerpt) + '</p>' +
            '<div class="hf-feed-meta"><span>By ' + escapeHtml(b.author) + '</span><a href="' + escapeHtml(href) + '">Read essay →</a></div>' +
          '</article>'
        );
      })
      .join('');

    var reviewsHtml = topReviews
      .map(function (r) {
        var href = '../blog-review/index.html?tab=reviews&q=' + encodeURIComponent(r.mediaTitle);
        var bodyContent = r.containsSpoiler
          ? '<p class="hf-spoiler-notice">Spoiler Alert: Open full review inside Blogs &amp; Reviews to reveal plot details safely.</p>'
          : '<p class="hf-feed-excerpt">' + escapeHtml(r.body) + '</p>';
        return (
          '<article class="hf-feed-item">' +
            '<div class="hf-feed-meta">' +
              '<span>' + escapeHtml(r.mediaTitle) + ' (' + escapeHtml(r.mediaType) + ')</span>' +
              '<span style="color: var(--ff-gold); font-weight: 700;">★ ' + escapeHtml(Number(r.rating).toFixed(1)) + '</span>' +
            '</div>' +
            '<h4 class="hf-feed-title"><a href="' + escapeHtml(href) + '">“' + escapeHtml(r.headline) + '”</a></h4>' +
            bodyContent +
            '<div class="hf-feed-meta"><span>' + escapeHtml(r.reviewerName) + ' · ' + escapeHtml(r.reviewerType) + '</span><a href="' + escapeHtml(href) + '">View review →</a></div>' +
          '</article>'
        );
      })
      .join('');

    editorialGridEl.innerHTML =
      '<div class="hf-editorial-col">' +
        '<div class="hf-editorial-col-head">' +
          '<h3>Latest Editorial Essays</h3>' +
          '<a href="../blog-review/index.html?tab=blogs">All essays →</a>' +
        '</div>' +
        blogsHtml +
      '</div>' +
      '<div class="hf-editorial-col">' +
        '<div class="hf-editorial-col-head">' +
          '<h3>Community &amp; Critic Reviews</h3>' +
          '<a href="../blog-review/index.html?tab=reviews">Write or browse reviews →</a>' +
        '</div>' +
        reviewsHtml +
      '</div>';
  }

  function renderDetailModal() {
    if (!modalRootEl) return;
    if (!state.activeDetailId) {
      modalRootEl.innerHTML = '';
      document.body.style.overflow = '';
      if (uiApi && typeof uiApi.setBackgroundInert === 'function') {
        uiApi.setBackgroundInert(['#ff-navbar-root', '.hf-main', '#ff-footer-root'], false);
      }
      if (lastTriggerEl && document.contains(lastTriggerEl)) {
        lastTriggerEl.focus();
        lastTriggerEl = null;
      }
      return;
    }

    var item = catalogApi.getById(state.activeDetailId);
    if (!item) return;

    var inWatchlist = watchlistApi.isInWatchlist(item.id);
    var isFav = watchlistApi.isFavourite(item.id);
    var isWatched = watchlistApi.isWatched(item.id);
    var reviewsHref = '../blog-review/index.html?q=' + encodeURIComponent(item.reviewQuery || item.title);
    var writeReviewHref =
      '../blog-review/index.html?writeReview=1&title=' +
      encodeURIComponent(item.title) +
      '&type=' +
      encodeURIComponent(item.type) +
      '&year=' +
      encodeURIComponent(item.year);
    var essayHref = item.blogId
      ? '../blog-review/index.html?blog=' + encodeURIComponent(item.blogId)
      : '../blog-review/index.html';

    var verifiedVideos = typeof catalogApi.getVerifiedVideos === 'function' ? catalogApi.getVerifiedVideos(item) : [];
    var relatedEntries = typeof catalogApi.getRelatedCatalogVideos === 'function' ? catalogApi.getRelatedCatalogVideos(item, 3) : [];
    var ytCardsHtml = verifiedVideos
      .map(function (v) {
        var thumb = 'https://i.ytimg.com/vi/' + encodeURIComponent(v.youtubeId) + '/mqdefault.jpg';
        return (
          '<button type="button" class="hf-modal-vid-card" data-hf-action="play-video-id" data-id="' + escapeHtml(item.id) + '" data-yt-id="' + escapeHtml(v.youtubeId) + '">' +
            '<span class="hf-modal-vid-thumb">' +
              '<img class="ff-poster-img" src="' + escapeHtml(thumb) + '" alt="' + escapeHtml(v.title) + '" loading="lazy" referrerpolicy="no-referrer" />' +
              '<span class="hf-modal-vid-badge">' + escapeHtml(v.category) + '</span>' +
            '</span>' +
            '<span class="hf-modal-vid-info">' +
              '<strong>' + escapeHtml(v.title) + '</strong>' +
              '<small>' + escapeHtml(v.channel) + '</small>' +
            '</span>' +
          '</button>'
        );
      })
      .join('');
    var relCardsHtml = relatedEntries
      .map(function (entry) {
        var rel = entry.item;
        var hasVid = Boolean(entry.primaryVideo && entry.primaryVideo.youtubeId);
        return (
          '<button type="button" class="hf-modal-vid-card" data-hf-action="' + (hasVid ? 'play-video-id' : 'open-detail') + '" data-id="' + escapeHtml(rel.id) + '"' + (hasVid ? ' data-yt-id="' + escapeHtml(entry.primaryVideo.youtubeId) + '"' : '') + '>' +
            '<span class="hf-modal-vid-thumb">' +
              catalogApi.renderPosterVisual(rel) +
              '<span class="hf-modal-vid-badge">' + escapeHtml(hasVid ? entry.primaryVideo.category : 'Related Pick') + '</span>' +
            '</span>' +
            '<span class="hf-modal-vid-info">' +
              '<strong>' + escapeHtml(rel.title) + ' (' + escapeHtml(rel.year) + ')</strong>' +
              '<small>' + escapeHtml(rel.genre + ' · ' + rel.language) + '</small>' +
            '</span>' +
          '</button>'
        );
      })
      .join('');
    var searchTrailerHref = typeof catalogApi.buildYoutubeSearchUrl === 'function'
      ? catalogApi.buildYoutubeSearchUrl(item, 'official trailer')
      : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(item.title + ' official trailer');
    var searchSongHref = typeof catalogApi.buildYoutubeSearchUrl === 'function'
      ? catalogApi.buildYoutubeSearchUrl(item, 'soundtrack songs interview behind the scenes')
      : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(item.title + ' behind the scenes');

    var tagsHtml = (item.tags || [])
      .map(function (t) {
        return '<span class="hf-tag">' + escapeHtml(t) + '</span>';
      })
      .join('');

    modalRootEl.innerHTML =
      '<div class="hf-modal-backdrop" data-hf-action="close-modal-backdrop">' +
        '<div class="hf-modal" role="dialog" aria-modal="true" aria-labelledby="hfModalTitle">' +
          '<div class="hf-modal-hero">' +
            '<button type="button" class="hf-modal-close ff-icon" data-hf-action="close-modal" aria-label="Close title details"></button>' +
            catalogApi.renderPosterVisual(item) +
            '<button type="button" class="ff-poster-play-trigger" data-hf-action="play-video" data-id="' + escapeHtml(item.id) + '" aria-label="Play video preview for ' + escapeHtml(item.title) + '"></button>' +
          '</div>' +
          '<div class="hf-modal-body">' +
            '<h2 id="hfModalTitle" style="margin:0; font-size:1.5rem;">' + escapeHtml(item.title) + '</h2>' +
            '<div class="hf-modal-meta-row">' +
              '<span><strong>Type:</strong> ' + escapeHtml(item.type) + '</span>' +
              (item.language ? '<span><strong>Language:</strong> ' + escapeHtml(item.language) + '</span>' : '') +
              '<span><strong>Year:</strong> ' + escapeHtml(item.year) + '</span>' +
              '<span><strong>Runtime:</strong> ' + escapeHtml(item.duration) + '</span>' +
              '<span><strong>Score:</strong> ★ ' + escapeHtml(item.rating.toFixed(1)) + '</span>' +
            '</div>' +
            '<p style="margin:0; color:#e2e8f0;">' + escapeHtml(item.synopsis) + '</p>' +
            '<div class="hf-modal-meta-row">' +
              '<span><strong>Creator / Director:</strong> ' + escapeHtml(item.director) + '</span>' +
              '<span><strong>Cast:</strong> ' + escapeHtml((item.cast || []).join(', ')) + '</span>' +
            '</div>' +
            '<div class="hf-tag-list">' + tagsHtml + '</div>' +
            '<section class="hf-modal-videos" aria-label="Official Trailers and Related Videos">' +
              '<div class="hf-modal-videos-head">' +
                '<h3>Official Trailers &amp; Related Videos</h3>' +
                '<div class="hf-modal-videos-links">' +
                  '<a href="' + escapeHtml(searchTrailerHref) + '" target="_blank" rel="noopener noreferrer">Official Trailers ↗</a>' +
                  '<a href="' + escapeHtml(searchSongHref) + '" target="_blank" rel="noopener noreferrer">Songs &amp; BTS ↗</a>' +
                '</div>' +
              '</div>' +
              '<div class="hf-modal-videos-grid">' + ytCardsHtml + relCardsHtml + '</div>' +
            '</section>' +
            '<div class="hf-card-actions">' +
              '<button type="button" class="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect" data-hf-action="play-video" data-id="' + escapeHtml(item.id) + '">Play Video</button>' +
              '<button type="button" class="hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist' + (inWatchlist ? ' is-active' : '') + '" data-hf-action="toggle-watchlist" data-id="' + escapeHtml(item.id) + '">' +
                (inWatchlist ? 'In Watchlist' : 'Add to Watchlist') +
              '</button>' +
              '<button type="button" class="hf-btn hf-btn--secondary hf-btn--sm is-fav hf-btn--fav' + (isFav ? ' is-active' : '') + '" data-hf-action="toggle-favourite" data-id="' + escapeHtml(item.id) + '">' +
                (isFav ? 'Favourited' : 'Favourite') +
              '</button>' +
              '<button type="button" class="hf-btn hf-btn--ghost hf-btn--sm hf-btn--watched' + (isWatched ? ' is-active' : '') + '" data-hf-action="toggle-watched" data-id="' + escapeHtml(item.id) + '">' +
                (isWatched ? 'Watched' : 'Mark Watched') +
              '</button>' +
              '<a href="' + escapeHtml(writeReviewHref) + '" class="hf-btn hf-btn--secondary hf-btn--sm hf-btn--write">Write Review</a>' +
              '<a href="' + escapeHtml(reviewsHref) + '" class="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next">Read Reviews</a>' +
              (item.blogId ? '<a href="' + escapeHtml(essayHref) + '" class="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next">Related Essay</a>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.style.overflow = 'hidden';
    if (uiApi && typeof uiApi.setBackgroundInert === 'function') {
      uiApi.setBackgroundInert(['#ff-navbar-root', '.hf-main', '#ff-footer-root'], true);
    }
    var closeBtn = modalRootEl.querySelector('.hf-modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function renderAll(preserveSearchFocus) {
    renderGreetingAndMetrics();
    renderSpotlight();
    renderModuleHighlights();
    renderCatalogToolbar(preserveSearchFocus);
    renderCatalogGrid();
    renderEditorialSpotlight();
    renderDetailModal();
  }

  function toggleListWithToast(id, method, verbs) {
    var item = catalogApi.getById(id);
    var active = watchlistApi[method](id);
    renderAll(false);
    if (uiApi && typeof uiApi.showToast === 'function' && item) {
      uiApi.showToast({
        message: (active ? verbs[0] : verbs[1]) + ' "' + item.title + '" ' + (active ? verbs[2] : verbs[3]),
        onUndo: function () {
          watchlistApi[method](id);
          renderAll(false);
        }
      });
    }
  }

  document.addEventListener('click', function (event) {
    var el = event.target.closest('[data-hf-action]');
    if (!el) return;
    var action = el.getAttribute('data-hf-action');
    var id = el.getAttribute('data-id');

    switch (action) {
      case 'select-spotlight':
        state.spotlightIndex = Number(el.getAttribute('data-index')) || 0;
        renderSpotlight(); resetSpotlightAutoplay();
        break;
      case 'prev-spotlight':
        state.spotlightIndex = (state.spotlightIndex - 1 + spotlightItems.length) % spotlightItems.length;
        renderSpotlight(); resetSpotlightAutoplay();
        break;
      case 'next-spotlight':
        state.spotlightIndex = (state.spotlightIndex + 1) % spotlightItems.length;
        renderSpotlight(); resetSpotlightAutoplay();
        break;
      case 'toggle-spotlight-autoplay':
        state.spotlightPaused = !state.spotlightPaused;
        renderSpotlight(); resetSpotlightAutoplay();
        break;
      case 'filter-type':
        state.typeFilter = el.getAttribute('data-value') || 'All';
        renderCatalogToolbar(false); renderCatalogGrid();
        break;
      case 'filter-genre':
        state.genreFilter = el.getAttribute('data-value') || 'All';
        renderCatalogToolbar(false); renderCatalogGrid();
        break;
      case 'filter-language':
        state.languageFilter = el.getAttribute('data-value') || 'All';
        renderCatalogToolbar(false); renderCatalogGrid();
        break;
      case 'clear-catalog-filters':
        state.typeFilter = 'All'; state.genreFilter = 'All'; state.languageFilter = 'All'; state.searchQuery = '';
        renderCatalogToolbar(false); renderCatalogGrid();
        break;
      case 'toggle-watchlist':
        toggleListWithToast(id, 'toggleWatchlist', ['Added', 'Removed', 'to Watchlist', 'from Watchlist']);
        break;
      case 'toggle-favourite':
        toggleListWithToast(id, 'toggleFavourite', ['Added', 'Removed', 'to Favourites', 'from Favourites']);
        break;
      case 'toggle-watched':
        toggleListWithToast(id, 'toggleWatched', ['Marked', 'Unmarked', 'as Watched', 'from Watched']);
        break;
      case 'play-video': {
        var playItem = catalogApi.getById(id);
        if (playItem && playerApi && typeof playerApi.open === 'function') {
          if (state.activeDetailId) {
            state.activeDetailId = null;
            renderDetailModal();
          }
          playerApi.open(playItem);
        }
        break;
      }
      case 'play-video-id': {
        var ytItem = catalogApi.getById(id);
        var ytId = el.getAttribute('data-yt-id');
        if (ytItem && playerApi && typeof playerApi.open === 'function') {
          if (state.activeDetailId) {
            state.activeDetailId = null;
            renderDetailModal();
          }
          playerApi.open(ytItem, ytId);
        }
        break;
      }
      case 'open-detail':
        lastTriggerEl = el;
        state.activeDetailId = id;
        renderDetailModal();
        break;
      case 'close-modal':
        state.activeDetailId = null;
        renderDetailModal();
        break;
      case 'close-modal-backdrop':
        if (event.target === el) {
          state.activeDetailId = null;
          renderDetailModal();
        }
        break;
      case 'signout':
        if (sessionApi && typeof sessionApi.logoutAndRedirect === 'function') {
          sessionApi.logoutAndRedirect('../login/index.html');
        }
        break;
      default:
        break;
    }
  });

  document.addEventListener('input', function (event) {
    if (event.target && event.target.id === 'hfCatalogSearch') {
      state.searchQuery = event.target.value;
      renderCatalogGrid();
    }
  });

  document.addEventListener('change', function (event) {
    if (!event.target) return;
    if (event.target.id === 'hfCatalogSort') {
      state.sortBy = event.target.value || 'featured';
      renderCatalogGrid();
    } else if (event.target.id === 'hfCatalogLanguage') {
      state.languageFilter = event.target.value || 'All';
      renderCatalogToolbar(false);
      renderCatalogGrid();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (!state.activeDetailId) return;
    if (event.key === 'Escape') {
      state.activeDetailId = null;
      renderDetailModal();
      return;
    }
    if (event.key === 'Tab' && uiApi && typeof uiApi.trapFocus === 'function' && modalRootEl) {
      var dialog = modalRootEl.querySelector('.hf-modal');
      if (dialog) uiApi.trapFocus(event, dialog);
    }
  });

  function resetSpotlightAutoplay() {
    if (spotlightTimer) {
      window.clearInterval(spotlightTimer);
      spotlightTimer = null;
    }
    if (state.spotlightPaused || state.spotlightHoverOrFocus || document.hidden || spotlightItems.length < 2) {
      return;
    }
    spotlightTimer = window.setInterval(function () {
      state.spotlightIndex = (state.spotlightIndex + 1) % spotlightItems.length;
      renderSpotlight();
    }, 6000);
  }

  function setupSpotlightGestures() {
    if (!spotlightEl) return;
    var touchStartX = null;
    var touchStartY = null;

    spotlightEl.addEventListener('touchstart', function (event) {
      if (!event.touches || event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    }, { passive: true });

    spotlightEl.addEventListener('touchend', function (event) {
      if (touchStartX === null || !event.changedTouches || !event.changedTouches.length) return;
      var dx = event.changedTouches[0].clientX - touchStartX;
      var dy = event.changedTouches[0].clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;

      if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) {
          state.spotlightIndex = (state.spotlightIndex + 1) % spotlightItems.length;
        } else {
          state.spotlightIndex = (state.spotlightIndex - 1 + spotlightItems.length) % spotlightItems.length;
        }
        renderSpotlight();
        resetSpotlightAutoplay();
      }
    }, { passive: true });

    spotlightEl.addEventListener('mouseenter', function () {
      state.spotlightHoverOrFocus = true;
      resetSpotlightAutoplay();
    });

    spotlightEl.addEventListener('mouseleave', function () {
      state.spotlightHoverOrFocus = false;
      resetSpotlightAutoplay();
    });

    spotlightEl.addEventListener('focusin', function () {
      state.spotlightHoverOrFocus = true;
      resetSpotlightAutoplay();
    });

    spotlightEl.addEventListener('focusout', function (event) {
      if (!spotlightEl.contains(event.relatedTarget)) {
        state.spotlightHoverOrFocus = false;
        resetSpotlightAutoplay();
      }
    });

    document.addEventListener('visibilitychange', resetSpotlightAutoplay);
  }

  window.addEventListener('funfusion:session-change', function () {
    renderGreetingAndMetrics();
    renderModuleHighlights();
    renderEditorialSpotlight();
    syncBlogsAndReviewsFromServer();
  });

  window.addEventListener('funfusion:watchlist-change', function () {
    renderGreetingAndMetrics();
    renderSpotlight();
    renderModuleHighlights();
    renderCatalogGrid();
    renderDetailModal();
  });

  function setupScrollReveal() {
    var nodes = document.querySelectorAll('.hf-reveal');
    if (!nodes.length) return;
    if (typeof window.IntersectionObserver !== 'function') {
      nodes.forEach(function (n) { n.classList.add('is-visible'); });
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    nodes.forEach(function (n) { observer.observe(n); });
  }

  window.addEventListener('funfusion:catalog-change', function () {
    refreshCatalogReferences();
    renderAll(true);
  });

  renderAll(false);
  if (typeof catalogApi.syncFromServer === 'function') {
    catalogApi.syncFromServer();
  }
  syncBlogsAndReviewsFromServer();
  setupSpotlightGestures();
  resetSpotlightAutoplay();
  setupScrollReveal();
})();
