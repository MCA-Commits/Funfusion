# 🎬 FunFusion – Entertainment & Movie Streaming Web Application

**FunFusion** is a modular entertainment and movie-streaming web application developed by Team FunFusion using HTML5, CSS3, and Vanilla JavaScript.

The application provides users with a platform to explore movies, discover entertainment content, read reviews, and manage their favourite movies and watchlists.

The project follows a **modular architecture**, where each feature is developed as an independent module. This allows team members to work on different modules simultaneously and integrate their work through GitHub.

---

## 🚀 Technologies Used

- **HTML5** – Structure of the web application.
- **CSS3** – Styling and responsive user interface.
- **JavaScript** – Interactive functionality and client-side logic.
- **LocalStorage** – Browser-based session persistence.
- **Git & GitHub** – Version control and team collaboration.

---

## 📂 Project Structure

```text
FunFusion/
│
├── modules/
│   │
│   ├── login/
│   │   ├── index.html
│   │   ├── login.css
│   │   └── login.js
│   │
│   ├── home/
│   │   └── (Home module files)
│   │
│   ├── blog-review/
│   │   └── (Blog and Review module files)
│   │
│   └── watchlist-favourites/
│       └── (Watchlist module files)
│
└── README.md
```

---

## 🎯 Core Modules

### 1. Login Module (Implemented)

**Folder:** `modules/login/`

The Login Module provides the authentication interface for users.

**Features:**
- Responsive split-card login design.
- Cinematic movie poster collage.
- Dark charcoal authentication panel (`#222222`).
- FunFusion red branding (`#f20c18`).
- Email-based login using a Continue button.
- Sign In and Create Account mode switching.
- Google, Facebook, and Apple social sign-in interface buttons.
- Browser session persistence using `localStorage`.
- Stores session information under `FunFusionSession`.
- Redirects users to the Home Module after login.

### 2. Home Module (In Development)

**Folder:** `modules/home/`

The Home Module acts as the main landing page after login.

**Planned Features:**
- Featured movies and entertainment content.
- Movie categories and genres.
- Recommended movies and shows.
- Attractive movie posters and banners.
- Easy navigation to other modules.

### 3. Blog & Review Module (In Development)

**Folder:** `modules/blog-review/`

The Blog & Review Module provides entertainment-related articles and movie reviews.

**Planned Features:**
- Entertainment news and articles.
- Movie and web-series reviews.
- User ratings and feedback.
- Movie-related blog content.
- Read and explore entertainment articles.

### 4. Watchlist / Favourites Module (In Development)

**Folder:** `modules/watchlist-favourites/`

This module allows users to manage their personal movie and entertainment collections.

**Planned Features:**
- Add movies and shows to the watchlist.
- Mark movies as favourites.
- View saved movies and shows.
- Remove items from the watchlist.
- Organize entertainment content for future viewing.

---

## 🏗️ Project Architecture

FunFusion follows a modular development architecture consisting of four independent modules.

Each team member is responsible for developing a separate module. All modules are maintained in a shared GitHub repository.

The modules are integrated through common navigation, shared styling, and session utilities.

**Architecture Flow:**

```text
              FunFusion
                  |
             Login Module
                  |
             Home