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

  function joinPath(basePath, target) {
    var base = String(basePath || '.').replace(/\/+$/, '');
    if (!base || base === '.') return target;
    return base + '/' + target;
  }

  function mount(options) {
    var opts = options || {};
    var basePath = opts.basePath || '.';
    var activePage = opts.activePage || 'home';
    var navRoot = document.querySelector(opts.navSelector || '#ff-navbar-root');
    var footerRoot = document.querySelector(opts.footerSelector || '#ff-footer-root');

    function getCounts() {
      if (global.FunFusionWatchlist) {
        return global.FunFusionWatchlist.getCounts();
      }
      return { watchlist: 0, favourites: 0, watched: 0, totalUnique: 0 };
    }

    function getSession() {
      if (global.FunFusionSession) {
        return global.FunFusionSession.getSession();
      }
      return null;
    }

    function renderNav() {
      if (!navRoot) return;
      var counts = getCounts();
      var session = getSession();
      var homeUrl = joinPath(basePath, 'home/index.html');
      var catalogUrl = joinPath(basePath, 'home/index.html#catalog');
      var blogsUrl = joinPath(basePath, 'blog-review/index.html');
      var watchlistUrl = joinPath(basePath, 'watchlist-favourites/index.html');
      var loginUrl = joinPath(basePath, 'login/index.html');

      var displayName = session
        ? (global.FunFusionSession ? global.FunFusionSession.getDisplayName(session) : session.email)
        : '';

      var authHtml = session
        ? '<div class="ff-user-chip" title="Signed in via ' + escapeHtml(session.provider) + '">' +
            '<span class="ff-user-avatar" aria-hidden="true">' + escapeHtml(displayName.charAt(0).toUpperCase()) + '</span>' +
            '<span>' + escapeHtml(displayName) + '</span>' +
          '</div>' +
          '<button type="button" class="ff-nav-btn ff-nav-btn--ghost" data-ff-action="signout">Sign Out</button>'
        : '<a href="' + escapeHtml(loginUrl) + '" class="ff-nav-btn ff-nav-btn--primary">Sign In</a>';

      navRoot.innerHTML =
        '<header class="ff-navbar">' +
          '<div class="ff-nav-inner">' +
            '<a href="' + escapeHtml(homeUrl) + '" class="ff-brand" aria-label="FunFusion Home">' +
              '<span class="ff-brand-mark" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" width="16" height="16" fill="#ffffff">' +
                  '<polygon points="7,5 19,12 7,19" />' +
                '</svg>' +
              '</span>' +
              '<span>Fun<span class="ff-brand-accent">Fusion</span></span>' +
            '</a>' +
            '<button type="button" class="ff-nav-toggle" data-ff-action="toggle-menu" aria-expanded="false" aria-controls="ff-primary-menu" aria-label="Toggle navigation">' +
              '☰' +
            '</button>' +
            '<div class="ff-nav-menu" id="ff-primary-menu">' +
              '<nav aria-label="Primary navigation">' +
                '<ul class="ff-nav-links">' +
                  '<li><a href="' + escapeHtml(homeUrl) + '" class="ff-nav-link' + (activePage === 'home' ? ' is-active' : '') + '">Home</a></li>' +
                  '<li><a href="' + escapeHtml(catalogUrl) + '" class="ff-nav-link">Explore Catalog</a></li>' +
                  '<li><a href="' + escapeHtml(blogsUrl) + '" class="ff-nav-link' + (activePage === 'blogs' ? ' is-active' : '') + '">Blogs &amp; Reviews</a></li>' +
                  '<li><a href="' + escapeHtml(watchlistUrl) + '" class="ff-nav-link' + (activePage === 'watchlist' ? ' is-active' : '') + '">' +
                    '<span>Watchlist</span>' +
                    '<span class="ff-nav-badge' + (counts.totalUnique > 0 ? ' has-items' : '') + '">' + counts.totalUnique + '</span>' +
                  '</a></li>' +
                '</ul>' +
              '</nav>' +
              '<div class="ff-nav-actions">' + authHtml + '</div>' +
            '</div>' +
          '</div>' +
        '</header>';
    }

    function renderFooter() {
      if (!footerRoot) return;
      var homeUrl = joinPath(basePath, 'home/index.html');
      var blogsUrl = joinPath(basePath, 'blog-review/index.html');
      var watchlistUrl = joinPath(basePath, 'watchlist-favourites/index.html');
      var session = getSession();
      var loginUrl = joinPath(basePath, 'login/index.html');

      footerRoot.innerHTML =
        '<footer class="ff-footer">' +
          '<div class="ff-footer-inner">' +
            '<div class="ff-footer-brand">' +
              '<span class="ff-footer-title">Fun<span class="ff-brand-accent">Fusion</span></span>' +
              '<span class="ff-footer-copy">Curated Movies, TV Series, Editorial Essays &amp; Personal Watchlists.</span>' +
            '</div>' +
            '<nav class="ff-footer-links" aria-label="Footer navigation">' +
              '<a href="' + escapeHtml(homeUrl) + '">Home</a>' +
              '<a href="' + escapeHtml(blogsUrl) + '">Blogs &amp; Reviews</a>' +
              '<a href="' + escapeHtml(watchlistUrl) + '">Watchlist &amp; Favourites</a>' +
              (session
                ? '<a href="#signout" data-ff-footer-signout="true">Sign Out</a>'
                : '<a href="' + escapeHtml(loginUrl) + '">Sign In</a>') +
            '</nav>' +
          '</div>' +
        '</footer>';
    }

    function closeMenu() {
      if (!navRoot) return;
      var menu = navRoot.querySelector('#ff-primary-menu');
      var toggle = navRoot.querySelector('[data-ff-action="toggle-menu"]');
      if (menu && menu.classList.contains('is-open')) {
        menu.classList.remove('is-open');
      }
      if (toggle) {
        toggle.setAttribute('aria-expanded', 'false');
      }
    }

    if (navRoot) {
      navRoot.addEventListener('click', function (event) {
        var navLink = event.target.closest('.ff-nav-link');
        if (navLink) {
          closeMenu();
          return;
        }
        var target = event.target.closest('[data-ff-action]');
        if (!target) return;
        var action = target.getAttribute('data-ff-action');
        if (action === 'signout') {
          var loginUrl = joinPath(basePath, 'login/index.html');
          if (global.FunFusionSession && typeof global.FunFusionSession.logoutAndRedirect === 'function') {
            global.FunFusionSession.logoutAndRedirect(loginUrl);
          } else if (global.FunFusionSession) {
            global.FunFusionSession.clearSession();
            renderNav();
          }
        } else if (action === 'toggle-menu') {
          var menu = navRoot.querySelector('#ff-primary-menu');
          if (!menu) return;
          var open = menu.classList.toggle('is-open');
          target.setAttribute('aria-expanded', open ? 'true' : 'false');
          target.textContent = open ? '✕' : '☰';
        }
      });

      document.addEventListener('click', function (event) {
        if (!navRoot.contains(event.target)) {
          closeMenu();
          var toggle = navRoot.querySelector('[data-ff-action="toggle-menu"]');
          if (toggle) toggle.textContent = '☰';
        }
      });

      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          closeMenu();
          var toggle = navRoot.querySelector('[data-ff-action="toggle-menu"]');
          if (toggle) toggle.textContent = '☰';
        }
      });
    }

    if (footerRoot) {
      footerRoot.addEventListener('click', function (event) {
        var signoutLink = event.target.closest('[data-ff-footer-signout]');
        if (!signoutLink) return;
        event.preventDefault();
        var loginUrl = joinPath(basePath, 'login/index.html');
        if (global.FunFusionSession && typeof global.FunFusionSession.logoutAndRedirect === 'function') {
          global.FunFusionSession.logoutAndRedirect(loginUrl);
        }
      });
    }

    global.addEventListener('funfusion:session-change', function () {
      renderNav();
      renderFooter();
    });
    global.addEventListener('funfusion:watchlist-change', renderNav);

    renderNav();
    renderFooter();

    return {
      refresh: function () {
        renderNav();
        renderFooter();
      }
    };
  }

  global.FunFusionNavbar = { mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
