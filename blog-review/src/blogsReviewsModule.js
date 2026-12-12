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
      initialData: config.initialData || NS.seedData
    });

    var r = NS.renderers;

    function render(preserveSearchFocus) {
      var activeEl = document.activeElement;
      var wasSearchFocused =
        preserveSearchFocus && activeEl && activeEl.getAttribute('data-role') === 'search-input';
      var selectionStart = wasSearchFocused ? activeEl.selectionStart : null;
      var selectionEnd = wasSearchFocused ? activeEl.selectionEnd : null;

      var state = store.getState();
      var ui = state.ui;
      var blogs = store.getFilteredBlogs();
      var reviews = store.getFilteredReviews();
      var stats = store.getReviewStats();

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
        modalHtml = r.renderWriteReviewModal();
      } else if (ui.activeModal === 'write-blog') {
        modalHtml = r.renderWriteBlogModal();
      }

      rootEl.innerHTML =
        '<div class="br-module">' +
          r.renderHeader(state, stats, config) +
          '<main class="br-main">' + bodyHtml + '</main>' +
          modalHtml +
        '</div>';

      if (wasSearchFocused) {
        var nextSearch = rootEl.querySelector('[data-role="search-input"]');
        if (nextSearch) {
          nextSearch.focus();
          if (selectionStart !== null && typeof nextSearch.setSelectionRange === 'function') {
            nextSearch.setSelectionRange(selectionStart, selectionEnd);
          }
        }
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
          render(false);
          break;
        case 'toggle-helpful':
          store.toggleHelpful(id);
          render(false);
          break;
        case 'reveal-spoiler':
          store.revealSpoiler(id);
          render(false);
          break;
        case 'read-blog':
          store.setUi({ activeBlogId: id, activeModal: 'read-blog' });
          render(false);
          break;
        case 'open-write-review':
          store.setUi({ activeModal: 'write-review' });
          render(false);
          break;
        case 'open-write-blog':
          store.setUi({ activeModal: 'write-blog' });
          render(false);
          break;
        case 'close-modal':
          store.setUi({ activeModal: null, activeBlogId: null });
          render(false);
          break;
        case 'close-modal-backdrop':
          if (event.target === actionEl) {
            store.setUi({ activeModal: null, activeBlogId: null });
            render(false);
          }
          break;
        case 'delete-review':
          store.deleteReview(id);
          render(false);
          break;
        case 'delete-blog':
          store.deleteBlog(id);
          render(false);
          break;
        case 'reset-demo':
          store.resetAll();
          render(false);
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
        var createdReview = store.addReview({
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
        });
        store.setUi({ activeModal: null, activeTab: 'reviews' });
        render(false);
        if (typeof config.onReviewSubmit === 'function') {
          config.onReviewSubmit(createdReview);
        }
      } else if (formType === 'submit-blog') {
        var contentText = formData.get('content');
        var createdBlog = store.addBlog({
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
        });
        store.setUi({ activeModal: null, activeTab: 'blogs' });
        render(false);
        if (typeof config.onBlogPublish === 'function') {
          config.onBlogPublish(createdBlog);
        }
      } else if (formType === 'add-comment') {
        var blogId = form.getAttribute('data-blog-id');
        store.addBlogComment(blogId, formData.get('author'), formData.get('text'));
        render(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape' && store.getState().ui.activeModal) {
        store.setUi({ activeModal: null, activeBlogId: null });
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
