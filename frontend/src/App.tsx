import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import { useAuthStore } from './store/authStore';
import { useEffect } from 'react';
import { EntryList } from './components/entries/EntryList';
import { EntryDetail } from './components/entries/EntryDetail';
import { EntryEditor } from './components/entries/EntryEditor';
import { EncryptionSettings } from './components/settings/EncryptionSettings';
import { AppLayout } from './components/layout/AppLayout';
import './App.css';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/signup" element={<AuthPage />} />
        <Route path="/login" element={<AuthPage />} />
        {/* Forgot Password TODO: Implement recovery flow */}
        <Route path="/forgot-password" element={<AuthPage />} />
        <Route path="/reset-password" element={<AuthPage />} />
        <Route
          path="/settings/encryption"
          element={
            <ProtectedRoute>
              <AppLayout>
                <EncryptionSettings />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/entries/new"
          element={
            <ProtectedRoute>
              <AppLayout>
                <EntryEditor />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/entries/:id/edit"
          element={
            <ProtectedRoute>
              <AppLayout>
                <EntryEditor />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/entries/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <EntryDetail />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/entries"
          element={
            <ProtectedRoute>
              <AppLayout>
                <EntryList />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout>
                <EntryList />
              </AppLayout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
