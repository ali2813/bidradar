import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../auth.tsx';

const IS_DEMO = import.meta.env.VITE_DEMO === 'true';

/** Sign in and register: a centered card with no app chrome. */
export function AuthLayout() {
  return (
    <>
      {IS_DEMO && <DemoBanner />}
      <main className="auth-main">
        <Outlet />
      </main>
    </>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="BidRadar home">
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
      {IS_DEMO && <DemoBanner />}
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">
        BidRadar is a portfolio project.{' '}
        <a href="https://github.com/ali2813/bidradar" target="_blank" rel="noreferrer">
          Source code on GitHub
        </a>
      </footer>
    </>
  );
}

interface DemoInfo {
  source: 'sam.gov' | 'synthetic';
  generatedAt: string | null;
  count: number;
}

/** Only rendered in `--mode demo` builds; the fake API leaves what it loaded on window. */
function DemoBanner() {
  const info = (window as unknown as { __BIDRADAR_DEMO__?: DemoInfo }).__BIDRADAR_DEMO__;
  const admin = (
    <>
      Admin view: sign out, then <code>admin@bidradar.dev</code> / <code>demo1234</code>.
    </>
  );
  if (info?.source === 'sam.gov' && info.generatedAt) {
    const when = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(info.generatedAt));
    return (
      <div className="demo-banner" role="note">
        <strong>Live demo.</strong> {info.count} real construction bids from the SAM.gov public API,
        snapshot of {when}. Your account and saves stay in this browser. {admin}
      </div>
    );
  }
  return (
    <div className="demo-banner" role="note">
      <strong>Demo mode.</strong> Everything runs in your browser with synthetic bids; a reload
      resets it. {admin}
    </div>
  );
}
