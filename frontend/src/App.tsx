import { CheckCircle2, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type AppPage, Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyBookingsPage } from './pages/MyBookingsPage';

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

function AuthenticatedShell() {
  const { user, token, logout } = useAuth();
  const [activePage, setActivePage] = useState<AppPage>('events');
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!user || !token) {
    return <AuthPage />;
  }

  const effectivePage: AppPage =
    activePage === 'admin' && user.role !== 'admin' ? 'events' : activePage;

  const notify = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        user={user}
        activePage={effectivePage}
        onNavigate={setActivePage}
        onLogout={logout}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {effectivePage === 'events' && (
          <DashboardPage token={token} onNotify={notify} />
        )}
        {effectivePage === 'bookings' && (
          <MyBookingsPage token={token} onNotify={notify} />
        )}
        {effectivePage === 'admin' && user.role === 'admin' && (
          <AdminEventsPage token={token} onNotify={notify} />
        )}
      </main>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AuthenticatedShell />
    </AuthProvider>
  );
}

export default App;
