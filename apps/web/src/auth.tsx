import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { api, type User } from './api.ts';

interface AuthState {
  user: User | null;
  loading: boolean;
  /** True right after an explicit sign-out, so we don't send people to /login?next=… */
  signedOut: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setUser((await api.login(email, password)).user);
    setSignedOut(false);
  }, []);
  const register = useCallback(async (email: string, password: string) => {
    setUser((await api.register(email, password)).user);
    setSignedOut(false);
  }, []);
  const logout = useCallback(async () => {
    await api.logout();
    setSignedOut(true);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signedOut, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function RequireAuth({ children, role }: { children: ReactNode; role?: 'admin' }) {
  const { user, loading, signedOut } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted">Loading…</p>;
  if (!user) {
    if (signedOut) return <Navigate to="/login" replace />;
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (role && user.role !== role) {
    return (
      <section className="panel" role="alert">
        <h1>Admins only</h1>
        <p>You don’t have access to this page.</p>
      </section>
    );
  }
  return <>{children}</>;
}
