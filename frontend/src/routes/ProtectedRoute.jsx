import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function ProtectedRoute() {
  const { isAuthenticated, loading, sessionExpired } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          textAlign: 'center'
        }}
      >
        <div>
          <p style={{ margin: 0, color: '#a6b1c4', fontSize: '0.95rem' }}>
            Verifying FunFusion session…
          </p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    const currentPath = `${location.pathname}${location.search}${location.hash}`;
    const params = new URLSearchParams();
    if (currentPath && currentPath !== '/') {
      params.set('next', currentPath);
    }
    if (sessionExpired) {
      params.set('reason', 'expired');
    }
    const qs = params.toString();
    return <Navigate to={`/login${qs ? `?${qs}` : ''}`} replace />;
  }

  return <Outlet />;
}
