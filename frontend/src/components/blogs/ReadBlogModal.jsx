import { useRef, useState } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock.js';
import { useFocusTrap } from '../../hooks/useFocusTrap.js';
import { formatDate } from '../../utils/formatters.js';

export function ReadBlogModal({
  blog,
  isBookmarked,
  defaultCommentAuthor,
  authorLocked,
  onToggleBookmark,
  onAddComment,
  onDeleteComment,
  onClose
}) {
  const modalRef = useRef(null);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useBodyScrollLock(Boolean(blog));
  useFocusTrap(modalRef, Boolean(blog), onClose);

  if (!blog) return null;

  const comments = blog.comments || [];

  async function handleSubmit(e) {
    e.preventDefault();
    const text = commentText.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(blog.id, { author: defaultCommentAuthor, text });
      setCommentText('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="br-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="br-modal br-modal--article"
        role="dialog"
        aria-modal="true"
        aria-labelledby="br-article-modal-title"
      >
        <div className="br-modal-header">
          <div className="br-modal-badges">
            <span className="br-badge br-badge--category">{blog.category}</span>
            <span className="br-badge br-badge--sub">{blog.subCategory}</span>
            <span className="br-muted">{blog.readTime}</span>
          </div>
          <div className="br-modal-header-actions">
            <button
              type="button"
              className={`br-bookmark-btn${isBookmarked ? ' br-bookmark-btn--saved' : ''}`}
              aria-pressed={isBookmarked ? 'true' : 'false'}
              onClick={() => onToggleBookmark(blog.id)}
            >
              {isBookmarked ? 'Saved' : 'Save'}
            </button>
            <button
              type="button"
              className="br-modal-close ff-icon"
              aria-label="Close modal"
              data-autofocus="true"
              onClick={onClose}
            />
          </div>
        </div>

        <div className="br-modal-scroll">
          <h2 id="br-article-modal-title" className="br-article-title">
            {blog.title}
          </h2>
          <div className="br-article-byline">
            <span>
              By <strong>{blog.author}</strong> ({blog.authorRole || 'Contributor'})
            </span>
            <span>•</span>
            <span>
              {formatDate(blog.publishedAt)}
              {blog.updatedAt ? ` · Updated ${formatDate(blog.updatedAt)}` : ''}
            </span>
          </div>

          {blog.mediaMeta && (
            <div className="br-media-fact-strip">
              <span>
                <strong>Spotlight:</strong> {blog.mediaMeta.subject}
              </span>
              <span>
                <strong>Year:</strong> {blog.mediaMeta.releaseYear}
              </span>
              <span>
                <strong>Genre:</strong> {blog.mediaMeta.genre}
              </span>
            </div>
          )}

          <div className="br-article-content">
            {(blog.content || []).map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>

          <div className="br-tag-list">
            {(blog.tags || []).map((t) => (
              <span key={t} className="br-tag">
                #{t}
              </span>
            ))}
          </div>

          <hr className="br-divider" />

          <section className="br-comments-section" aria-label="Article Comments">
            <h3>Reader Discussion ({comments.length})</h3>
            <div className="br-comments-list">
              {comments.length ? (
                comments.map((c) => (
                  <div key={c.id} className="br-comment-item">
                    <div className="br-comment-head">
                      <strong>{c.author}</strong>
                      <div className="br-comment-actions">
                        <span>{formatDate(c.createdAt)}</span>
                        {c.isUserCreated && (
                          <button
                            type="button"
                            className="br-icon-danger"
                            onClick={() => onDeleteComment(blog.id, c.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                    <p>{c.text}</p>
                  </div>
                ))
              ) : (
                <p className="br-muted">No comments yet. Start the discussion below.</p>
              )}
            </div>

            <form className="br-form br-comment-form" onSubmit={handleSubmit}>
              <div className="br-form-row">
                <input
                  type="text"
                  name="author"
                  className="br-input"
                  placeholder="Your name"
                  value={defaultCommentAuthor || ''}
                  readOnly={Boolean(authorLocked && defaultCommentAuthor)}
                  required
                  maxLength={50}
                  onChange={() => {}}
                />
              </div>
              <div className="br-form-row">
                <textarea
                  name="text"
                  className="br-textarea"
                  rows={3}
                  placeholder="Share your thoughts on this article..."
                  required
                  maxLength={500}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
              </div>
              <button type="submit" className="br-btn br-btn--primary br-btn--sm" disabled={submitting}>
                {submitting ? 'Posting...' : 'Post Comment'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
