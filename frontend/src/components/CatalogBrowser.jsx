import { useMemo, useState } from 'react';
import { useData } from '../context/DataContext.jsx';
import { getGenres, getLanguages } from '../utils/catalogUtils.js';
import { MovieCard } from './MovieCard.jsx';

export function CatalogBrowser({ onOpenDetail }) {
  const { catalog } = useData();
  const [typeFilter, setTypeFilter] = useState('All');
  const [genreFilter, setGenreFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const genres = useMemo(() => ['All', ...getGenres(catalog)], [catalog]);
  const languages = useMemo(() => ['All', ...getLanguages(catalog)], [catalog]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = catalog.filter((item) => {
      if (typeFilter !== 'All' && item.type !== typeFilter) return false;
      if (genreFilter !== 'All' && item.genre !== genreFilter) return false;
      if (languageFilter !== 'All' && item.language !== languageFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.genre,
        item.language || '',
        item.director,
        item.synopsis,
        (item.cast || []).join(' '),
        (item.tags || []).join(' ')
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    if (sortBy === 'rated') {
      return list.slice().sort((a, b) => b.rating - a.rating || b.year - a.year);
    }
    if (sortBy === 'newest') {
      return list.slice().sort((a, b) => b.year - a.year || b.rating - a.rating);
    }
    return list;
  }, [catalog, typeFilter, genreFilter, languageFilter, searchQuery, sortBy]);

  return (
    <>
      <div className="hf-catalog-toolbar" id="catalogToolbar">
        <div className="hf-toolbar-row">
          <div className="hf-pills" role="group" aria-label="Media type filter">
            {['All', 'Movies', 'TV Shows'].map((val) => (
              <button
                key={val}
                type="button"
                className={`hf-pill${typeFilter === val ? ' is-active' : ''}`}
                onClick={() => setTypeFilter(val)}
              >
                {val}
              </button>
            ))}
          </div>

          <div className="hf-controls-right">
            <input
              type="search"
              id="hfCatalogSearch"
              className="hf-input"
              placeholder="Search titles, languages, directors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search catalog"
            />
            <select
              id="hfCatalogLanguage"
              className="hf-select"
              name="language"
              aria-label="Filter by language"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
            >
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang === 'All' ? 'Language: All' : `Language: ${lang}`}
                </option>
              ))}
            </select>
            <select
              id="hfCatalogSort"
              className="hf-select"
              name="sort"
              aria-label="Sort catalog"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="featured">Sort: Featured</option>
              <option value="rated">Sort: Top Rated</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>
        </div>

        <div className="hf-pills" role="group" aria-label="Genre filter">
          {genres.map((val) => (
            <button
              key={val}
              type="button"
              className={`hf-pill hf-pill--genre${genreFilter === val ? ' is-active' : ''}`}
              onClick={() => setGenreFilter(val)}
            >
              {val === 'All' ? 'All Genres' : val}
            </button>
          ))}
        </div>

        <div className="hf-pills" role="group" aria-label="Language filter">
          {languages.map((val) => (
            <button
              key={val}
              type="button"
              className={`hf-pill hf-pill--language${languageFilter === val ? ' is-active' : ''}`}
              onClick={() => setLanguageFilter(val)}
            >
              {val === 'All' ? 'All Languages' : val}
            </button>
          ))}
        </div>
      </div>

      <div className="hf-catalog-grid" id="catalogGrid">
        {filteredItems.length ? (
          filteredItems.map((item) => (
            <MovieCard key={item.id} item={item} onOpenDetail={onOpenDetail} />
          ))
        ) : (
          <div className="hf-empty" style={{ gridColumn: '1 / -1' }}>
            <p>No movies or series match your current filters.</p>
            <button
              type="button"
              className="hf-btn hf-btn--secondary hf-btn--sm"
              onClick={() => {
                setTypeFilter('All');
                setGenreFilter('All');
                setLanguageFilter('All');
                setSearchQuery('');
              }}
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>
    </>
  );
}
