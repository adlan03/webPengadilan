import React from 'react';

export function BadgeStatus({ status = 'MELAYANI', isRest = false, size = 'md' }) {
  let resolvedStatus = status;
  if (isRest && status === 'MELAYANI') {
    resolvedStatus = 'ISTIRAHAT';
  }

  const sizeStyles = {
    sm: { padding: '2px 8px', fontSize: '0.68rem', gap: 5 },
    md: { padding: '4px 14px', fontSize: '0.78rem', gap: 7 },
    lg: { padding: '6px 18px', fontSize: '0.86rem', gap: 8 }
  };

  let badgeBg = '#ECFDF5';
  let badgeColor = '#047857';
  let badgeBorder = '#10B981';
  let beaconColor = '#10B981';
  let label = 'MELAYANI';

  if (resolvedStatus === 'DALAM_LAYANAN') {
    badgeBg = '#1D4ED8';
    badgeColor = '#FFFFFF';
    badgeBorder = '#1E40AF';
    beaconColor = '#34D399';
    label = 'DALAM LAYANAN';
  } else if (resolvedStatus === 'ISTIRAHAT') {
    badgeBg = '#FEF3C7';
    badgeColor = '#B45309';
    badgeBorder = '#F59E0B';
    beaconColor = '#F59E0B';
    label = 'ISTIRAHAT';
  } else if (resolvedStatus === 'TUTUP' || resolvedStatus === 'BACK_OFFICE') {
    badgeBg = '#EEF2FF';
    badgeColor = '#3730A3';
    badgeBorder = '#6366F1';
    beaconColor = '#4F46E5';
    label = 'BACK OFFICE';
  }

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: 9999,
        textTransform: 'uppercase',
        letterSpacing: '1px',
        fontWeight: 800,
        lineHeight: 1,
        background: badgeBg,
        color: badgeColor,
        border: `1.5px solid ${badgeBorder}`,
        boxShadow: `0 1px 3px ${badgeBg}`,
        ...sizeStyles[size]
      }}
    >
      <span
        style={{
          width: size === 'sm' ? 6 : 8,
          height: size === 'sm' ? 6 : 8,
          borderRadius: '50%',
          backgroundColor: beaconColor,
          boxShadow: `0 0 0 2px ${badgeBg}, 0 0 6px ${beaconColor}`,
          display: 'inline-block',
          flexShrink: 0
        }}
      />
      <span>{label}</span>
    </div>
  );
}
