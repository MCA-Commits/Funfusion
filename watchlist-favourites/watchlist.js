(function () {
  'use strict';

  var catalogApi = window.FunFusionCatalog;
  var watchlistApi = window.FunFusionWatchlist;
  var navbarApi = window.FunFusionNavbar;
  var uiApi = window.FunFusionUI;
  var rootEl = document.getElementById('watchlistRoot');

  if (navbarApi) {
    navbarApi.mount({ basePath: '..', activePage: 'watchlist' });
  }

  if (!rootEl || !catalogApi || !watchlistApi) return;

  var escapeHtml = catalogApi.escapeHtml;
  var state = {
    tab: 'all', // 'all' | 'watchlist' | 'favourites' | 'watched'
    typeFilter: 'All', // 'All' | 'Movies' | 'TV Shows'
    sortBy: 'default', // 'default' | 'rated' | 'newest' | 'title'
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
            '<button type="button" class="wl-action-btn wl-action-btn--watchlist' + (inWatchlist ? ' is-active' : '') + '" data-wl-action="toggle-watchlist" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (inWatchlist ? 'true' : 'false') + '">' +
              'Watchlist' +
            '</button>' +
            '<button type="button" class="wl-action-btn is-fav wl-action-btn--fav' + (isFav ? ' is-active' : '') + '" data-wl-action="toggle-favourite" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (isFav ? 'true' : 'false') + '">' +
              'Favourite' +
            '</button>' +
            '<button type="button" class="wl-action-btn is-watched wl-action-btn--watched' + (isWatched ? ' is-active' : '') + '" data-wl-action="toggle-watched" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (isWatched ? 'true' : 'false') + '">' +
              (isWatched ? 'Watched' : 'Mark Watched') +
            '</button>' +
            '<a href="' + escapeHtml(reviewHref) + '" class="wl-action-btn wl-action-btn--reviews">Reviews</a>' +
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

    var items = sortItems(
      idsForTab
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
        })
    );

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
            '<select id="wlSortSelect" class="wl-select" aria-label="Sort saved titles">' +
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
            '<button type="button" class="wl-util-btn" data-wl-action="export-json">Export JSON</button>' +
            '<button type="button" class="wl-util-btn" data-wl-action="trigger-import">Import JSON</button>' +
            '<input type="file" id="wlImportInput" accept="application/json,.json" class="sr-only" aria-label="Import watchlist JSON file" />' +
            clearControl +
          '</div>' +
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

  function showActionToast(message, undoCallback) {
    if (!uiApi || typeof uiApi.showToast !== 'function') return;
    uiApi.showToast({
      message: message,
      onUndo: undoCallback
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
        state.tab = 'all';
        state.typeFilter = 'All';
        state.sortBy = 'default';
        state.search = '';
        render(false);
        break;
      case 'toggle-watchlist': {
        var addedWl = watchlistApi.toggleWatchlist(id);
        render(false);
        if (item) {
          showActionToast(
            (addedWl ? 'Added "' : 'Removed "') + item.title + (addedWl ? '" to Watchlist' : '" from Watchlist'),
            function () {
              watchlistApi.toggleWatchlist(id);
              render(false);
            }
          );
        }
        break;
      }
      case 'toggle-favourite': {
        var addedFav = watchlistApi.toggleFavourite(id);
        render(false);
        if (item) {
          showActionToast(
            (addedFav ? 'Added "' : 'Removed "') + item.title + (addedFav ? '" to Favourites' : '" from Favourites'),
            function () {
              watchlistApi.toggleFavourite(id);
              render(false);
            }
          );
        }
        break;
      }
      case 'toggle-watched': {
        var markedWatched = watchlistApi.toggleWatched(id);
        render(false);
        if (item) {
          showActionToast(
            (markedWatched ? 'Marked "' : 'Unmarked "') + item.title + (markedWatched ? '" as Watched' : '" from Watched'),
            function () {
              watchlistApi.toggleWatched(id);
              render(false);
            }
          );
        }
        break;
      }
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
      case 'export-json':
        exportWatchlistJson();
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
    } else if (event.target.id === 'wlImportInput' && event.target.files && event.target.files[0]) {
      handleImportFile(event.target.files[0]);
      event.target.value = '';
    }
  });

  window.addEventListener('funfusion:watchlist-change', function () {
    render(false);
  });

  render(false);
})();
