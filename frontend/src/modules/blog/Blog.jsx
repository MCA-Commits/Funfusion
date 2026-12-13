import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useModalAccessibility } from '../../hooks/useModalAccessibility';
import {
  addBlogComment,
  createBlog,
  deleteBlog,
  deleteBlogComment,
  fetchBlogsReviews,
  readLocalBlogsReviews,
  toggleBlogBookmark,
  updateBlog,
  writeLocalBlogsReviews
} from '../../services/blogReviewService';
import { formatEditorialDate } from '../../utils/editorialUtils';

const EMPTY_BLOG_DRAFT = {
  editId: '',
  title: '',
  category: 'Movies',
  subCategory: 'Deep Dive',
  subject: '',
  releaseYear: new Date().getFullYear(),
  excerpt: '',
  content: '',
  tags: '',
  author: ''
};

export default function Blog() {
  const { user, displayName } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [storeState, setStoreState] = useState(() => readLocalBlogsReviews(user));
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('latest');
  const [errorBanner, setErrorBanner] = useState('');

  const [readingBlogId, setReadingBlogId] = useState(() => searchParams.get('blog') || '');
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const [blogModalOpen, setBlogModalOpen] = useState(false);
  const [blogDraft, setBlogDraft] = useState(EMPTY_BLOG_DRAFT);
  const [blogSubmitting, setBlogSubmitting] = useState(false);

  const readerModalRef = useRef(null);
  const editorModalRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchBlogsReviews(user)
      .then((data) => {
        if (mounted && data) {
          setStoreState(data);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user]);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const blogParam = searchParams.get('blog');
    if (qParam !== null) setSearchQuery(qParam);
    if (blogParam) setReadingBlogId(blogParam);
  }, [searchParams]);

  const activeBlog = useMemo(
    () => (storeState.blogs || []).find((b) => b.id === readingBlogId) || null,
    [storeState.blogs, readingBlogId]
  );

  const bookmarkedSet = useMemo(
    () => new Set(storeState.bookmarkedBlogIds || []),
    [storeState.bookmarkedBlogIds]
  );

  useModalAccessibility(Boolean(activeBlog), () => closeReaderModal(), readerModalRef);
  useModalAccessibility(blogModalOpen, () => setBlogModalOpen(false), editorModalRef);

  function closeReaderModal() {
    setReadingBlogId('');
    setCommentText('');
    if (searchParams.has('blog')) {
      const next = new URLSearchParams(searchParams);
      next.delete('blog');
      setSearchParams(next, { replace: true });
    }
  }

  function openReaderModal(blogId) {
    setReadingBlogId(blogId);
    const next = new URLSearchParams(searchParams);
    next.set('blog', blogId);
    setSearchParams(next, { replace: true });
  }

  function updateStateAndCache(updater) {
    setStoreState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      writeLocalBlogsReviews(next, user);
      return next;
    });
  }

  const visibleBlogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (storeState.blogs || []).filter((blog) => {
      if (savedOnly && !bookmarkedSet.has(blog.id)) return false;
      if (categoryFilter !== 'All' && blog.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [
        blog.title,
        blog.excerpt,
        blog.author,
        blog.category,
        blog.subCategory,
        blog.mediaMeta?.subject || '',
        ...(blog.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'discussed') {
        return (b.comments?.length || 0) - (a.comments?.length || 0);
      }
      return String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''));
    });
  }, [storeState.blogs, savedOnly, bookmarkedSet, categoryFilter, searchQuery, sortBy]);

  function openNewBlogModal() {
    setBlogDraft({
      ...EMPTY_BLOG_DRAFT,
      author: displayName || user?.fullName || 'Member'
    });
    setBlogModalOpen(true);
  }

  function openEditBlogModal(blog) {
    setBlogDraft({
      editId: blog.id,
      title: blog.title || '',
      category: blog.category === 'TV Shows' ? 'TV Shows' : 'Movies',
      subCategory: blog.subCategory || 'Deep Dive',
      subject: blog.mediaMeta?.subject || '',
      releaseYear: blog.mediaMeta?.releaseYear || new Date().getFullYear(),
      excerpt: blog.excerpt || '',
      content: Array.isArray(blog.content) ? blog.content.join('\n\n') : String(blog.content || ''),
      tags: Array.isArray(blog.tags) ? blog.tags.join(', ') : '',
      author: blog.author || displayName || 'Member'
    });
    setBlogModalOpen(true);
  }

  async function handleToggleBookmark(blogId) {
    setErrorBanner('');
    const res = await toggleBlogBookmark(blogId);
    if (!res.ok) {
      setErrorBanner(res.error || 'Could not update bookmark.');
      return;
    }
    const nextIds = Array.isArray(res.bookmarkedBlogIds)
      ? res.bookmarkedBlogIds
      : bookmarkedSet.has(blogId)
        ? (storeState.bookmarkedBlogIds || []).filter((id) => id !== blogId)
        : [...(storeState.bookmarkedBlogIds || []), blogId];

    updateStateAndCache((prev) => ({
      ...prev,
      bookmarkedBlogIds: nextIds
    }));
    showToast({
      message: res.bookmarked ? 'Article saved to bookmarks.' : 'Removed from bookmarks.',
      tone: 'info'
    });
  }

  async function handleBlogSubmit(e) {
    e.preventDefault();
    if (blogSubmitting) return;
    setErrorBanner('');
    setBlogSubmitting(true);

    const payload = {
      title: blogDraft.title.trim(),
      category: blogDraft.category,
      subCategory: blogDraft.subCategory,
      subject: blogDraft.subject.trim(),
      releaseYear: Number(blogDraft.releaseYear) || new Date().getFullYear(),
      excerpt: blogDraft.excerpt.trim(),
      content: blogDraft.content.trim(),
      tags: blogDraft.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    };

    try {
      const isEdit = Boolean(blogDraft.editId);
      const res = isEdit
        ? await updateBlog(blogDraft.editId, payload)
        : await createBlog(payload);

      if (!res.ok || !res.blog) {
        setErrorBanner(res.error || 'Unable to save blog article.');
        return;
      }

      updateStateAndCache((prev) => {
        const blogs = isEdit
          ? prev.blogs.map((b) => (b.id === res.blog.id ? res.blog : b))
          : [res.blog, ...prev.blogs];
        return { ...prev, blogs };
      });
      setBlogModalOpen(false);
      showToast({
        message: isEdit ? 'Editorial blog updated.' : 'Editorial blog published.',
        tone: 'success'
      });
    } finally {
      setBlogSubmitting(false);
    }
  }

  async function handleDeleteBlog(blog) {
    setErrorBanner('');
    const res = await deleteBlog(blog.id);
    if (!res.ok) {
      setErrorBanner(res.error || 'Could not delete blog post.');
      return;
    }
    updateStateAndCache((prev) => ({
      ...prev,
      blogs: prev.blogs.filter((b) => b.id !== blog.id),
      bookmarkedBlogIds: (prev.bookmarkedBlogIds || []).filter((id) => id !== blog.id)
    }));
    if (readingBlogId === blog.id) {
      closeReaderModal();
    }
    showToast({ message: `Deleted "${blog.title}".`, tone: 'info' });
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!activeBlog || !commentText.trim() || commentSubmitting) return;
    setErrorBanner('');
    setCommentSubmitting(true);
    try {
      const res = await addBlogComment(activeBlog.id, {
        text: commentText.trim()
      });
      if (!res.ok || !res.comment) {
        setErrorBanner(res.error || 'Could not post comment.');
        return;
      }
      updateStateAndCache((prev) => ({
        ...prev,
        blogs: prev.blogs.map((b) =>
          b.id === activeBlog.id
            ? { ...b, comments: [...(b.comments || []), res.comment] }
            : b
        )
      }));
      setCommentText('');
      showToast({ message: 'Comment added to discussion.', tone: 'success' });
    } finally {
      setCommentSubmitting(false);
    }
  }

  async function handleDeleteComment(blogId, commentId) {
    setErrorBanner('');
    const res = await deleteBlogComment(blogId, commentId);
    if (!res.ok) {
      setErrorBanner(res.error || 'Could not delete comment.');
      return;
    }
    updateStateAndCache((prev) => ({
      ...prev,
      blogs: prev.blogs.map((b) =>
        b.id === blogId
          ? { ...b, comments: (b.comments || []).filter((c) => c.id !== commentId) }
          : b
      )
    }));
    showToast({ message: 'Comment deleted.', tone: 'info' });
  }

  function handleClearFilters() {
    setSearchQuery('');
    setCategoryFilter('All');
    setSavedOnly(false);
    setSortBy('latest');
  }

  return (
    <main className="ff-host-main br-shell" id="main-content">
      <div className="br-module br-module-root">
        <header className="br-header">
          <div className="br-header-top">
            <div className="br-title-group">
              <span className="br-eyebrow">Movies &amp; TV Editorial Hub</span>
              <h1 className="br-title">Editorial Blogs</h1>
              <p className="br-subtitle">
                In-depth cinema essays, filmmaking deep dives, series analyses, and community discussions.
              </p>
            </div>
            <div className="br-header-actions">
              <Link className="br-btn br-btn--ghost br-btn--review" to="/reviews">
                Go to Reviews
              </Link>
              <button type="button" className="br-btn br-btn--primary br-btn--blog" onClick={openNewBlogModal}>
                Publish Blog
              </button>
            </div>
          </div>

          <div className="br-toolbar">
            <div className="br-tabs" role="tablist" aria-label="Blog view filters">
              <button
                type="button"
                role="tab"
                aria-selected={!savedOnly}
                className={`br-tab${!savedOnly ? ' br-tab--active' : ''}`}
                onClick={() => setSavedOnly(false)}
              >
                <span>All Articles</span>
                <span className="br-tab-count">{(storeState.blogs || []).length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={savedOnly}
                className={`br-tab${savedOnly ? ' br-tab--active' : ''}`}
                onClick={() => setSavedOnly(true)}
              >
                <span>Saved</span>
                <span className="br-tab-count">{(storeState.bookmarkedBlogIds || []).length}</span>
              </button>
            </div>

            <div className="br-controls">
              <div className="br-search-wrap">
                <span className="br-search-icon ff-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="br-search-input"
                  placeholder="Search articles, directors, tags..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search editorial blogs"
                />
              </div>
              <select
                className="br-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort articles"
              >
                <option value="latest">Sort: Latest</option>
                <option value="discussed">Sort: Most Discussed</option>
              </select>
            </div>
          </div>

          <div className="br-filter-row">
            <div className="br-pill-group" role="group" aria-label="Category filter">
              {['All', 'Movies', 'TV Shows'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`br-pill${categoryFilter === cat ? ' br-pill--active' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="br-filter-meta">
              <span className="br-stat-chip">
                Showing <strong>{visibleBlogs.length}</strong>{' '}
                {visibleBlogs.length === 1 ? 'article' : 'articles'}
              </span>
            </div>
          </div>

          {errorBanner ? (
            <div className="br-error-banner" role="alert">
              <span>{errorBanner}</span>
              <button type="button" className="br-link-btn" onClick={() => setErrorBanner('')}>
                Dismiss
              </button>
            </div>
          ) : null}
        </header>

        <section className="br-section" aria-label="Editorial Blogs List">
          {loading ? (
            <div className="br-empty">
              <p>Loading editorial blogs...</p>
            </div>
          ) : !visibleBlogs.length ? (
            <div className="br-empty">
              <p>No blog articles match your current filters.</p>
              <button type="button" className="br-btn br-btn--secondary" onClick={handleClearFilters}>
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="br-blogs-grid">
              {visibleBlogs.map((blog, idx) => {
                const isFeatured = idx === 0 && visibleBlogs.length > 1;
                const isBookmarked = bookmarkedSet.has(blog.id);
                const commentCount = (blog.comments || []).length;
                const accentClass = `br-accent--${blog.accent || 'crimson'}`;
                return (
                  <article
                    key={blog.id}
                    className={`br-blog-card ${isFeatured ? 'br-blog-card--featured ' : ''}${accentClass}`}
                  >
                    <div className="br-blog-visual">
                      <div className="br-blog-badges">
                        <span className="br-badge br-badge--category">{blog.category}</span>
                        <span className="br-badge br-badge--sub">{blog.subCategory}</span>
                      </div>
                      <button
                        type="button"
                        className={`br-bookmark-btn${isBookmarked ? ' br-bookmark-btn--saved' : ''}`}
                        aria-pressed={isBookmarked}
                        aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
                        onClick={() => handleToggleBookmark(blog.id)}
                      >
                        {isBookmarked ? 'Saved' : 'Save'}
                      </button>
                      <div className="br-visual-subject">
                        <span className="br-visual-year">{blog.mediaMeta?.releaseYear || ''}</span>
                        <span className="br-visual-label">{blog.mediaMeta?.subject || blog.category}</span>
                      </div>
                    </div>

                    <div className="br-blog-body">
                      <div className="br-blog-meta-top">
                        <span>
                          {formatEditorialDate(blog.publishedAt)}
                          {blog.updatedAt ? ' (edited)' : ''}
                        </span>
                        <span>•</span>
                        <span>{blog.readTime}</span>
                      </div>
                      <h2 className="br-blog-title">
                        <button type="button" className="br-title-link" onClick={() => openReaderModal(blog.id)}>
                          {blog.title}
                        </button>
                      </h2>
                      <p className="br-blog-excerpt">{blog.excerpt}</p>
                      <div className="br-tag-list">
                        {(blog.tags || []).slice(0, 3).map((tag) => (
                          <span key={tag} className="br-tag">
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <div className="br-blog-footer">
                        <div className="br-author">
                          <span className="br-avatar" aria-hidden="true">
                            {(blog.author || 'A').charAt(0).toUpperCase()}
                          </span>
                          <div>
                            <div className="br-author-name">{blog.author}</div>
                            <div className="br-author-role">{blog.authorRole || 'Contributor'}</div>
                          </div>
                        </div>
                        <div className="br-card-actions">
                          {blog.isUserCreated ? (
                            <>
                              <button
                                type="button"
                                className="br-icon-edit"
                                onClick={() => openEditBlogModal(blog)}
                                title="Edit blog post"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="br-icon-danger"
                                onClick={() => handleDeleteBlog(blog)}
                                title="Delete blog post"
                              >
                                Delete
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            className="br-btn br-btn--sm br-btn--secondary br-btn--comments"
                            onClick={() => openReaderModal(blog.id)}
                          >
                            Read ({commentCount})
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {activeBlog ? (
          <div
            className="br-modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeReaderModal();
            }}
          >
            <div
              ref={readerModalRef}
              className="br-modal br-modal--article"
              role="dialog"
              aria-modal="true"
              aria-labelledby="br-article-modal-title"
              tabIndex={-1}
            >
              <div className="br-modal-header">
                <div className="br-modal-badges">
                  <span className="br-badge br-badge--category">{activeBlog.category}</span>
                  <span className="br-badge br-badge--sub">{activeBlog.subCategory}</span>
                  <span className="br-muted">{activeBlog.readTime}</span>
                </div>
                <div className="br-modal-header-actions">
                  <button
                    type="button"
                    className={`br-bookmark-btn${bookmarkedSet.has(activeBlog.id) ? ' br-bookmark-btn--saved' : ''}`}
                    aria-pressed={bookmarkedSet.has(activeBlog.id)}
                    onClick={() => handleToggleBookmark(activeBlog.id)}
                  >
                    {bookmarkedSet.has(activeBlog.id) ? 'Saved' : 'Save'}
                  </button>
                  <button
                    type="button"
                    className="br-modal-close ff-icon"
                    aria-label="Close modal"
                    onClick={closeReaderModal}
                  />
                </div>
              </div>

              <div className="br-modal-scroll">
                <h2 id="br-article-modal-title" className="br-article-title">
                  {activeBlog.title}
                </h2>
                <div className="br-article-byline">
                  <span>
                    By <strong>{activeBlog.author}</strong> ({activeBlog.authorRole || 'Contributor'})
                  </span>
                  <span>•</span>
                  <span>
                    {formatEditorialDate(activeBlog.publishedAt)}
                    {activeBlog.updatedAt ? ` · Updated ${formatEditorialDate(activeBlog.updatedAt)}` : ''}
                  </span>
                </div>

                {activeBlog.mediaMeta ? (
                  <div className="br-media-fact-strip">
                    <span>
                      <strong>Spotlight:</strong> {activeBlog.mediaMeta.subject}
                    </span>
                    <span>
                      <strong>Year:</strong> {activeBlog.mediaMeta.releaseYear}
                    </span>
                    <span>
                      <strong>Genre:</strong> {activeBlog.mediaMeta.genre}
                    </span>
                  </div>
                ) : null}

                <div className="br-article-content">
                  {(activeBlog.content || []).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>

                <div className="br-tag-list">
                  {(activeBlog.tags || []).map((tag) => (
                    <span key={tag} className="br-tag">
                      #{tag}
                    </span>
                  ))}
                </div>

                <hr className="br-divider" />

                <section className="br-comments-section" aria-label="Article Comments">
                  <h3>Reader Discussion ({(activeBlog.comments || []).length})</h3>
                  <div className="br-comments-list">
                    {(activeBlog.comments || []).length ? (
                      activeBlog.comments.map((c) => (
                        <div key={c.id} className="br-comment-item">
                          <div className="br-comment-head">
                            <strong>{c.author}</strong>
                            <div className="br-comment-actions">
                              <span>{formatEditorialDate(c.createdAt)}</span>
                              {c.isUserCreated ? (
                                <button
                                  type="button"
                                  className="br-icon-danger"
                                  onClick={() => handleDeleteComment(activeBlog.id, c.id)}
                                >
                                  Delete
                                </button>
                              ) : null}
                            </div>
                          </div>
                          <p>{c.text}</p>
                        </div>
                      ))
                    ) : (
                      <p className="br-muted">No comments yet. Start the discussion below.</p>
                    )}
                  </div>

                  <form className="br-form br-comment-form" onSubmit={handleAddComment}>
                    <div className="br-form-row">
                      <input
                        type="text"
                        className="br-input"
                        value={displayName || user?.fullName || ''}
                        readOnly
                        aria-label="Your name"
                      />
                    </div>
                    <div className="br-form-row">
                      <textarea
                        className="br-textarea"
                        rows={3}
                        placeholder="Share your thoughts on this article..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        required
                        maxLength={500}
                      />
                    </div>
                    <button type="submit" className="br-btn br-btn--primary br-btn--sm" disabled={commentSubmitting}>
                      {commentSubmitting ? 'Posting...' : 'Post Comment'}
                    </button>
                  </form>
                </section>
              </div>
            </div>
          </div>
        ) : null}

        {blogModalOpen ? (
          <div
            className="br-modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setBlogModalOpen(false);
            }}
          >
            <div
              ref={editorModalRef}
              className="br-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="br-write-blog-title"
              tabIndex={-1}
            >
              <div className="br-modal-header">
                <h2 id="br-write-blog-title" className="br-modal-title">
                  {blogDraft.editId ? 'Edit Editorial Blog' : 'Publish Editorial Blog'}
                </h2>
                <button
                  type="button"
                  className="br-modal-close ff-icon"
                  aria-label="Close modal"
                  onClick={() => setBlogModalOpen(false)}
                />
              </div>

              <form className="br-form br-modal-scroll" onSubmit={handleBlogSubmit}>
                <label className="br-field">
                  <span>Article Title *</span>
                  <input
                    type="text"
                    className="br-input"
                    placeholder="e.g., Why Practical Effects Still Captivate Audiences"
                    value={blogDraft.title}
                    onChange={(e) => setBlogDraft((d) => ({ ...d, title: e.target.value }))}
                    required
                    minLength={3}
                    maxLength={140}
                  />
                </label>

                <div className="br-form-grid">
                  <label className="br-field">
                    <span>Category *</span>
                    <select
                      className="br-select"
                      value={blogDraft.category}
                      onChange={(e) => setBlogDraft((d) => ({ ...d, category: e.target.value }))}
                    >
                      <option value="Movies">Movies</option>
                      <option value="TV Shows">TV Shows</option>
                    </select>
                  </label>
                  <label className="br-field">
                    <span>Format / Sub-category</span>
                    <select
                      className="br-select"
                      value={blogDraft.subCategory}
                      onChange={(e) => setBlogDraft((d) => ({ ...d, subCategory: e.target.value }))}
                    >
                      <option value="Deep Dive">Deep Dive</option>
                      <option value="Analysis">Analysis</option>
                      <option value="Feature">Feature</option>
                      <option value="News & Features">News &amp; Features</option>
                    </select>
                  </label>
                  <label className="br-field">
                    <span>Featured Movie / Show</span>
                    <input
                      type="text"
                      className="br-input"
                      placeholder="e.g., Dune: Part Two"
                      value={blogDraft.subject}
                      onChange={(e) => setBlogDraft((d) => ({ ...d, subject: e.target.value }))}
                      maxLength={80}
                    />
                  </label>
                  <label className="br-field">
                    <span>Release Year</span>
                    <input
                      type="number"
                      className="br-input"
                      min={1900}
                      max={2035}
                      value={blogDraft.releaseYear}
                      onChange={(e) => setBlogDraft((d) => ({ ...d, releaseYear: e.target.value }))}
                    />
                  </label>
                </div>

                <label className="br-field">
                  <span>Short Excerpt *</span>
                  <input
                    type="text"
                    className="br-input"
                    placeholder="One or two sentences summarizing the article"
                    value={blogDraft.excerpt}
                    onChange={(e) => setBlogDraft((d) => ({ ...d, excerpt: e.target.value }))}
                    required
                    maxLength={220}
                  />
                </label>

                <label className="br-field">
                  <span>Article Body (separate paragraphs with a blank line) *</span>
                  <textarea
                    className="br-textarea"
                    rows={6}
                    placeholder="Write your essay or editorial feature..."
                    value={blogDraft.content}
                    onChange={(e) => setBlogDraft((d) => ({ ...d, content: e.target.value }))}
                    required
                    maxLength={5000}
                  />
                </label>

                <div className="br-form-grid">
                  <label className="br-field">
                    <span>Tags (comma separated)</span>
                    <input
                      type="text"
                      className="br-input"
                      placeholder="Sci-Fi, Directing, Sound"
                      value={blogDraft.tags}
                      onChange={(e) => setBlogDraft((d) => ({ ...d, tags: e.target.value }))}
                    />
                  </label>
                  <label className="br-field">
                    <span>Author Name</span>
                    <input type="text" className="br-input" value={blogDraft.author} readOnly />
                  </label>
                </div>

                <div className="br-form-actions">
                  <button type="button" className="br-btn br-btn--ghost" onClick={() => setBlogModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="br-btn br-btn--primary" disabled={blogSubmitting}>
                    {blogSubmitting ? 'Saving...' : blogDraft.editId ? 'Save Changes' : 'Publish Article'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
