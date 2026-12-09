import React from 'react';
import { ClockText } from '../atoms/ClockText.jsx';
import { apiClient } from '../../services/apiClient.js';

export function VideotronHeader({
  mainTitle = 'PELAYANAN TERPADU SATU PINTU (PTSP)',
  subTitle = 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA',
  agencyBadge = 'MAHKAMAH AGUNG REPUBLIK INDONESIA',
  logoUrl = '/uploads/logo-pn-sungguminasa.png'
}) {
  const resolvedLogo = apiClient.resolveAssetUrl(logoUrl);
  const resolvedGowa = apiClient.resolveAssetUrl('/uploads/logo-gowa-706.png');
  const resolvedBerakhlak = apiClient.resolveAssetUrl('/uploads/logo-berakhlak.png');

  const displayMainTitle = mainTitle.includes('PENGADILAN NEGERI') && subTitle.includes('PTSP')
    ? subTitle
    : mainTitle;

  const displaySubTitle = mainTitle.includes('PENGADILAN NEGERI') && subTitle.includes('PTSP')
    ? mainTitle
    : subTitle;

  return (
    <header className="videotron-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            height: 'clamp(58px, 5.8vw, 82px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45))',
            flexShrink: 0
          }}
        >
          <img
            src={resolvedLogo}
            alt="Logo PN Sungguminasa"
            onError={(e) => {
              e.currentTarget.src = apiClient.resolveAssetUrl('/uploads/logo.png');
            }}
            style={{ height: '100%', width: 'auto', objectFit: 'contain' }}
          />
        </div>

        <div className="header-logo-divider" />

        <div
          style={{
            height: 'clamp(48px, 4.6vw, 66px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            filter: 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.35))',
            flexShrink: 0
          }}
        >
          <img
            src={resolvedGowa}
            alt="Logo HUT Gowa 706"
            onError={(e) => {
              e.currentTarget.src = apiClient.resolveAssetUrl('/uploads/logo-gowa-706.jpg');
            }}
            style={{ height: '100%', width: 'auto', objectFit: 'contain' }}
          />
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          flex: 1,
          padding: '0 16px'
        }}
      >
        {agencyBadge && (
          <span
            style={{
              fontSize: 'clamp(0.65rem, 0.8vw, 0.85rem)',
              fontWeight: 800,
              letterSpacing: '2.5px',
              color: '#FEF08A',
              textTransform: 'uppercase',
              marginBottom: 1,
              textShadow: '0 2px 4px rgba(0,0,0,0.8)'
            }}
          >
            {agencyBadge}
          </span>
        )}

        <h1
          style={{
            fontSize: 'clamp(1.25rem, 1.95vw, 2.2rem)',
            fontWeight: 900,
            letterSpacing: '1px',
            color: '#FFFFFF',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.9)'
          }}
        >
          {displayMainTitle}
        </h1>

        <span
          style={{
            fontSize: 'clamp(0.8rem, 1.1vw, 1.15rem)',
            fontWeight: 800,
            letterSpacing: '2px',
            color: '#FDE047',
            textTransform: 'uppercase',
            marginTop: 2,
            textShadow: '0 2px 6px rgba(0, 0, 0, 0.85)',
            whiteSpace: 'nowrap'
          }}
        >
          {displaySubTitle}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div className="berakhlak-box-container">
          <div className="berakhlak-box-inner">
            <img
              src={resolvedBerakhlak}
              alt="Logo BerAKHLAK"
              style={{ height: '82%', width: 'auto', objectFit: 'contain' }}
            />
          </div>
        </div>

        <ClockText variant="header" showDate={true} />
      </div>
    </header>
  );
}
