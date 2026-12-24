import { useCallback, useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { BrowsePage } from './pages/BrowsePage';
import { ItemDetailPage } from './pages/ItemDetailPage';
import { ReportPage } from './pages/ReportPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { MyPostsPage } from './pages/MyPostsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import { RulesPage } from './pages/RulesPage';

function AppRouter() {
  const [location, setLocation] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocation({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const targetUrl = new URL(to, window.location.origin);
    window.history.pushState(null, '', targetUrl.pathname + targetUrl.search);
    setLocation({ pathname: targetUrl.pathname, search: targetUrl.search });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const { pathname, search } = location;
  const searchParams = new URLSearchParams(search);
  const nextParam = searchParams.get('next') || '/';

  let page;
  if (pathname === '/' || pathname === '') {
    page = <HomePage onNavigate={navigate} />;
  } else if (pathname === '/browse') {
    page = <BrowsePage initialSearch={search} onNavigate={navigate} />;
  } else if (pathname === '/report' || pathname === '/report/lost') {
    page = <ReportPage defaultType="lost" onNavigate={navigate} />;
  } else if (pathname === '/report/found') {
    page = <ReportPage defaultType="found" onNavigate={navigate} />;
  } else if (/^\/posts\/[^/]+\/edit$/.test(pathname)) {
    const id = pathname.split('/')[2];
    page = <ReportPage editItemId={id} onNavigate={navigate} />;
  } else if (/^\/items\/[^/]+$/.test(pathname)) {
    const id = pathname.split('/')[2];
    page = <ItemDetailPage itemId={id} onNavigate={navigate} />;
  } else if (pathname === '/login') {
    page = <LoginPage nextPath={nextParam} onNavigate={navigate} />;
  } else if (pathname === '/register') {
    page = <RegisterPage nextPath={nextParam} onNavigate={navigate} />;
  } else if (pathname === '/my-posts') {
    page = <MyPostsPage onNavigate={navigate} />;
  } else if (pathname === '/notifications') {
    page = <NotificationsPage onNavigate={navigate} />;
  } else if (pathname === '/profile') {
    page = <ProfilePage onNavigate={navigate} />;
  } else if (pathname === '/admin') {
    page = <AdminPage onNavigate={navigate} />;
  } else if (pathname === '/rules') {
    page = <RulesPage />;
  } else {
    page = <HomePage onNavigate={navigate} />;
  }

  return (
    <Layout currentPath={pathname} onNavigate={navigate}>
      {page}
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}
