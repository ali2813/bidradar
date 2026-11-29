import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createBrowserRouter,
  createHashRouter,
  createRoutesFromElements,
  Link,
  Navigate,
  Outlet,
  Route,
  RouterProvider,
} from 'react-router';
import { AuthProvider, RequireAuth } from './auth.tsx';
import { AuthLayout, Layout } from './components/Layout.tsx';
import { AdminIngestPage } from './pages/AdminIngestPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { OpportunitiesPage } from './pages/OpportunitiesPage.tsx';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { SavedPage } from './pages/SavedPage.tsx';
import '@fontsource-variable/public-sans';
import '@fontsource-variable/big-shoulders-display';
import './styles.css';

const IS_DEMO = import.meta.env.VITE_DEMO === 'true';

if (IS_DEMO) {
  const { installFakeApi } = await import('./demo/fake-api.ts');
  await installFakeApi();
}

function NotFound() {
  return (
    <section className="panel">
      <h1>Page not found</h1>
      <p>This address doesn’t match a page in BidRadar.</p>
      <Link className="btn btn-primary" to="/opportunities">
        Go to opportunities
      </Link>
    </section>
  );
}

function Root() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

// A data router, so pages can use useBlocker (the profile form warns before you leave it
// with unsaved changes).
const routes = createRoutesFromElements(
  <Route element={<Root />}>
    <Route element={<AuthLayout />}>
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
    </Route>
    <Route element={<Layout />}>
      <Route index element={<Navigate to="/opportunities" replace />} />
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
  </Route>,
);

// The demo is static hosting (GitHub Pages, an artifact page): no server to rewrite deep
// links, so it routes on the URL hash instead of the path.
const router = IS_DEMO ? createHashRouter(routes) : createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
