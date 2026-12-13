import React, { useState, useEffect, useRef } from 'react';
import { useVideotron } from '../../context/VideotronContext.jsx';
import { VideotronLayout } from '../templates/VideotronLayout.jsx';
import { LoketFrameCard } from '../organisms/LoketFrameCard.jsx';
import { Spinner } from '../atoms/Spinner.jsx';
import { socketClient } from '../../services/socketClient.js';
import { apiClient } from '../../services/apiClient.js';
import { audioAnnouncer, unlockAudio } from '../../utils/audioAnnouncer.js';
import { Volume2, VolumeX, BellRing } from 'lucide-react';

export function DisplayPage() {
  const { frames, settings, loading, recentCall } = useVideotron();
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState(null);
  const announcementIdRef = useRef(0);
  const hideBannerTimerRef = useRef(null);

  // Fungsi untuk mengaktifkan izin audio di peramban (Browser Autoplay Unlock)
  const handleUnlockAudio = (playConfirmBeep = false) => {
    try {
      unlockAudio({ playConfirmBeep });
      setAudioUnlocked(true);
    } catch (e) {
      console.debug('[Audio] Unlock error:', e);
    }
  };

  useEffect(() => {
    // Buka kunci audio otomatis saat pengguna pertama kali klik/sentuh layar di mana saja
    const handleFirstInteraction = () => {
      handleUnlockAudio();
    };
    window.addEventListener('click', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    window.addEventListener('touchstart', handleFirstInteraction, { once: true });

    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
    };
  }, []);

  useEffect(() => {
    // Dengarkan event panggilan antrean langsung dari socket
    const handleQueueCalled = ({ slug, frame, visitorName, photoUrl }) => {
      if (!frame) return;
      const calledVisitorName =
        visitorName || frame.lastCalledVisitorName || frame.activeService?.visitorName || '';
      const calledPhotoUrl =
        photoUrl || frame.lastCalledPhotoUrl || frame.activeService?.photoUrl || '';

      const callId = ++announcementIdRef.current;
      const announcementPayload = {
        id: callId,
        slug,
        visitorName: calledVisitorName,
        photoUrl: calledPhotoUrl,
        code: frame.code || 'A',
        num: frame.queueCurrent || 0,
        title: frame.title || 'MEJA',
        serviceName: frame.subCategory || frame.serviceName || ''
      };

      const showBanner = () => {
        if (hideBannerTimerRef.current) {
          clearTimeout(hideBannerTimerRef.current);
          hideBannerTimerRef.current = null;
        }
        setActiveAnnouncement(announcementPayload);
      };

      const scheduleHideBanner = (delayMs = 1000) => {
        if (hideBannerTimerRef.current) {
          clearTimeout(hideBannerTimerRef.current);
        }
        hideBannerTimerRef.current = setTimeout(() => {
          setActiveAnnouncement((prev) => (prev && prev.id === callId ? null : prev));
        }, delayMs);
      };

      if (!audioAnnouncer.isAudioEnabled()) {
        // Jika suara TV sedang disenyapkan, tetap tampilkan banner visual 4 detik
        showBanner();
        scheduleHideBanner(4000);
        return;
      }

      // Sinkronkan banner dengan antrean audio agar 2 panggilan berdekatan tidak saling menghapus
      if (!audioAnnouncer.isProcessing && audioAnnouncer.queue.length === 0) {
        showBanner();
      }

      audioAnnouncer.enqueueCall({
        visitorName: calledVisitorName,
        code: frame.code || 'A',
        num: frame.queueCurrent || 0,
        digits: frame.queueDigits || 2,
        loketTitle: frame.title || 'Meja 1',
        serviceName: frame.subCategory || frame.serviceName || '',
        onStart: () => {
          showBanner();
        },
        onEnd: () => {
          scheduleHideBanner(1000);
        }
      });
    };

    const unsubCalled = socketClient.on('queue:called', handleQueueCalled);
    return () => {
      if (typeof unsubCalled === 'function') unsubCalled();
      if (hideBannerTimerRef.current) clearTimeout(hideBannerTimerRef.current);
    };
  }, []);

  const toggleMute = (e) => {
    e.stopPropagation();
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    audioAnnouncer.setAudioEnabled(!nextMute);
    if (!audioUnlocked) {
      handleUnlockAudio();
    }
  };

  if (loading && (!frames || frames.length === 0)) {
    return (
      <div
        style={{
          width: '100vw',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0a0f1d'
        }}
      >
        <Spinner size={48} text="Menyiapkan Sistem Informasi Videotron PTSP..." />
      </div>
    );
  }

  const visibleFrames = (frames || []).filter((f) => f.enabled !== false);
  const denseLevel = visibleFrames.length >= 7 ? 'ultra' : visibleFrames.length === 6 ? 'compact' : 'normal';

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: '100vh' }}>
      <VideotronLayout settings={settings} frameCount={visibleFrames.length} frames={visibleFrames}>
        {visibleFrames.map((frame) => {
          const isCalling = recentCall && recentCall.slug === frame.slug;
          return (
            <LoketFrameCard
              key={frame.slug || frame.id}
              frame={frame}
              isCalling={isCalling}
              denseLevel={denseLevel}
            />
          );
        })}
      </VideotronLayout>

      {/* Floating Audio Status Pill in Safe Top-Left Corner (Never overlaps Meja cards) */}
      <div
        style={{
          position: 'fixed',
          top: 10,
          left: 14,
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          pointerEvents: 'auto'
        }}
      >
        {!audioUnlocked ? (
          <button
            type="button"
            onClick={() => handleUnlockAudio(true)}
            style={{
              padding: '8px 16px',
              borderRadius: 20,
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              color: '#FFFFFF',
              border: '2px solid #FDE047',
              boxShadow: '0 4px 15px rgba(217, 119, 6, 0.45)',
              fontSize: '0.78rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              cursor: 'pointer',
              animation: 'pulse 2s infinite'
            }}
            title="Klik untuk mengaktifkan pemutaran suara panggilan antrean di TV ini"
          >
            <BellRing size={15} />
            <span>Klik Layar untuk Aktifkan Suara Panggilan</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleMute}
            style={{
              padding: '6px 14px',
              borderRadius: 20,
              background: isMuted ? 'rgba(239, 68, 68, 0.9)' : 'rgba(16, 185, 129, 0.9)',
              color: '#FFFFFF',
              border: isMuted ? '1.5px solid #F87171' : '1.5px solid #34D399',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              fontSize: '0.74rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              backdropFilter: 'blur(4px)',
              transition: 'all 0.2s ease'
            }}
            title={isMuted ? 'Suara dinonaktifkan (Klik untuk bunyikan)' : 'Suara aktif (Klik untuk senyapkan)'}
          >
            {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            <span>{isMuted ? 'Suara Senyap' : 'Suara Aktif'}</span>
          </button>
        )}
      </div>

      {/* Visual Live Calling Banner Overlay on Screen during Active Speech Announcement */}
      {activeAnnouncement && (
        <div
          style={{
            position: 'fixed',
            top: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 99999,
            background: 'linear-gradient(135deg, #7F1D1D 0%, #450A0A 100%)',
            border: '2.5px solid #FDE047',
            borderRadius: activeAnnouncement.photoUrl ? 20 : 50,
            padding: activeAnnouncement.photoUrl ? '10px 24px 10px 12px' : '10px 28px',
            color: '#FFFFFF',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(253, 224, 71, 0.4)',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            maxWidth: '92vw',
            animation: 'slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          {activeAnnouncement.photoUrl ? (
            <img
              src={apiClient.resolveAssetUrl(activeAnnouncement.photoUrl)}
              alt={activeAnnouncement.visitorName ? `Swafoto ${activeAnnouncement.visitorName}` : 'Swafoto Pengambil Antrean'}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                objectFit: 'cover',
                objectPosition: 'center 20%',
                border: '2.5px solid #FDE047',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
                flexShrink: 0,
                background: '#0F172A'
              }}
            />
          ) : (
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: '#FDE047',
                color: '#450A0A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                animation: 'spin-slow 4s linear infinite'
              }}
            >
              <BellRing size={18} />
            </div>
          )}
          <div>
            <span style={{ fontSize: '0.78rem', color: '#FDE047', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
              Panggilan Sedang Berlangsung:
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#FFFFFF', letterSpacing: '0.5px' }}>
              {activeAnnouncement.visitorName
                ? `Atas Nama ${activeAnnouncement.visitorName} \u2022 ${activeAnnouncement.title}${activeAnnouncement.serviceName ? ` (${activeAnnouncement.serviceName})` : ''}`
                : `Nomor ${activeAnnouncement.code}-${String(activeAnnouncement.num).padStart(2, '0')} \u2022 ${activeAnnouncement.title}`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
