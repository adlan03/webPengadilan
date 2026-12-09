import React from 'react';
import { useClockWita } from '../../hooks/useClockWita.js';

export function ClockText({ showDate = true, variant = 'header' }) {
  const { date, time, timezone } = useClockWita();

  if (variant === 'compact') {
    return (
      <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: '#FEF08A' }}>
        {time} {timezone}
      </span>
    );
  }

  return (
    <div className="clock-box-container">
      <div className="clock-box-inner">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <span
            style={{
              fontVariantNumeric: 'tabular-nums',
              fontSize: 'clamp(1.25rem, 1.7vw, 1.85rem)',
              fontWeight: 900,
              letterSpacing: '1px',
              color: '#FFFFFF',
              lineHeight: 1
            }}
          >
            {time}
          </span>
          <span
            style={{
              background: '#F59E0B',
              color: '#450A0A',
              fontSize: '0.72rem',
              fontWeight: 900,
              padding: '2px 6px',
              borderRadius: 4,
              letterSpacing: '0.8px'
            }}
          >
            {timezone}
          </span>
        </div>

        {showDate && (
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#FEF08A',
              letterSpacing: '0.4px',
              marginTop: 2,
              whiteSpace: 'nowrap'
            }}
          >
            {date}
          </span>
        )}
      </div>
    </div>
  );
}
