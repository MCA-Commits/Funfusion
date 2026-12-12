(function (global) {
  'use strict';

  var NS = (global.BlogsReviewsNS = global.BlogsReviewsNS || {});

  function parseCsvList(value) {
    return String(value || '')
      .split(',')
      .map(function (item) {
        return item.trim();
      })
      .filter(Boolean)
      .slice(0, 6);
  }

  function estimateReadTime(text) {
    var words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
    var mins = Math.max(1, Math.ceil(words / 180));
    return mins + ' min read';
  }

  function mount(target, options) {
    var rootEl = typeof target === 'string' ? document.querySelector(target) : target;
    if (!rootEl) {
      throw new Error('BlogsReviewsModule: target container not found.');
    }

    var config = options || {};
    var store = NS.createStore({
      storageKey: config.storageKey || 'entertainment_blogs_reviews_v1',
      defaultTab: config.defaultTab || 'all',
      initialData: config.initialData || NS.seedData,
      initialSearch: config.initialSearch || '',
      initialBlogId: config.initialBlogId || null
    });

    if (config.initialBlogId && !store.getBlogById(config.initialBlogId)) {
      store.setUi({ activeBlogId: null, activeModal: null });
    }

    var r = NS.renderers;
    var previousBodyOverflow = null;
    var lastModalTrigger = null;
    var toastTimer = null;
    var toastMessage = '';

    function resolveDefaultAuthor() {
      if (typeof config.defaultAuthor === 'string' && config.defaultAuthor.trim()) {
        return config.defaultAuthor.trim();
      }
      try {
        if (global.FunFusionSession && global.FunFusionSession.isAuthenticated()) {
          return global.FunFusionSession.getDisplayName();
        }
      } catch (_) {
        // Ignore session lookup errors in isolated environments.
      }
      return '';
    }

    function showToast(message) {
      toastMessage = String(message || '');
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      var toastEl = rootEl.querySelector('[data-role="br-toast"]');
      if (toastEl) {
        toastEl.textContent = toastMessage;
        toastEl.classList.toggle('is-visible', Boolean(toastMessage));
      }
      if (toastMessage) {
        toastTimer = setTimeout(function () {
          toastMessage = '';
          var el = rootEl.querySelector('[data-role="br-toast"]');
          if (el) el.classList.remove('is-visible');
        }, 2800);
      }
    }

    function updateReadProgress() {
      var scrollEl = rootEl.querySelector('[data-role="article-scroll"]');
      var barEl = rootEl.querySelector('[data-role="read-progress-bar"]');
      if (!scrollEl || !barEl) return;
      var maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight;
      var pct = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollEl.scrollTop / maxScroll) * 100)) : 100;
      barEl.style.width = pct.toFixed(1) + '%';
    }

    function copyShareLink(blogId) {
      var shareUrl = '';
      try {
        var url = new URL(window.location.href);
        url.searchParams.set('blog', blogId);
        shareUrl = url.toString();
      } catch (_) {
        shareUrl = '?blog=' + encodeURIComponent(blogId);
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard
          .writeText(shareUrl)
          .then(function () {
            showToast('Article link copied to clipboard.');
          })
          .catch(function () {
            showToast('Link ready: ' + shareUrl);
          });
      } else {
        showToast('Link ready: ' + shareUrl);
      }
    }

    function syncBodyScrollLock(hasModal) {
      if (hasModal && previousBodyOverflow === null) {
        previousBodyOverflow = document.body.style.overflow || '';
        document.body.style.overflow = 'hidden';
      } else if (!hasModal && previousBodyOverflow !== null) {
        document.body.style.overflow = previousBodyOverflow;
        previousBodyOverflow = null;
      }
    }

    function captureFocusDescriptor() {
      var activeEl = document.activeElement;
      if (!activeEl || !rootEl.contains(activeEl)) return null;
      var role = activeEl.getAttribute('data-role');
      if (role === 'search-input') {
        return {
          type: 'search',
          selectionStart: activeEl.selectionStart,
          selectionEnd: activeEl.selectionEnd
        };
      }
      var action = activeEl.getAttribute('data-action');
      if (!action) return null;
      return {
        type: 'action',
        action: action,
        id: activeEl.getAttribute('data-id'),
        value: activeEl.getAttribute('data-value'),
        tab: activeEl.getAttribute('data-tab')
      };
    }

    function restoreFocusDescriptor(desc) {
      if (!desc) return;
      if (desc.type === 'search') {
        var nextSearch = rootEl.querySelector('[data-role="search-input"]');
        if (nextSearch) {
          nextSearch.focus();
          if (desc.selectionStart !== null && typeof nextSearch.setSelectionRange === 'function') {
            nextSearch.setSelectionRange(desc.selectionStart, desc.selectionEnd);
          }
        }
        return;
      }
      var candidates = rootEl.querySelectorAll('[data-action="' + desc.action + '"]');
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (
          (desc.id == null || el.getAttribute('data-id') === desc.id) &&
          (desc.value == null || el.getAttribute('data-value') === desc.value) &&
          (desc.tab == null || el.getAttribute('data-tab') === desc.tab)
        ) {
          el.focus();
          return;
        }
      }
    }

    function render(preserveSearchFocus) {
      var prevModal = rootEl.querySelector('.br-modal-scroll');
      var prevScrollTop = prevModal ? prevModal.scrollTop : 0;
      var focusDesc = preserveSearchFocus ? captureFocusDescriptor() : null;
      var hadModalBefore = Boolean(rootEl.querySelector('.br-modal'));

      var state = store.getState();
      var ui = state.ui;
      var blogs = store.getFilteredBlogs();
      var reviews = store.getFilteredReviews();
      var scopedReviews =
        typeof store.getScopedReviewsForStats === 'function'
          ? store.getScopedReviewsForStats()
          : state.persisted.reviews;
      var stats = store.getReviewStats(scopedReviews);
      var allTags = typeof store.getAllTags === 'function' ? store.getAllTags() : [];
      var defaultAuthor = resolveDefaultAuthor();

      var bodyHtml = '';
      if (ui.activeTab === 'all') {
        bodyHtml += r.renderBlogsSection(blogs, store, true);
        bodyHtml += r.renderReviewsSection(reviews, stats, store, ui, true);
      } else if (ui.activeTab === 'blogs' || ui.activeTab === 'saved') {
        bodyHtml += r.renderBlogsSection(blogs, store, true);
      } else if (ui.activeTab === 'reviews') {
        bodyHtml += r.renderReviewsSection(reviews, stats, store, ui, true);
      }

      var modalHtml = '';
      if (ui.activeModal === 'read-blog' && ui.activeBlogId) {
        var activeBlog = store.getBlogById(ui.activeBlogId);
        var isLiked = typeof store.isBlogLiked === 'function' ? store.isBlogLiked(ui.activeBlogId) : false;
        var related = typeof store.getRelatedForBlog === 'function' ? store.getRelatedForBlog(ui.activeBlogId) : null;
        modalHtml = r.renderReadBlogModal(activeBlog, store.isBookmarked(ui.activeBlogId), isLiked, related, defaultAuthor);
      } else if (ui.activeModal === 'write-review') {
        var editingReview = ui.editingReviewId && typeof store.getReviewById === 'function'
          ? store.getReviewById(ui.editingReviewId)
          : null;
        modalHtml = r.renderWriteReviewModal(editingReview, defaultAuthor);
      } else if (ui.activeModal === 'write-blog') {
        var editingBlog = ui.editingBlogId ? store.getBlogById(ui.editingBlogId) : null;
        modalHtml = r.renderWriteBlogModal(editingBlog, defaultAuthor);
      }

      rootEl.innerHTML =
        '<div class="br-module">' +
          r.renderHeader(state, stats, config, allTags) +
          '<main class="br-main">' + bodyHtml + '</main>' +
          modalHtml +
          '<div class="br-toast' + (toastMessage ? ' is-visible' : '') + '" data-role="br-toast" role="status" aria-live="polite">' +
            r.escapeHtml(toastMessage) +
          '</div>' +
        '</div>';

      var hasModalNow = Boolean(ui.activeModal && modalHtml);
      syncBodyScrollLock(hasModalNow);

      if (hasModalNow) {
        var nextModalScroll = rootEl.querySelector('.br-modal-scroll');
        if (nextModalScroll) {
          if (hadModalBefore && prevScrollTop) {
            nextModalScroll.scrollTop = prevScrollTop;
          }
          if (ui.activeModal === 'read-blog') {
            nextModalScroll.addEventListener('scroll', updateReadProgress);
            updateReadProgress();
          }
        }
        if (!hadModalBefore) {
          var firstControl = rootEl.querySelector('.br-modal input:not([type="hidden"]), .br-modal textarea, .br-modal select, .br-modal .br-modal-close');
          if (firstControl) firstControl.focus();
        }
      } else if (hadModalBefore && lastModalTrigger && document.contains(lastModalTrigger)) {
        lastModalTrigger.focus();
        lastModalTrigger = null;
      }

      if (focusDesc) {
        restoreFocusDescriptor(focusDesc);
      }
    }

    function handleClick(event) {
      var actionEl = event.target.closest('[data-action]');
      if (!actionEl || !rootEl.contains(actionEl)) return;

      var action = actionEl.getAttribute('data-action');
      var id = actionEl.getAttribute('data-id');
      var value = actionEl.getAttribute('data-value');

      switch (action) {
        case 'switch-tab':
          store.setUi({ activeTab: actionEl.getAttribute('data-tab') });
          render(false);
          break;
        case 'filter-category':
          store.setUi({ categoryFilter: value });
          render(false);
          break;
        case 'filter-subcategory':
          store.setUi({ subCategoryFilter: value });
          render(false);
          break;
        case 'filter-tag':
          store.setUi({ tagFilter: value });
          render(false);
          break;
        case 'filter-tag-from-modal':
          store.setUi({
            tagFilter: value,
            activeModal: null,
            activeBlogId: null,
            activeTab: 'blogs'
          });
          render(false);
          break;
        case 'filter-rating':
          store.setUi({ ratingFilter: value });
          render(false);
          break;
        case 'filter-reviewer':
          store.setUi({ reviewerTypeFilter: value });
          render(false);
          break;
        case 'toggle-spoiler-free':
          store.setUi({ spoilerFreeOnly: !store.getState().ui.spoilerFreeOnly });
          render(false);
          break;
        case 'clear-search':
          store.setUi({ searchQuery: '' });
          render(false);
          var searchInput = rootEl.querySelector('[data-role="search-input"]');
          if (searchInput) searchInput.focus();
          break;
        case 'clear-filters':
          store.setUi({
            categoryFilter: 'All',
            subCategoryFilter: 'All',
            tagFilter: 'All',
            ratingFilter: 'All',
            reviewerTypeFilter: 'All',
            spoilerFreeOnly: false,
            searchQuery: ''
          });
          render(false);
          break;
        case 'toggle-bookmark':
          var wasSaved = store.isBookmarked(id);
          store.toggleBookmark(id);
          render(true);
          showToast(wasSaved ? 'Removed from saved list.' : 'Saved to reading list.');
          break;
        case 'toggle-blog-like':
          if (typeof store.toggleBlogLike === 'function') {
            store.toggleBlogLike(id);
            render(true);
          }
          break;
        case 'copy-blog-link':
          copyShareLink(id);
          break;
        case 'toggle-helpful':
          store.toggleHelpful(id);
          render(true);
          break;
        case 'reveal-spoiler':
          store.revealSpoiler(id);
          render(false);
          break;
        case 'read-blog':
          lastModalTrigger = actionEl;
          store.setUi({ activeBlogId: id, activeModal: 'read-blog' });
          render(false);
          break;
        case 'jump-to-review':
          store.setUi({
            activeModal: null,
            activeBlogId: null,
            activeTab: 'reviews',
            searchQuery: value || ''
          });
          render(false);
          break;
        case 'open-write-review':
          lastModalTrigger = actionEl;
          store.setUi({ editingReviewId: null, activeModal: 'write-review' });
          render(false);
          break;
        case 'edit-review':
          lastModalTrigger = actionEl;
          store.setUi({ editingReviewId: id, activeModal: 'write-review' });
          render(false);
          break;
        case 'open-write-blog':
          lastModalTrigger = actionEl;
          store.setUi({ editingBlogId: null, activeModal: 'write-blog' });
          render(false);
          break;
        case 'edit-blog':
          lastModalTrigger = actionEl;
          store.setUi({ editingBlogId: id, activeModal: 'write-blog' });
          render(false);
          break;
        case 'pick-rating':
          var picked = Math.min(5, Math.max(1, Number(value) || 5));
          var hiddenRating = rootEl.querySelector('[data-role="rating-hidden"]');
          var ratingLabelEl = rootEl.querySelector('[data-role="rating-label"]');
          var pickerEl = rootEl.querySelector('[data-role="star-picker"]');
          if (hiddenRating) hiddenRating.value = String(picked);
          if (ratingLabelEl && r.RATING_LABELS) {
            ratingLabelEl.textContent = r.RATING_LABELS[picked] || '';
          }
          if (pickerEl) {
            var starBtns = pickerEl.querySelectorAll('.br-star-pick-btn');
            for (var sIdx = 0; sIdx < starBtns.length; sIdx++) {
              var starVal = Number(starBtns[sIdx].getAttribute('data-value'));
              starBtns[sIdx].classList.toggle('is-selected', starVal <= picked);
              starBtns[sIdx].setAttribute('aria-pressed', starVal === picked ? 'true' : 'false');
            }
          }
          break;
        case 'close-modal':
          store.setUi({ activeModal: null, activeBlogId: null, editingBlogId: null, editingReviewId: null });
          render(false);
          break;
        case 'close-modal-backdrop':
          if (event.target === actionEl) {
            store.setUi({ activeModal: null, activeBlogId: null, editingBlogId: null, editingReviewId: null });
            render(false);
          }
          break;
        case 'delete-review':
          store.deleteReview(id);
          render(false);
          showToast('Review deleted.');
          break;
        case 'delete-blog':
          store.deleteBlog(id);
          render(false);
          showToast('Article deleted.');
          break;
        case 'delete-comment':
          if (typeof store.deleteBlogComment === 'function') {
            store.deleteBlogComment(actionEl.getAttribute('data-blog-id'), id);
            render(false);
            showToast('Comment removed.');
          }
          break;
        case 'reset-demo':
          store.resetAll();
          render(false);
          showToast('Demo blogs and reviews restored.');
          break;
        default:
          break;
      }
    }

    function handleInput(event) {
      var role = event.target.getAttribute('data-role');
      if (role === 'search-input') {
        store.setUi({ searchQuery: event.target.value });
        render(true);
      } else if (role === 'review-body-input') {
        var countEl = rootEl.querySelector('[data-role="review-char-count"]');
        if (countEl) {
          countEl.textContent = event.target.value.length + ' / 1200';
        }
      } else if (role === 'blog-content-input') {
        var previewEl = rootEl.querySelector('[data-role="blog-read-preview"]');
        if (previewEl) {
          var words = String(event.target.value || '').trim().split(/\s+/).filter(Boolean).length;
          var mins = Math.max(1, Math.ceil(words / 180));
          previewEl.textContent = words + ' words · ~' + mins + ' min read';
        }
      }
    }

    function handleChange(event) {
      if (event.target.getAttribute('data-role') === 'sort-select') {
        store.setUi({ sortBy: event.target.value });
        render(false);
      }
    }

    function handleSubmit(event) {
      var form = event.target.closest('[data-form]');
      if (!form || !rootEl.contains(form)) return;
      event.preventDefault();

      var formType = form.getAttribute('data-form');
      var editId = form.getAttribute('data-edit-id');
      var formData = new FormData(form);

      if (formType === 'submit-review') {
        var reviewPayload = {
          mediaTitle: formData.get('mediaTitle'),
          mediaType: formData.get('mediaType'),
          releaseYear: formData.get('releaseYear'),
          rating: formData.get('rating'),
          headline: formData.get('headline'),
          body: formData.get('body'),
          pros: parseCsvList(formData.get('pros')),
          cons: parseCsvList(formData.get('cons')),
          reviewerName: formData.get('reviewerName'),
          reviewerType: formData.get('reviewerType'),
          containsSpoiler: Boolean(formData.get('containsSpoiler'))
        };
        var savedReview = editId && typeof store.updateReview === 'function'
          ? store.updateReview(editId, reviewPayload)
          : store.addReview(reviewPayload);
        if (!savedReview) return;
        store.setUi({ activeModal: null, editingReviewId: null, activeTab: 'reviews' });
        render(false);
        showToast(editId ? 'Review updated.' : 'Review published.');
        if (!editId && typeof config.onReviewSubmit === 'function') {
          config.onReviewSubmit(savedReview);
        }
      } else if (formType === 'submit-blog') {
        var contentText = formData.get('content');
        var blogPayload = {
          title: formData.get('title'),
          category: formData.get('category'),
          subCategory: formData.get('subCategory'),
          subject: formData.get('subject'),
          releaseYear: formData.get('releaseYear'),
          excerpt: formData.get('excerpt'),
          content: contentText,
          tags: parseCsvList(formData.get('tags')),
          author: formData.get('author'),
          readTime: estimateReadTime(contentText)
        };
        var savedBlog = editId && typeof store.updateBlog === 'function'
          ? store.updateBlog(editId, blogPayload)
          : store.addBlog(blogPayload);
        if (!savedBlog) return;
        store.setUi({ activeModal: null, editingBlogId: null, activeTab: 'blogs' });
        render(false);
        showToast(editId ? 'Article updated.' : 'Article published.');
        if (!editId && typeof config.onBlogPublish === 'function') {
          config.onBlogPublish(savedBlog);
        }
      } else if (formType === 'add-comment') {
        var blogId = form.getAttribute('data-blog-id');
        var addedComment = store.addBlogComment(blogId, formData.get('author'), formData.get('text'));
        if (!addedComment) return;
        render(false);
        showToast('Comment posted.');
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape' && store.getState().ui.activeModal) {
        store.setUi({ activeModal: null, activeBlogId: null, editingBlogId: null, editingReviewId: null });
        render(false);
      }
    }

    rootEl.addEventListener('click', handleClick);
    rootEl.addEventListener('input', handleInput);
    rootEl.addEventListener('change', handleChange);
    rootEl.addEventListener('submit', handleSubmit);
    document.addEventListener('keydown', handleKeyDown);

    render(false);

    return {
      store: store,
      refresh: function () {
        render(false);
      },
      destroy: function () {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
        }
        syncBodyScrollLock(false);
        rootEl.removeEventListener('click', handleClick);
        rootEl.removeEventListener('input', handleInput);
        rootEl.removeEventListener('change', handleChange);
        rootEl.removeEventListener('submit', handleSubmit);
        document.removeEventListener('keydown', handleKeyDown);
        rootEl.innerHTML = '';
      }
    };
  }

  NS.mount = mount;
  global.BlogsReviewsModule = { mount: mount };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mount: mount };
  }
})(typeof window !== 'undefined' ? window : globalThis);
