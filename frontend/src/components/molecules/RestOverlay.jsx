import React from 'react';
import { Coffee, Briefcase } from 'lucide-react';

export function RestOverlay({
  active = false,
  status = 'ISTIRAHAT',
  returnTime = '13.00 WITA'
}) {
  const isBackOffice = status === 'TUTUP' || status === 'BACK_OFFICE';

  return (
    <div className={`rest-overlay ${active ? 'active' : ''}`}>
      <div
        className="rest-icon-circle"
        style={{
          background: isBackOffice ? '#EEF2FF' : '#FFFBEB',
          border: isBackOffice ? '1.5px solid #818CF8' : '1.5px solid #FDE68A'
        }}
      >
        {isBackOffice ? (
          <Briefcase size={30} color="#4338CA" />
        ) : (
          <Coffee size={30} color="#D97706" />
        )}
      </div>

      <h2
        style={{
          fontFamily: 'var(--font-main)',
          fontSize: 'clamp(1.2rem, 1.65vw, 1.75rem)',
          fontWeight: 900,
          letterSpacing: '0.5px',
          color: isBackOffice ? '#312E81' : '#92400E',
          marginTop: 14,
          marginBottom: 16,
          lineHeight: 1.15
        }}
      >
        {isBackOffice ? 'BACK OFFICE / RAPAT' : 'SEDANG ISTIRAHAT'}
      </h2>

      <div
        className="rest-time-capsule"
        style={{
          background: isBackOffice ? '#EEF2FF' : '#FFFBEB',
          borderColor: isBackOffice ? '#C7D2FE' : '#FDE68A'
        }}
      >
        <span
          style={{
            fontSize: '0.7rem',
            color: isBackOffice ? '#3730A3' : '#78350F',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            fontWeight: 800
          }}
        >
          Kembali Pukul
        </span>
        <span
          style={{
            fontVariantNumeric: 'tabular-nums',
            fontSize: '1.35rem',
            fontWeight: 900,
            color: isBackOffice ? '#4338CA' : '#B45309',
            marginTop: 2
          }}
        >
          {returnTime || (isBackOffice ? '14.30 WITA' : '13.00 WITA')}
        </span>
      </div>
    </div>
  );
}
