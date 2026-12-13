import { formatDate } from '../../utils/formatters.js';
import { Stars } from './ReviewOverview.jsx';

export function ReviewCard({
  review,
  isHelpful,
  isSpoilerRevealed,
  onRevealSpoiler,
  onToggleHelpful,
  onEditReview,
  onDeleteReview
}) {
  const hideSpoiler = review.containsSpoiler && !isSpoilerRevealed;

  return (
    <article className="br-review-card">
      <div className="br-review-head">
        <div>
          <div className="br-review-media-meta">
            <span className="br-badge br-badge--category">{review.mediaType}</span>
            <span className="br-review-year">{review.releaseYear}</span>
            {review.containsSpoiler && <span className="br-badge br-badge--spoiler">Spoiler Alert</span>}
          </div>
          <h3 className="br-review-media-title">{review.mediaTitle}</h3>
        </div>
        <div className="br-review-rating-box">
          <span className="br-rating-num">{Number(review.rating).toFixed(1)}</span>
          <Stars rating={review.rating} maxStars={5} />
        </div>
      </div>

      <h4 className="br-review-headline">“{review.headline}”</h4>

      {hideSpoiler ? (
        <div className="br-spoiler-box">
          <p className="br-spoiler-blur" aria-hidden="true">
            {review.body}
          </p>
          <button
            type="button"
            className="br-btn br-btn--sm br-btn--secondary br-spoiler-btn"
            onClick={() => onRevealSpoiler(review.id)}
          >
            Reveal Spoiler Review
          </button>
        </div>
      ) : (
        <p className="br-review-body">{review.body}</p>
      )}

      {((review.pros && review.pros.length > 0) || (review.cons && review.cons.length > 0)) && (
        <div className="br-pros-cons">
          {(review.pros || []).map((p) => (
            <span key={`pro-${p}`} className="br-pro-chip">
              + {p}
            </span>
          ))}
          {(review.cons || []).map((c) => (
            <span key={`con-${c}`} className="br-con-chip">
              − {c}
            </span>
          ))}
        </div>
      )}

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
            {formatDate(review.createdAt)}
            {review.updatedAt ? ' (edited)' : ''}
          </span>
        </div>

        <div className="br-card-actions">
          {review.isUserCreated && (
            <>
              <button
                type="button"
                className="br-icon-edit"
                onClick={() => onEditReview(review.id)}
              >
                Edit
              </button>
              <button
                type="button"
                className="br-icon-danger"
                onClick={() => onDeleteReview(review.id)}
              >
                Delete
              </button>
            </>
          )}
          <button
            type="button"
            className={`br-helpful-btn${isHelpful ? ' br-helpful-btn--active' : ''}`}
            aria-pressed={isHelpful ? 'true' : 'false'}
            onClick={() => onToggleHelpful(review.id)}
          >
            Helpful ({review.helpfulCount || 0})
          </button>
        </div>
      </div>
    </article>
  );
}
