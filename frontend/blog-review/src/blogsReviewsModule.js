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
    var authorLocked = Boolean(config.authorLocked);
    var previousBodyOverflow = null;
    var lastModalTrigger = null;

    function clonePersisted(persisted) {
      return JSON.parse(JSON.stringify(persisted));
    }

    function getVerifiedAuthorName() {
      if (global.FunFusionSession && typeof global.FunFusionSession.getDisplayName === 'function' && global.FunFusionSession.isAuthenticated()) {
        return global.FunFusionSession.getDisplayName();
      }
      return config.defaultReviewerName || '';
    }

    function notifyError(message) {
      var msg = String(message || 'Request failed. Please try again.');
      if (global.FunFusionUI && typeof global.FunFusionUI.showToast === 'function') {
        global.FunFusionUI.showToast({ message: msg, variant: 'error' });
      } else {
        store.setUi({ errorBanner: msg });
        render(false);
      }
    }

    function notifySuccess(message) {
      if (global.FunFusionUI && typeof global.FunFusionUI.showToast === 'function') {
        global.FunFusionUI.showToast({ message: message, variant: 'success' });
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
      var m = method || 'GET';
      var opts = {
        method: m,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {}
      };
      if (m !== 'GET' && m !== 'HEAD' && m !== 'DELETE') {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(payload !== undefined ? payload : {});
      }
      return fetch(apiBase + pathSuffix, opts)
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok || (data && data.ok === false)) {
              return {
                ok: false,
                status: res.status,
                error: (data && data.error) || 'Server rejected request (' + res.status + ').'
              };
            }
            return { ok: true, status: res.status, data: data };
          });
        })
        .catch(function () {
          return { ok: false, status: 0, error: 'Network error communicating with FunFusion server.' };
        });
    }

    function syncFromServer() {
      if (!apiBase) return Promise.resolve(null);
      return apiRequest('', 'GET').then(function (res) {
        if (res && res.ok && res.data && res.data.data && typeof store.hydrate === 'function') {
          store.hydrate(res.data.data);
          render(false);
        }
        return res ? res.data : null;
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
      var activeAuthor = getVerifiedAuthorName();
      if (ui.activeModal === 'read-blog' && ui.activeBlogId) {
        var activeBlog = store.getBlogById(ui.activeBlogId);
        modalHtml = r.renderReadBlogModal(activeBlog, store.isBookmarked(ui.activeBlogId), activeAuthor, authorLocked);
      } else if (ui.activeModal === 'write-review') {
        modalHtml = r.renderWriteReviewModal(reviewDraft, authorLocked);
      } else if (ui.activeModal === 'edit-review' && ui.editingReviewId) {
        var editRev = typeof store.getReviewById === 'function' ? store.getReviewById(ui.editingReviewId) : null;
        if (editRev) {
          modalHtml = r.renderWriteReviewModal(Object.assign({}, editRev, { editId: editRev.id }), authorLocked);
        }
      } else if (ui.activeModal === 'write-blog') {
        modalHtml = r.renderWriteBlogModal({ author: activeAuthor }, authorLocked);
      } else if (ui.activeModal === 'edit-blog' && ui.editingBlogId) {
        var editBlog = store.getBlogById(ui.editingBlogId);
        if (editBlog) {
          modalHtml = r.renderWriteBlogModal(Object.assign({}, editBlog, { editId: editBlog.id }), authorLocked);
        }
      }

      rootEl.innerHTML =
        '<div class="br-module">' +
          r.renderHeader(state, stats, config) +
          '<main class="br-main" id="main-content">' + bodyHtml + '</main>' +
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
        case 'dismiss-error':
          store.setUi({ errorBanner: '' });
          render(false);
          break;
        case 'toggle-bookmark': {
          var prevSnapBm = clonePersisted(store.getState().persisted);
          store.toggleBookmark(id);
          render(true);
          if (apiBase) {
            apiRequest('/blogs/' + encodeURIComponent(id) + '/bookmark', 'POST', {}).then(function (res) {
              if (!res || !res.ok) {
                store.hydrate(prevSnapBm);
                render(true);
                notifyError(res && res.error);
              } else if (res.data && Array.isArray(res.data.bookmarkedBlogIds)) {
                store.hydrate({ bookmarkedBlogIds: res.data.bookmarkedBlogIds });
                render(true);
              }
            });
          }
          break;
        }
        case 'toggle-helpful': {
          var prevSnapH = clonePersisted(store.getState().persisted);
          store.toggleHelpful(id);
          render(true);
          if (apiBase) {
            apiRequest('/reviews/' + encodeURIComponent(id) + '/helpful', 'POST', {}).then(function (res) {
              if (!res || !res.ok) {
                store.hydrate(prevSnapH);
                render(true);
                notifyError(res && res.error);
              } else {
                syncFromServer();
              }
            });
          }
          break;
        }
        case 'reveal-spoiler':
          store.revealSpoiler(id);
          render(false);
          break;
        case 'read-blog':
          lastModalTrigger = actionEl;
          store.setUi({ activeBlogId: id, activeModal: 'read-blog' });
          render(false);
          break;
        case 'open-write-review': {
          lastModalTrigger = actionEl;
          var reviewerName = getVerifiedAuthorName();
          reviewDraft = reviewerName ? { reviewerName: reviewerName } : null;
          store.setUi({ activeModal: 'write-review', editingReviewId: null });
          render(false);
          break;
        }
        case 'open-edit-review':
          lastModalTrigger = actionEl;
          store.setUi({ activeModal: 'edit-review', editingReviewId: id });
          render(false);
          break;
        case 'open-write-blog':
          lastModalTrigger = actionEl;
          store.setUi({ activeModal: 'write-blog', editingBlogId: null });
          render(false);
          break;
        case 'open-edit-blog':
          lastModalTrigger = actionEl;
          store.setUi({ activeModal: 'edit-blog', editingBlogId: id });
          render(false);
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
        case 'delete-review': {
          var prevSnapDelRev = clonePersisted(store.getState().persisted);
          store.deleteReview(id);
          render(false);
          if (apiBase) {
            apiRequest('/reviews/' + encodeURIComponent(id), 'DELETE').then(function (res) {
              if (!res || !res.ok) {
                store.hydrate(prevSnapDelRev);
                render(false);
                notifyError(res && res.error);
              } else {
                notifySuccess('Review deleted.');
                syncFromServer();
              }
            });
          }
          break;
        }
        case 'delete-blog': {
          var prevSnapDelBlog = clonePersisted(store.getState().persisted);
          store.deleteBlog(id);
          render(false);
          if (apiBase) {
            apiRequest('/blogs/' + encodeURIComponent(id), 'DELETE').then(function (res) {
              if (!res || !res.ok) {
                store.hydrate(prevSnapDelBlog);
                render(false);
                notifyError(res && res.error);
              } else {
                notifySuccess('Blog article deleted.');
                syncFromServer();
              }
            });
          }
          break;
        }
        case 'delete-comment': {
          var commentBlogId = actionEl.getAttribute('data-blog-id') || store.getState().ui.activeBlogId;
          var prevSnapDelC = clonePersisted(store.getState().persisted);
          if (typeof store.deleteBlogComment === 'function') {
            store.deleteBlogComment(commentBlogId, id);
          }
          render(false);
          if (apiBase) {
            apiRequest('/blogs/' + encodeURIComponent(commentBlogId) + '/comments/' + encodeURIComponent(id), 'DELETE').then(function (res) {
              if (!res || !res.ok) {
                store.hydrate(prevSnapDelC);
                render(false);
                notifyError(res && res.error);
              } else {
                notifySuccess('Comment deleted.');
                syncFromServer();
              }
            });
          }
          break;
        }
        case 'reset-demo': {
          var prevSnapReset = clonePersisted(store.getState().persisted);
          store.resetAll();
          render(false);
          if (apiBase) {
            apiRequest('/reset', 'POST', {}).then(function (res) {
              if (!res || !res.ok) {
                store.hydrate(prevSnapReset);
                render(false);
                notifyError(res && res.error);
              } else if (res.data && res.data.data && typeof store.hydrate === 'function') {
                store.hydrate(res.data.data);
                render(false);
                notifySuccess('Demo data restored.');
              }
            });
          }
          break;
        }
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
        var editReviewId = form.getAttribute('data-edit-id');
        var reviewPayload = {
          mediaTitle: formData.get('mediaTitle'),
          mediaType: formData.get('mediaType'),
          releaseYear: formData.get('releaseYear'),
          rating: formData.get('rating'),
          headline: formData.get('headline'),
          body: formData.get('body'),
          pros: parseCsvList(formData.get('pros')),
          cons: parseCsvList(formData.get('cons')),
          reviewerName: getVerifiedAuthorName() || formData.get('reviewerName'),
          reviewerType: formData.get('reviewerType'),
          containsSpoiler: Boolean(formData.get('containsSpoiler'))
        };
        var prevSnapRev = clonePersisted(store.getState().persisted);
        var savedReview = editReviewId && typeof store.updateReview === 'function'
          ? store.updateReview(editReviewId, reviewPayload)
          : store.addReview(reviewPayload);
        if (!savedReview) return;
        store.setUi({ activeModal: null, activeTab: 'reviews', editingReviewId: null, errorBanner: '' });
        render(false);
        if (apiBase) {
          var revPath = editReviewId ? ('/reviews/' + encodeURIComponent(editReviewId)) : '/reviews';
          var revMethod = editReviewId ? 'PATCH' : 'POST';
          apiRequest(revPath, revMethod, reviewPayload).then(function (res) {
            if (!res || !res.ok) {
              store.hydrate(prevSnapRev);
              render(false);
              notifyError(res && res.error);
            } else {
              notifySuccess(editReviewId ? 'Review updated.' : 'Review published.');
              syncFromServer();
            }
          });
        }
        if (typeof config.onReviewSubmit === 'function') {
          config.onReviewSubmit(savedReview);
        }
      } else if (formType === 'submit-blog') {
        var editBlogId = form.getAttribute('data-edit-id');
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
          author: getVerifiedAuthorName() || formData.get('author'),
          readTime: estimateReadTime(contentText)
        };
        var prevSnapBlog = clonePersisted(store.getState().persisted);
        var savedBlog = editBlogId && typeof store.updateBlog === 'function'
          ? store.updateBlog(editBlogId, blogPayload)
          : store.addBlog(blogPayload);
        if (!savedBlog) return;
        store.setUi({ activeModal: null, activeTab: 'blogs', editingBlogId: null, errorBanner: '' });
        render(false);
        if (apiBase) {
          var blogPath = editBlogId ? ('/blogs/' + encodeURIComponent(editBlogId)) : '/blogs';
          var blogMethod = editBlogId ? 'PATCH' : 'POST';
          apiRequest(blogPath, blogMethod, blogPayload).then(function (res) {
            if (!res || !res.ok) {
              store.hydrate(prevSnapBlog);
              render(false);
              notifyError(res && res.error);
            } else {
              notifySuccess(editBlogId ? 'Blog article updated.' : 'Blog article published.');
              syncFromServer();
            }
          });
        }
        if (typeof config.onBlogPublish === 'function') {
          config.onBlogPublish(savedBlog);
        }
      } else if (formType === 'add-comment') {
        var blogId = form.getAttribute('data-blog-id');
        var commentAuthor = getVerifiedAuthorName() || formData.get('author');
        var commentText = formData.get('text');
        var prevSnapComment = clonePersisted(store.getState().persisted);
        var createdComment = store.addBlogComment(blogId, commentAuthor, commentText);
        render(false);
        if (apiBase && createdComment) {
          apiRequest('/blogs/' + encodeURIComponent(blogId) + '/comments', 'POST', {
            author: commentAuthor,
            text: commentText
          }).then(function (res) {
            if (!res || !res.ok) {
              store.hydrate(prevSnapComment);
              render(false);
              notifyError(res && res.error);
            } else {
              syncFromServer();
            }
          });
        }
      }
    }

    function handleKeyDown(event) {
      if (!store.getState().ui.activeModal) return;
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
    }

    function handleSessionChange() {
      render(false);
    }

    rootEl.addEventListener('click', handleClick);
    rootEl.addEventListener('input', handleInput);
    rootEl.addEventListener('change', handleChange);
    rootEl.addEventListener('submit', handleSubmit);
    document.addEventListener('keydown', handleKeyDown);
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('funfusion:session-change', handleSessionChange);
    }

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
        if (typeof global.removeEventListener === 'function') {
          global.removeEventListener('funfusion:session-change', handleSessionChange);
        }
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
