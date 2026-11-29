import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../auth.tsx';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="BidRadar home">
          <span className="brand-mark" aria-hidden="true" />
          BidRadar
        </Link>
        {user && (
          <nav aria-label="Main">
            <NavLink to="/opportunities">Opportunities</NavLink>
            <NavLink to="/saved">Saved</NavLink>
            <NavLink to="/profile">Profile</NavLink>
            {user.role === 'admin' && <NavLink to="/admin/ingest">Feed health</NavLink>}
          </nav>
        )}
        <div className="topbar-user">
          {user ? (
            <>
              <span className="muted" data-testid="current-user">
                {user.email}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </div>
      </header>
      {import.meta.env.VITE_DEMO === 'true' && (
        <div className="demo-banner" role="note">
          <strong>Demo mode.</strong> Everything runs in your browser with synthetic bids; a reload
          resets it. Try the admin view: sign out, then sign in as <code>admin@bidradar.dev</code> /{' '}
          <code>demo1234</code>.
        </div>
      )}
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer muted">
        Portfolio project · data in local/dev comes from a mock SAM.gov server with synthetic
        notices
      </footer>
    </>
  );
}
