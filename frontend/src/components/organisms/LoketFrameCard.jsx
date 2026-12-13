import React, { useState, useEffect } from 'react';
import { BadgeStatus } from '../atoms/BadgeStatus.jsx';
import { QueueDisplay } from '../molecules/QueueDisplay.jsx';
import { RestOverlay } from '../molecules/RestOverlay.jsx';
import { ServiceInfoBoard } from '../molecules/ServiceInfoBoard.jsx';
import { TikTokMediaCarousel } from '../molecules/TikTokMediaCarousel.jsx';
import { apiClient } from '../../services/apiClient.js';
import { useServiceTimer } from '../../hooks/useServiceTimer.js';
import { X, Coffee, Briefcase, ShieldCheck } from 'lucide-react';

export function LoketFrameCard({
  frame,
  isCalling = false,
  denseLevel = 'normal'
}) {
  const [zoomItem, setZoomItem] = useState(null);
  const [photoLoadError, setPhotoLoadError] = useState(false);
  const elapsedServiceSeconds = useServiceTimer(frame?.activeService?.startedAt || null);
  const elapsedCallSeconds = useServiceTimer(frame?.lastCalledAt || null);

  const rawDisplayPhotoUrl =
    frame && (Number(frame.queueCurrent) || 0) > 0
      ? frame.activeService?.startedAt
        ? frame.activeService?.photoUrl || frame.lastCalledPhotoUrl || ''
        : frame.lastCalledPhotoUrl || ''
      : '';

  useEffect(() => {
    setPhotoLoadError(false);
  }, [rawDisplayPhotoUrl]);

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
    lastCalledAt = null,
    lastCalledVisitorName = '',
    lastCalledPhotoUrl = ''
  } = frame;

  const enabledGallery = Array.isArray(gallery)
    ? gallery.filter((item) => item && item.url && item.enabled !== false)
    : displayMode === 'poster' && posterUrl
      ? [{ id: 'legacy-poster', url: posterUrl, mediaType: 'image', enabled: true, title: 'Poster Layanan' }]
      : [];

  const isInactive = isRest || status === 'ISTIRAHAT' || status === 'TUTUP' || status === 'BACK_OFFICE';
  const isBackOffice = status === 'TUTUP' || status === 'BACK_OFFICE';
  const isServingActive = Boolean(activeService?.startedAt) && !isInactive;
  const isWithinServiceFaceWindow = isServingActive && elapsedServiceSeconds < 10;
  const serviceStartedMs = activeService?.startedAt ? Date.parse(activeService.startedAt) : NaN;
  const lastCalledMs = lastCalledAt ? Date.parse(lastCalledAt) : NaN;
  const wasRecalledDuringService =
    isServingActive &&
    !isNaN(lastCalledMs) &&
    !isNaN(serviceStartedMs) &&
    lastCalledMs > serviceStartedMs &&
    elapsedCallSeconds < 10;
  const isWithinCallWindow =
    !isInactive &&
    !isServingActive &&
    Boolean(lastCalledAt) &&
    (Number(queueCurrent) || 0) > 0 &&
    elapsedCallSeconds < 30;
  const shouldShowGallery =
    enabledGallery.length > 0 &&
    (isInactive ||
      (isServingActive
        ? !isWithinServiceFaceWindow && !wasRecalledDuringService
        : !isWithinCallWindow));

  const hasActiveQueue = (Number(queueCurrent) || 0) > 0;
  const activeServiceMatchesQueue =
    isServingActive &&
    Number(activeService?.ticketNumber || 0) === (Number(queueCurrent) || 0);
  const displayPhotoUrl =
    !isInactive && hasActiveQueue
      ? activeServiceMatchesQueue
        ? activeService?.photoUrl || lastCalledPhotoUrl || ''
        : lastCalledPhotoUrl || ''
      : '';
  const displayVisitorName =
    !isInactive && hasActiveQueue
      ? activeServiceMatchesQueue
        ? activeService?.visitorName || lastCalledVisitorName || ''
        : lastCalledVisitorName || ''
      : '';
  const showSelfieCard = Boolean(displayPhotoUrl) && !photoLoadError;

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
              <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {isInactive && (
                  <div
                    style={{
                      flexShrink: 0,
                      background: isBackOffice
                        ? 'linear-gradient(90deg, #312E81 0%, #4338CA 100%)'
                        : 'linear-gradient(90deg, #B45309 0%, #D97706 100%)',
                      color: '#FFFFFF',
                      padding: denseLevel === 'ultra' ? '5px 6px' : '6px 10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexWrap: 'wrap',
                      gap: denseLevel === 'ultra' ? 4 : 6,
                      textAlign: 'center',
                      borderBottom: isBackOffice ? '1.5px solid #818CF8' : '1.5px solid #FDE047',
                      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.25)',
                      zIndex: 6
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: denseLevel === 'ultra' ? '0.62rem' : denseLevel === 'compact' ? '0.68rem' : '0.74rem',
                        fontWeight: 900,
                        letterSpacing: '0.4px'
                      }}
                    >
                      {isBackOffice ? <Briefcase size={denseLevel === 'ultra' ? 11 : 13} /> : <Coffee size={denseLevel === 'ultra' ? 11 : 13} />}
                      <span>{isBackOffice ? 'BACK OFFICE / RAPAT' : 'SEDANG ISTIRAHAT'}</span>
                    </span>
                    <span
                      style={{
                        background: 'rgba(255, 255, 255, 0.18)',
                        color: '#FEF08A',
                        padding: '1px 7px',
                        borderRadius: 999,
                        fontSize: denseLevel === 'ultra' ? '0.6rem' : '0.66rem',
                        fontWeight: 800,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {denseLevel === 'ultra'
                        ? restReturnTime || (isBackOffice ? '14.30 WITA' : '13.00 WITA')
                        : `Kembali ${restReturnTime || (isBackOffice ? '14.30 WITA' : '13.00 WITA')}`}
                    </span>
                  </div>
                )}

                <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
                  <TikTokMediaCarousel
                    items={enabledGallery}
                    mediaFit={posterFit || 'cover'}
                    slideDurationMs={20000}
                    onZoomImage={(item) => setZoomItem(item)}
                  />
                </div>
              </div>
            ) : (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: showSelfieCard ? 'space-between' : 'center',
                  minHeight: 0,
                  paddingBottom: showSelfieCard ? 4 : 6,
                  gap: showSelfieCard ? (denseLevel === 'ultra' ? 3 : 4) : 0
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    marginTop: showSelfieCard ? 6 : 8,
                    marginBottom: showSelfieCard ? 0 : 4,
                    flexShrink: 0
                  }}
                >
                  <BadgeStatus status={isServingActive ? 'DALAM_LAYANAN' : status} isRest={isRest} size="md" />
                </div>

                {showSelfieCard && (
                  <div
                    className={`visitor-selfie-wrapper ${isCalling ? 'is-calling' : ''}`}
                    style={{
                      flex: '1 1 0%',
                      minHeight: 0,
                      width: '100%',
                      padding: denseLevel === 'ultra' ? '2px 6px' : '2px 10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setZoomItem({
                          url: displayPhotoUrl,
                          title: displayVisitorName
                            ? `Swafoto Pengambil Antrean — ${displayVisitorName}`
                            : 'Swafoto Pengambil Antrean'
                        })
                      }
                      className={`visitor-selfie-frame ${isCalling ? 'is-calling' : ''} ${isServingActive ? 'is-serving' : ''}`}
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: '100%',
                        maxHeight: denseLevel === 'ultra' ? 168 : denseLevel === 'compact' ? 196 : 228,
                        borderRadius: 12,
                        overflow: 'hidden',
                        padding: 0,
                        background: '#0F172A',
                        cursor: 'zoom-in',
                        display: 'block'
                      }}
                      title="Swafoto resmi pengambil antrean (klik untuk perbesar)"
                    >
                      <img
                        src={apiClient.resolveAssetUrl(displayPhotoUrl)}
                        alt={displayVisitorName ? `Swafoto ${displayVisitorName}` : 'Swafoto Pengambil Antrean'}
                        onError={() => setPhotoLoadError(true)}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: 'center 20%',
                          display: 'block'
                        }}
                      />

                      <div
                        style={{
                          position: 'absolute',
                          top: 6,
                          left: 6,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: denseLevel === 'ultra' ? '2px 6px' : '2px 8px',
                          borderRadius: 999,
                          background: isCalling
                            ? 'rgba(220, 38, 38, 0.92)'
                            : isServingActive
                            ? 'rgba(5, 150, 105, 0.92)'
                            : 'rgba(15, 23, 42, 0.8)',
                          color: '#FFFFFF',
                          fontSize: denseLevel === 'ultra' ? '0.56rem' : '0.62rem',
                          fontWeight: 800,
                          letterSpacing: '0.4px',
                          textTransform: 'uppercase',
                          backdropFilter: 'blur(4px)',
                          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.28)'
                        }}
                      >
                        <ShieldCheck size={denseLevel === 'ultra' ? 10 : 11} />
                        <span>{denseLevel === 'ultra' ? 'SWAFOTO' : 'VERIFIKASI WAJAH'}</span>
                      </div>

                      {displayVisitorName && (
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            padding: denseLevel === 'ultra' ? '14px 6px 5px 6px' : '18px 8px 6px 8px',
                            background: 'linear-gradient(180deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.88) 100%)',
                            color: '#FFFFFF',
                            textAlign: 'center'
                          }}
                        >
                          <div
                            style={{
                              fontSize: denseLevel === 'ultra' ? '0.7rem' : denseLevel === 'compact' ? '0.78rem' : '0.84rem',
                              fontWeight: 900,
                              lineHeight: 1.15,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              textShadow: '0 1px 3px rgba(0,0,0,0.6)'
                            }}
                          >
                            {displayVisitorName}
                          </div>
                        </div>
                      )}
                    </button>
                  </div>
                )}

                <QueueDisplay
                  code={code}
                  currentNumber={queueCurrent}
                  nextNumber={queueNext}
                  queueDigits={frame.queueDigits ?? 2}
                  queueFormat={frame.queueFormat ?? ''}
                  isCalling={isCalling}
                  compact={showSelfieCard}
                />
              </div>
            )}

            <RestOverlay
              active={isInactive && !shouldShowGallery}
              status={isBackOffice ? 'TUTUP' : 'ISTIRAHAT'}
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
