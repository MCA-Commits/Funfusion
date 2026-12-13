import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useModalAccessibility } from '../../hooks/useModalAccessibility';
import {
  createReview,
  deleteReview,
  fetchBlogsReviews,
  readLocalBlogsReviews,
  resetBlogsReviewsDemo,
  toggleReviewHelpful,
  updateReview,
  writeLocalBlogsReviews
} from '../../services/blogReviewService';
import { computeReviewStats, formatEditorialDate } from '../../utils/editorialUtils';

const EMPTY_REVIEW_DRAFT = {
  editId: '',
  mediaTitle: '',
  mediaType: 'Movies',
  releaseYear: new Date().getFullYear(),
  rating: 5,
  headline: '',
  body: '',
  pros: '',
  cons: '',
  reviewerName: '',
  reviewerType: 'Audience',
  containsSpoiler: false
};

function StarRow({ rating, max = 5 }) {
  const count = Math.round(Number(rating) || 0);
  return (
    <span className="br-stars" aria-label={`${count} out of ${max} stars`}>
      {Array.from({ length: max }, (_, idx) => {
        const filled = idx + 1 <= count;
        return (
          <span
            key={idx}
            className={`br-star ${filled ? 'br-star--filled' : 'br-star--empty'}`}
            aria-hidden="true"
          >
            ★
          </span>
        );
      })}
    </span>
  );
}

export default function Reviews() {
  const { user, displayName } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [storeState, setStoreState] = useState(() => readLocalBlogsReviews(user));
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [reviewerTypeFilter, setReviewerTypeFilter] = useState('All');
  const [ratingFilter, setRatingFilter] = useState('All');
  const [sortBy, setSortBy] = useState('latest');
  const [revealedSpoilers, setRevealedSpoilers] = useState(() => ({}));
  const [errorBanner, setErrorBanner] = useState('');

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewDraft, setReviewDraft] = useState(EMPTY_REVIEW_DRAFT);
  const [submitting, setSubmitting] = useState(false);
  const modalRef = useRef(null);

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
    if (qParam !== null) {
      setSearchQuery(qParam);
    }
    if (searchParams.get('writeReview') === '1') {
      const title = searchParams.get('title') || '';
      const rawType = searchParams.get('type') || '';
      const rawYear = Number(searchParams.get('year'));
      const mediaType =
        rawType === 'TV Shows' || rawType.toLowerCase() === 'series' ? 'TV Shows' : 'Movies';
      setReviewDraft({
        ...EMPTY_REVIEW_DRAFT,
        mediaTitle: title,
        mediaType,
        releaseYear: rawYear >= 1900 && rawYear <= 2035 ? Math.round(rawYear) : new Date().getFullYear(),
        reviewerName: displayName || user?.fullName || 'Member'
      });
      setReviewModalOpen(true);

      const next = new URLSearchParams(searchParams);
      next.delete('writeReview');
      next.delete('title');
      next.delete('type');
      next.delete('year');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, displayName, user]);

  useModalAccessibility(reviewModalOpen, () => setReviewModalOpen(false), modalRef);

  function updateStateAndCache(updater) {
    setStoreState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      writeLocalBlogsReviews(next, user);
      return next;
    });
  }

  const allStats = useMemo(() => computeReviewStats(storeState.reviews), [storeState.reviews]);

  const helpfulSet = useMemo(
    () => new Set(storeState.helpfulReviewIds || []),
    [storeState.helpfulReviewIds]
  );

  const visibleReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (storeState.reviews || []).filter((rev) => {
      if (categoryFilter !== 'All' && rev.mediaType !== categoryFilter) return false;
      if (reviewerTypeFilter !== 'All' && rev.reviewerType !== reviewerTypeFilter) return false;
      if (ratingFilter !== 'All' && String(Math.round(Number(rev.rating) || 0)) !== String(ratingFilter)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        rev.mediaTitle,
        rev.headline,
        rev.body,
        rev.reviewerName,
        rev.mediaType,
        ...(rev.pros || []),
        ...(rev.cons || [])
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'highest') {
        const diff = Number(b.rating || 0) - Number(a.rating || 0);
        if (diff !== 0) return diff;
      }
      if (sortBy === 'helpful') {
        const diff = Number(b.helpfulCount || 0) - Number(a.helpfulCount || 0);
        if (diff !== 0) return diff;
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }, [storeState.reviews, categoryFilter, reviewerTypeFilter, ratingFilter, searchQuery, sortBy]);

  function openNewReviewModal() {
    setReviewDraft({
      ...EMPTY_REVIEW_DRAFT,
      reviewerName: displayName || user?.fullName || 'Member'
    });
    setReviewModalOpen(true);
  }

  function openEditReviewModal(review) {
    setReviewDraft({
      editId: review.id,
      mediaTitle: review.mediaTitle || '',
      mediaType: review.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies',
      releaseYear: Number(review.releaseYear) || new Date().getFullYear(),
      rating: Math.min(5, Math.max(1, Math.round(Number(review.rating) || 5))),
      headline: review.headline || '',
      body: review.body || '',
      pros: Array.isArray(review.pros) ? review.pros.join(', ') : '',
      cons: Array.isArray(review.cons) ? review.cons.join(', ') : '',
      reviewerName: review.reviewerName || displayName || 'Member',
      reviewerType: review.reviewerType === 'Critic' ? 'Critic' : 'Audience',
      containsSpoiler: Boolean(review.containsSpoiler)
    });
    setReviewModalOpen(true);
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setErrorBanner('');
    setSubmitting(true);

    const payload = {
      mediaTitle: reviewDraft.mediaTitle.trim(),
      mediaType: reviewDraft.mediaType,
      releaseYear: Number(reviewDraft.releaseYear) || new Date().getFullYear(),
      rating: Number(reviewDraft.rating) || 5,
      headline: reviewDraft.headline.trim(),
      body: reviewDraft.body.trim(),
      pros: reviewDraft.pros
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      cons: reviewDraft.cons
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      reviewerType: reviewDraft.reviewerType,
      containsSpoiler: Boolean(reviewDraft.containsSpoiler)
    };

    try {
      const isEdit = Boolean(reviewDraft.editId);
      const res = isEdit
        ? await updateReview(reviewDraft.editId, payload)
        : await createReview(payload);

      if (!res.ok || !res.review) {
        setErrorBanner(res.error || 'Unable to save review.');
        return;
      }

      updateStateAndCache((prev) => {
        const reviews = isEdit
          ? prev.reviews.map((r) => (r.id === res.review.id ? res.review : r))
          : [res.review, ...prev.reviews];
        return { ...prev, reviews };
      });
      setReviewModalOpen(false);
      showToast({
        message: isEdit ? 'Review updated.' : 'Review published.',
        tone: 'success'
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteReview(review) {
    setErrorBanner('');
    const res = await deleteReview(review.id);
    if (!res.ok) {
      setErrorBanner(res.error || 'Could not delete review.');
      return;
    }
    updateStateAndCache((prev) => ({
      ...prev,
      reviews: prev.reviews.filter((r) => r.id !== review.id),
      helpfulReviewIds: (prev.helpfulReviewIds || []).filter((id) => id !== review.id)
    }));
    showToast({ message: `Deleted review for "${review.mediaTitle}".`, tone: 'info' });
  }

  async function handleToggleHelpful(reviewId) {
    setErrorBanner('');
    const res = await toggleReviewHelpful(reviewId);
    if (!res.ok) {
      setErrorBanner(res.error || 'Could not update helpful vote.');
      return;
    }
    updateStateAndCache((prev) => {
      const nextHelpfulIds = Array.isArray(res.helpfulReviewIds)
        ? res.helpfulReviewIds
        : helpfulSet.has(reviewId)
          ? (prev.helpfulReviewIds || []).filter((id) => id !== reviewId)
          : [...(prev.helpfulReviewIds || []), reviewId];

      const reviews = prev.reviews.map((r) => {
        if (r.id !== reviewId) return r;
        if (res.review) return res.review;
        const delta = res.helpful ? 1 : -1;
        return { ...r, helpfulCount: Math.max(0, Number(r.helpfulCount || 0) + delta) };
      });
      return { ...prev, reviews, helpfulReviewIds: nextHelpfulIds };
    });
  }

  async function handleResetDemo() {
    setErrorBanner('');
    const res = await resetBlogsReviewsDemo();
    if (!res.ok || !res.data) {
      setErrorBanner(res.error || 'Could not reset demo data.');
      return;
    }
    setStoreState(res.data);
    writeLocalBlogsReviews(res.data, user);
    handleClearFilters();
    showToast({ message: 'Restored original FunFusion demo blogs & reviews.', tone: 'info' });
  }

  function handleClearFilters() {
    setSearchQuery('');
    setCategoryFilter('All');
    setReviewerTypeFilter('All');
    setRatingFilter('All');
    setSortBy('latest');
  }

  return (
    <main className="ff-host-main br-shell" id="main-content">
      <div className="br-module br-module-root">
        <header className="br-header">
          <div className="br-header-top">
            <div className="br-title-group">
              <span className="br-eyebrow">Critic &amp; Audience Verdicts</span>
              <h1 className="br-title">Reviews</h1>
              <p className="br-subtitle">
                Star ratings, pros &amp; cons breakdowns, spoiler-safe critiques, and helpful community votes.
              </p>
            </div>
            <div className="br-header-actions">
              <Link className="br-btn br-btn--ghost br-btn--blog" to="/blog">
                Editorial Blogs
              </Link>
              <button type="button" className="br-btn br-btn--primary br-btn--review" onClick={openNewReviewModal}>
                Write Review
              </button>
            </div>
          </div>

          <div className="br-toolbar">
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

            <div className="br-controls">
              <div className="br-search-wrap">
                <span className="br-search-icon ff-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="br-search-input"
                  placeholder="Search films, shows, critics..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search reviews"
                />
              </div>
              <select
                className="br-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort reviews"
              >
                <option value="latest">Sort: Latest</option>
                <option value="highest">Sort: Highest Rated</option>
                <option value="helpful">Sort: Most Helpful</option>
              </select>
            </div>
          </div>

          <div className="br-filter-row">
            <div className="br-filter-meta">
              <span className="br-stat-chip">
                Avg Score: <strong>{allStats.average}/5</strong>
              </span>
              <span className="br-stat-chip">
                Showing <strong>{visibleReviews.length}</strong> of {allStats.total} reviews
              </span>
            </div>
            <button
              type="button"
              className="br-link-btn"
              onClick={handleResetDemo}
              title="Restore original sample blogs and reviews"
            >
              Reset Demo Data
            </button>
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

        <section className="br-section" aria-label="Movies and TV Reviews">
          <div className="br-review-overview">
            <div className="br-score-card">
              <div className="br-score-big">
                {allStats.average}
                <span>/5</span>
              </div>
              <StarRow rating={Number(allStats.average)} />
              <div className="br-score-meta">
                {allStats.total} total reviews ({allStats.criticCount} Critics · {allStats.audienceCount} Audience)
              </div>
            </div>

            <div className="br-dist-list">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = allStats.distribution[star] || 0;
                const pct = allStats.total ? Math.round((count / allStats.total) * 100) : 0;
                const isActive = String(ratingFilter) === String(star);
                return (
                  <button
                    key={star}
                    type="button"
                    className={`br-dist-row${isActive ? ' br-dist-row--active' : ''}`}
                    aria-pressed={isActive}
                    title={`Filter by ${star} star reviews`}
                    onClick={() => setRatingFilter(isActive ? 'All' : String(star))}
                  >
                    <span className="br-dist-label">{star}★</span>
                    <span className="br-dist-track">
                      <span className="br-dist-fill" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="br-dist-count">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="br-reviewer-filters">
              <span className="br-filter-label">Reviewer Type</span>
              <div className="br-pill-group">
                {['All', 'Critic', 'Audience'].map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={`br-pill${reviewerTypeFilter === role ? ' br-pill--active' : ''}`}
                    onClick={() => setReviewerTypeFilter(role)}
                  >
                    {role}
                  </button>
                ))}
              </div>
              {ratingFilter !== 'All' ? (
                <button type="button" className="br-link-btn" onClick={() => setRatingFilter('All')}>
                  Clear {ratingFilter}★ filter
                </button>
              ) : null}
            </div>
          </div>

          {loading ? (
            <div className="br-empty">
              <p>Loading reviews...</p>
            </div>
          ) : !visibleReviews.length ? (
            <div className="br-empty">
              <p>No reviews match your current filters.</p>
              <button type="button" className="br-btn br-btn--secondary" onClick={handleClearFilters}>
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="br-reviews-grid">
              {visibleReviews.map((review) => {
                const isHelpful = helpfulSet.has(review.id);
                const hideSpoiler = Boolean(review.containsSpoiler && !revealedSpoilers[review.id]);
                return (
                  <article key={review.id} className="br-review-card">
                    <div className="br-review-head">
                      <div>
                        <div className="br-review-media-meta">
                          <span className="br-badge br-badge--category">{review.mediaType}</span>
                          <span className="br-review-year">{review.releaseYear}</span>
                          {review.containsSpoiler ? (
                            <span className="br-badge br-badge--spoiler">Spoiler Alert</span>
                          ) : null}
                        </div>
                        <h2 className="br-review-media-title">{review.mediaTitle}</h2>
                      </div>
                      <div className="br-review-rating-box">
                        <span className="br-rating-num">{Number(review.rating).toFixed(1)}</span>
                        <StarRow rating={review.rating} />
                      </div>
                    </div>

                    <h3 className="br-review-headline">“{review.headline}”</h3>

                    {hideSpoiler ? (
                      <div className="br-spoiler-box">
                        <p className="br-spoiler-blur" aria-hidden="true">
                          {review.body}
                        </p>
                        <button
                          type="button"
                          className="br-btn br-btn--sm br-btn--secondary br-spoiler-btn"
                          onClick={() =>
                            setRevealedSpoilers((prev) => ({ ...prev, [review.id]: true }))
                          }
                        >
                          Reveal Spoiler Review
                        </button>
                      </div>
                    ) : (
                      <p className="br-review-body">{review.body}</p>
                    )}

                    {(review.pros?.length || review.cons?.length) ? (
                      <div className="br-pros-cons">
                        {(review.pros || []).map((pro, idx) => (
                          <span key={`pro-${idx}`} className="br-pro-chip">
                            + {pro}
                          </span>
                        ))}
                        {(review.cons || []).map((con, idx) => (
                          <span key={`con-${idx}`} className="br-con-chip">
                            − {con}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="br-review-footer">
                      <div className="br-reviewer-info">
                        <span className="br-reviewer-name">{review.reviewerName}</span>
                        <span
                          className={`br-role-pill br-role-pill--${
                            review.reviewerType === 'Critic' ? 'critic' : 'audience'
                          }`}
                        >
                          {review.reviewerType}
                        </span>
                        <span className="br-review-date">
                          {formatEditorialDate(review.createdAt)}
                          {review.updatedAt ? ' (edited)' : ''}
                        </span>
                      </div>

                      <div className="br-card-actions">
                        {review.isUserCreated ? (
                          <>
                            <button
                              type="button"
                              className="br-icon-edit"
                              onClick={() => openEditReviewModal(review)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="br-icon-danger"
                              onClick={() => handleDeleteReview(review)}
                            >
                              Delete
                            </button>
                          </>
                        ) : null}
                        <button
                          type="button"
                          className={`br-helpful-btn${isHelpful ? ' br-helpful-btn--active' : ''}`}
                          aria-pressed={isHelpful}
                          onClick={() => handleToggleHelpful(review.id)}
                        >
                          Helpful ({review.helpfulCount || 0})
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {reviewModalOpen ? (
          <div
            className="br-modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setReviewModalOpen(false);
            }}
          >
            <div
              ref={modalRef}
              className="br-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="br-write-review-title"
              tabIndex={-1}
            >
              <div className="br-modal-header">
                <h2 id="br-write-review-title" className="br-modal-title">
                  {reviewDraft.editId ? 'Edit Review' : 'Write a Movie or TV Review'}
                </h2>
                <button
                  type="button"
                  className="br-modal-close ff-icon"
                  aria-label="Close modal"
                  onClick={() => setReviewModalOpen(false)}
                />
              </div>

              <form className="br-form br-modal-scroll" onSubmit={handleReviewSubmit}>
                <div className="br-form-grid">
                  <label className="br-field">
                    <span>Movie or TV Show Title *</span>
                    <input
                      type="text"
                      className="br-input"
                      placeholder="e.g., Interstellar, The Last of Us"
                      value={reviewDraft.mediaTitle}
                      onChange={(e) => setReviewDraft((d) => ({ ...d, mediaTitle: e.target.value }))}
                      required
                      maxLength={100}
                    />
                  </label>
                  <label className="br-field">
                    <span>Category *</span>
                    <select
                      className="br-select"
                      value={reviewDraft.mediaType}
                      onChange={(e) => setReviewDraft((d) => ({ ...d, mediaType: e.target.value }))}
                    >
                      <option value="Movies">Movies</option>
                      <option value="TV Shows">TV Shows</option>
                    </select>
                  </label>
                  <label className="br-field">
                    <span>Release Year</span>
                    <input
                      type="number"
                      className="br-input"
                      min={1900}
                      max={2035}
                      value={reviewDraft.releaseYear}
                      onChange={(e) => setReviewDraft((d) => ({ ...d, releaseYear: e.target.value }))}
                    />
                  </label>
                  <label className="br-field">
                    <span>Rating (1–5 Stars) *</span>
                    <select
                      className="br-select"
                      value={reviewDraft.rating}
                      onChange={(e) => setReviewDraft((d) => ({ ...d, rating: Number(e.target.value) }))}
                    >
                      <option value={5}>5 ★ — Masterpiece</option>
                      <option value={4}>4 ★ — Great Watch</option>
                      <option value={3}>3 ★ — Solid / Mixed</option>
                      <option value={2}>2 ★ — Underwhelming</option>
                      <option value={1}>1 ★ — Skip It</option>
                    </select>
                  </label>
                </div>

                <label className="br-field">
                  <span>Review Headline *</span>
                  <input
                    type="text"
                    className="br-input"
                    placeholder="Sum up your verdict in one sharp line"
                    value={reviewDraft.headline}
                    onChange={(e) => setReviewDraft((d) => ({ ...d, headline: e.target.value }))}
                    required
                    maxLength={140}
                  />
                </label>

                <label className="br-field">
                  <span>Full Review *</span>
                  <textarea
                    className="br-textarea"
                    rows={4}
                    placeholder="What worked, what stood out, and who would enjoy it?"
                    value={reviewDraft.body}
                    onChange={(e) => setReviewDraft((d) => ({ ...d, body: e.target.value }))}
                    required
                    maxLength={1200}
                  />
                </label>

                <div className="br-form-grid">
                  <label className="br-field">
                    <span>Pros (comma separated)</span>
                    <input
                      type="text"
                      className="br-input"
                      placeholder="Great pacing, Strong soundtrack"
                      value={reviewDraft.pros}
                      onChange={(e) => setReviewDraft((d) => ({ ...d, pros: e.target.value }))}
                    />
                  </label>
                  <label className="br-field">
                    <span>Cons (comma separated)</span>
                    <input
                      type="text"
                      className="br-input"
                      placeholder="Slow middle act"
                      value={reviewDraft.cons}
                      onChange={(e) => setReviewDraft((d) => ({ ...d, cons: e.target.value }))}
                    />
                  </label>
                  <label className="br-field">
                    <span>Your Name</span>
                    <input type="text" className="br-input" value={reviewDraft.reviewerName} readOnly />
                  </label>
                  <label className="br-field">
                    <span>Reviewer Role</span>
                    <select
                      className="br-select"
                      value={reviewDraft.reviewerType}
                      onChange={(e) => setReviewDraft((d) => ({ ...d, reviewerType: e.target.value }))}
                    >
                      <option value="Audience">Audience</option>
                      <option value="Critic">Critic</option>
                    </select>
                  </label>
                </div>

                <label className="br-checkbox-row">
                  <input
                    type="checkbox"
                    checked={Boolean(reviewDraft.containsSpoiler)}
                    onChange={(e) =>
                      setReviewDraft((d) => ({ ...d, containsSpoiler: e.target.checked }))
                    }
                  />
                  <span>Contains plot spoilers (blur review body until clicked)</span>
                </label>

                <div className="br-form-actions">
                  <button
                    type="button"
                    className="br-btn br-btn--ghost"
                    onClick={() => setReviewModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="br-btn br-btn--primary" disabled={submitting}>
                    {submitting ? 'Saving...' : reviewDraft.editId ? 'Save Changes' : 'Publish Review'}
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
