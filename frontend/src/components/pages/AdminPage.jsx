import React, { useState } from 'react';
import { DashboardLayout } from '../templates/DashboardLayout.jsx';
import { AdminGlobalForm } from '../organisms/AdminGlobalForm.jsx';
import { AdminLoginGate } from '../organisms/AdminLoginGate.jsx';
import { useVideotron } from '../../context/VideotronContext.jsx';
import { Spinner } from '../atoms/Spinner.jsx';

export function AdminPage() {
  const { frames, loading } = useVideotron();
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    try {
      return (
        sessionStorage.getItem('ptsp_admin_authenticated') === 'true' &&
        Boolean(sessionStorage.getItem('ptsp_admin_token'))
      );
    } catch {
      return false;
    }
  });

  const handleLogout = () => {
    try {
      sessionStorage.removeItem('ptsp_admin_authenticated');
      sessionStorage.removeItem('ptsp_admin_token');
    } catch {
      // ignore
    }
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return (
      <DashboardLayout
        title="Super Administrator Videotron PTSP"
        subtitle="PENGADILAN NEGERI SUNGGUMINASA KELAS IA"
        activeTab="admin"
      >
        <AdminLoginGate onLoginSuccess={() => setIsAuthenticated(true)} />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Super Administrator Videotron PTSP"
      subtitle="PENGADILAN NEGERI SUNGGUMINASA KELAS IA"
      activeTab="admin"
    >
      {loading && (!frames || frames.length === 0) ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 380, padding: 40 }}>
          <Spinner size={38} text="Memuat data administrasi dan meja PTSP..." />
        </div>
      ) : (
        <AdminGlobalForm onLogout={handleLogout} />
      )}
    </DashboardLayout>
  );
}
