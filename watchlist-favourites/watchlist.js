(function () {
  'use strict';

  var catalogApi = window.FunFusionCatalog;
  var watchlistApi = window.FunFusionWatchlist;
  var navbarApi = window.FunFusionNavbar;
  var rootEl = document.getElementById('watchlistRoot');

  if (navbarApi) {
    navbarApi.mount({ basePath: '..', activePage: 'watchlist' });
  }

  if (!rootEl || !catalogApi || !watchlistApi) return;

  var escapeHtml = catalogApi.escapeHtml;
  var state = {
    tab: 'all', // 'all' | 'watchlist' | 'favourites' | 'watched'
    typeFilter: 'All', // 'All' | 'Movies' | 'TV Shows'
    search: '',
    confirmClear: false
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

  function renderCard(item, savedState) {
    var inWatchlist = savedState.watchlistIds.indexOf(item.id) !== -1;
    var isFav = savedState.favouriteIds.indexOf(item.id) !== -1;
    var isWatched = savedState.watchedIds.indexOf(item.id) !== -1;
    var reviewHref = '../blog-review/index.html?q=' + encodeURIComponent(item.reviewQuery || item.title);

    return (
      '<article class="wl-card">' +
        '<div class="wl-poster-wrap">' +
          '<div class="wl-poster-badges">' +
            '<span class="wl-badge">' + escapeHtml(item.type) + '</span>' +
            '<span class="wl-badge wl-badge--rating">★ ' + escapeHtml(item.rating.toFixed(1)) + '</span>' +
          '</div>' +
          catalogApi.renderPosterVisual(item) +
        '</div>' +
        '<div class="wl-card-body">' +
          '<div class="wl-card-meta">' + escapeHtml(item.duration) + ' · Directed by ' + escapeHtml(item.director) + '</div>' +
          '<p class="wl-card-synopsis">' + escapeHtml(item.synopsis) + '</p>' +
          '<div class="wl-card-actions">' +
            '<button type="button" class="wl-action-btn' + (inWatchlist ? ' is-active' : '') + '" data-wl-action="toggle-watchlist" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (inWatchlist ? 'true' : 'false') + '">' +
              (inWatchlist ? '✓ Watchlist' : '+ Watchlist') +
            '</button>' +
            '<button type="button" class="wl-action-btn is-fav' + (isFav ? ' is-active' : '') + '" data-wl-action="toggle-favourite" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (isFav ? 'true' : 'false') + '">' +
              (isFav ? '♥ Favourite' : '♡ Favourite') +
            '</button>' +
            '<button type="button" class="wl-action-btn is-watched' + (isWatched ? ' is-active' : '') + '" data-wl-action="toggle-watched" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (isWatched ? 'true' : 'false') + '">' +
              (isWatched ? '✓ Watched' : 'Mark Watched') +
            '</button>' +
            '<a href="' + escapeHtml(reviewHref) + '" class="wl-action-btn">Reviews →</a>' +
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

  function render(preserveSearchFocus) {
    var activeEl = document.activeElement;
    var wasSearchFocused = preserveSearchFocus && activeEl && activeEl.id === 'wlSearchInput';
    var selStart = wasSearchFocused ? activeEl.selectionStart : null;
    var selEnd = wasSearchFocused ? activeEl.selectionEnd : null;

    var savedState = watchlistApi.getState();
    var counts = watchlistApi.getCounts();
    var idsForTab = getSavedIdsForTab(savedState, state.tab);
    var q = state.search.trim().toLowerCase();

    var items = idsForTab
      .map(function (id) { return catalogApi.getById(id); })
      .filter(Boolean)
      .filter(function (item) {
        if (state.typeFilter !== 'All' && item.type !== state.typeFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().indexOf(q) !== -1 ||
          item.genre.toLowerCase().indexOf(q) !== -1 ||
          item.director.toLowerCase().indexOf(q) !== -1
        );
      });

    var tabs = [
      { id: 'all', label: 'All Saved', count: counts.totalUnique },
      { id: 'watchlist', label: 'Watchlist', count: counts.watchlist },
      { id: 'favourites', label: 'Favourites', count: counts.favourites },
      { id: 'watched', label: 'Watched', count: counts.watched }
    ];

    var tabsHtml = tabs
      .map(function (t) {
        var active = state.tab === t.id;
        return (
          '<button type="button" class="wl-tab' + (active ? ' is-active' : '') + '" data-wl-action="switch-tab" data-tab="' + t.id + '">' +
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

    var bodyHtml;
    if (items.length) {
      bodyHtml =
        '<div class="wl-grid">' +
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

    rootEl.innerHTML =
      '<section class="wl-header">' +
        '<div class="wl-header-top">' +
          '<div>' +
            '<span class="wl-eyebrow">Personal Entertainment Library</span>' +
            '<h1 class="wl-title">Watchlist &amp; Favourites</h1>' +
            '<p class="wl-subtitle">Organize movies and series to watch next, star your all-time favourites, and track what you have finished.</p>' +
          '</div>' +
          '<div class="wl-stats-strip">' +
            '<span class="wl-stat-pill">Watchlist <strong>' + counts.watchlist + '</strong></span>' +
            '<span class="wl-stat-pill">Favourites <strong>' + counts.favourites + '</strong></span>' +
            '<span class="wl-stat-pill">Watched <strong>' + counts.watched + '</strong></span>' +
          '</div>' +
        '</div>' +
        '<div class="wl-toolbar">' +
          '<div class="wl-tabs" role="tablist" aria-label="Collection tabs">' + tabsHtml + '</div>' +
          '<div class="wl-controls">' +
            '<input type="search" id="wlSearchInput" class="wl-search" placeholder="Search saved titles..." value="' + escapeHtml(state.search) + '" aria-label="Search saved titles" />' +
          '</div>' +
        '</div>' +
        '<div class="wl-filter-row">' +
          '<div class="wl-pills">' + typePillsHtml + '</div>' +
          '<div>' + clearControl + '</div>' +
        '</div>' +
      '</section>' +
      bodyHtml;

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

  rootEl.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-wl-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-wl-action');
    var id = btn.getAttribute('data-id');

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
        state.tab = 'all';
        state.typeFilter = 'All';
        state.search = '';
        render(false);
        break;
      case 'toggle-watchlist':
        watchlistApi.toggleWatchlist(id);
        render(false);
        break;
      case 'toggle-favourite':
        watchlistApi.toggleFavourite(id);
        render(false);
        break;
      case 'toggle-watched':
        watchlistApi.toggleWatched(id);
        render(false);
        break;
      case 'remove':
        watchlistApi.removeFromAll(id);
        render(false);
        break;
      case 'request-clear':
        state.confirmClear = true;
        render(false);
        break;
      case 'cancel-clear':
        state.confirmClear = false;
        render(false);
        break;
      case 'confirm-clear':
        state.confirmClear = false;
        watchlistApi.clearAll();
        render(false);
        break;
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

  window.addEventListener('funfusion:watchlist-change', function () {
    render(false);
  });

  render(false);
})();
