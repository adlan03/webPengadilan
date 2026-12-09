import React from 'react';
import { useVideotron } from '../../context/VideotronContext.jsx';
import { useClockWita } from '../../hooks/useClockWita.js';
import { apiClient } from '../../services/apiClient.js';
import {
  Home,
  Monitor,
  ShieldCheck,
  Ticket,
  WifiOff,
  Clock,
  Calendar
} from 'lucide-react';

export function DashboardLayout({
  activeTab = 'operator',
  currentSlug = '',
  children
}) {
  const { connected, settings } = useVideotron();
  const { time, date, timezone } = useClockWita();

  const logoUrl = settings?.logoUrl
    ? apiClient.resolveAssetUrl(settings.logoUrl)
    : apiClient.resolveAssetUrl('/uploads/logo-pn-sungguminasa.png');

  const operatorHref = currentSlug ? `/operator/${currentSlug}` : '/operator/ecourt';

  return (
    <div className="dashboard-container">
      {/* Left Court Navy Sidebar */}
      <aside className="dashboard-sidebar">
        <div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8, paddingBottom: 14, borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
            <img
              src={logoUrl}
              alt="Logo Pengadilan Negeri"
              onError={(e) => {
                e.currentTarget.src = apiClient.resolveAssetUrl('/uploads/logo.png');
              }}
              style={{
                width: 54,
                height: 54,
                objectFit: 'contain',
                filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.35))'
              }}
            />
            <div>
              <div style={{ fontSize: '0.98rem', fontWeight: 900, color: '#FFFFFF', letterSpacing: '0.2px' }}>
                Meja Kontrol
              </div>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'rgba(191, 219, 254, 0.85)', letterSpacing: '1.2px', marginTop: 1 }}>
                PTSP
              </div>
            </div>
          </div>

          <nav className="dashboard-sidebar-nav">
            <a
              href={operatorHref}
              className={`dashboard-sidebar-link ${activeTab === 'operator' ? 'active' : ''}`}
            >
              <Home size={18} />
              <span>Dashboard</span>
            </a>

            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="dashboard-sidebar-link"
            >
              <Monitor size={18} />
              <span>Layar Videotron</span>
            </a>

            <a
              href="/antrean"
              target="_blank"
              rel="noreferrer"
              className="dashboard-sidebar-link"
            >
              <Ticket size={18} />
              <span>Ambil Antrean</span>
            </a>

            <a
              href="/admin"
              className={`dashboard-sidebar-link ${activeTab === 'admin' ? 'active' : ''}`}
            >
              <ShieldCheck size={18} />
              <span>Super Admin</span>
            </a>
          </nav>
        </div>

        {/* Bottom Frosted Status Widget */}
        <div
          className="dashboard-sidebar-status"
          style={{
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: 14,
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {connected ? (
              <>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#22C55E',
                    boxShadow: '0 0 8px #22C55E'
                  }}
                />
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#FFFFFF' }}>
                  Sistem Online
                </span>
              </>
            ) : (
              <>
                <WifiOff size={13} color="#FCA5A5" />
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#FCA5A5' }}>
                  Menghubungkan...
                </span>
              </>
            )}
          </div>
          <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#FFFFFF', fontVariantNumeric: 'tabular-nums' }}>
            {time} {timezone}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'rgba(191, 219, 254, 0.85)', fontWeight: 600 }}>
            {date}
          </div>
        </div>
      </aside>

      {/* Right Content Area */}
      <div className="dashboard-content-wrap">
        {/* Crisp White Top Header Bar */}
        <header className="dashboard-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <img
              src={logoUrl}
              alt="Logo PN"
              onError={(e) => {
                e.currentTarget.src = apiClient.resolveAssetUrl('/uploads/logo.png');
              }}
              style={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 'clamp(0.92rem, 1.5vw, 1.08rem)',
                  fontWeight: 900,
                  color: '#0F172A',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {settings?.subTitle || 'Pengadilan Negeri Sungguminasa'}
              </div>
              <div
                style={{
                  fontSize: '0.76rem',
                  color: '#64748B',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {settings?.mainTitle || 'Pelayanan Terpadu Satu Pintu (PTSP)'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: '#EFF6FF',
                border: '1px solid #DBEAFE',
                borderRadius: 999,
                padding: '6px 14px',
                fontSize: '0.78rem',
                fontWeight: 800,
                color: '#1E3A8A',
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              <Clock size={14} color="#2563EB" />
              <span>{time} {timezone}</span>
              <span style={{ color: '#CBD5E1' }}>|</span>
              <Calendar size={14} color="#2563EB" />
              <span style={{ fontWeight: 700, color: '#334155' }}>{date}</span>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: 999,
                padding: '4px 12px 4px 5px'
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: '#2563EB',
                  color: '#FFFFFF',
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {activeTab === 'admin' ? 'SA' : 'OP'}
              </span>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1E293B' }}>
                {activeTab === 'admin' ? 'Super Admin' : 'Operator'}
              </span>
            </div>
          </div>
        </header>

        <main className="dashboard-main">
          {children}
        </main>
      </div>
    </div>
  );
}
