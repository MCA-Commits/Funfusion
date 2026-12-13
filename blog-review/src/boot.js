(function () {
  'use strict';

  function loadScriptsSequentially(urls, done) {
    var idx = 0;
    function next() {
      if (idx >= urls.length) {
        if (typeof done === 'function') done();
        return;
      }
      var s = document.createElement('script');
      s.src = urls[idx++];
      s.onload = next;
      s.onerror = next;
      document.body.appendChild(s);
    }
    next();
  }

  function mountBlogsModule(inFunFusionHost) {
    var params = new URLSearchParams(window.location.search);
    var tabParam = params.get('tab');
    var allowedTabs = { all: true, blogs: true, reviews: true, saved: true };
    var defaultTab = allowedTabs[tabParam] ? tabParam : 'all';

    var scopedStorageKey = 'entertainment_blogs_reviews_v1';
    var defaultAuthorName = '';
    var isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';

    if (inFunFusionHost && window.FunFusionSession) {
      if (typeof window.FunFusionSession.getScopedStorageKey === 'function') {
        scopedStorageKey = window.FunFusionSession.getScopedStorageKey('entertainment_blogs_reviews_v1');
      }
      if (typeof window.FunFusionSession.getDisplayName === 'function' && window.FunFusionSession.isAuthenticated()) {
        defaultAuthorName = window.FunFusionSession.getDisplayName();
      }
    }

    var initialReviewDraft = null;
    if (params.get('writeReview') === '1') {
      initialReviewDraft = {
        mediaTitle: params.get('title') || '',
        mediaType: params.get('type') === 'TV Shows' ? 'TV Shows' : 'Movies',
        releaseYear: params.get('year') || '',
        reviewerName: defaultAuthorName
      };
    }

    window.BlogsReviewsModule.mount('#blogs-reviews-root', {
      eyebrow: 'FunFusion Editorial & Community',
      title: 'Movies & TV Blogs & Reviews',
      subtitle:
        'Filter by Movies or TV Shows, read cinema essays, post comments, and publish spoiler-safe reviews.',
      defaultTab: defaultTab,
      storageKey: scopedStorageKey,
      apiBase: inFunFusionHost && isHttp ? '/api/blogs-reviews' : '',
      defaultReviewerName: defaultAuthorName,
      authorLocked: Boolean(inFunFusionHost && isHttp),
      initialReviewDraft: initialReviewDraft,
      initialSearch: params.get('q') || '',
      initialBlogId: params.get('blog') || null
    });
  }

  var inFunFusionHost = Boolean(window.__ffBlogInHost);
  if (!inFunFusionHost) {
    mountBlogsModule(false);
    return;
  }

  var sessionReady = window.__ffSessionScriptPromise || Promise.resolve();
  sessionReady.then(function () {
    if (window.FunFusionSession) {
      window.FunFusionSession.guardProtectedPage({ loginUrl: '../login/index.html' });
    } else {
      document.documentElement.classList.remove('ff-auth-pending');
    }

    loadScriptsSequentially(
      [
        '../shared/js/toast.js',
        '../shared/js/watchlist.js',
        '../shared/js/navbar.js'
      ],
      function () {
        if (window.FunFusionNavbar) {
          window.FunFusionNavbar.mount({ basePath: '..', activePage: 'blogs' });
        }
        mountBlogsModule(true);
      }
    );
  });
})();
