import { BrandSvg } from './BrandLogo.jsx';

export function Footer() {
  return (
    <div id="ff-footer-root">
      <footer className="ff-footer">
        <div className="ff-footer-inner">
          <div className="ff-footer-brand">
            <span className="ff-footer-title">
              <span className="ff-footer-mark" aria-hidden="true">
                <BrandSvg prefix="ff-foot" includeRing={false} />
              </span>
              Fun<span className="ff-brand-accent">Fusion</span>
            </span>
            <span className="ff-footer-copy">
              Curated Movies, TV Series, Editorial Essays &amp; Personal Watchlists.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
