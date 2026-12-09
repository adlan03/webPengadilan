import React, { useState } from 'react';
import { BadgeStatus } from '../atoms/BadgeStatus.jsx';
import { QueueDisplay } from '../molecules/QueueDisplay.jsx';
import { RestOverlay } from '../molecules/RestOverlay.jsx';
import { ServiceInfoBoard } from '../molecules/ServiceInfoBoard.jsx';
import { TikTokMediaCarousel } from '../molecules/TikTokMediaCarousel.jsx';
import { apiClient } from '../../services/apiClient.js';
import { useServiceTimer } from '../../hooks/useServiceTimer.js';
import { X } from 'lucide-react';

export function LoketFrameCard({
  frame,
  isCalling = false,
  denseLevel = 'normal'
}) {
  const [zoomItem, setZoomItem] = useState(null);
  const elapsedServiceSeconds = useServiceTimer(frame?.activeService?.startedAt || null);
  const elapsedCallSeconds = useServiceTimer(frame?.lastCalledAt || null);

  if (!frame) return null;

  const {
    code = 'A',
    title = 'MEJA',
    subCategory = '',
    serviceName = '',
    status = 'MELAYANI',
    isRest = false,
    restReturnTime = '13.00 WITA',
    queueCurrent = 0,
    queueNext = 1,
    posterUrl = '',
    posterFit = 'cover',
    displayMode = 'queue_info',
    gallery = null,
    activeService = null,
    lastCalledAt = null
  } = frame;

  const enabledGallery = Array.isArray(gallery)
    ? gallery.filter((item) => item && item.url && item.enabled !== false)
    : displayMode === 'poster' && posterUrl
      ? [{ id: 'legacy-poster', url: posterUrl, mediaType: 'image', enabled: true, title: 'Poster Layanan' }]
      : [];

  const isInactive = isRest || status === 'ISTIRAHAT' || status === 'TUTUP' || status === 'BACK_OFFICE';
  const isServingActive = Boolean(activeService?.startedAt) && !isInactive;
  const isWithinCallWindow = !isInactive && Boolean(lastCalledAt) && (Number(queueCurrent) || 0) > 0 && elapsedCallSeconds < 30;
  const isWithinLayaniWindow = isServingActive && elapsedServiceSeconds < 30;
  const shouldShowGallery = !isInactive && enabledGallery.length > 0 && !isWithinCallWindow && !isWithinLayaniWindow;

  return (
    <div className={`loket-card ${isCalling ? 'calling-pulse' : ''} ${isInactive ? (status === 'TUTUP' ? 'is-closed' : 'is-rest') : ''}`}>
      <div className="loket-card-inner">
        <div
          style={{
            background: 'linear-gradient(180deg, #7F1D1D 0%, #450A0A 100%)',
            padding: '10px 12px 10px 12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            flexShrink: 0,
            position: 'relative'
          }}
        >
          <span
            style={{
              color: '#FDE047',
              fontSize: denseLevel === 'ultra' ? '0.68rem' : denseLevel === 'compact' ? '0.72rem' : '0.78rem',
              fontWeight: 800,
              letterSpacing: denseLevel === 'ultra' ? '1.2px' : '2px',
              textTransform: 'uppercase'
            }}
          >
            {title}
          </span>

          <span
            style={{
              color: '#FFFFFF',
              fontSize:
                denseLevel === 'ultra'
                  ? 'clamp(0.92rem, 1.15vw, 1.25rem)'
                  : denseLevel === 'compact'
                  ? 'clamp(1.05rem, 1.32vw, 1.42rem)'
                  : 'clamp(1.2rem, 1.55vw, 1.65rem)',
              fontWeight: 900,
              letterSpacing: denseLevel === 'ultra' ? '0.4px' : '1px',
              lineHeight: 1.15,
              marginTop: 2,
              textTransform: 'uppercase',
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {subCategory || serviceName}
          </span>
        </div>

        <div className="card-header-accent-line" />

        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            overflow: 'hidden',
            minHeight: 0
          }}
        >
          {/* Zona Atas (Galeri Foto/Video TikTok atau Antrean 30 Detik) - Terpisah agar tidak pernah menimpa Informasi Layanan */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              overflow: 'hidden'
            }}
          >
            {shouldShowGallery ? (
              <TikTokMediaCarousel
                items={enabledGallery}
                mediaFit={posterFit || 'cover'}
                slideDurationMs={20000}
                onZoomImage={(item) => setZoomItem(item)}
              />
            ) : (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  minHeight: 0,
                  paddingBottom: 6
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8, marginBottom: 4 }}>
                  <BadgeStatus status={isServingActive ? 'DALAM_LAYANAN' : status} isRest={isRest} size="md" />
                </div>

                <QueueDisplay
                  code={code}
                  currentNumber={queueCurrent}
                  nextNumber={queueNext}
                  queueDigits={frame.queueDigits ?? 3}
                  queueFormat={frame.queueFormat ?? ''}
                  isCalling={isCalling}
                />
              </div>
            )}

            <RestOverlay
              active={isInactive}
              status={status === 'TUTUP' || status === 'BACK_OFFICE' ? 'TUTUP' : 'ISTIRAHAT'}
              returnTime={restReturnTime}
            />
          </div>

          {/* Zona Bawah Terkunci: Papan Informasi Layanan Otomatis (Tidak Bisa Ditimpa) */}
          <ServiceInfoBoard
            status={status}
            isRest={isRest}
            restReturnTime={restReturnTime}
            activeService={activeService}
            elapsedSeconds={elapsedServiceSeconds}
            variant="videotron"
            denseLevel={denseLevel}
          />
        </div>
      </div>

      {zoomItem && (
        <div
          onClick={() => setZoomItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            cursor: 'zoom-out'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '92vw',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              background: '#FFFFFF',
              borderRadius: 16,
              padding: 14,
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
          >
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                paddingBottom: 10,
                marginBottom: 10,
                borderBottom: '1.5px solid #E2E8F0'
              }}
            >
              <span style={{ fontWeight: 900, color: '#450A0A', fontSize: '1.05rem', letterSpacing: '0.5px' }}>
                {zoomItem.title || `Galeri ${title}`} — {title} ({subCategory || serviceName})
              </span>
              <button
                type="button"
                onClick={() => setZoomItem(null)}
                style={{
                  background: '#991B1B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '6px 14px',
                  cursor: 'pointer',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                <X size={16} /> Tutup
              </button>
            </div>
            <img
              src={apiClient.resolveAssetUrl(zoomItem.url)}
              alt={zoomItem.title || `Galeri ${title}`}
              style={{
                maxWidth: '100%',
                maxHeight: '80vh',
                objectFit: 'contain',
                borderRadius: 8
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
