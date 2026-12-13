(function () {
  'use strict';

  var catalogApi = window.FunFusionCatalog;
  var watchlistApi = window.FunFusionWatchlist;
  var navbarApi = window.FunFusionNavbar;
  var uiApi = window.FunFusionUI;
  var playerApi = window.FunFusionPlayer;
  var rootEl = document.getElementById('watchlistRoot');

  if (navbarApi) {
    navbarApi.mount({ basePath: '..', activePage: 'watchlist' });
  }

  if (!rootEl || !catalogApi || !watchlistApi) return;

  var escapeHtml = catalogApi.escapeHtml;
  var state = {
    tab: 'all', // 'all' | 'watchlist' | 'favourites' | 'watched'
    typeFilter: 'All', // 'All' | 'Movies' | 'TV Shows'
    languageFilter: 'All',
    sortBy: 'default', // 'default' | 'rated' | 'newest' | 'title'
    search: '',
    confirmClear: false,
    pickedId: null,
    hasRendered: false
  };

  function getSavedIdsForTab(savedState, tab) {
    if (tab === 'watchlist') return savedState.watchlistIds;
    if (tab === 'favourites') return savedState.favouriteIds;
    if (tab === 'watched') return savedState.watchedIds;

    var seen = {};
    var all = [];
    savedState.watchlistIds
      .concat(savedState.favouriteIds)
      .concat(savedState.watchedIds)
      .forEach(function (id) {
        if (!seen[id]) {
          seen[id] = true;
          all.push(id);
        }
      });
    return all;
  }

  function sortItems(items) {
    if (state.sortBy === 'rated') {
      return items.slice().sort(function (a, b) {
        return b.rating - a.rating || b.year - a.year;
      });
    }
    if (state.sortBy === 'newest') {
      return items.slice().sort(function (a, b) {
        return b.year - a.year || b.rating - a.rating;
      });
    }
    if (state.sortBy === 'title') {
      return items.slice().sort(function (a, b) {
        return a.title.localeCompare(b.title);
      });
    }
    return items;
  }

  function renderCard(item, savedState) {
    var inWatchlist = savedState.watchlistIds.indexOf(item.id) !== -1;
    var isFav = savedState.favouriteIds.indexOf(item.id) !== -1;
    var isWatched = savedState.watchedIds.indexOf(item.id) !== -1;
    var isPicked = state.pickedId === item.id;
    var reviewHref = '../blog-review/index.html?q=' + encodeURIComponent(item.reviewQuery || item.title);
    var writeReviewHref =
      '../blog-review/index.html?writeReview=1&title=' +
      encodeURIComponent(item.title) +
      '&type=' +
      encodeURIComponent(item.type) +
      '&year=' +
      encodeURIComponent(item.year);

    return (
      '<article class="wl-card' + (isPicked ? ' is-picked' : '') + '" data-wl-card-id="' + escapeHtml(item.id) + '">' +
        '<div class="wl-poster-wrap">' +
          '<div class="wl-poster-badges">' +
            '<span class="wl-badge">' + escapeHtml(item.type) + '</span>' +
            '<span class="wl-badge wl-badge--rating">★ ' + escapeHtml(item.rating.toFixed(1)) + '</span>' +
            (isPicked ? '<span class="wl-badge wl-badge--picked">Tonight’s Pick</span>' : '') +
          '</div>' +
          catalogApi.renderPosterVisual(item) +
          '<button type="button" class="ff-poster-play-trigger" data-wl-action="play-video" data-id="' + escapeHtml(item.id) + '" aria-label="Play video preview for ' + escapeHtml(item.title) + '"></button>' +
        '</div>' +
        '<div class="wl-card-body">' +
          '<div class="wl-card-meta">' + escapeHtml(item.duration) + (item.language ? ' · ' + escapeHtml(item.language) : '') + ' · Directed by ' + escapeHtml(item.director) + '</div>' +
          '<p class="wl-card-synopsis">' + escapeHtml(item.synopsis) + '</p>' +
          '<div class="wl-card-actions">' +
            '<button type="button" class="wl-action-btn wl-action-btn--play" data-wl-action="play-video" data-id="' + escapeHtml(item.id) + '">Play</button>' +
            '<button type="button" class="wl-action-btn wl-action-btn--watchlist' + (inWatchlist ? ' is-active' : '') + '" data-wl-action="toggle-watchlist" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (inWatchlist ? 'true' : 'false') + '">' +
              'Watchlist' +
            '</button>' +
            '<button type="button" class="wl-action-btn is-fav wl-action-btn--fav' + (isFav ? ' is-active' : '') + '" data-wl-action="toggle-favourite" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (isFav ? 'true' : 'false') + '">' +
              'Favourite' +
            '</button>' +
            '<button type="button" class="wl-action-btn is-watched wl-action-btn--watched' + (isWatched ? ' is-active' : '') + '" data-wl-action="toggle-watched" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (isWatched ? 'true' : 'false') + '">' +
              (isWatched ? 'Watched' : 'Mark Watched') +
            '</button>' +
            '<a href="' + escapeHtml(writeReviewHref) + '" class="wl-action-btn wl-action-btn--write">Write Review</a>' +
            '<a href="' + escapeHtml(reviewHref) + '" class="wl-action-btn wl-action-btn--reviews">Reviews</a>' +
            '<button type="button" class="wl-action-btn wl-action-btn--share" data-wl-action="share-title" data-id="' + escapeHtml(item.id) + '" title="Copy title recommendation">Share</button>' +
            '<button type="button" class="wl-action-btn wl-action-btn--remove" data-wl-action="remove" data-id="' + escapeHtml(item.id) + '" title="Remove from all lists">Remove</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderSuggestions(savedState) {
    var picks = catalogApi.getAll().slice(0, 3);
    return (
      '<section class="wl-suggestions" aria-label="Quick Add Suggestions">' +
        '<h3>Popular Picks You Can Add Right Now</h3>' +
        '<div class="wl-grid">' +
          picks.map(function (item) { return renderCard(item, savedState); }).join('') +
        '</div>' +
      '</section>'
    );
  }

  function getVisibleItems(savedState) {
    var idsForTab = getSavedIdsForTab(savedState, state.tab);
    var q = state.search.trim().toLowerCase();

    return sortItems(
      idsForTab
        .map(function (id) { return catalogApi.getById(id); })
        .filter(Boolean)
        .filter(function (item) {
          if (state.typeFilter !== 'All' && item.type !== state.typeFilter) return false;
          if (state.languageFilter !== 'All' && item.language !== state.languageFilter) return false;
          if (!q) return true;
          return (
            item.title.toLowerCase().indexOf(q) !== -1 ||
            item.genre.toLowerCase().indexOf(q) !== -1 ||
            (item.language || '').toLowerCase().indexOf(q) !== -1 ||
            item.director.toLowerCase().indexOf(q) !== -1
          );
        })
    );
  }

  function render(preserveSearchFocus) {
    var activeEl = document.activeElement;
    var wasSearchFocused = preserveSearchFocus && activeEl && activeEl.id === 'wlSearchInput';
    var selStart = wasSearchFocused ? activeEl.selectionStart : null;
    var selEnd = wasSearchFocused ? activeEl.selectionEnd : null;

    var savedState = watchlistApi.getState();
    var counts = watchlistApi.getCounts();
    var items = getVisibleItems(savedState);
    var hasUnwatchedVisible = items.some(function (item) {
      return savedState.watchedIds.indexOf(item.id) === -1;
    });

    var tabs = [
      { id: 'all', label: 'All Saved', count: counts.totalUnique, cls: 'wl-tab--all' },
      { id: 'watchlist', label: 'Watchlist', count: counts.watchlist, cls: 'wl-tab--watchlist' },
      { id: 'favourites', label: 'Favourites', count: counts.favourites, cls: 'wl-tab--fav' },
      { id: 'watched', label: 'Watched', count: counts.watched, cls: 'wl-tab--watched' }
    ];

    var tabsHtml = tabs
      .map(function (t) {
        var active = state.tab === t.id;
        return (
          '<button type="button" class="wl-tab ' + t.cls + (active ? ' is-active' : '') + '" data-wl-action="switch-tab" data-tab="' + t.id + '">' +
            '<span>' + escapeHtml(t.label) + '</span>' +
            '<span class="wl-tab-count">' + t.count + '</span>' +
          '</button>'
        );
      })
      .join('');

    var typePillsHtml = ['All', 'Movies', 'TV Shows']
      .map(function (typeName) {
        var active = state.typeFilter === typeName;
        return (
          '<button type="button" class="wl-pill' + (active ? ' is-active' : '') + '" data-wl-action="filter-type" data-value="' + escapeHtml(typeName) + '">' +
            escapeHtml(typeName) +
          '</button>'
        );
      })
      .join('');

    var languages = ['All'].concat(typeof catalogApi.getLanguages === 'function' ? catalogApi.getLanguages() : []);
    var languageOptionsHtml = languages
      .map(function (lang) {
        var label = lang === 'All' ? 'Language: All' : 'Language: ' + lang;
        return (
          '<option value="' + escapeHtml(lang) + '"' + (state.languageFilter === lang ? ' selected' : '') + '>' +
            escapeHtml(label) +
          '</option>'
        );
      })
      .join('');

    var bodyHtml;
    if (items.length) {
      bodyHtml =
        '<div class="wl-grid' + (preserveSearchFocus ? '' : ' is-animated') + '">' +
          items.map(function (item) { return renderCard(item, savedState); }).join('') +
        '</div>';
    } else {
      var hasAnySaved = counts.totalUnique > 0;
      bodyHtml =
        '<div class="wl-empty">' +
          '<h2>' + (hasAnySaved ? 'No saved titles match these filters' : 'Your Watchlist & Favourites is empty') + '</h2>' +
          '<p>' +
            (hasAnySaved
              ? 'Try clearing your search or switching tabs to view your other saved movies and series.'
              : 'Explore the FunFusion catalog to bookmark movies and series you want to watch next or star as favourites.') +
          '</p>' +
          '<div class="wl-empty-actions">' +
            (hasAnySaved
              ? '<button type="button" class="ff-nav-btn ff-nav-btn--ghost" data-wl-action="reset-filters">Reset Filters</button>'
              : '') +
            '<a href="../home/index.html#catalog" class="ff-nav-btn ff-nav-btn--primary">Browse FunFusion Catalog</a>' +
          '</div>' +
        '</div>' +
        (!hasAnySaved ? renderSuggestions(savedState) : '');
    }

    var clearControl = '';
    if (counts.totalUnique > 0) {
      clearControl = state.confirmClear
        ? '<span>Clear all saved items? <button type="button" class="wl-clear-btn" data-wl-action="confirm-clear">Yes, clear all</button> · <button type="button" class="wl-clear-btn" data-wl-action="cancel-clear">Cancel</button></span>'
        : '<button type="button" class="wl-clear-btn" data-wl-action="request-clear">Clear All Saved</button>';
    }

    var watchedPct = counts.totalUnique ? Math.round((counts.watched / counts.totalUnique) * 100) : 0;

    var isInitialRender = !state.hasRendered;
    state.hasRendered = true;

    rootEl.innerHTML =
      '<section class="wl-header' + (isInitialRender ? ' is-animated' : '') + '">' +
        '<div class="wl-header-top">' +
          '<div>' +
            '<span class="wl-eyebrow">Private Cinema Vault · Unique Collection</span>' +
            '<h1 class="wl-title">Watchlist &amp; Favourites</h1>' +
            '<p class="wl-subtitle">Curate your personal screening queue, spotlight all-time favourites, and track every completed watch.</p>' +
          '</div>' +
          '<div class="wl-stats-strip">' +
            '<span class="wl-stat-pill wl-stat-pill--watchlist">Watchlist <strong>' + counts.watchlist + '</strong></span>' +
            '<span class="wl-stat-pill wl-stat-pill--fav">Favourites <strong>' + counts.favourites + '</strong></span>' +
            '<span class="wl-stat-pill wl-stat-pill--watched">Watched <strong>' + counts.watched + '</strong></span>' +
          '</div>' +
        '</div>' +
        '<div class="wl-progress-wrap" aria-label="Library watch completion">' +
          '<div class="wl-progress-meta">' +
            '<span>Screening Progress</span>' +
            '<strong>' + counts.watched + ' / ' + counts.totalUnique + ' watched (' + watchedPct + '%)</strong>' +
          '</div>' +
          '<div class="wl-progress-track"><span class="wl-progress-fill" style="transform: scaleX(' + (watchedPct / 100) + ')"></span></div>' +
        '</div>' +
        '<div class="wl-toolbar">' +
          '<div class="wl-tabs" role="tablist" aria-label="Collection tabs">' + tabsHtml + '</div>' +
          '<div class="wl-controls">' +
            '<input type="search" id="wlSearchInput" class="wl-search" placeholder="Search saved titles, languages..." value="' + escapeHtml(state.search) + '" aria-label="Search saved titles" />' +
            '<select id="wlLanguageSelect" class="wl-select" name="language" aria-label="Filter saved titles by language">' + languageOptionsHtml + '</select>' +
            '<select id="wlSortSelect" class="wl-select" name="sort" aria-label="Sort saved titles">' +
              '<option value="default"' + (state.sortBy === 'default' ? ' selected' : '') + '>Sort: Default Order</option>' +
              '<option value="rated"' + (state.sortBy === 'rated' ? ' selected' : '') + '>Sort: Highest Rated</option>' +
              '<option value="newest"' + (state.sortBy === 'newest' ? ' selected' : '') + '>Sort: Newest</option>' +
              '<option value="title"' + (state.sortBy === 'title' ? ' selected' : '') + '>Sort: Title A–Z</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="wl-filter-row">' +
          '<div class="wl-pills">' + typePillsHtml + '</div>' +
          '<div class="wl-utility-actions">' +
            '<a href="../home/index.html#catalog" class="wl-util-btn wl-util-btn--catalog">Browse Catalog</a>' +
            '<button type="button" class="wl-util-btn wl-util-btn--random" data-wl-action="pick-random">Pick Random</button>' +
            (hasUnwatchedVisible
              ? '<button type="button" class="wl-util-btn wl-util-btn--mark-all" data-wl-action="mark-all-watched">Mark All Watched</button>'
              : '') +
            '<button type="button" class="wl-util-btn wl-util-btn--export" data-wl-action="export-json">Export JSON</button>' +
            '<button type="button" class="wl-util-btn wl-util-btn--import" data-wl-action="trigger-import">Import JSON</button>' +
            '<input type="file" id="wlImportInput" accept="application/json,.json" class="sr-only" aria-label="Import watchlist JSON file" />' +
            clearControl +
          '</div>' +
        '</div>' +
      '</section>' +
      bodyHtml;

    if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function' &&
        !CSS.supports('animation-delay: calc(sibling-index() * 0.1s)')) {
      rootEl.querySelectorAll('.wl-grid > .wl-card').forEach(function (card, idx) {
        card.style.setProperty('--sibling-index', idx + 1);
      });
    }

    if (wasSearchFocused) {
      var input = document.getElementById('wlSearchInput');
      if (input) {
        input.focus();
        if (selStart !== null && typeof input.setSelectionRange === 'function') {
          input.setSelectionRange(selStart, selEnd);
        }
      }
    }
  }

  function showActionToast(message, undoCallback) {
    if (!uiApi || typeof uiApi.showToast !== 'function') return;
    uiApi.showToast({
      message: message,
      onUndo: undoCallback
    });
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return false;
      });
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return Promise.resolve(true);
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function pickRandomTitle() {
    var savedState = watchlistApi.getState();
    var visible = getVisibleItems(savedState);
    if (visible.length) {
      var candidates = visible.length > 1
        ? visible.filter(function (item) { return item.id !== state.pickedId; })
        : visible;
      var chosen = candidates[Math.floor(Math.random() * candidates.length)];
      state.pickedId = chosen.id;
      render(false);
      var cardEl = rootEl.querySelector('[data-wl-card-id="' + chosen.id + '"]');
      if (cardEl && typeof cardEl.scrollIntoView === 'function') {
        var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        cardEl.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }
      showActionToast('Tonight’s Pick: "' + chosen.title + '" (' + chosen.rating.toFixed(1) + '★)');
      return;
    }

    var catalog = catalogApi.getAll();
    if (!catalog.length) return;
    var pick = catalog[Math.floor(Math.random() * catalog.length)];
    var prev = watchlistApi.getState();
    watchlistApi.toggleWatchlist(pick.id);
    state.pickedId = pick.id;
    render(false);
    showActionToast('Added random pick "' + pick.title + '" to Watchlist', function () {
      state.pickedId = null;
      watchlistApi.replaceState(prev);
      render(false);
    });
  }

  function markAllVisibleWatched() {
    var prev = watchlistApi.getState();
    var visible = getVisibleItems(prev);
    if (!visible.length) return;
    var nextWatched = mergeUnique(
      prev.watchedIds,
      visible.map(function (item) { return item.id; })
    );
    if (nextWatched.length === prev.watchedIds.length) return;
    watchlistApi.replaceState({
      watchlistIds: prev.watchlistIds,
      favouriteIds: prev.favouriteIds,
      watchedIds: nextWatched
    });
    render(false);
    showActionToast('Marked ' + visible.length + ' visible title' + (visible.length === 1 ? '' : 's') + ' as Watched', function () {
      watchlistApi.replaceState(prev);
      render(false);
    });
  }

  function exportWatchlistJson() {
    var current = watchlistApi.getState();
    var payload = {
      app: 'FunFusion',
      exportedAt: new Date().toISOString(),
      watchlistIds: current.watchlistIds,
      favouriteIds: current.favouriteIds,
      watchedIds: current.watchedIds
    };
    var jsonText = JSON.stringify(payload, null, 2);
    var blob = new Blob([jsonText], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'funfusion-watchlist.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showActionToast('Exported watchlist library to funfusion-watchlist.json');
  }

  function filterValidIds(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (id) {
      return Boolean(catalogApi.getById(String(id || '').trim()));
    });
  }

  function mergeUnique(baseList, incomingList) {
    var seen = {};
    var out = [];
    baseList.concat(incomingList).forEach(function (id) {
      if (!seen[id]) {
        seen[id] = true;
        out.push(id);
      }
    });
    return out;
  }

  function handleImportFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure');
        }
        var incomingWatchlist = filterValidIds(parsed.watchlistIds);
        var incomingFavourites = filterValidIds(parsed.favouriteIds);
        var incomingWatched = filterValidIds(parsed.watchedIds);
        var totalImported = incomingWatchlist.length + incomingFavourites.length + incomingWatched.length;
        if (!totalImported) {
          showActionToast('No valid FunFusion catalog titles found in that JSON file.');
          return;
        }
        var previousSnapshot = watchlistApi.getState();
        var merged = {
          watchlistIds: mergeUnique(previousSnapshot.watchlistIds, incomingWatchlist),
          favouriteIds: mergeUnique(previousSnapshot.favouriteIds, incomingFavourites),
          watchedIds: mergeUnique(previousSnapshot.watchedIds, incomingWatched)
        };
        watchlistApi.replaceState(merged);
        render(false);
        showActionToast('Imported watchlist JSON successfully.', function () {
          watchlistApi.replaceState(previousSnapshot);
          render(false);
        });
      } catch (_) {
        showActionToast('Could not import file: please select a valid FunFusion JSON export.');
      }
    };
    reader.readAsText(file);
  }

  function toggleListWithToast(id, item, method, verbs) {
    var active = watchlistApi[method](id);
    render(false);
    if (item) {
      showActionToast(
        (active ? verbs[0] : verbs[1]) + ' "' + item.title + '" ' + (active ? verbs[2] : verbs[3]),
        function () {
          watchlistApi[method](id);
          render(false);
        }
      );
    }
  }

  rootEl.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-wl-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-wl-action');
    var id = btn.getAttribute('data-id');
    var item = id ? catalogApi.getById(id) : null;

    switch (action) {
      case 'switch-tab':
        state.tab = btn.getAttribute('data-tab') || 'all';
        render(false);
        break;
      case 'filter-type':
        state.typeFilter = btn.getAttribute('data-value') || 'All';
        render(false);
        break;
      case 'reset-filters':
        state.tab = 'all'; state.typeFilter = 'All'; state.languageFilter = 'All'; state.sortBy = 'default'; state.search = '';
        render(false);
        break;
      case 'toggle-watchlist':
        toggleListWithToast(id, item, 'toggleWatchlist', ['Added', 'Removed', 'to Watchlist', 'from Watchlist']);
        break;
      case 'toggle-favourite':
        toggleListWithToast(id, item, 'toggleFavourite', ['Added', 'Removed', 'to Favourites', 'from Favourites']);
        break;
      case 'toggle-watched':
        toggleListWithToast(id, item, 'toggleWatched', ['Marked', 'Unmarked', 'as Watched', 'from Watched']);
        break;
      case 'remove': {
        var prevBeforeRemove = watchlistApi.getState();
        watchlistApi.removeFromAll(id);
        render(false);
        if (item) {
          showActionToast('Removed "' + item.title + '" from all lists', function () {
            watchlistApi.replaceState(prevBeforeRemove);
            render(false);
          });
        }
        break;
      }
      case 'play-video':
        if (item && playerApi && typeof playerApi.open === 'function') {
          playerApi.open(item);
        }
        break;
      case 'export-json':
        exportWatchlistJson();
        break;
      case 'pick-random':
        pickRandomTitle();
        break;
      case 'mark-all-watched':
        markAllVisibleWatched();
        break;
      case 'share-title':
        if (item) {
          var shareText = '"' + item.title + '" (' + item.year + ') — ★ ' + item.rating.toFixed(1) + '/5 on FunFusion';
          copyTextToClipboard(shareText).then(function () {
            showActionToast('Copied recommendation for "' + item.title + '"');
          });
        }
        break;
      case 'trigger-import': {
        var fileInput = document.getElementById('wlImportInput');
        if (fileInput) fileInput.click();
        break;
      }
      case 'request-clear':
        state.confirmClear = true;
        render(false);
        break;
      case 'cancel-clear':
        state.confirmClear = false;
        render(false);
        break;
      case 'confirm-clear': {
        var prevBeforeClear = watchlistApi.getState();
        state.confirmClear = false;
        watchlistApi.clearAll();
        render(false);
        showActionToast('Cleared all saved titles', function () {
          watchlistApi.replaceState(prevBeforeClear);
          render(false);
        });
        break;
      }
      default:
        break;
    }
  });

  rootEl.addEventListener('input', function (event) {
    if (event.target && event.target.id === 'wlSearchInput') {
      state.search = event.target.value;
      render(true);
    }
  });

  rootEl.addEventListener('change', function (event) {
    if (!event.target) return;
    if (event.target.id === 'wlSortSelect') {
      state.sortBy = event.target.value || 'default';
      render(false);
    } else if (event.target.id === 'wlLanguageSelect') {
      state.languageFilter = event.target.value || 'All';
      render(false);
    } else if (event.target.id === 'wlImportInput' && event.target.files && event.target.files[0]) {
      handleImportFile(event.target.files[0]);
      event.target.value = '';
    }
  });

  window.addEventListener('funfusion:watchlist-change', function () {
    render(false);
  });

  window.addEventListener('funfusion:catalog-change', function () {
    render(true);
  });

  render(false);
  if (typeof catalogApi.syncFromServer === 'function') {
    catalogApi.syncFromServer();
  }
})();
