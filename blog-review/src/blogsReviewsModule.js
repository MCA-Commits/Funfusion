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

    var reviewDraft = config.initialReviewDraft || null;
    if (reviewDraft && !store.getState().ui.activeModal) {
      store.setUi({ activeModal: 'write-review' });
    }

    var r = NS.renderers;
    var apiBase = typeof config.apiBase === 'string' ? config.apiBase.replace(/\/+$/, '') : '';
    var previousBodyOverflow = null;
    var lastModalTrigger = null;
    var lastRenderedBlogId = null;
    var toastTimer = null;
    var toastMessage = '';

    function saveModalDraft(form) {
      if (!form || form.getAttribute('data-edit-id') || typeof store.saveDraft !== 'function') return;
      var formType = form.getAttribute('data-form');
      var fd = new FormData(form);
      if (formType === 'submit-review') {
        store.saveDraft('review', {
          mediaTitle: fd.get('mediaTitle') || '',
          mediaType: fd.get('mediaType') || 'Movies',
          releaseYear: fd.get('releaseYear') || '',
          rating: fd.get('rating') || '5',
          headline: fd.get('headline') || '',
          body: fd.get('body') || '',
          pros: fd.get('pros') || '',
          cons: fd.get('cons') || '',
          reviewerName: fd.get('reviewerName') || '',
          reviewerType: fd.get('reviewerType') || 'Audience',
          containsSpoiler: Boolean(fd.get('containsSpoiler'))
        });
      } else if (formType === 'submit-blog') {
        store.saveDraft('blog', {
          title: fd.get('title') || '',
          category: fd.get('category') || 'Movies',
          subCategory: fd.get('subCategory') || 'Deep Dive',
          subject: fd.get('subject') || '',
          releaseYear: fd.get('releaseYear') || '',
          excerpt: fd.get('excerpt') || '',
          content: fd.get('content') || '',
          tags: fd.get('tags') || '',
          author: fd.get('author') || ''
        });
      }
    }

    function downloadSnapshot() {
      if (typeof store.exportSnapshot !== 'function') return;
      var snapshot = store.exportSnapshot();
      var json = JSON.stringify(snapshot, null, 2);
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'funfusion-blogs-reviews-backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 500);
      showToast('Backup exported as JSON.');
    }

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

    function getModalFocusableElements(modalEl) {
      if (global.FunFusionUI && typeof global.FunFusionUI.getFocusableElements === 'function') {
        return global.FunFusionUI.getFocusableElements(modalEl);
      }
      if (!modalEl) return [];
      var selector = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
      return Array.prototype.slice.call(modalEl.querySelectorAll(selector)).filter(function (el) {
        return el.offsetParent !== null || el.getClientRects().length > 0;
      });
    }

    function trapModalFocus(event, modalEl) {
      if (global.FunFusionUI && typeof global.FunFusionUI.trapFocus === 'function') {
        global.FunFusionUI.trapFocus(event, modalEl);
        return;
      }
      if (!event || event.key !== 'Tab' || !modalEl) return;
      var focusables = getModalFocusableElements(modalEl);
      if (!focusables.length) {
        event.preventDefault();
        return;
      }
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !modalEl.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !modalEl.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }

    function setBackgroundInertState(isInert) {
      var selectors = ['#ff-navbar-root', '#ff-footer-root', '.br-header', '.br-main'];
      if (global.FunFusionUI && typeof global.FunFusionUI.setBackgroundInert === 'function') {
        global.FunFusionUI.setBackgroundInert(selectors, isInert);
        return;
      }
      selectors.forEach(function (sel) {
        var nodes = document.querySelectorAll(sel);
        for (var i = 0; i < nodes.length; i++) {
          if ('inert' in nodes[i]) nodes[i].inert = Boolean(isInert);
          if (isInert) nodes[i].setAttribute('aria-hidden', 'true');
          else nodes[i].removeAttribute('aria-hidden');
        }
      });
    }

    function apiRequest(pathSuffix, method, payload) {
      if (!apiBase || typeof fetch !== 'function') return Promise.resolve(null);
      var opts = {
        method: method || 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {}
      };
      if (payload !== undefined) {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(payload);
      }
      return fetch(apiBase + pathSuffix, opts)
        .then(function (res) {
          return res.json().catch(function () { return null; }).then(function (data) {
            return res.ok ? data : null;
          });
        })
        .catch(function () {
          return null;
        });
    }

    function syncFromServer() {
      if (!apiBase) return Promise.resolve(null);
      return apiRequest('', 'GET').then(function (res) {
        if (res && res.ok && res.data && typeof store.hydrate === 'function') {
          store.hydrate(res.data);
          render(false);
        }
        return res;
      });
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
      var knownTitles = typeof store.getKnownMediaTitles === 'function' ? store.getKnownMediaTitles() : [];
      if (ui.activeModal === 'read-blog' && ui.activeBlogId) {
        var activeBlog = store.getBlogById(ui.activeBlogId);
        var isLiked = typeof store.isBlogLiked === 'function' ? store.isBlogLiked(ui.activeBlogId) : false;
        var related = typeof store.getRelatedForBlog === 'function' ? store.getRelatedForBlog(ui.activeBlogId) : null;
        var adjacent = typeof store.getAdjacentBlogs === 'function' ? store.getAdjacentBlogs(ui.activeBlogId) : null;
        modalHtml = r.renderReadBlogModal(activeBlog, store.isBookmarked(ui.activeBlogId), isLiked, related, defaultAuthor, {
          fontSize: ui.articleFontSize || 'md',
          adjacent: adjacent,
          isCommentLiked: typeof store.isCommentLiked === 'function' ? store.isCommentLiked : null
        });
      } else if (ui.activeModal === 'write-review') {
        var editingReview = ui.editingReviewId && typeof store.getReviewById === 'function'
          ? store.getReviewById(ui.editingReviewId)
          : null;
        var savedReviewDraft = !editingReview && typeof store.getDraft === 'function' ? store.getDraft('review') : null;
        modalHtml = r.renderWriteReviewModal(editingReview, defaultAuthor, {
          draft: savedReviewDraft,
          prefill: !editingReview ? reviewDraft : null,
          knownTitles: knownTitles
        });
      } else if (ui.activeModal === 'write-blog') {
        var editingBlog = ui.editingBlogId ? store.getBlogById(ui.editingBlogId) : null;
        var blogDraft = !editingBlog && typeof store.getDraft === 'function' ? store.getDraft('blog') : null;
        modalHtml = r.renderWriteBlogModal(editingBlog, defaultAuthor, {
          draft: blogDraft,
          knownTitles: knownTitles
        });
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
      setBackgroundInertState(hasModalNow);

      var sameBlogOpen = ui.activeModal === 'read-blog' && ui.activeBlogId && ui.activeBlogId === lastRenderedBlogId;
      lastRenderedBlogId = ui.activeModal === 'read-blog' ? ui.activeBlogId : null;

      if (hasModalNow) {
        var nextModalScroll = rootEl.querySelector('.br-modal-scroll');
        if (nextModalScroll) {
          if (hadModalBefore && prevScrollTop && (ui.activeModal !== 'read-blog' || sameBlogOpen)) {
            nextModalScroll.scrollTop = prevScrollTop;
          } else {
            nextModalScroll.scrollTop = 0;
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
        case 'quick-search':
          store.setUi({ searchQuery: value || '' });
          render(false);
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
        case 'set-font-size':
          store.setUi({ articleFontSize: value === 'sm' || value === 'lg' ? value : 'md' });
          render(false);
          break;
        case 'toggle-bookmark':
          var wasSaved = store.isBookmarked(id);
          store.toggleBookmark(id);
          render(true);
          showToast(wasSaved ? 'Removed from saved list.' : 'Saved to reading list.');
          if (apiBase) {
            apiRequest('/blogs/' + encodeURIComponent(id) + '/bookmark', 'POST').then(function (res) {
              if (res && res.ok && Array.isArray(res.bookmarkedBlogIds) && typeof store.hydrate === 'function') {
                store.hydrate({ bookmarkedBlogIds: res.bookmarkedBlogIds });
                render(true);
              }
            });
          }
          break;
        case 'toggle-blog-like':
          if (typeof store.toggleBlogLike === 'function') {
            store.toggleBlogLike(id);
            render(true);
          }
          break;
        case 'toggle-comment-like':
          if (typeof store.toggleBlogCommentLike === 'function') {
            store.toggleBlogCommentLike(actionEl.getAttribute('data-blog-id'), id);
            render(false);
          }
          break;
        case 'copy-blog-link':
          copyShareLink(id);
          break;
        case 'export-data':
          downloadSnapshot();
          break;
        case 'trigger-import':
          var fileInput = rootEl.querySelector('[data-role="import-file-input"]');
          if (fileInput) fileInput.click();
          break;
        case 'toggle-helpful':
          store.toggleHelpful(id);
          render(true);
          if (apiBase) {
            apiRequest('/reviews/' + encodeURIComponent(id) + '/helpful', 'POST').then(function (res) {
              if (res && res.ok && Array.isArray(res.helpfulReviewIds)) {
                syncFromServer();
              }
            });
          }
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
          reviewDraft = config.defaultReviewerName ? { reviewerName: config.defaultReviewerName } : null;
          store.setUi({ editingReviewId: null, activeModal: 'write-review' });
          render(false);
          break;
        case 'edit-review':
          lastModalTrigger = actionEl;
          reviewDraft = null;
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
          saveModalDraft(actionEl.closest('form'));
          break;
        case 'append-chip':
          var targetName = actionEl.getAttribute('data-target');
          var formEl = actionEl.closest('form');
          var targetInput = formEl ? formEl.querySelector('[name="' + targetName + '"]') : null;
          if (targetInput && value) {
            var currentItems = parseCsvList(targetInput.value);
            var alreadyPresent = currentItems.some(function (item) {
              return item.toLowerCase() === value.toLowerCase();
            });
            if (!alreadyPresent) {
              currentItems.push(value);
              targetInput.value = currentItems.join(', ');
              saveModalDraft(formEl);
            }
          }
          break;
        case 'discard-draft':
          if (typeof store.clearDraft === 'function') {
            store.clearDraft(value);
            render(false);
            showToast('Draft discarded.');
          }
          break;
        case 'close-modal':
          reviewDraft = null;
          store.setUi({ activeModal: null, activeBlogId: null, editingBlogId: null, editingReviewId: null });
          render(false);
          break;
        case 'close-modal-backdrop':
          if (event.target === actionEl) {
            reviewDraft = null;
            store.setUi({ activeModal: null, activeBlogId: null, editingBlogId: null, editingReviewId: null });
            render(false);
          }
          break;
        case 'delete-review':
          store.deleteReview(id);
          render(false);
          showToast('Review deleted.');
          if (apiBase) {
            apiRequest('/reviews/' + encodeURIComponent(id), 'DELETE').then(function () {
              syncFromServer();
            });
          }
          break;
        case 'delete-blog':
          store.deleteBlog(id);
          render(false);
          showToast('Article deleted.');
          if (apiBase) {
            apiRequest('/blogs/' + encodeURIComponent(id), 'DELETE').then(function () {
              syncFromServer();
            });
          }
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
          if (apiBase) {
            apiRequest('/reset', 'POST', {}).then(function (res) {
              if (res && res.ok && res.data && typeof store.hydrate === 'function') {
                store.hydrate(res.data);
                render(false);
              }
            });
          }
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
      var activeForm = event.target.closest('[data-form="submit-review"], [data-form="submit-blog"]');
      if (activeForm) {
        saveModalDraft(activeForm);
      }
    }

    function handleChange(event) {
      var role = event.target.getAttribute('data-role');
      if (role === 'sort-select') {
        store.setUi({ sortBy: event.target.value });
        render(false);
        return;
      }
      if (role === 'import-file-input') {
        var file = event.target.files && event.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          if (typeof store.importSnapshot === 'function') {
            var result = store.importSnapshot(String(reader.result || ''));
            render(false);
            if (result && result.ok) {
              showToast('Imported ' + result.blogsCount + ' blogs & ' + result.reviewsCount + ' reviews.');
            } else {
              showToast((result && result.error) || 'Failed to import JSON backup.');
            }
          }
        };
        reader.readAsText(file);
        return;
      }
      var activeForm = event.target.closest('[data-form="submit-review"], [data-form="submit-blog"]');
      if (activeForm) {
        saveModalDraft(activeForm);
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
        reviewDraft = null;
        if (!editId && typeof store.clearDraft === 'function') store.clearDraft('review');
        store.setUi({ activeModal: null, editingReviewId: null, activeTab: 'reviews' });
        render(false);
        showToast(editId ? 'Review updated.' : 'Review published.');
        if (!editId && apiBase) {
          apiRequest('/reviews', 'POST', reviewPayload).then(function () {
            syncFromServer();
          });
        }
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
        if (!editId && typeof store.clearDraft === 'function') store.clearDraft('blog');
        store.setUi({ activeModal: null, editingBlogId: null, activeTab: 'blogs' });
        render(false);
        showToast(editId ? 'Article updated.' : 'Article published.');
        if (!editId && apiBase) {
          apiRequest('/blogs', 'POST', blogPayload).then(function () {
            syncFromServer();
          });
        }
        if (!editId && typeof config.onBlogPublish === 'function') {
          config.onBlogPublish(savedBlog);
        }
      } else if (formType === 'add-comment') {
        var blogId = form.getAttribute('data-blog-id');
        var commentAuthor = formData.get('author');
        var commentText = formData.get('text');
        var addedComment = store.addBlogComment(blogId, commentAuthor, commentText);
        if (!addedComment) return;
        render(false);
        showToast('Comment posted.');
        if (apiBase) {
          apiRequest('/blogs/' + encodeURIComponent(blogId) + '/comments', 'POST', {
            author: commentAuthor,
            text: commentText
          }).then(function () {
            syncFromServer();
          });
        }
      }
    }

    function handleKeyDown(event) {
      if (store.getState().ui.activeModal) {
        if (event.key === 'Escape') {
          reviewDraft = null;
          store.setUi({ activeModal: null, activeBlogId: null, editingBlogId: null, editingReviewId: null });
          render(false);
          return;
        }
        if (event.key === 'Tab') {
          var modalEl = rootEl.querySelector('.br-modal');
          if (modalEl) trapModalFocus(event, modalEl);
        }
        return;
      }
      if (event.key === '/') {
        var tagName = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : '';
        if (tagName !== 'input' && tagName !== 'textarea' && tagName !== 'select' && !event.target.isContentEditable) {
          var searchEl = rootEl.querySelector('[data-role="search-input"]');
          if (searchEl) {
            event.preventDefault();
            searchEl.focus();
          }
        }
      }
    }

    rootEl.addEventListener('click', handleClick);
    rootEl.addEventListener('input', handleInput);
    rootEl.addEventListener('change', handleChange);
    rootEl.addEventListener('submit', handleSubmit);
    document.addEventListener('keydown', handleKeyDown);

    render(false);
    if (apiBase) {
      syncFromServer();
    }

    return {
      store: store,
      syncFromServer: syncFromServer,
      refresh: function () {
        render(false);
      },
      destroy: function () {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
        }
        syncBodyScrollLock(false);
        setBackgroundInertState(false);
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
