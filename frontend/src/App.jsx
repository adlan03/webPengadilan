import React, { useState, useEffect } from 'react';
import { VideotronProvider } from './context/VideotronContext.jsx';
import { ErrorBoundary } from './components/atoms/ErrorBoundary.jsx';
import { DisplayPage } from './components/pages/DisplayPage.jsx';
import { OperatorPage } from './components/pages/OperatorPage.jsx';
import { AdminPage } from './components/pages/AdminPage.jsx';
import { SelfServiceQueuePage } from './components/pages/SelfServiceQueuePage.jsx';

export default function App() {
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname);
    };

    window.addEventListener('popstate', handleLocationChange);

    const handleLinkClick = (e) => {
      const anchor = e.target.closest('a');
      if (
        anchor &&
        anchor.href &&
        anchor.origin === window.location.origin &&
        !anchor.target &&
        !anchor.hasAttribute('download') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey
      ) {
        e.preventDefault();
        const targetPath = anchor.pathname;
        if (targetPath !== window.location.pathname) {
          window.history.pushState({}, '', targetPath);
          setCurrentPath(targetPath);
        }
      }
    };

    document.addEventListener('click', handleLinkClick);

    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      document.removeEventListener('click', handleLinkClick);
    };
  }, []);

  const renderRoute = () => {
    const path = currentPath.toLowerCase();

    if (path === '/' || path === '/display') {
      return <DisplayPage />;
    }

    if (path === '/antrean') {
      return <SelfServiceQueuePage />;
    }

    if (path.startsWith('/admin')) {
      return <AdminPage />;
    }

    if (path.startsWith('/operator')) {
      const parts = path.split('/').filter(Boolean);
      const slug = parts[1] || 'ecourt';
      return <OperatorPage slug={slug} />;
    }

    return <DisplayPage />;
  };

  return (
    <ErrorBoundary>
      <VideotronProvider>
        {renderRoute()}
      </VideotronProvider>
    </ErrorBoundary>
  );
}
