import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { sanitizeNextUrl } from '../utils/passwordRules.js';

export function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth();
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
        <p style={{ margin: 0, color: '#a6b1c4', fontSize: '0.95rem' }}>
          Opening FunFusion…
        </p>
      </main>
    );
  }

  if (isAuthenticated) {
    const params = new URLSearchParams(location.search);
    const target = sanitizeNextUrl(params.get('next'), '/home');
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
