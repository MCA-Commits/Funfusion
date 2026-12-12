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
        modalHtml = r.renderReadBlogModal(activeBlog, store.isBookmarked(ui.activeBlogId));
      } else if (ui.activeModal === 'write-review') {
        modalHtml = r.renderWriteReviewModal(reviewDraft);
      } else if (ui.activeModal === 'write-blog') {
        modalHtml = r.renderWriteBlogModal();
      }

      rootEl.innerHTML =
        '<div class="br-module">' +
          r.renderHeader(state, stats, config) +
          '<main class="br-main">' + bodyHtml + '</main>' +
          modalHtml +
        '</div>';

      var hasModalNow = Boolean(ui.activeModal && modalHtml);
      syncBodyScrollLock(hasModalNow);
      setBackgroundInertState(hasModalNow);

      if (hasModalNow) {
        var nextModalScroll = rootEl.querySelector('.br-modal-scroll');
        if (nextModalScroll && hadModalBefore && prevScrollTop) {
          nextModalScroll.scrollTop = prevScrollTop;
        }
        if (!hadModalBefore) {
          var firstControl = rootEl.querySelector('.br-modal input, .br-modal textarea, .br-modal select, .br-modal .br-modal-close');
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
        case 'filter-rating':
          store.setUi({ ratingFilter: value });
          render(false);
          break;
        case 'filter-reviewer':
          store.setUi({ reviewerTypeFilter: value });
          render(false);
          break;
        case 'clear-filters':
          store.setUi({
            categoryFilter: 'All',
            ratingFilter: 'All',
            reviewerTypeFilter: 'All',
            searchQuery: ''
          });
          render(false);
          break;
        case 'toggle-bookmark':
          store.toggleBookmark(id);
          render(true);
          if (apiBase) {
            apiRequest('/blogs/' + encodeURIComponent(id) + '/bookmark', 'POST').then(function (res) {
              if (res && res.ok && Array.isArray(res.bookmarkedBlogIds) && typeof store.hydrate === 'function') {
                store.hydrate({ bookmarkedBlogIds: res.bookmarkedBlogIds });
                render(true);
              }
            });
          }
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
        case 'open-write-review':
          lastModalTrigger = actionEl;
          reviewDraft = config.defaultReviewerName ? { reviewerName: config.defaultReviewerName } : null;
          store.setUi({ activeModal: 'write-review' });
          render(false);
          break;
        case 'open-write-blog':
          lastModalTrigger = actionEl;
          store.setUi({ activeModal: 'write-blog' });
          render(false);
          break;
        case 'close-modal':
          reviewDraft = null;
          store.setUi({ activeModal: null, activeBlogId: null });
          render(false);
          break;
        case 'close-modal-backdrop':
          if (event.target === actionEl) {
            reviewDraft = null;
            store.setUi({ activeModal: null, activeBlogId: null });
            render(false);
          }
          break;
        case 'delete-review':
          store.deleteReview(id);
          render(false);
          if (apiBase) {
            apiRequest('/reviews/' + encodeURIComponent(id), 'DELETE').then(function () {
              syncFromServer();
            });
          }
          break;
        case 'delete-blog':
          store.deleteBlog(id);
          render(false);
          if (apiBase) {
            apiRequest('/blogs/' + encodeURIComponent(id), 'DELETE').then(function () {
              syncFromServer();
            });
          }
          break;
        case 'reset-demo':
          store.resetAll();
          render(false);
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
      if (event.target.getAttribute('data-role') === 'search-input') {
        store.setUi({ searchQuery: event.target.value });
        render(true);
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
        var createdReview = store.addReview(reviewPayload);
        if (!createdReview) return;
        store.setUi({ activeModal: null, activeTab: 'reviews' });
        render(false);
        if (apiBase) {
          apiRequest('/reviews', 'POST', reviewPayload).then(function () {
            syncFromServer();
          });
        }
        if (typeof config.onReviewSubmit === 'function') {
          config.onReviewSubmit(createdReview);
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
        var createdBlog = store.addBlog(blogPayload);
        if (!createdBlog) return;
        store.setUi({ activeModal: null, activeTab: 'blogs' });
        render(false);
        if (apiBase) {
          apiRequest('/blogs', 'POST', blogPayload).then(function () {
            syncFromServer();
          });
        }
        if (typeof config.onBlogPublish === 'function') {
          config.onBlogPublish(createdBlog);
        }
      } else if (formType === 'add-comment') {
        var blogId = form.getAttribute('data-blog-id');
        var commentAuthor = formData.get('author');
        var commentText = formData.get('text');
        var createdComment = store.addBlogComment(blogId, commentAuthor, commentText);
        render(false);
        if (apiBase && createdComment) {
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
      if (!store.getState().ui.activeModal) return;
      if (event.key === 'Escape') {
        reviewDraft = null;
        store.setUi({ activeModal: null, activeBlogId: null });
        render(false);
        return;
      }
      if (event.key === 'Tab') {
        var modalEl = rootEl.querySelector('.br-modal');
        if (modalEl) trapModalFocus(event, modalEl);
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
