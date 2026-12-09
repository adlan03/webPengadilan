import React from 'react';
import { Megaphone } from 'lucide-react';

export function MarqueeTicker({
  label = 'MAKLUMAT PELAYANAN',
  text = 'KAMI BERKOMITMEN MEMBERIKAN PELAYANAN YANG CEPAT, TEPAT, TRANSPARAN, DAN AKUNTABEL BEBAS DARI KKN.'
}) {
  return (
    <footer className="videotron-footer">
      <div className="footer-glow-border" />

      <div className="footer-label-badge">
        <Megaphone size={18} color="#450A0A" />
        <span>{label}</span>
      </div>

      <div className="ticker-wrapper">
        <div className="ticker-track">
          <span
            style={{
              paddingRight: 80,
              fontSize: '0.98rem',
              fontWeight: 700,
              letterSpacing: '0.6px',
              color: '#FFFFFF',
              textShadow: '0 1px 2px rgba(0,0,0,0.8)'
            }}
          >
            {text}
          </span>
          <span
            style={{
              paddingRight: 80,
              fontSize: '0.98rem',
              fontWeight: 700,
              letterSpacing: '0.6px',
              color: '#FFFFFF',
              textShadow: '0 1px 2px rgba(0,0,0,0.8)'
            }}
          >
            {text}
          </span>
        </div>
      </div>
    </footer>
  );
}
