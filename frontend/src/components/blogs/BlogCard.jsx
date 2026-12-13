import { formatDate } from '../../utils/formatters.js';

export function BlogCard({
  blog,
  isBookmarked,
  isFeatured,
  onToggleBookmark,
  onReadBlog,
  onEditBlog,
  onDeleteBlog
}) {
  const commentCount = (blog.comments || []).length;
  const accentClass = `br-accent--${blog.accent || 'crimson'}`;

  return (
    <article className={`br-blog-card ${isFeatured ? 'br-blog-card--featured ' : ''}${accentClass}`}>
      <div className="br-blog-visual">
        <div className="br-blog-badges">
          <span className="br-badge br-badge--category">{blog.category}</span>
          <span className="br-badge br-badge--sub">{blog.subCategory}</span>
        </div>

        <button
          type="button"
          className={`br-bookmark-btn${isBookmarked ? ' br-bookmark-btn--saved' : ''}`}
          aria-pressed={isBookmarked ? 'true' : 'false'}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
          onClick={() => onToggleBookmark(blog.id)}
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
            {formatDate(blog.publishedAt)}
            {blog.updatedAt ? ' (edited)' : ''}
          </span>
          <span>•</span>
          <span>{blog.readTime}</span>
        </div>

        <h3 className="br-blog-title">
          <button type="button" className="br-title-link" onClick={() => onReadBlog(blog.id)}>
            {blog.title}
          </button>
        </h3>

        <p className="br-blog-excerpt">{blog.excerpt}</p>

        <div className="br-tag-list">
          {(blog.tags || []).slice(0, 3).map((t) => (
            <span key={t} className="br-tag">
              #{t}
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
            {blog.isUserCreated && (
              <>
                <button
                  type="button"
                  className="br-icon-edit"
                  title="Edit blog post"
                  onClick={() => onEditBlog(blog.id)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="br-icon-danger"
                  title="Delete blog post"
                  onClick={() => onDeleteBlog(blog.id)}
                >
                  Delete
                </button>
              </>
            )}
            <button
              type="button"
              className="br-btn br-btn--sm br-btn--secondary br-btn--comments"
              onClick={() => onReadBlog(blog.id)}
            >
              Read ({commentCount})
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
