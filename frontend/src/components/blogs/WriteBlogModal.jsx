import { useEffect, useRef, useState } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock.js';
import { useFocusTrap } from '../../hooks/useFocusTrap.js';
import { estimateReadTime, parseCsvList } from '../../utils/formatters.js';

export function WriteBlogModal({ isOpen, prefill, authorLocked, defaultAuthor, onSubmit, onClose }) {
  const modalRef = useRef(null);
  const currentYear = new Date().getFullYear();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Movies');
  const [subCategory, setSubCategory] = useState('Deep Dive');
  const [subject, setSubject] = useState('');
  const [releaseYear, setReleaseYear] = useState(currentYear);
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [author, setAuthor] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(prefill?.editId);

  useEffect(() => {
    if (!isOpen) return;
    const d = prefill || {};
    const rawYear = Number((d.mediaMeta && d.mediaMeta.releaseYear) || d.releaseYear);
    setTitle(d.title ? String(d.title) : '');
    setCategory(d.category === 'TV Shows' ? 'TV Shows' : 'Movies');
    setSubCategory(d.subCategory ? String(d.subCategory) : 'Deep Dive');
    setSubject(d.mediaMeta?.subject ? String(d.mediaMeta.subject) : d.subject || '');
    setReleaseYear(rawYear >= 1900 && rawYear <= 2035 ? Math.round(rawYear) : currentYear);
    setExcerpt(d.excerpt ? String(d.excerpt) : '');
    setContent(Array.isArray(d.content) ? d.content.join('\n\n') : String(d.content || ''));
    setTags(Array.isArray(d.tags) ? d.tags.join(', ') : String(d.tags || ''));
    setAuthor(d.author ? String(d.author) : defaultAuthor || '');
  }, [isOpen, prefill, defaultAuthor, currentYear]);

  useBodyScrollLock(isOpen);
  useFocusTrap(modalRef, isOpen, onClose);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(
        {
          title,
          category,
          subCategory,
          subject,
          releaseYear,
          excerpt,
          content,
          tags: parseCsvList(tags),
          author: defaultAuthor || author,
          readTime: estimateReadTime(content)
        },
        prefill?.editId || null
      );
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
        className="br-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="br-write-blog-title"
      >
        <div className="br-modal-header">
          <h2 id="br-write-blog-title" className="br-modal-title">
            {isEdit ? 'Edit Editorial Blog' : 'Publish Editorial Blog'}
          </h2>
          <button
            type="button"
            className="br-modal-close ff-icon"
            aria-label="Close modal"
            onClick={onClose}
          />
        </div>

        <form className="br-form br-modal-scroll" onSubmit={handleSubmit}>
          <label className="br-field">
            <span>Article Title *</span>
            <input
              type="text"
              name="title"
              className="br-input"
              placeholder="e.g., Why Practical Effects Still Captivate Audiences"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={140}
              data-autofocus="true"
            />
          </label>

          <div className="br-form-grid">
            <label className="br-field">
              <span>Category *</span>
              <select
                name="category"
                className="br-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Movies">Movies</option>
                <option value="TV Shows">TV Shows</option>
              </select>
            </label>

            <label className="br-field">
              <span>Format / Sub-category</span>
              <select
                name="subCategory"
                className="br-select"
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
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
                name="subject"
                className="br-input"
                placeholder="e.g., Dune: Part Two"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={80}
              />
            </label>

            <label className="br-field">
              <span>Release Year</span>
              <input
                type="number"
                name="releaseYear"
                className="br-input"
                min={1900}
                max={2035}
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
              />
            </label>
          </div>

          <label className="br-field">
            <span>Short Excerpt *</span>
            <input
              type="text"
              name="excerpt"
              className="br-input"
              placeholder="One or two sentences summarizing the article"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              required
              maxLength={220}
            />
          </label>

          <label className="br-field">
            <span>Article Body (separate paragraphs with a blank line) *</span>
            <textarea
              name="content"
              className="br-textarea"
              rows={6}
              placeholder="Write your essay or editorial feature..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              maxLength={5000}
            />
          </label>

          <div className="br-form-grid">
            <label className="br-field">
              <span>Tags (comma separated)</span>
              <input
                type="text"
                name="tags"
                className="br-input"
                placeholder="Sci-Fi, Directing, Sound"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
            </label>

            <label className="br-field">
              <span>Author Name *</span>
              <input
                type="text"
                name="author"
                className="br-input"
                placeholder="Maya Lin"
                value={author}
                readOnly={Boolean(authorLocked && author)}
                onChange={(e) => setAuthor(e.target.value)}
                required
                maxLength={50}
              />
            </label>
          </div>

          <div className="br-form-actions">
            <button type="button" className="br-btn br-btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="br-btn br-btn--primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Publish Article'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
