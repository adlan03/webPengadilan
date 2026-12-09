import React from 'react';
import { formatDurationClock } from '../../utils/durationFormatter.js';
import { Info, Clock, CheckCircle2, Coffee, Briefcase } from 'lucide-react';

export function ServiceInfoBoard({
  status = 'MELAYANI',
  isRest = false,
  restReturnTime = '13.00 WITA',
  activeService = null,
  elapsedSeconds = 0,
  variant = 'videotron',
  denseLevel = 'normal'
}) {
  const isBackOffice = status === 'TUTUP' || status === 'BACK_OFFICE';
  const isPaused = !isBackOffice && (status === 'ISTIRAHAT' || isRest);
  const isServing = !isBackOffice && !isPaused && Boolean(activeService?.startedAt);

  const isVideotron = variant === 'videotron';
  const isUltra = isVideotron && denseLevel === 'ultra';
  const isCompact = isVideotron && denseLevel === 'compact';

  let containerBg = isVideotron ? '#F8FAFC' : '#EFF6FF';
  let borderColor = isVideotron ? '#E2E8F0' : '#DBEAFE';
  let headerColor = isVideotron ? '#991B1B' : '#1D4ED8';

  if (isServing) {
    containerBg = 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)';
    borderColor = '#3B82F6';
    headerColor = '#1D4ED8';
  } else if (isPaused) {
    containerBg = '#FFFBEB';
    borderColor = '#FCD34D';
    headerColor = '#B45309';
  } else if (isBackOffice) {
    containerBg = '#EEF2FF';
    borderColor = '#818CF8';
    headerColor = '#3730A3';
  }

  return (
    <div
      style={{
        background: containerBg,
        borderTop: isVideotron ? `2px solid ${borderColor}` : undefined,
        border: isVideotron ? undefined : `1.5px solid ${borderColor}`,
        padding: isUltra ? '8px 7px 9px 7px' : isCompact ? '9px 9px 10px 9px' : isVideotron ? '10px 12px 11px 12px' : '12px 14px',
        borderRadius: isVideotron ? '0 0 14px 14px' : 14,
        flexShrink: 0,
        minHeight: isUltra ? 88 : isVideotron ? 92 : 96,
        width: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 5,
        position: 'relative',
        zIndex: 5,
        overflow: 'hidden'
      }}
    >
      {/* Header Papan Informasi (Hanya di Dashboard; pada Videotron langsung tampilkan informasinya) */}
      {!isVideotron && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 6
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              color: headerColor,
              fontSize: '0.76rem',
              fontWeight: 900,
              textTransform: 'uppercase',
              letterSpacing: '0.8px'
            }}
          >
            <Info size={14} color={headerColor} />
            <span>Informasi Layanan</span>
          </div>

          {isServing && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                background: '#1D4ED8',
                color: '#FFFFFF',
                padding: '2px 8px',
                borderRadius: 999,
                fontSize: '0.78rem',
                fontWeight: 900,
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0
              }}
            >
              <Clock size={12} />
              <span>{formatDurationClock(elapsedSeconds)}</span>
            </span>
          )}
        </div>
      )}

      {/* Isi Status Otomatis (Rata Tengah) */}
      {isServing ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: '100%' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 6,
              fontSize: isVideotron ? '0.82rem' : '0.84rem',
              fontWeight: 900,
              color: '#1E3A8A',
              letterSpacing: '0.3px'
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#10B981',
                boxShadow: '0 0 6px #10B981',
                flexShrink: 0
              }}
            />
            <span>SEDANG DALAM LAYANAN</span>
            {isVideotron && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  background: '#1D4ED8',
                  color: '#FFFFFF',
                  padding: '2px 8px',
                  borderRadius: 999,
                  fontSize: '0.74rem',
                  fontWeight: 900,
                  fontVariantNumeric: 'tabular-nums',
                  flexShrink: 0
                }}
              >
                <Clock size={11} />
                <span>{formatDurationClock(elapsedSeconds)}</span>
              </span>
            )}
          </div>
          <div
            style={{
              fontSize: isVideotron ? '0.76rem' : '0.8rem',
              fontWeight: 700,
              color: '#0F172A',
              lineHeight: 1.35,
              maxWidth: '100%',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
            title={activeService?.visitorName || activeService?.formattedNumber || ''}
          >
            {activeService?.visitorName
              ? `Atas Nama: ${activeService.visitorName}`
              : `Nomor Antrean ${activeService?.formattedNumber || ''}`}
          </div>
          <div style={{ fontSize: '0.68rem', color: '#475569', fontWeight: 600 }}>
            Mohon menunggu hingga pelayanan selesai.
          </div>
        </div>
      ) : isPaused ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '100%' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: '0.78rem', fontWeight: 900, color: '#B45309' }}>
            <Coffee size={13} />
            <span>SEDANG ISTIRAHAT</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.73rem', lineHeight: 1.38, color: '#78350F', fontWeight: 600 }}>
            Layanan sementara istirahat. Kembali melayani pukul <strong>{restReturnTime || '13.00 WITA'}</strong>.
          </p>
        </div>
      ) : isBackOffice ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '100%' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: '0.78rem', fontWeight: 900, color: '#3730A3' }}>
            <Briefcase size={13} />
            <span>BACK OFFICE / RAPAT</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.73rem', lineHeight: 1.38, color: '#312E81', fontWeight: 600 }}>
            Mohon menunggu, pelayanan meja kembali dibuka pukul <strong>{restReturnTime || '14.30 WITA'}</strong>.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '100%' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: isUltra ? '0.68rem' : isCompact ? '0.73rem' : '0.78rem', fontWeight: 900, color: '#047857' }}>
            <CheckCircle2 size={isUltra ? 11 : 13} />
            <span>MEJA SIAP MELAYANI</span>
          </div>
          <p style={{ margin: 0, fontSize: isUltra ? '0.63rem' : isCompact ? '0.68rem' : '0.72rem', lineHeight: 1.35, color: '#475569', fontWeight: 600 }}>
            Saat ini tidak ada antrean yang sedang dilayani. Silakan mengambil nomor antrean atau menunggu panggilan.
          </p>
        </div>
      )}
    </div>
  );
}
