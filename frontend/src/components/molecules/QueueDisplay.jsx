import React, { useEffect, useState } from 'react';
import { formatQueueNumber } from '../../utils/queueFormatter.js';

export { formatQueueNumber };

export function QueueDisplay({
  code = 'A',
  currentNumber = 0,
  nextNumber = 1,
  queueDigits = 3,
  queueFormat = '',
  isCalling = false,
  compact = false
}) {
  const [animating, setAnimating] = useState(false);
  const hasCurrent = (parseInt(currentNumber, 10) || 0) > 0;
  const formattedCurrent = hasCurrent
    ? formatQueueNumber(code, currentNumber, queueDigits, queueFormat)
    : '—';
  const formattedNext = formatQueueNumber(code, nextNumber, queueDigits, queueFormat);

  useEffect(() => {
    setAnimating(true);
    const timer = setTimeout(() => {
      setAnimating(false);
    }, 280);
    return () => clearTimeout(timer);
  }, [currentNumber]);

  return (
    <div className={`queue-box-container ${isCalling ? 'is-calling' : ''} ${compact ? 'is-compact' : ''}`}>
      <div className="queue-box-inner">
        <div
          style={{
            fontSize: compact ? '0.66rem' : '0.72rem',
            fontWeight: 800,
            letterSpacing: '1.5px',
            textTransform: 'uppercase',
            color: '#64748B',
            marginBottom: compact ? 1 : 2
          }}
        >
          NOMOR ANTREAN
        </div>

        <div
          className="queue-number-animate"
          style={{
            transform: animating ? 'translate3d(0, 10px, 0) scale(0.96)' : 'translate3d(0, 0, 0) scale(1)',
            opacity: animating ? 0.2 : 1,
            color: isCalling ? '#DC2626' : '#450A0A'
          }}
        >
          {formattedCurrent}
        </div>

        <div
          style={{
            marginTop: compact ? 3 : 4,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: compact ? '1px 9px' : '2px 10px',
            borderRadius: 20,
            background: '#FFFFFF',
            border: '1px solid #CBD5E1',
            fontSize: compact ? '0.68rem' : '0.74rem',
            color: '#475569',
            fontWeight: 600
          }}
        >
          <span>Berikutnya:</span>
          <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 800, color: '#B91C1C' }}>
            {formattedNext}
          </span>
        </div>
      </div>
    </div>
  );
}
