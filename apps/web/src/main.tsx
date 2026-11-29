import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router';
import { AuthProvider, RequireAuth } from './auth.tsx';
import { Layout } from './components/Layout.tsx';
import { AdminIngestPage } from './pages/AdminIngestPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { OpportunitiesPage } from './pages/OpportunitiesPage.tsx';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { SavedPage } from './pages/SavedPage.tsx';
import './styles.css';

function NotFound() {
  return (
    <section className="panel">
      <h1>Page not found</h1>
      <Link to="/opportunities">Go to opportunities</Link>
    </section>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/opportunities" replace />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route
              path="opportunities"
              element={
                <RequireAuth>
                  <OpportunitiesPage />
                </RequireAuth>
              }
            />
            <Route
              path="opportunities/:id"
              element={
                <RequireAuth>
                  <OpportunityDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="saved"
              element={
                <RequireAuth>
                  <SavedPage />
                </RequireAuth>
              }
            />
            <Route
              path="profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="admin/ingest"
              element={
                <RequireAuth role="admin">
                  <AdminIngestPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
