(function (global) {
  'use strict';

  var NS = (global.BlogsReviewsNS = global.BlogsReviewsNS || {});

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(isoDate) {
    if (!isoDate) return '';
    var parts = String(isoDate).split('-');
    if (parts.length !== 3) return String(isoDate);
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var monthIdx = parseInt(parts[1], 10) - 1;
    var monthLabel = months[monthIdx] || parts[1];
    return monthLabel + ' ' + parseInt(parts[2], 10) + ', ' + parts[0];
  }

  function renderStars(rating, maxStars) {
    var max = maxStars || 5;
    var count = Math.round(Number(rating) || 0);
    var html = '<span class="br-stars" aria-label="' + count + ' out of ' + max + ' stars">';
    for (var i = 1; i <= max; i++) {
      var filled = i <= count ? 'br-star--filled' : 'br-star--empty';
      html += '<span class="br-star ' + filled + '" aria-hidden="true">★</span>';
    }
    html += '</span>';
    return html;
  }

  var RATING_LABELS = {
    1: '1 ★ — Skip It',
    2: '2 ★ — Underwhelming',
    3: '3 ★ — Solid / Mixed',
    4: '4 ★ — Great Watch',
    5: '5 ★ — Masterpiece'
  };

  function countWords(paragraphsOrText) {
    var text = Array.isArray(paragraphsOrText)
      ? paragraphsOrText.join(' ')
      : String(paragraphsOrText || '');
    return text.trim().split(/\s+/).filter(Boolean).length;
  }

  function hasActiveFilters(ui) {
    return (
      ui.categoryFilter !== 'All' ||
      (ui.subCategoryFilter && ui.subCategoryFilter !== 'All') ||
      (ui.tagFilter && ui.tagFilter !== 'All') ||
      ui.ratingFilter !== 'All' ||
      ui.reviewerTypeFilter !== 'All' ||
      Boolean(ui.spoilerFreeOnly) ||
      Boolean(String(ui.searchQuery || '').trim())
    );
  }

  function renderHeader(state, stats, config, allTags) {
    var ui = state.ui;
    var savedCount = state.persisted.bookmarkedBlogIds.length;
    var totalBlogs = state.persisted.blogs.length;
    var totalReviews = state.persisted.reviews.length;
    var showBlogFilters = ui.activeTab === 'all' || ui.activeTab === 'blogs' || ui.activeTab === 'saved';
    var tagsList = Array.isArray(allTags) ? allTags : [];
    var subCategories = ['All', 'Deep Dive', 'Analysis', 'Feature', 'News & Features'];
    var activeFilterFlag = hasActiveFilters(ui);

    return (
      '<header class="br-header">' +
        '<div class="br-header-top">' +
          '<div class="br-title-group">' +
            '<span class="br-eyebrow">' + escapeHtml(config.eyebrow || 'Movies & TV Editorial Hub') + '</span>' +
            '<h1 class="br-title">' + escapeHtml(config.title || 'Blogs & Reviews') + '</h1>' +
            '<p class="br-subtitle">' + escapeHtml(config.subtitle || 'In-depth cinema essays, series analyses, critic picks, and audience reviews.') + '</p>' +
          '</div>' +
          '<div class="br-header-actions">' +
            '<button type="button" class="br-btn br-btn--ghost br-btn--blog" data-action="open-write-blog">Publish Blog</button>' +
            '<button type="button" class="br-btn br-btn--primary br-btn--review" data-action="open-write-review">Write Review</button>' +
          '</div>' +
        '</div>' +
        '<div class="br-toolbar">' +
          '<nav class="br-tabs" role="tablist" aria-label="Module sections">' +
            renderTabButton('all', 'All Feed', totalBlogs + totalReviews, ui.activeTab) +
            renderTabButton('blogs', 'Editorial Blogs', totalBlogs, ui.activeTab) +
            renderTabButton('reviews', 'Reviews', totalReviews, ui.activeTab) +
            renderTabButton('saved', 'Saved', savedCount, ui.activeTab) +
          '</nav>' +
          '<div class="br-controls">' +
            '<div class="br-search-wrap">' +
              '<span class="br-search-icon ff-icon" aria-hidden="true"></span>' +
              '<input type="search" class="br-search-input" data-role="search-input" placeholder="Search films, shows, critics, tags... (Press /)" value="' + escapeHtml(ui.searchQuery) + '" aria-label="Search blogs and reviews" />' +
              (ui.searchQuery
                ? '<button type="button" class="br-search-clear" data-action="clear-search" aria-label="Clear search">✕</button>'
                : '') +
            '</div>' +
            '<select class="br-select" data-role="sort-select" aria-label="Sort items">' +
              '<option value="latest"' + (ui.sortBy === 'latest' ? ' selected' : '') + '>Sort: Latest</option>' +
              '<option value="popular"' + (ui.sortBy === 'popular' ? ' selected' : '') + '>Sort: Most Popular</option>' +
              '<option value="highest"' + (ui.sortBy === 'highest' ? ' selected' : '') + '>Sort: Highest Rated</option>' +
              '<option value="helpful"' + (ui.sortBy === 'helpful' ? ' selected' : '') + '>Sort: Most Helpful</option>' +
              '<option value="discussed"' + (ui.sortBy === 'discussed' ? ' selected' : '') + '>Sort: Most Discussed</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="br-filter-row">' +
          '<div class="br-pill-group" role="group" aria-label="Category filter">' +
            renderFilterPill('category', 'All', ui.categoryFilter) +
            renderFilterPill('category', 'Movies', ui.categoryFilter) +
            renderFilterPill('category', 'TV Shows', ui.categoryFilter) +
          '</div>' +
          '<div class="br-filter-meta">' +
            '<span class="br-stat-chip">Avg Score: <strong>' + escapeHtml(stats.average) + '/5</strong></span>' +
            (activeFilterFlag
              ? '<button type="button" class="br-link-btn br-link-btn--accent" data-action="clear-filters">Clear All Filters</button>'
              : '') +
            '<button type="button" class="br-link-btn" data-action="export-data" title="Download blogs and reviews backup as JSON">Export</button>' +
            '<button type="button" class="br-link-btn" data-action="trigger-import" title="Restore blogs and reviews from a JSON file">Import</button>' +
            '<input type="file" accept="application/json,.json" data-role="import-file-input" hidden />' +
            '<button type="button" class="br-link-btn" data-action="reset-demo" title="Restore original sample blogs and reviews">Reset Demo Data</button>' +
          '</div>' +
        '</div>' +
        (showBlogFilters
          ? '<div class="br-subfilter-row">' +
              '<div class="br-subfilter-group" role="group" aria-label="Article format filter">' +
                '<span class="br-subfilter-label">Format:</span>' +
                subCategories
                  .map(function (sc) {
                    return renderFilterPill('subcategory', sc, ui.subCategoryFilter || 'All');
                  })
                  .join('') +
              '</div>' +
              (tagsList.length
                ? '<div class="br-subfilter-group br-subfilter-tags" role="group" aria-label="Topic tag filter">' +
                    '<span class="br-subfilter-label">Topics:</span>' +
                    (ui.tagFilter && ui.tagFilter !== 'All'
                      ? '<button type="button" class="br-tag br-tag--clickable br-tag--active" data-action="filter-tag" data-value="All" title="Clear topic filter">#' +
                          escapeHtml(ui.tagFilter) + ' ✕</button>'
                      : '') +
                    tagsList
                      .slice(0, 8)
                      .map(function (tag) {
                        var isTagActive = String(ui.tagFilter || 'All').toLowerCase() === tag.toLowerCase();
                        if (isTagActive) return '';
                        return (
                          '<button type="button" class="br-tag br-tag--clickable" data-action="filter-tag" data-value="' +
                          escapeHtml(tag) + '">#' + escapeHtml(tag) + '</button>'
                        );
                      })
                      .join('') +
                  '</div>'
                : '') +
            '</div>'
          : '') +
      '</header>'
    );
  }

  function renderTabButton(tabId, label, count, activeTab) {
    var active = tabId === activeTab;
    return (
      '<button type="button" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" ' +
      'class="br-tab' + (active ? ' br-tab--active' : '') + '" ' +
      'data-action="switch-tab" data-tab="' + escapeHtml(tabId) + '">' +
        '<span>' + escapeHtml(label) + '</span>' +
        '<span class="br-tab-count">' + escapeHtml(count) + '</span>' +
      '</button>'
    );
  }

  function renderFilterPill(group, value, activeValue) {
    var isActive = value === activeValue;
    return (
      '<button type="button" class="br-pill' + (isActive ? ' br-pill--active' : '') + '" ' +
      'data-action="filter-' + group + '" data-value="' + escapeHtml(value) + '">' +
        escapeHtml(value) +
      '</button>'
    );
  }

  function renderBlogCard(blog, isBookmarked, isLiked, isFeatured, activeTag) {
    var tagsHtml = (blog.tags || [])
      .slice(0, 3)
      .map(function (t) {
        var isTagActive = activeTag && activeTag !== 'All' && activeTag.toLowerCase() === String(t).toLowerCase();
        return (
          '<button type="button" class="br-tag br-tag--clickable' + (isTagActive ? ' br-tag--active' : '') + '" ' +
          'data-action="filter-tag" data-value="' + escapeHtml(isTagActive ? 'All' : t) + '">' +
            '#' + escapeHtml(t) +
          '</button>'
        );
      })
      .join('');

    var commentCount = (blog.comments || []).length;
    var likeCount = Number(blog.likeCount || 0);
    var accentClass = 'br-accent--' + escapeHtml(blog.accent || 'crimson');

    return (
      '<article class="br-blog-card ' + (isFeatured ? 'br-blog-card--featured ' : '') + accentClass + '">' +
        '<div class="br-blog-visual">' +
          '<div class="br-blog-badges">' +
            '<span class="br-badge br-badge--category">' + escapeHtml(blog.category) + '</span>' +
            '<span class="br-badge br-badge--sub">' + escapeHtml(blog.subCategory) + '</span>' +
          '</div>' +
          '<button type="button" class="br-bookmark-btn' + (isBookmarked ? ' br-bookmark-btn--saved' : '') + '" ' +
          'data-action="toggle-bookmark" data-id="' + escapeHtml(blog.id) + '" ' +
          'aria-pressed="' + (isBookmarked ? 'true' : 'false') + '" ' +
          'aria-label="' + (isBookmarked ? 'Remove bookmark' : 'Bookmark article') + '">' +
            (isBookmarked ? 'Saved' : 'Save') +
          '</button>' +
          '<div class="br-visual-subject">' +
            '<span class="br-visual-year">' + escapeHtml((blog.mediaMeta && blog.mediaMeta.releaseYear) || '') + '</span>' +
            (blog.mediaMeta && blog.mediaMeta.subject
              ? '<button type="button" class="br-visual-label br-visual-label--btn" data-action="quick-search" data-value="' +
                escapeHtml(blog.mediaMeta.subject) + '" title="Filter hub by ' + escapeHtml(blog.mediaMeta.subject) + '">' +
                escapeHtml(blog.mediaMeta.subject) + '</button>'
              : '<span class="br-visual-label">' + escapeHtml(blog.category) + '</span>') +
          '</div>' +
        '</div>' +
        '<div class="br-blog-body">' +
          '<div class="br-blog-meta-top">' +
            '<span>' + escapeHtml(formatDate(blog.publishedAt)) + '</span>' +
            '<span>•</span>' +
            '<span>' + escapeHtml(blog.readTime) + '</span>' +
            (blog.updatedAt ? '<span class="br-edited-pill">Edited</span>' : '') +
          '</div>' +
          '<h3 class="br-blog-title">' +
            '<button type="button" class="br-title-link" data-action="read-blog" data-id="' + escapeHtml(blog.id) + '">' +
              escapeHtml(blog.title) +
            '</button>' +
          '</h3>' +
          '<p class="br-blog-excerpt">' + escapeHtml(blog.excerpt) + '</p>' +
          '<div class="br-tag-list">' + tagsHtml + '</div>' +
          '<div class="br-blog-footer">' +
            '<div class="br-author">' +
              '<span class="br-avatar" aria-hidden="true">' + escapeHtml((blog.author || 'A').charAt(0).toUpperCase()) + '</span>' +
              '<div>' +
                '<div class="br-author-name">' + escapeHtml(blog.author) + '</div>' +
                '<div class="br-author-role">' + escapeHtml(blog.authorRole || 'Contributor') + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="br-card-actions">' +
              '<button type="button" class="br-like-btn' + (isLiked ? ' br-like-btn--active' : '') + '" ' +
              'data-action="toggle-blog-like" data-id="' + escapeHtml(blog.id) + '" ' +
              'aria-pressed="' + (isLiked ? 'true' : 'false') + '" title="Applaud article">' +
                (isLiked ? '♥' : '♡') + ' ' + escapeHtml(likeCount) +
              '</button>' +
              (blog.isUserCreated
                ? '<button type="button" class="br-icon-edit" data-action="edit-blog" data-id="' + escapeHtml(blog.id) + '" title="Edit blog post">Edit</button>' +
                  '<button type="button" class="br-icon-danger" data-action="delete-blog" data-id="' + escapeHtml(blog.id) + '" title="Delete blog post">Delete</button>'
                : '') +
              '<button type="button" class="br-btn br-btn--sm br-btn--secondary br-btn--comments" data-action="read-blog" data-id="' + escapeHtml(blog.id) + '">' +
                'Read (' + commentCount + ')' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderBlogsSection(blogs, store, showHeading) {
    var ui = store.getState().ui;
    var html = '<section class="br-section" aria-label="Editorial Blogs">';
    if (showHeading) {
      var sectionTitle = ui.activeTab === 'saved' ? 'Saved Reading List' : 'Editorial Blogs &amp; Deep Dives';
      html +=
        '<div class="br-section-head">' +
          '<h2 class="br-section-title">' + sectionTitle + '</h2>' +
          '<span class="br-section-count">' + blogs.length + ' ' + (blogs.length === 1 ? 'article' : 'articles') + '</span>' +
        '</div>';
    }

    if (!blogs.length) {
      html +=
        '<div class="br-empty">' +
          '<p>' + (ui.activeTab === 'saved' ? 'Your reading list is empty. Bookmark any article to save it here.' : 'No blog articles match your current filters.') + '</p>' +
          (ui.activeTab === 'saved'
            ? '<button type="button" class="br-btn br-btn--secondary" data-action="switch-tab" data-tab="blogs">Browse Editorial Blogs</button>'
            : '<button type="button" class="br-btn br-btn--secondary" data-action="clear-filters">Clear Filters</button>') +
        '</div>';
      html += '</section>';
      return html;
    }

    html += '<div class="br-blogs-grid">';
    blogs.forEach(function (blog, idx) {
      var isFeatured = idx === 0 && blogs.length > 1;
      var isLiked = typeof store.isBlogLiked === 'function' ? store.isBlogLiked(blog.id) : false;
      html += renderBlogCard(blog, store.isBookmarked(blog.id), isLiked, isFeatured, ui.tagFilter);
    });
    html += '</div></section>';
    return html;
  }

  function renderReviewSummaryBar(stats, ui) {
    var barsHtml = '';
    for (var star = 5; star >= 1; star--) {
      var count = stats.distribution[star] || 0;
      var pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
      var isActive = String(ui.ratingFilter) === String(star);
      barsHtml +=
        '<button type="button" class="br-dist-row' + (isActive ? ' br-dist-row--active' : '') + '" ' +
        'data-action="filter-rating" data-value="' + (isActive ? 'All' : String(star)) + '" ' +
        'aria-pressed="' + (isActive ? 'true' : 'false') + '" ' +
        'title="Filter by ' + star + ' star reviews">' +
          '<span class="br-dist-label">' + star + '★</span>' +
          '<span class="br-dist-track"><span class="br-dist-fill" style="width:' + pct + '%"></span></span>' +
          '<span class="br-dist-count">' + count + '</span>' +
        '</button>';
    }

    return (
      '<div class="br-review-overview">' +
        '<div class="br-score-card">' +
          '<div class="br-score-big">' + escapeHtml(stats.average) + '<span>/5</span></div>' +
          renderStars(Number(stats.average), 5) +
          '<div class="br-score-meta">' + stats.total + ' total reviews (' + stats.criticCount + ' Critics · ' + stats.audienceCount + ' Audience)</div>' +
          ((stats.criticAverage || stats.audienceAverage)
            ? '<div class="br-score-splits">' +
                (stats.criticAverage ? '<span class="br-split-chip">Critics: <strong>' + escapeHtml(stats.criticAverage) + '★</strong></span>' : '') +
                (stats.audienceAverage ? '<span class="br-split-chip">Audience: <strong>' + escapeHtml(stats.audienceAverage) + '★</strong></span>' : '') +
              '</div>'
            : '') +
        '</div>' +
        '<div class="br-dist-list">' + barsHtml + '</div>' +
        '<div class="br-reviewer-filters">' +
          '<span class="br-filter-label">Reviewer Type</span>' +
          '<div class="br-pill-group">' +
            renderFilterPill('reviewer', 'All', ui.reviewerTypeFilter) +
            renderFilterPill('reviewer', 'Critic', ui.reviewerTypeFilter) +
            renderFilterPill('reviewer', 'Audience', ui.reviewerTypeFilter) +
          '</div>' +
          '<button type="button" class="br-pill br-pill--spoiler-toggle' + (ui.spoilerFreeOnly ? ' br-pill--active' : '') + '" ' +
          'data-action="toggle-spoiler-free" aria-pressed="' + (ui.spoilerFreeOnly ? 'true' : 'false') + '">' +
            (ui.spoilerFreeOnly ? '✓ Spoiler-Free Only' : 'Hide Spoilers') +
          '</button>' +
          (ui.ratingFilter !== 'All'
            ? '<button type="button" class="br-link-btn" data-action="filter-rating" data-value="All">Clear ' + escapeHtml(ui.ratingFilter) + '★ filter</button>'
            : '') +
        '</div>' +
      '</div>'
    );
  }

  function renderReviewCard(review, isHelpful, isSpoilerRevealed) {
    var hideSpoiler = review.containsSpoiler && !isSpoilerRevealed;
    var prosHtml = (review.pros || [])
      .map(function (p) {
        return '<span class="br-pro-chip">+ ' + escapeHtml(p) + '</span>';
      })
      .join('');
    var consHtml = (review.cons || [])
      .map(function (c) {
        return '<span class="br-con-chip">− ' + escapeHtml(c) + '</span>';
      })
      .join('');

    return (
      '<article class="br-review-card">' +
        '<div class="br-review-head">' +
          '<div>' +
            '<div class="br-review-media-meta">' +
              '<span class="br-badge br-badge--category">' + escapeHtml(review.mediaType) + '</span>' +
              '<span class="br-review-year">' + escapeHtml(review.releaseYear) + '</span>' +
              (review.containsSpoiler ? '<span class="br-badge br-badge--spoiler">Spoiler Alert</span>' : '') +
            '</div>' +
            '<h3 class="br-review-media-title">' +
              '<button type="button" class="br-media-title-btn" data-action="quick-search" data-value="' +
              escapeHtml(review.mediaTitle) + '" title="Filter reviews &amp; essays for ' + escapeHtml(review.mediaTitle) + '">' +
                escapeHtml(review.mediaTitle) +
              '</button>' +
            '</h3>' +
          '</div>' +
          '<div class="br-review-rating-box">' +
            '<span class="br-rating-num">' + escapeHtml(Number(review.rating).toFixed(1)) + '</span>' +
            renderStars(review.rating, 5) +
          '</div>' +
        '</div>' +
        '<h4 class="br-review-headline">“' + escapeHtml(review.headline) + '”</h4>' +
        (hideSpoiler
          ? '<div class="br-spoiler-box">' +
              '<p class="br-spoiler-blur" aria-hidden="true">' + escapeHtml(review.body) + '</p>' +
              '<button type="button" class="br-btn br-btn--sm br-btn--secondary br-spoiler-btn" data-action="reveal-spoiler" data-id="' + escapeHtml(review.id) + '">' +
                'Reveal Spoiler Review' +
              '</button>' +
            '</div>'
          : '<p class="br-review-body">' + escapeHtml(review.body) + '</p>') +
        ((prosHtml || consHtml)
          ? '<div class="br-pros-cons">' + prosHtml + consHtml + '</div>'
          : '') +
        '<div class="br-review-footer">' +
          '<div class="br-reviewer-info">' +
            '<span class="br-reviewer-name">' + escapeHtml(review.reviewerName) + '</span>' +
            '<span class="br-role-pill br-role-pill--' + (review.reviewerType === 'Critic' ? 'critic' : 'audience') + '">' +
              escapeHtml(review.reviewerType) +
            '</span>' +
            '<span class="br-review-date">' + escapeHtml(formatDate(review.createdAt)) + '</span>' +
            (review.updatedAt ? '<span class="br-edited-pill">Edited</span>' : '') +
          '</div>' +
          '<div class="br-card-actions">' +
            (review.isUserCreated
              ? '<button type="button" class="br-icon-edit" data-action="edit-review" data-id="' + escapeHtml(review.id) + '" title="Edit review">Edit</button>' +
                '<button type="button" class="br-icon-danger" data-action="delete-review" data-id="' + escapeHtml(review.id) + '">Delete</button>'
              : '') +
            '<button type="button" class="br-helpful-btn' + (isHelpful ? ' br-helpful-btn--active' : '') + '" ' +
            'data-action="toggle-helpful" data-id="' + escapeHtml(review.id) + '" ' +
            'aria-pressed="' + (isHelpful ? 'true' : 'false') + '">' +
              'Helpful (' + escapeHtml(review.helpfulCount || 0) + ')' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderTitleLeaderboard(leaderboard, activeQuery) {
    if (!Array.isArray(leaderboard) || !leaderboard.length) return '';
    var activeLower = String(activeQuery || '').trim().toLowerCase();
    var pillsHtml = leaderboard
      .map(function (entry) {
        var isActive = activeLower && activeLower === entry.mediaTitle.toLowerCase();
        return (
          '<button type="button" class="br-title-pill' + (isActive ? ' br-title-pill--active' : '') + '" ' +
          'data-action="quick-search" data-value="' + escapeHtml(isActive ? '' : entry.mediaTitle) + '" ' +
          'aria-pressed="' + (isActive ? 'true' : 'false') + '">' +
            '<span class="br-title-pill-name">' + escapeHtml(entry.mediaTitle) + '</span>' +
            '<span class="br-title-pill-score">★ ' + escapeHtml(Number(entry.average).toFixed(1)) + ' (' + escapeHtml(entry.count) + ')</span>' +
          '</button>'
        );
      })
      .join('');

    return (
      '<div class="br-leaderboard" aria-label="Top rated titles">' +
        '<span class="br-leaderboard-label">Top Rated Titles:</span>' +
        '<div class="br-leaderboard-list">' + pillsHtml + '</div>' +
      '</div>'
    );
  }

  function renderReviewsSection(reviews, allStats, store, ui, showHeading) {
    var html = '<section class="br-section" aria-label="Movies and TV Reviews">';
    if (showHeading) {
      html +=
        '<div class="br-section-head">' +
          '<h2 class="br-section-title">Critic &amp; Audience Reviews</h2>' +
          '<span class="br-section-count">' + reviews.length + ' ' + (reviews.length === 1 ? 'review' : 'reviews') + '</span>' +
        '</div>';
    }

    html += renderReviewSummaryBar(allStats, ui);

    if (typeof store.getTitleLeaderboard === 'function') {
      var scopedForBoard = typeof store.getScopedReviewsForStats === 'function'
        ? store.getScopedReviewsForStats()
        : store.getState().persisted.reviews;
      html += renderTitleLeaderboard(store.getTitleLeaderboard(scopedForBoard), ui.searchQuery);
    }

    if (!reviews.length) {
      html +=
        '<div class="br-empty">' +
          '<p>No reviews match your current filters.</p>' +
          '<button type="button" class="br-btn br-btn--secondary" data-action="clear-filters">Clear Filters</button>' +
        '</div>';
      html += '</section>';
      return html;
    }

    html += '<div class="br-reviews-grid">';
    reviews.forEach(function (rev) {
      html += renderReviewCard(rev, store.isHelpfulVoted(rev.id), store.isSpoilerRevealed(rev.id));
    });
    html += '</div></section>';
    return html;
  }

  function renderReadBlogModal(blog, isBookmarked, isLiked, related, defaultAuthor, extraOpts) {
    if (!blog) return '';
    var opts = extraOpts || {};
    var fontSize = opts.fontSize === 'sm' || opts.fontSize === 'lg' ? opts.fontSize : 'md';
    var adjacent = opts.adjacent || { prevBlog: null, nextBlog: null };
    var isCommentLikedFn = typeof opts.isCommentLiked === 'function' ? opts.isCommentLiked : function () { return false; };

    var paragraphsHtml = (blog.content || [])
      .map(function (p) {
        return '<p>' + escapeHtml(p) + '</p>';
      })
      .join('');

    var tagsHtml = (blog.tags || [])
      .map(function (t) {
        return (
          '<button type="button" class="br-tag br-tag--clickable" data-action="filter-tag-from-modal" data-value="' +
          escapeHtml(t) + '">#' + escapeHtml(t) + '</button>'
        );
      })
      .join('');

    var comments = blog.comments || [];
    var commentsHtml = comments.length
      ? comments
          .map(function (c) {
            var cLiked = isCommentLikedFn(c.id);
            var cLikeCount = Number(c.likeCount || 0);
            return (
              '<div class="br-comment-item">' +
                '<div class="br-comment-head">' +
                  '<strong>' + escapeHtml(c.author) + '</strong>' +
                  '<div class="br-comment-head-right">' +
                    '<span>' + escapeHtml(formatDate(c.createdAt)) + '</span>' +
                    '<button type="button" class="br-comment-like-btn' + (cLiked ? ' is-liked' : '') + '" ' +
                    'data-action="toggle-comment-like" data-id="' + escapeHtml(c.id) + '" data-blog-id="' + escapeHtml(blog.id) + '" ' +
                    'aria-pressed="' + (cLiked ? 'true' : 'false') + '" title="Like comment">' +
                      (cLiked ? '♥' : '♡') + ' ' + escapeHtml(cLikeCount) +
                    '</button>' +
                    (c.isUserCreated
                      ? '<button type="button" class="br-icon-danger br-icon-danger--xs" data-action="delete-comment" data-id="' +
                        escapeHtml(c.id) + '" data-blog-id="' + escapeHtml(blog.id) + '" title="Delete comment">✕</button>'
                      : '') +
                  '</div>' +
                '</div>' +
                '<p>' + escapeHtml(c.text) + '</p>' +
              '</div>'
            );
          })
          .join('')
      : '<p class="br-muted">No comments yet. Start the discussion below.</p>';

    var likeCount = Number(blog.likeCount || 0);
    var wordCount = countWords(blog.content || []);
    var rel = related || { blogs: [], reviews: [] };
    var hasRelated = (rel.blogs && rel.blogs.length) || (rel.reviews && rel.reviews.length);

    var relatedHtml = '';
    if (hasRelated) {
      relatedHtml =
        '<section class="br-related-box" aria-label="Related Reading and Reviews">' +
          '<h4 class="br-related-heading">Continue Exploring</h4>' +
          '<div class="br-related-grid">' +
            (rel.blogs || [])
              .map(function (rb) {
                return (
                  '<button type="button" class="br-related-item" data-action="read-blog" data-id="' + escapeHtml(rb.id) + '">' +
                    '<span class="br-related-kind">Essay · ' + escapeHtml(rb.category) + '</span>' +
                    '<span class="br-related-title">' + escapeHtml(rb.title) + '</span>' +
                  '</button>'
                );
              })
              .join('') +
            (rel.reviews || [])
              .map(function (rr) {
                return (
                  '<button type="button" class="br-related-item" data-action="jump-to-review" data-value="' + escapeHtml(rr.mediaTitle) + '">' +
                    '<span class="br-related-kind">Review · ★ ' + escapeHtml(Number(rr.rating).toFixed(1)) + '</span>' +
                    '<span class="br-related-title">' + escapeHtml(rr.mediaTitle) + ': “' + escapeHtml(rr.headline) + '”</span>' +
                  '</button>'
                );
              })
              .join('') +
          '</div>' +
        '</section>';
    }

    var navHtml = '';
    if (adjacent.prevBlog || adjacent.nextBlog) {
      navHtml =
        '<nav class="br-article-nav" aria-label="Adjacent essays">' +
          (adjacent.prevBlog
            ? '<button type="button" class="br-article-nav-btn" data-action="read-blog" data-id="' + escapeHtml(adjacent.prevBlog.id) + '">' +
                '<span class="br-article-nav-dir">← Previous Essay</span>' +
                '<span class="br-article-nav-title">' + escapeHtml(adjacent.prevBlog.title) + '</span>' +
              '</button>'
            : '<span></span>') +
          (adjacent.nextBlog
            ? '<button type="button" class="br-article-nav-btn br-article-nav-btn--next" data-action="read-blog" data-id="' + escapeHtml(adjacent.nextBlog.id) + '">' +
                '<span class="br-article-nav-dir">Next Essay →</span>' +
                '<span class="br-article-nav-title">' + escapeHtml(adjacent.nextBlog.title) + '</span>' +
              '</button>'
            : '') +
        '</nav>';
    }

    return (
      '<div class="br-modal-backdrop" data-action="close-modal-backdrop">' +
        '<div class="br-modal br-modal--article" role="dialog" aria-modal="true" aria-labelledby="br-article-modal-title">' +
          '<div class="br-modal-header">' +
            '<div class="br-modal-badges">' +
              '<span class="br-badge br-badge--category">' + escapeHtml(blog.category) + '</span>' +
              '<span class="br-badge br-badge--sub">' + escapeHtml(blog.subCategory) + '</span>' +
              '<span class="br-muted">' + escapeHtml(blog.readTime) + ' · ' + escapeHtml(wordCount) + ' words</span>' +
            '</div>' +
            '<div class="br-modal-header-actions">' +
              '<div class="br-font-controls" role="group" aria-label="Reading text size">' +
                '<button type="button" class="br-font-btn' + (fontSize === 'sm' ? ' is-active' : '') + '" data-action="set-font-size" data-value="sm" title="Compact text">A-</button>' +
                '<button type="button" class="br-font-btn' + (fontSize === 'md' ? ' is-active' : '') + '" data-action="set-font-size" data-value="md" title="Default text">A</button>' +
                '<button type="button" class="br-font-btn' + (fontSize === 'lg' ? ' is-active' : '') + '" data-action="set-font-size" data-value="lg" title="Large text">A+</button>' +
              '</div>' +
              '<button type="button" class="br-like-btn' + (isLiked ? ' br-like-btn--active' : '') + '" ' +
              'data-action="toggle-blog-like" data-id="' + escapeHtml(blog.id) + '" ' +
              'aria-pressed="' + (isLiked ? 'true' : 'false') + '">' +
                (isLiked ? '♥' : '♡') + ' ' + escapeHtml(likeCount) +
              '</button>' +
              '<button type="button" class="br-btn br-btn--ghost br-btn--sm" data-action="copy-blog-link" data-id="' + escapeHtml(blog.id) + '" title="Copy shareable article link">Copy Link</button>' +
              '<button type="button" class="br-bookmark-btn' + (isBookmarked ? ' br-bookmark-btn--saved' : '') + '" ' +
              'data-action="toggle-bookmark" data-id="' + escapeHtml(blog.id) + '" ' +
              'aria-pressed="' + (isBookmarked ? 'true' : 'false') + '">' +
                (isBookmarked ? 'Saved' : 'Save') +
              '</button>' +
              '<button type="button" class="br-modal-close ff-icon" data-action="close-modal" aria-label="Close modal"></button>' +
            '</div>' +
          '</div>' +
          '<div class="br-read-progress" aria-hidden="true"><div class="br-read-progress-bar" data-role="read-progress-bar"></div></div>' +
          '<div class="br-modal-scroll" data-role="article-scroll">' +
            '<h2 id="br-article-modal-title" class="br-article-title">' + escapeHtml(blog.title) + '</h2>' +
            '<div class="br-article-byline">' +
              '<span>By <strong>' + escapeHtml(blog.author) + '</strong> (' + escapeHtml(blog.authorRole || 'Contributor') + ')</span>' +
              '<span>•</span>' +
              '<span>' + escapeHtml(formatDate(blog.publishedAt)) + '</span>' +
              (blog.updatedAt ? '<span class="br-edited-pill">Updated ' + escapeHtml(formatDate(blog.updatedAt)) + '</span>' : '') +
            '</div>' +
            (blog.mediaMeta
              ? '<div class="br-media-fact-strip">' +
                  '<span><strong>Spotlight:</strong> ' + escapeHtml(blog.mediaMeta.subject) + '</span>' +
                  '<span><strong>Year:</strong> ' + escapeHtml(blog.mediaMeta.releaseYear) + '</span>' +
                  '<span><strong>Genre:</strong> ' + escapeHtml(blog.mediaMeta.genre) + '</span>' +
                '</div>'
              : '') +
            '<div class="br-article-content br-article-content--' + escapeHtml(fontSize) + '">' + paragraphsHtml + '</div>' +
            '<div class="br-tag-list">' + tagsHtml + '</div>' +
            navHtml +
            relatedHtml +
            '<hr class="br-divider" />' +
            '<section class="br-comments-section" aria-label="Article Comments">' +
              '<h3>Reader Discussion (' + comments.length + ')</h3>' +
              '<div class="br-comments-list">' + commentsHtml + '</div>' +
              '<form class="br-form br-comment-form" data-form="add-comment" data-blog-id="' + escapeHtml(blog.id) + '">' +
                '<div class="br-form-row">' +
                  '<input type="text" name="author" class="br-input" placeholder="Your name" value="' + escapeHtml(defaultAuthor || '') + '" required maxlength="50" />' +
                '</div>' +
                '<div class="br-form-row">' +
                  '<textarea name="text" class="br-textarea" rows="3" placeholder="Share your thoughts on this article..." required maxlength="500"></textarea>' +
                '</div>' +
                '<button type="submit" class="br-btn br-btn--primary br-btn--sm">Post Comment</button>' +
              '</form>' +
            '</section>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderMediaTitlesDatalist(knownTitles) {
    if (!Array.isArray(knownTitles) || !knownTitles.length) return '';
    return (
      '<datalist id="br-media-titles-list">' +
        knownTitles
          .map(function (t) {
            return '<option value="' + escapeHtml(t) + '"></option>';
          })
          .join('') +
      '</datalist>'
    );
  }

  function renderWriteReviewModal(editingReview, defaultAuthor, extraOpts) {
    var currentYear = new Date().getFullYear();
    var opts = extraOpts || {};
    var isEdit = Boolean(editingReview && editingReview.id);
    var rev = isEdit ? editingReview : null;
    var draft = !rev && opts.draft ? opts.draft : null;
    var prefill = !rev && !draft && !isEdit ? (opts.prefill || editingReview || null) : (!rev ? opts.prefill : null);
    var source = rev || draft || prefill || {};
    var ratingVal = Math.min(5, Math.max(1, Number(source.rating) || 5));
    var mediaType = source.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies';
    var reviewerType = source.reviewerType === 'Critic' ? 'Critic' : 'Audience';
    var bodyVal = source.body || '';
    var reviewerVal = source.reviewerName || defaultAuthor || '';
    var rawYear = Number(source.releaseYear);
    var releaseYear = rawYear >= 1900 && rawYear <= 2035 ? Math.round(rawYear) : currentYear;
    var prosVal = Array.isArray(source.pros) ? source.pros.join(', ') : (source.pros || '');
    var consVal = Array.isArray(source.cons) ? source.cons.join(', ') : (source.cons || '');

    var starButtonsHtml = '';
    for (var s = 1; s <= 5; s++) {
      var active = s <= ratingVal;
      starButtonsHtml +=
        '<button type="button" class="br-star-pick-btn' + (active ? ' is-selected' : '') + '" ' +
        'data-action="pick-rating" data-value="' + s + '" aria-label="Rate ' + s + ' out of 5 stars" ' +
        'aria-pressed="' + (s === ratingVal ? 'true' : 'false') + '">★</button>';
    }

    var proSuggestions = ['Cinematography', 'Acting', 'Pacing', 'Soundtrack', 'Writing'];
    var conSuggestions = ['Slow pacing', 'Predictable plot', 'Weak finale', 'Long runtime'];

    return (
      '<div class="br-modal-backdrop" data-action="close-modal-backdrop">' +
        '<div class="br-modal" role="dialog" aria-modal="true" aria-labelledby="br-write-review-title">' +
          '<div class="br-modal-header">' +
            '<h2 id="br-write-review-title" class="br-modal-title">' + (rev ? 'Edit Your Review' : 'Write a Movie or TV Review') + '</h2>' +
            '<button type="button" class="br-modal-close ff-icon" data-action="close-modal" aria-label="Close modal"></button>' +
          '</div>' +
          '<form class="br-form br-modal-scroll" data-form="submit-review"' + (rev ? ' data-edit-id="' + escapeHtml(rev.id) + '"' : '') + '>' +
            renderMediaTitlesDatalist(opts.knownTitles) +
            (draft
              ? '<div class="br-draft-banner">' +
                  '<span>Saved draft restored automatically.</span>' +
                  '<button type="button" class="br-link-btn br-link-btn--accent" data-action="discard-draft" data-value="review">Discard Draft</button>' +
                '</div>'
              : '') +
            '<div class="br-form-grid">' +
              '<label class="br-field">' +
                '<span>Movie or TV Show Title *</span>' +
                '<input type="text" name="mediaTitle" list="br-media-titles-list" class="br-input" placeholder="e.g., Interstellar, The Last of Us" value="' + escapeHtml(source.mediaTitle || '') + '" required maxlength="100" />' +
              '</label>' +
              '<label class="br-field">' +
                '<span>Category *</span>' +
                '<select name="mediaType" class="br-select">' +
                  '<option value="Movies"' + (mediaType === 'Movies' ? ' selected' : '') + '>Movies</option>' +
                  '<option value="TV Shows"' + (mediaType === 'TV Shows' ? ' selected' : '') + '>TV Shows</option>' +
                '</select>' +
              '</label>' +
              '<label class="br-field">' +
                '<span>Release Year</span>' +
                '<input type="number" name="releaseYear" class="br-input" min="1900" max="2035" value="' + escapeHtml(releaseYear) + '" />' +
              '</label>' +
              '<div class="br-field">' +
                '<span>Rating (1–5 Stars) *</span>' +
                '<input type="hidden" name="rating" value="' + escapeHtml(ratingVal) + '" data-role="rating-hidden" />' +
                '<div class="br-star-picker" data-role="star-picker">' +
                  starButtonsHtml +
                  '<span class="br-star-pick-label" data-role="rating-label">' + escapeHtml(RATING_LABELS[ratingVal] || '') + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<label class="br-field">' +
              '<span>Review Headline *</span>' +
              '<input type="text" name="headline" class="br-input" placeholder="Sum up your verdict in one sharp line" value="' + escapeHtml(source.headline || '') + '" required maxlength="140" />' +
            '</label>' +
            '<label class="br-field">' +
              '<span class="br-field-head"><span>Full Review *</span><span class="br-char-count" data-role="review-char-count">' + bodyVal.length + ' / 1200</span></span>' +
              '<textarea name="body" class="br-textarea" rows="4" placeholder="What worked, what stood out, and who would enjoy it?" required maxlength="1200" data-role="review-body-input">' + escapeHtml(bodyVal) + '</textarea>' +
            '</label>' +
            '<div class="br-form-grid">' +
              '<div class="br-field">' +
                '<span>Pros (comma separated)</span>' +
                '<input type="text" name="pros" class="br-input" placeholder="Great pacing, Strong soundtrack" value="' + escapeHtml(prosVal) + '" />' +
                '<div class="br-chip-suggestions">' +
                  proSuggestions
                    .map(function (p) {
                      return '<button type="button" class="br-suggest-chip" data-action="append-chip" data-target="pros" data-value="' + escapeHtml(p) + '">+ ' + escapeHtml(p) + '</button>';
                    })
                    .join('') +
                '</div>' +
              '</div>' +
              '<div class="br-field">' +
                '<span>Cons (comma separated)</span>' +
                '<input type="text" name="cons" class="br-input" placeholder="Slow middle act" value="' + escapeHtml(consVal) + '" />' +
                '<div class="br-chip-suggestions">' +
                  conSuggestions
                    .map(function (c) {
                      return '<button type="button" class="br-suggest-chip" data-action="append-chip" data-target="cons" data-value="' + escapeHtml(c) + '">+ ' + escapeHtml(c) + '</button>';
                    })
                    .join('') +
                '</div>' +
              '</div>' +
              '<label class="br-field">' +
                '<span>Your Name *</span>' +
                '<input type="text" name="reviewerName" class="br-input" placeholder="Alex Mercer" value="' + escapeHtml(reviewerVal) + '" required maxlength="50" />' +
              '</label>' +
              '<label class="br-field">' +
                '<span>Reviewer Role</span>' +
                '<select name="reviewerType" class="br-select">' +
                  '<option value="Audience"' + (reviewerType === 'Audience' ? ' selected' : '') + '>Audience</option>' +
                  '<option value="Critic"' + (reviewerType === 'Critic' ? ' selected' : '') + '>Critic</option>' +
                '</select>' +
              '</label>' +
            '</div>' +
            '<label class="br-checkbox-row">' +
              '<input type="checkbox" name="containsSpoiler"' + (source.containsSpoiler ? ' checked' : '') + ' />' +
              '<span>Contains plot spoilers (blur review body until clicked)</span>' +
            '</label>' +
            '<div class="br-form-actions">' +
              '<button type="button" class="br-btn br-btn--ghost" data-action="close-modal">Cancel</button>' +
              '<button type="submit" class="br-btn br-btn--primary">' + (rev ? 'Save Changes' : 'Publish Review') + '</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>'
    );
  }

  function renderWriteBlogModal(editingBlog, defaultAuthor, extraOpts) {
    var currentYear = new Date().getFullYear();
    var opts = extraOpts || {};
    var blog = editingBlog || null;
    var draft = !blog && opts.draft ? opts.draft : null;
    var source = blog || draft || {};
    var category = source.category === 'TV Shows' ? 'TV Shows' : 'Movies';
    var subCategory = source.subCategory || 'Deep Dive';
    var contentVal = blog ? (blog.content || []).join('\n\n') : (source.content || '');
    var wordCount = countWords(contentVal);
    var estMins = Math.max(1, Math.ceil(wordCount / 180));
    var authorVal = source.author || defaultAuthor || '';
    var subjectVal = blog && blog.mediaMeta ? blog.mediaMeta.subject : (source.subject || '');
    var yearVal = blog && blog.mediaMeta ? blog.mediaMeta.releaseYear : (source.releaseYear || currentYear);
    var tagsVal = blog ? (blog.tags || []).join(', ') : (source.tags || '');

    return (
      '<div class="br-modal-backdrop" data-action="close-modal-backdrop">' +
        '<div class="br-modal" role="dialog" aria-modal="true" aria-labelledby="br-write-blog-title">' +
          '<div class="br-modal-header">' +
            '<h2 id="br-write-blog-title" class="br-modal-title">' + (blog ? 'Edit Editorial Blog' : 'Publish Editorial Blog') + '</h2>' +
            '<button type="button" class="br-modal-close ff-icon" data-action="close-modal" aria-label="Close modal"></button>' +
          '</div>' +
          '<form class="br-form br-modal-scroll" data-form="submit-blog"' + (blog ? ' data-edit-id="' + escapeHtml(blog.id) + '"' : '') + '>' +
            renderMediaTitlesDatalist(opts.knownTitles) +
            (draft
              ? '<div class="br-draft-banner">' +
                  '<span>Saved draft restored automatically.</span>' +
                  '<button type="button" class="br-link-btn br-link-btn--accent" data-action="discard-draft" data-value="blog">Discard Draft</button>' +
                '</div>'
              : '') +
            '<label class="br-field">' +
              '<span>Article Title *</span>' +
              '<input type="text" name="title" class="br-input" placeholder="e.g., Why Practical Effects Still Captivate Audiences" value="' + escapeHtml(source.title || '') + '" required maxlength="140" />' +
            '</label>' +
            '<div class="br-form-grid">' +
              '<label class="br-field">' +
                '<span>Category *</span>' +
                '<select name="category" class="br-select">' +
                  '<option value="Movies"' + (category === 'Movies' ? ' selected' : '') + '>Movies</option>' +
                  '<option value="TV Shows"' + (category === 'TV Shows' ? ' selected' : '') + '>TV Shows</option>' +
                '</select>' +
              '</label>' +
              '<label class="br-field">' +
                '<span>Format / Sub-category</span>' +
                '<select name="subCategory" class="br-select">' +
                  '<option value="Deep Dive"' + (subCategory === 'Deep Dive' ? ' selected' : '') + '>Deep Dive</option>' +
                  '<option value="Analysis"' + (subCategory === 'Analysis' ? ' selected' : '') + '>Analysis</option>' +
                  '<option value="Feature"' + (subCategory === 'Feature' ? ' selected' : '') + '>Feature</option>' +
                  '<option value="News & Features"' + (subCategory === 'News & Features' ? ' selected' : '') + '>News &amp; Features</option>' +
                '</select>' +
              '</label>' +
              '<label class="br-field">' +
                '<span>Featured Movie / Show</span>' +
                '<input type="text" name="subject" list="br-media-titles-list" class="br-input" placeholder="e.g., Dune: Part Two" value="' + escapeHtml(subjectVal) + '" maxlength="80" />' +
              '</label>' +
              '<label class="br-field">' +
                '<span>Release Year</span>' +
                '<input type="number" name="releaseYear" class="br-input" min="1900" max="2035" value="' + escapeHtml(yearVal) + '" />' +
              '</label>' +
            '</div>' +
            '<label class="br-field">' +
              '<span>Short Excerpt *</span>' +
              '<input type="text" name="excerpt" class="br-input" placeholder="One or two sentences summarizing the article" value="' + escapeHtml(source.excerpt || '') + '" required maxlength="220" />' +
            '</label>' +
            '<label class="br-field">' +
              '<span class="br-field-head"><span>Article Body (separate paragraphs with a blank line) *</span><span class="br-char-count" data-role="blog-read-preview">' + wordCount + ' words · ~' + estMins + ' min read</span></span>' +
              '<textarea name="content" class="br-textarea" rows="6" placeholder="Write your essay or editorial feature..." required maxlength="5000" data-role="blog-content-input">' + escapeHtml(contentVal) + '</textarea>' +
            '</label>' +
            '<div class="br-form-grid">' +
              '<label class="br-field">' +
                '<span>Tags (comma separated)</span>' +
                '<input type="text" name="tags" class="br-input" placeholder="Sci-Fi, Directing, Sound" value="' + escapeHtml(tagsVal) + '" />' +
              '</label>' +
              '<label class="br-field">' +
                '<span>Author Name *</span>' +
                '<input type="text" name="author" class="br-input" placeholder="Maya Lin" value="' + escapeHtml(authorVal) + '" required maxlength="50" />' +
              '</label>' +
            '</div>' +
            '<div class="br-form-actions">' +
              '<button type="button" class="br-btn br-btn--ghost" data-action="close-modal">Cancel</button>' +
              '<button type="submit" class="br-btn br-btn--primary">' + (blog ? 'Save Changes' : 'Publish Article') + '</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>'
    );
  }

  NS.renderers = {
    escapeHtml: escapeHtml,
    RATING_LABELS: RATING_LABELS,
    renderHeader: renderHeader,
    renderBlogsSection: renderBlogsSection,
    renderReviewsSection: renderReviewsSection,
    renderReadBlogModal: renderReadBlogModal,
    renderWriteReviewModal: renderWriteReviewModal,
    renderWriteBlogModal: renderWriteBlogModal
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NS.renderers;
  }
})(typeof window !== 'undefined' ? window : globalThis);
