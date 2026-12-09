import React, { useState } from 'react';
import { VideotronHeader } from '../organisms/VideotronHeader.jsx';
import { MarqueeTicker } from '../molecules/MarqueeTicker.jsx';
import { apiClient } from '../../services/apiClient.js';
import { Maximize, Settings, ExternalLink } from 'lucide-react';

export function VideotronLayout({
  settings = {},
  frameCount = 5,
  frames = [],
  children
}) {
  const [showNavOverlay, setShowNavOverlay] = useState(false);

  const bgUrl = settings?.backgroundImage
    ? apiClient.resolveAssetUrl(settings.backgroundImage)
    : apiClient.resolveAssetUrl('/uploads/background.png');

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => { });
    } else {
      document.exitFullscreen().catch(() => { });
    }
  };

  return (
    <div
      className="videotron-screen"
      style={{
        backgroundImage: `url("${bgUrl}")`,
        backgroundColor: '#360808'
      }}
    >
      {/* Notice untuk layar kecil (HP/tablet kecil) */}
      <div className="videotron-small-screen-notice">
        ⚠ Tampilan ini dioptimalkan untuk layar TV/monitor besar. Gunakan panel operator atau admin untuk kontrol meja.
      </div>

      <VideotronHeader
        mainTitle={settings?.mainTitle}
        subTitle={settings?.subTitle}
        agencyBadge={settings?.agencyBadge}
        logoUrl={settings?.logoUrl}
      />

      <main
        className={`videotron-grid ${frameCount >= 7 ? 'is-ultra-dense' : frameCount === 6 ? 'is-compact-grid' : ''}`}
        style={{ '--videotron-cols': Math.max(1, frameCount || 5) }}
      >
        {children}
      </main>

      <MarqueeTicker
        label="MAKLUMAT PELAYANAN"
        text={settings?.runningText}
      />

      <div
        style={{
          position: 'fixed',
          bottom: 4,
          right: 8,
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          opacity: 0.45,
          transition: 'opacity 0.25s ease'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.45')}
      >
        <button
          onClick={toggleFullscreen}
          title="Mode Layar Penuh (F11)"
          style={{
            background: 'rgba(255, 255, 255, 0.92)',
            border: '1.5px solid #991B1B',
            borderRadius: 6,
            color: '#450A0A',
            padding: 5,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(0,0,0,0.18)'
          }}
        >
          <Maximize size={14} />
        </button>

        <button
          onClick={() => setShowNavOverlay(!showNavOverlay)}
          title="Menu Cepat Navigasi"
          style={{
            background: 'rgba(255, 255, 255, 0.92)',
            border: '1.5px solid #991B1B',
            borderRadius: 6,
            color: '#450A0A',
            padding: 5,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(0,0,0,0.18)'
          }}
        >
          <Settings size={14} />
        </button>
      </div>

      {showNavOverlay && (
        <div
          style={{
            position: 'fixed',
            bottom: 52,
            right: 12,
            background: '#FFFFFF',
            border: '2px solid #991B1B',
            borderRadius: 12,
            padding: 16,
            zIndex: 60,
            boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            minWidth: 220
          }}
        >
          <span style={{ fontSize: '0.8rem', fontWeight: 900, color: '#450A0A', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
            Akses Panel Kontrol
          </span>
          <a
            href="/admin"
            target="_blank"
            rel="noreferrer"
            className="btn btn-emerald"
            style={{ justifyContent: 'flex-start', padding: '7px 14px', fontSize: '0.84rem' }}
          >
            <ExternalLink size={14} /> Super Admin
          </a>
          <div style={{ borderTop: '1.5px solid #E2E8F0', margin: '2px 0' }} />
          <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 700 }}>Meja Operator PTSP:</span>
          {(frames.length > 0
            ? frames
            : [
                { slug: 'ecourt', title: 'Meja 1', subCategory: 'E-Court' },
                { slug: 'pidana', title: 'Meja 2', subCategory: 'Pidana' },
                { slug: 'perdata', title: 'Meja 3', subCategory: 'Perdata' },
                { slug: 'umum', title: 'Meja 4', subCategory: 'Umum' },
                { slug: 'hukum', title: 'Meja 5', subCategory: 'Hukum' }
              ]
          ).map((item) => (
            <a
              key={item.slug}
              href={`/operator/${item.slug}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#991B1B', fontSize: '0.82rem', fontWeight: 700, textDecoration: 'none' }}
            >
              &bull; {item.title} - {item.subCategory}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
