import { useEffect, useRef, useState } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock.js';
import { useFocusTrap } from '../../hooks/useFocusTrap.js';
import { parseCsvList } from '../../utils/formatters.js';

export function WriteReviewModal({ isOpen, prefill, authorLocked, defaultAuthor, onSubmit, onClose }) {
  const modalRef = useRef(null);
  const currentYear = new Date().getFullYear();

  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaType, setMediaType] = useState('Movies');
  const [releaseYear, setReleaseYear] = useState(currentYear);
  const [rating, setRating] = useState(5);
  const [headline, setHeadline] = useState('');
  const [body, setBody] = useState('');
  const [pros, setPros] = useState('');
  const [cons, setCons] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerType, setReviewerType] = useState('Audience');
  const [containsSpoiler, setContainsSpoiler] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(prefill?.editId);

  useEffect(() => {
    if (!isOpen) return;
    const d = prefill || {};
    const rawYear = Number(d.releaseYear);
    setMediaTitle(d.mediaTitle ? String(d.mediaTitle) : '');
    setMediaType(d.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies');
    setReleaseYear(rawYear >= 1900 && rawYear <= 2035 ? Math.round(rawYear) : currentYear);
    setRating(Math.min(5, Math.max(1, Math.round(Number(d.rating) || 5))));
    setHeadline(d.headline ? String(d.headline) : '');
    setBody(d.body ? String(d.body) : '');
    setPros(Array.isArray(d.pros) ? d.pros.join(', ') : String(d.pros || ''));
    setCons(Array.isArray(d.cons) ? d.cons.join(', ') : String(d.cons || ''));
    setReviewerName(d.reviewerName ? String(d.reviewerName) : defaultAuthor || '');
    setReviewerType(d.reviewerType === 'Critic' ? 'Critic' : 'Audience');
    setContainsSpoiler(Boolean(d.containsSpoiler));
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
          mediaTitle,
          mediaType,
          releaseYear,
          rating,
          headline,
          body,
          pros: parseCsvList(pros),
          cons: parseCsvList(cons),
          reviewerName: defaultAuthor || reviewerName,
          reviewerType,
          containsSpoiler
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
        aria-labelledby="br-write-review-title"
      >
        <div className="br-modal-header">
          <h2 id="br-write-review-title" className="br-modal-title">
            {isEdit ? 'Edit Review' : 'Write a Movie or TV Review'}
          </h2>
          <button
            type="button"
            className="br-modal-close ff-icon"
            aria-label="Close modal"
            onClick={onClose}
          />
        </div>

        <form className="br-form br-modal-scroll" onSubmit={handleSubmit}>
          <div className="br-form-grid">
            <label className="br-field">
              <span>Movie or TV Show Title *</span>
              <input
                type="text"
                name="mediaTitle"
                className="br-input"
                placeholder="e.g., Interstellar, The Last of Us"
                value={mediaTitle}
                onChange={(e) => setMediaTitle(e.target.value)}
                required
                maxLength={100}
                data-autofocus="true"
              />
            </label>

            <label className="br-field">
              <span>Category *</span>
              <select
                name="mediaType"
                className="br-select"
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value)}
              >
                <option value="Movies">Movies</option>
                <option value="TV Shows">TV Shows</option>
              </select>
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

            <label className="br-field">
              <span>Rating (1–5 Stars) *</span>
              <select
                name="rating"
                className="br-select"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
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
              name="headline"
              className="br-input"
              placeholder="Sum up your verdict in one sharp line"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              required
              maxLength={140}
            />
          </label>

          <label className="br-field">
            <span>Full Review *</span>
            <textarea
              name="body"
              className="br-textarea"
              rows={4}
              placeholder="What worked, what stood out, and who would enjoy it?"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              maxLength={1200}
            />
          </label>

          <div className="br-form-grid">
            <label className="br-field">
              <span>Pros (comma separated)</span>
              <input
                type="text"
                name="pros"
                className="br-input"
                placeholder="Great pacing, Strong soundtrack"
                value={pros}
                onChange={(e) => setPros(e.target.value)}
              />
            </label>

            <label className="br-field">
              <span>Cons (comma separated)</span>
              <input
                type="text"
                name="cons"
                className="br-input"
                placeholder="Slow middle act"
                value={cons}
                onChange={(e) => setCons(e.target.value)}
              />
            </label>

            <label className="br-field">
              <span>Your Name *</span>
              <input
                type="text"
                name="reviewerName"
                className="br-input"
                placeholder="Alex Mercer"
                value={reviewerName}
                readOnly={Boolean(authorLocked && reviewerName)}
                onChange={(e) => setReviewerName(e.target.value)}
                required
                maxLength={50}
              />
            </label>

            <label className="br-field">
              <span>Reviewer Role</span>
              <select
                name="reviewerType"
                className="br-select"
                value={reviewerType}
                onChange={(e) => setReviewerType(e.target.value)}
              >
                <option value="Audience">Audience</option>
                <option value="Critic">Critic</option>
              </select>
            </label>
          </div>

          <label className="br-checkbox-row">
            <input
              type="checkbox"
              name="containsSpoiler"
              checked={containsSpoiler}
              onChange={(e) => setContainsSpoiler(e.target.checked)}
            />
            <span>Contains plot spoilers (blur review body until clicked)</span>
          </label>

          <div className="br-form-actions">
            <button type="button" className="br-btn br-btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="br-btn br-btn--primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Publish Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
