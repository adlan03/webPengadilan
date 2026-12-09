import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '../templates/DashboardLayout.jsx';
import { OperatorControlPanel } from '../organisms/OperatorControlPanel.jsx';
import { OperatorLoginGate } from '../organisms/OperatorLoginGate.jsx';
import { useVideotron } from '../../context/VideotronContext.jsx';
import { Spinner } from '../atoms/Spinner.jsx';

export function OperatorPage({ slug = 'ecourt' }) {
  const { frames, loading } = useVideotron();
  const currentFrame = frames.find((f) => f.slug === slug);

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    try {
      return sessionStorage.getItem(`ptsp_operator_${slug}_auth`) === 'true';
    } catch {
      return false;
    }
  });

  // Re-check authentication if slug changes
  useEffect(() => {
    try {
      setIsAuthenticated(sessionStorage.getItem(`ptsp_operator_${slug}_auth`) === 'true');
    } catch {
      setIsAuthenticated(false);
    }
  }, [slug]);

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(`ptsp_operator_${slug}_auth`);
    } catch {}
    setIsAuthenticated(false);
  };

  const title = currentFrame
    ? `Meja Kontrol: ${currentFrame.title} - ${currentFrame.subCategory}`
    : `Dashboard Operator PTSP (${slug.toUpperCase()})`;

  return (
    <DashboardLayout
      title={title}
      subtitle="KONTROL MEJA PELAYANAN TERPADU SATU PINTU"
      activeTab="operator"
      currentSlug={slug}
    >
      {loading && (!frames || frames.length === 0) ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 380, padding: 40 }}>
          <Spinner size={38} text={`Memuat data meja ${slug}...`} />
        </div>
      ) : !isAuthenticated ? (
        <OperatorLoginGate
          slug={slug}
          frame={currentFrame}
          onLoginSuccess={() => setIsAuthenticated(true)}
        />
      ) : (
        <OperatorControlPanel slug={slug} onLogout={handleLogout} />
      )}
    </DashboardLayout>
  );
}
