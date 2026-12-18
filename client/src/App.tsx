import { useCallback, useEffect, useState } from 'react';
import { LandingPage } from './pages/LandingPage';
import { HostPage } from './pages/HostPage';
import { JoinPage } from './pages/JoinPage';

function getPath(): string {
  return window.location.pathname || '/';
}

export function App() {
  const [path, setPath] = useState<string>(getPath);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
      setPath(nextPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setPath(getPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (path === '/host' || path.startsWith('/host/')) {
    return <HostPage onNavigate={navigate} />;
  }

  if (path === '/join' || path.startsWith('/join/')) {
    const segments = path.split('/').filter(Boolean);
    const code = segments[1] ?? '';
    return <JoinPage initialCode={code} onNavigate={navigate} />;
  }

  return <LandingPage onNavigate={navigate} />;
}
