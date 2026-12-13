import React from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import { ToastProvider } from './context/ToastContext';
import { WatchlistProvider } from './context/WatchlistContext';

import Footer from './components/Footer';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import ToastRegion from './components/ToastRegion';

import Login from './modules/auth/Login';
import Signup from './modules/auth/Signup';
import Blog from './modules/blog/Blog';
import Favourites from './modules/favourites/Favourites';
import Home from './modules/home/Home';
import MovieDetails from './modules/movies/MovieDetails';
import Movies from './modules/movies/Movies';
import Player from './modules/player/Player';
import Profile from './modules/profile/Profile';
import Reviews from './modules/reviews/Reviews';
import Watchlist from './modules/watchlist/Watchlist';

function ProtectedShell() {
  return (
    <>
      <Navbar />
      <Outlet />
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CatalogProvider>
            <WatchlistProvider>
              <Routes>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />

                <Route element={<ProtectedRoute />}>
                  <Route element={<ProtectedShell />}>
                    <Route path="/home" element={<Home />} />
                    <Route path="/movies" element={<Movies />} />
                    <Route path="/movies/:id" element={<MovieDetails />} />
                    <Route path="/watchlist" element={<Watchlist />} />
                    <Route path="/favourites" element={<Favourites />} />
                    <Route path="/player/:id" element={<Player />} />
                    <Route path="/blog" element={<Blog />} />
                    <Route path="/reviews" element={<Reviews />} />
                    <Route path="/profile" element={<Profile />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
              <ToastRegion />
            </WatchlistProvider>
          </CatalogProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
