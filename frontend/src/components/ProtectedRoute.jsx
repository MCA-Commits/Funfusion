import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute() {
  const { isAuthenticated, loading, sessionExpired } = useAuth();
  const location = useLocation();

  if (loading && !isAuthenticated) {
    return (
      <div className="ff-route-loading" role="status" aria-live="polite">
        <span className="ff-yt-spinner" aria-hidden="true" />
        <span>Verifying FunFusion session…</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    const currentPath = `${location.pathname}${location.search}${location.hash}`;
    const params = new URLSearchParams();
    params.set('next', currentPath);
    if (sessionExpired) {
      params.set('reason', 'expired');
    }
    return <Navigate to={`/login?${params.toString()}`} replace />;
  }

  return <Outlet />;
}
