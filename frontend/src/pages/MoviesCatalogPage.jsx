import { useRef, useState } from 'react';
import { CatalogBrowser } from '../components/CatalogBrowser.jsx';
import { MovieDetailModal } from '../components/MovieDetailModal.jsx';

export function MoviesCatalogPage() {
  const [activeDetailId, setActiveDetailId] = useState(null);
  const lastTriggerRef = useRef(null);

  function handleOpenDetail(id, triggerEl) {
    lastTriggerRef.current = triggerEl || null;
    setActiveDetailId(id);
  }

  function handleCloseDetail() {
    setActiveDetailId(null);
    if (lastTriggerRef.current && document.contains(lastTriggerRef.current)) {
      lastTriggerRef.current.focus();
      lastTriggerRef.current = null;
    }
  }

  return (
    <>
      <main className="hf-main" id="main-content">
        <section className="hf-section" aria-label="Movies and TV Catalog">
          <div className="hf-section-head">
            <div>
              <span className="hf-section-eyebrow">Now Featured</span>
              <h1 className="hf-section-title">Movies &amp; TV Catalog</h1>
              <p className="hf-section-sub">
                Filter by format, genre, or language, bookmark to your watchlist, and watch official
                trailers or interactive previews.
              </p>
            </div>
          </div>

          <CatalogBrowser onOpenDetail={handleOpenDetail} />
        </section>
      </main>

      <MovieDetailModal
        itemId={activeDetailId}
        onClose={handleCloseDetail}
        onSelectDetail={(id) => setActiveDetailId(id)}
      />
    </>
  );
}
