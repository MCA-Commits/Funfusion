export function Stars({ rating, maxStars = 5 }) {
  const count = Math.round(Number(rating) || 0);
  return (
    <span className="br-stars" aria-label={`${count} out of ${maxStars} stars`}>
      {Array.from({ length: maxStars }, (_, i) => {
        const starNum = i + 1;
        const filled = starNum <= count ? 'br-star--filled' : 'br-star--empty';
        return (
          <span key={starNum} className={`br-star ${filled}`} aria-hidden="true">
            ★
          </span>
        );
      })}
    </span>
  );
}

export function ReviewOverview({
  stats,
  ratingFilter,
  reviewerTypeFilter,
  onFilterRating,
  onFilterReviewer
}) {
  return (
    <div className="br-review-overview">
      <div className="br-score-card">
        <div className="br-score-big">
          {stats.average}
          <span>/5</span>
        </div>
        <Stars rating={Number(stats.average)} maxStars={5} />
        <div className="br-score-meta">
          {stats.total} total reviews ({stats.criticCount} Critics · {stats.audienceCount} Audience)
        </div>
      </div>

      <div className="br-dist-list">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = stats.distribution[star] || 0;
          const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
          const isActive = String(ratingFilter) === String(star);
          return (
            <button
              key={star}
              type="button"
              className={`br-dist-row${isActive ? ' br-dist-row--active' : ''}`}
              aria-pressed={isActive ? 'true' : 'false'}
              title={`Filter by ${star} star reviews`}
              onClick={() => onFilterRating(isActive ? 'All' : String(star))}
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
          {['All', 'Critic', 'Audience'].map((val) => (
            <button
              key={val}
              type="button"
              className={`br-pill${reviewerTypeFilter === val ? ' br-pill--active' : ''}`}
              onClick={() => onFilterReviewer(val)}
            >
              {val}
            </button>
          ))}
        </div>
        {ratingFilter !== 'All' && (
          <button
            type="button"
            className="br-link-btn"
            onClick={() => onFilterRating('All')}
          >
            Clear {ratingFilter}★ filter
          </button>
        )}
      </div>
    </div>
  );
}
