FunFusion is a modular entertainment and movie-streaming web application built by team FunFusion using HTML5, CSS3, and vanilla JavaScript. Its architecture separates the site into 4 independent feature modules backed by shared styling and session utilities so each teammate can build and push code in parallel without merge conflicts.

Core Modules
Login Module (modules/login/) (Implemented)
Features a responsive split-card layout pairing a cinematic movie poster collage with a dark charcoal authentication panel (#222222) and FunFusion red branding (#f20c18).
Supports one-step email login on Continue, Sign In / Create Account mode switching, social sign-in buttons (Google, Facebook, Apple), and browser session persistence via localStorage (FunFusionSession) before routing to the Home module.
Home Module (modules/home/) (Teammate module folder)
Main landing hub after login for browsing featured titles, categories, and recommendations.
Blog & Review Module (modules/blog-review/) (Teammate module folder)
Dedicated space for entertainment articles, movie reviews, and user ratings.
Watchlist / Favourites Module (modules/watchlist-favourites/) (Teammate module folder)
Personalized section for saving movies and shows to watch later or mark as favourites.