import React, { useState, useEffect } from 'react';
import { useVideotron } from '../../context/VideotronContext.jsx';
import { formatQueueNumber } from '../../utils/queueFormatter.js';
import { formatDurationClock } from '../../utils/durationFormatter.js';
import { useServiceTimer } from '../../hooks/useServiceTimer.js';
import { apiClient } from '../../services/apiClient.js';
import { socketClient } from '../../services/socketClient.js';
import { BadgeStatus } from '../atoms/BadgeStatus.jsx';
import { ConfirmModal } from '../molecules/ConfirmModal.jsx';
import { OperatorTicketsList } from '../molecules/OperatorTicketsList.jsx';
import { ServiceInfoBoard } from '../molecules/ServiceInfoBoard.jsx';
import { MediaGalleryManager } from '../molecules/MediaGalleryManager.jsx';
import { TikTokMediaCarousel } from '../molecules/TikTokMediaCarousel.jsx';
import { OptionalMejaPopover } from '../molecules/OptionalMejaPopover.jsx';
import { audioAnnouncer, unlockAudio } from '../../utils/audioAnnouncer.js';
import {
  RotateCcw,
  Coffee,
  CheckCircle,
  Save,
  Sliders,
  ChevronDown,
  ChevronUp,
  Settings2,
  Briefcase,
  Volume2,
  VolumeX,
  Lock,
  Play,
  Square,
  Clock,
  User,
  Users,
  Monitor,
  Scale,
  BellRing,
  ShieldCheck
} from 'lucide-react';

export function OperatorControlPanel({ slug, onLogout }) {
  const {
    frames,
    settings,
    setQueue,
    resetQueue,
    updateFrame,
    setLoketStatus,
    recentCall
  } = useVideotron();

  const frame = frames.find((f) => f.slug === slug);

  const [returnTime, setReturnTime] = useState('13.00 WITA');
  const [manualCurrent, setManualCurrent] = useState('');
  const [manualNext, setManualNext] = useState('');
  const [queueDigits, setQueueDigits] = useState(2);
  const [queueCode, setQueueCode] = useState('A');
  const [queueFormat, setQueueFormat] = useState('');
  const [queueSaveSuccess, setQueueSaveSuccess] = useState(false);
  const [posterFit, setPosterFit] = useState('cover');
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
  const [showManualSetting, setShowManualSetting] = useState(false);
  const [loketTickets, setLoketTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [callingTicketId, setCallingTicketId] = useState(null);
  const [serviceBusy, setServiceBusy] = useState(false);
  const [serviceError, setServiceError] = useState('');
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Ya, Lanjutkan',
    onConfirm: () => {},
    variant: 'warning',
    loading: false
  });
  const [deskAudioEnabled, setDeskAudioEnabled] = useState(() => {
    try {
      return localStorage.getItem('ptsp_desk_audio') === 'true';
    } catch {
      return false;
    }
  });

  const toggleDeskAudio = () => {
    const nextVal = !deskAudioEnabled;
    setDeskAudioEnabled(nextVal);
    try {
      localStorage.setItem('ptsp_desk_audio', String(nextVal));
    } catch {}
    if (nextVal) {
      unlockAudio();
    }
  };

  const activeService = frame?.activeService || null;
  const elapsedServiceSeconds = useServiceTimer(activeService?.startedAt || null);
  const elapsedCallSeconds = useServiceTimer(frame?.lastCalledAt || null);

  useEffect(() => {
    if (!slug) return undefined;

    let mounted = true;
    apiClient
      .getTickets(slug)
      .then((data) => {
        if (mounted) {
          setLoketTickets(Array.isArray(data) ? data : []);
          setTicketsLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setTicketsLoading(false);
      });

    const handleCreated = (ticket) => {
      if (ticket.frameSlug !== slug) return;
      setLoketTickets((prev) => {
        if (prev.some((t) => t.id === ticket.id)) return prev;
        return [ticket, ...prev];
      });
    };

    const handleDeleted = ({ id }) => {
      setLoketTickets((prev) => prev.filter((t) => t.id !== id));
    };

    const handleCleared = ({ frameSlug }) => {
      if (!frameSlug || frameSlug === slug) {
        setLoketTickets([]);
      }
    };

    const handleSynced = ({ slug: syncedSlug, tickets }) => {
      if (syncedSlug === slug && Array.isArray(tickets)) {
        setLoketTickets(tickets);
      }
    };

    const u1 = socketClient.on('ticket:created', handleCreated);
    const u2 = socketClient.on('ticket:deleted', handleDeleted);
    const u3 = socketClient.on('tickets:cleared', handleCleared);
    const u4 = socketClient.on('tickets:synced', handleSynced);

    return () => {
      mounted = false;
      if (typeof u1 === 'function') u1();
      if (typeof u2 === 'function') u2();
      if (typeof u3 === 'function') u3();
      if (typeof u4 === 'function') u4();
    };
  }, [slug]);

  useEffect(() => {
    if (frame) {
      setReturnTime(frame.restReturnTime || '13.00 WITA');
      setManualCurrent(frame.queueCurrent ?? 0);
      setManualNext(frame.queueNext ?? ((frame.queueCurrent ?? 0) + 1));
      setQueueDigits(frame.queueDigits ?? 2);
      setQueueCode(frame.code || 'A');
      setQueueFormat(frame.queueFormat || '');
      setPosterFit(frame.posterFit || 'cover');
    }
  }, [frame]);

  if (!frame) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: '#64748B', fontWeight: 700, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <span>
          {frames.length > 0
            ? `Meja "${slug}" tidak ditemukan atau telah dihapus.`
            : `Memuat data meja PTSP (${slug})...`}
        </span>
        {frames.length > 0 && (
          <a href="/operator/ecourt" className="btn btn-primary" style={{ textDecoration: 'none', padding: '8px 16px', fontSize: '0.84rem' }}>
            Kembali ke MEJA 1 (E-COURT)
          </a>
        )}
      </div>
    );
  }

  const isCalling = recentCall && recentCall.slug === frame.slug;

  const handleJumpCall = async (ticket) => {
    if (!ticket) return;
    unlockAudio();
    setServiceError('');
    setCallingTicketId(ticket.id);
    try {
      const res = await apiClient.jumpCallTicket(frame.slug, ticket.id);
      if (res?.tickets) {
        setLoketTickets(res.tickets);
      }
      if (deskAudioEnabled) {
        audioAnnouncer.enqueueCall({
          visitorName: ticket.visitorName || '',
          code: frame.code || queueCode || 'A',
          num: ticket.ticketNumber,
          digits: frame.queueDigits || queueDigits || 2,
          loketTitle: frame.title || 'Meja',
          serviceName: frame.subCategory || frame.serviceName || ''
        });
      }
    } catch (err) {
      setServiceError(err.message || 'Gagal memanggil antrean.');
    } finally {
      setCallingTicketId(null);
    }
  };

  const handleStartService = async (ticketId = null) => {
    setServiceError('');
    setServiceBusy(true);
    try {
      const res = await apiClient.startLoketService(frame.slug, ticketId);
      if (res?.tickets) {
        setLoketTickets(res.tickets);
      }
    } catch (err) {
      setServiceError(err.message || 'Gagal memulai status layanan.');
    } finally {
      setServiceBusy(false);
    }
  };

  const handleStopService = async () => {
    setServiceError('');
    setServiceBusy(true);
    try {
      const res = await apiClient.stopLoketService(frame.slug);
      if (res?.tickets) {
        setLoketTickets(res.tickets);
      }
    } catch (err) {
      setServiceError(err.message || 'Gagal menghentikan status layanan.');
    } finally {
      setServiceBusy(false);
    }
  };

  const calledOrCurrentTicket =
    loketTickets.find((t) => (t.serviceStatus || 'MENUNGGU') === 'DIPANGGIL') ||
    loketTickets.find(
      (t) =>
        t.ticketNumber === (frame.queueCurrent || 0) &&
        (t.serviceStatus || 'MENUNGGU') !== 'SELESAI'
    ) ||
    null;

  const handleQuickDigitsChange = async (newDigits) => {
    setQueueDigits(newDigits);
    await updateFrame(frame.slug, { queueDigits: newDigits });
    setQueueSaveSuccess(true);
    setTimeout(() => setQueueSaveSuccess(false), 2000);
  };

  const handleManualQueueSave = async (e) => {
    e.preventDefault();
    const curr = parseInt(manualCurrent, 10);
    const nxt = parseInt(manualNext, 10);
    const currentNum = isNaN(curr) ? 0 : curr;
    const nextNum = isNaN(nxt) ? currentNum + 1 : nxt;

    await setQueue(frame.slug, currentNum, nextNum, {
      queueDigits,
      code: queueCode || frame.code,
      queueFormat
    });
    await updateFrame(frame.slug, {
      code: queueCode || frame.code,
      queueDigits,
      queueFormat
    });
    setQueueSaveSuccess(true);
    setTimeout(() => setQueueSaveSuccess(false), 2500);
  };

  const handleResetQueue = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Reset Antrean Meja',
      message: `Yakin ingin mereset nomor antrean ${frame.title} (${frame.code}) menjadi 0?`,
      confirmText: 'Ya, Reset Nomor',
      variant: 'warning',
      onConfirm: () => {
        resetQueue(frame.slug);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  const currentStatus = frame.status || (frame.isRest ? 'ISTIRAHAT' : 'MELAYANI');

  const handleSetStatus = async (newStatus) => {
    let t = returnTime;
    if (newStatus === 'TUTUP') {
      if (!t || t.includes('13.00') || t.includes('Besok')) {
        t = '14.30 WITA';
        setReturnTime(t);
      }
    } else if (newStatus === 'ISTIRAHAT') {
      if (!t || t.includes('14.30') || t.includes('08.00')) {
        t = '13.00 WITA';
        setReturnTime(t);
      }
    }

    if (setLoketStatus) {
      await setLoketStatus(frame.slug, newStatus, t);
    } else {
      await updateFrame(frame.slug, {
        status: newStatus,
        isRest: newStatus !== 'MELAYANI',
        restReturnTime: t
      });
    }
  };

  const handleFitChange = async (newFit) => {
    setPosterFit(newFit);
    await updateFrame(frame.slug, { posterFit: newFit });
  };

  const currentNum = parseInt(frame.queueCurrent, 10) || 0;
  const matchingFinishedTicket =
    currentNum > 0
      ? loketTickets.find(
          (t) => t.ticketNumber === currentNum && (t.serviceStatus || 'MENUNGGU') === 'SELESAI'
        )
      : null;
  const hasActiveQueue = Boolean(activeService) || Boolean(calledOrCurrentTicket) || (currentNum > 0 && !matchingFinishedTicket);
  const currentFormattedQueue = hasActiveQueue
    ? formatQueueNumber(
        frame.code,
        currentNum,
        frame.queueDigits || queueDigits,
        frame.queueFormat || queueFormat
      )
    : '—';

  const heroPersonName = activeService?.visitorName || calledOrCurrentTicket?.visitorName || frame.lastCalledVisitorName || '';
  const heroPhotoUrl = activeService?.photoUrl || calledOrCurrentTicket?.photoUrl || frame.lastCalledPhotoUrl || '';
  const isInactive = frame.isRest || currentStatus === 'ISTIRAHAT' || currentStatus === 'TUTUP' || currentStatus === 'BACK_OFFICE';
  const isBackOfficePreview = currentStatus === 'TUTUP' || currentStatus === 'BACK_OFFICE';
  const isServingActive = Boolean(activeService?.startedAt) && !isInactive;
  const isWithinServiceFaceWindow = isServingActive && elapsedServiceSeconds < 10;
  const serviceStartedMs = activeService?.startedAt ? Date.parse(activeService.startedAt) : NaN;
  const lastCalledMs = frame.lastCalledAt ? Date.parse(frame.lastCalledAt) : NaN;
  const wasRecalledDuringService =
    isServingActive &&
    !isNaN(lastCalledMs) &&
    !isNaN(serviceStartedMs) &&
    lastCalledMs > serviceStartedMs &&
    elapsedCallSeconds < 10;
  const isWithinCallWindow =
    !isInactive &&
    !isServingActive &&
    Boolean(frame.lastCalledAt) &&
    currentNum > 0 &&
    elapsedCallSeconds < 30;
  const enabledGallery = Array.isArray(frame.gallery)
    ? frame.gallery.filter((item) => item && item.enabled !== false && item.url)
    : frame.displayMode === 'poster' && frame.posterUrl
    ? [{ id: `legacy-${frame.slug}`, url: frame.posterUrl, mediaType: 'image', title: 'Poster Meja', enabled: true }]
    : [];
  const shouldShowGalleryPreview =
    enabledGallery.length > 0 &&
    (isInactive ||
      (isServingActive
        ? !isWithinServiceFaceWindow && !wasRecalledDuringService
        : !isWithinCallWindow));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Page Title & Operational Quick Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: '#DBEAFE',
              color: '#1D4ED8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.12)'
            }}
          >
            <Users size={26} />
          </div>
          <div>
            <h1 style={{ fontSize: 'clamp(1.25rem, 2.2vw, 1.65rem)', fontWeight: 900, color: '#0F172A', margin: 0, lineHeight: 1.15 }}>
              {frame.title} &ndash; {frame.subCategory}
            </h1>
            <p style={{ fontSize: '0.86rem', color: '#64748B', fontWeight: 600, margin: '3px 0 0 0' }}>
              {frame.serviceName}
            </p>
          </div>
        </div>

        {/* Status Selector (High-Contrast Segmented Control) + Separated Utility Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div
            role="group"
            aria-label="Status Operasional Meja"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: '#E2E8F0',
              padding: '4px',
              borderRadius: 12,
              border: '1px solid #CBD5E1',
              gap: 4
            }}
          >
            <button
              type="button"
              onClick={() => handleSetStatus('MELAYANI')}
              aria-pressed={currentStatus === 'MELAYANI'}
              style={{
                padding: '8px 14px',
                borderRadius: 9,
                fontSize: '0.82rem',
                fontWeight: 800,
                cursor: 'pointer',
                border: 'none',
                background: currentStatus === 'MELAYANI' ? '#059669' : 'transparent',
                color: currentStatus === 'MELAYANI' ? '#FFFFFF' : '#334155',
                boxShadow: currentStatus === 'MELAYANI' ? '0 3px 10px rgba(5, 150, 105, 0.35)' : 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all 0.16s ease'
              }}
              title="Aktifkan status meja: Melayani"
            >
              <CheckCircle size={15} color={currentStatus === 'MELAYANI' ? '#FFFFFF' : '#059669'} />
              <span>Melayani</span>
            </button>

            <button
              type="button"
              onClick={() => handleSetStatus('ISTIRAHAT')}
              aria-pressed={currentStatus === 'ISTIRAHAT'}
              style={{
                padding: '8px 14px',
                borderRadius: 9,
                fontSize: '0.82rem',
                fontWeight: 800,
                cursor: 'pointer',
                border: 'none',
                background: currentStatus === 'ISTIRAHAT' ? '#D97706' : 'transparent',
                color: currentStatus === 'ISTIRAHAT' ? '#FFFFFF' : '#334155',
                boxShadow: currentStatus === 'ISTIRAHAT' ? '0 3px 10px rgba(217, 119, 6, 0.35)' : 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all 0.16s ease'
              }}
              title="Ubah status meja sementara ke: Istirahat"
            >
              <Coffee size={15} color={currentStatus === 'ISTIRAHAT' ? '#FFFFFF' : '#D97706'} />
              <span>Istirahat</span>
            </button>

            <button
              type="button"
              onClick={() => handleSetStatus('TUTUP')}
              aria-pressed={currentStatus === 'TUTUP'}
              style={{
                padding: '8px 14px',
                borderRadius: 9,
                fontSize: '0.82rem',
                fontWeight: 800,
                cursor: 'pointer',
                border: 'none',
                background: currentStatus === 'TUTUP' ? '#4338CA' : 'transparent',
                color: currentStatus === 'TUTUP' ? '#FFFFFF' : '#334155',
                boxShadow: currentStatus === 'TUTUP' ? '0 3px 10px rgba(67, 56, 202, 0.35)' : 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all 0.16s ease'
              }}
              title="Ubah status meja ke: Back Office / Rapat"
            >
              <Briefcase size={15} color={currentStatus === 'TUTUP' ? '#FFFFFF' : '#4338CA'} />
              <span>Back Office</span>
            </button>
          </div>

          {currentStatus !== 'MELAYANI' && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: '#FFFFFF',
                padding: '5px 10px',
                borderRadius: 10,
                border: `1.5px solid ${currentStatus === 'TUTUP' ? '#818CF8' : '#FBBF24'}`,
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
              }}
            >
              <span style={{ fontSize: '0.75rem', color: currentStatus === 'TUTUP' ? '#3730A3' : '#92400E', fontWeight: 800 }}>
                Kembali:
              </span>
              <input
                type="text"
                value={returnTime}
                onChange={(e) => {
                  setReturnTime(e.target.value);
                  updateFrame(frame.slug, { restReturnTime: e.target.value });
                }}
                placeholder={currentStatus === 'TUTUP' ? '14.30 WITA' : '13.00 WITA'}
                style={{
                  width: 96,
                  height: 28,
                  fontSize: '0.78rem',
                  padding: '2px 8px',
                  borderRadius: 6,
                  border: '1px solid #CBD5E1',
                  fontWeight: 700,
                  outline: 'none',
                  background: '#F8FAFC',
                  color: '#0F172A'
                }}
              />
            </div>
          )}

          <div style={{ width: 1, height: 28, background: '#CBD5E1' }} />

          <button
            type="button"
            onClick={toggleDeskAudio}
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
              border: deskAudioEnabled ? '1.5px solid #2563EB' : '1.5px solid #CBD5E1',
              background: deskAudioEnabled ? '#FFFFFF' : '#F8FAFC',
              color: deskAudioEnabled ? '#1D4ED8' : '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)',
              transition: 'all 0.15s ease'
            }}
            title={deskAudioEnabled ? 'Suara panggilan meja aktif (klik untuk senyapkan)' : 'Suara panggilan meja senyap (klik untuk aktifkan)'}
          >
            {deskAudioEnabled ? <Volume2 size={15} color="#2563EB" /> : <VolumeX size={15} color="#64748B" />}
            <span>{deskAudioEnabled ? 'Suara Aktif' : 'Suara Senyap'}</span>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                fontSize: '0.8rem',
                fontWeight: 800,
                cursor: 'pointer',
                border: '1.5px solid #F87171',
                background: '#FFFFFF',
                color: '#DC2626',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 2px 6px rgba(220, 38, 38, 0.08)',
                transition: 'all 0.15s ease'
              }}
              title="Kunci sesi meja operator ini"
            >
              <Lock size={14} color="#DC2626" />
              <span>Kunci Meja</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Meja Switcher Pills + Quick Optional Meja Control */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
          {frames
            .filter((item) => item.enabled !== false || item.slug === frame.slug)
            .map((item) => {
              const isActive = item.slug === frame.slug;
              const isHiddenOptional = item.enabled === false;
              return (
                <a
                  key={item.slug}
                  href={`/operator/${item.slug}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '9px 14px',
                    borderRadius: 11,
                    textDecoration: 'none',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    background: isActive ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' : '#FFFFFF',
                    color: isActive ? '#FFFFFF' : '#334155',
                    border: isActive ? '1.5px solid #1D4ED8' : isHiddenOptional ? '1.5px dashed #F59E0B' : '1px solid #E2E8F0',
                    boxShadow: isActive ? '0 6px 16px rgba(37, 99, 235, 0.28)' : '0 2px 6px rgba(15, 23, 42, 0.03)',
                    transition: 'all 0.16s ease'
                  }}
                >
                  <Monitor size={15} color={isActive ? '#FFFFFF' : '#64748B'} />
                  <span>{item.isOptional ? `${item.title} (${item.subCategory})` : item.title}</span>
                  {isHiddenOptional ? (
                    <span style={{ fontSize: '0.62rem', background: isActive ? 'rgba(255,255,255,0.22)' : '#FEF3C7', color: isActive ? '#FFFFFF' : '#B45309', padding: '1px 6px', borderRadius: 999 }}>
                      NONAKTIF
                    </span>
                  ) : item.status === 'TUTUP' ? (
                    <span style={{ fontSize: '0.62rem', background: isActive ? 'rgba(255,255,255,0.2)' : '#EEF2FF', color: isActive ? '#FFFFFF' : '#3730A3', padding: '1px 6px', borderRadius: 999 }}>
                      BACK OFFICE
                    </span>
                  ) : item.status === 'ISTIRAHAT' || item.isRest ? (
                    <span style={{ fontSize: '0.62rem', background: isActive ? 'rgba(255,255,255,0.2)' : '#FFFBEB', color: isActive ? '#FFFFFF' : '#B45309', padding: '1px 6px', borderRadius: 999 }}>
                      ISTIRAHAT
                    </span>
                  ) : null}
                </a>
              );
            })}
        </div>

        <div style={{ flexShrink: 0 }}>
          <OptionalMejaPopover frames={frames} currentSlug={frame.slug} />
        </div>
      </div>

      {frame.enabled === false && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 12,
            background: '#FFFBEB',
            border: '1.5px solid #FCD34D',
            color: '#92400E',
            fontSize: '0.82rem',
            fontWeight: 700
          }}
        >
          <span>
            <strong>{frame.title} ({frame.subCategory})</strong> saat ini berstatus <strong>NONAKTIF</strong> (disembunyikan dari Layar Videotron &amp; halaman Ambil Antrean).
          </span>
          <button
            type="button"
            onClick={() => apiClient.setFrameVisibility(frame.slug, true)}
            className="btn btn-primary"
            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
          >
            Aktifkan ke Videotron
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="operator-grid">
        {/* LEFT COLUMN: Hero Active Queue Card + Layani/Stop + Table + Settings */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Hero Soft-Blue Active Queue Card */}
          <div
            style={{
              background: isServingActive
                ? 'linear-gradient(135deg, #ECFDF5 0%, #E0F2FE 100%)'
                : 'linear-gradient(135deg, #EBF3FF 0%, #DFECFF 100%)',
              border: isServingActive ? '1.5px solid #34D399' : '1.5px solid #BFDBFE',
              borderRadius: 18,
              padding: '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              boxShadow: '0 6px 20px rgba(37, 99, 235, 0.08)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
              {/* Left: Photo / Icon + Giant Blue Number + Visitor Name */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, minWidth: 0 }}>
                {heroPhotoUrl ? (
                  <img
                    src={apiClient.resolveAssetUrl(heroPhotoUrl)}
                    alt={heroPersonName || 'Pengunjung'}
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 16,
                      objectFit: 'cover',
                      border: isServingActive ? '3px solid #10B981' : '3px solid #2563EB',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.14)',
                      flexShrink: 0
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 16,
                      background: '#FFFFFF',
                      border: '2px solid #BFDBFE',
                      color: '#2563EB',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)'
                    }}
                  >
                    <User size={34} />
                  </div>
                )}

                <div>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#334155', display: 'block' }}>
                    Nomor Antrean Saat Ini
                  </span>
                  <div
                    style={{
                      fontSize: 'clamp(2.4rem, 4vw, 3.3rem)',
                      fontWeight: 900,
                      color: isServingActive ? '#047857' : '#1D4ED8',
                      lineHeight: 1.05,
                      fontVariantNumeric: 'tabular-nums',
                      letterSpacing: '1px',
                      margin: '2px 0'
                    }}
                  >
                    {activeService?.formattedNumber || currentFormattedQueue}
                  </div>
                  <div style={{ fontSize: '0.88rem', color: '#334155', fontWeight: 600 }}>
                    {heroPersonName ? (
                      <>
                        Atas Nama: <strong style={{ color: '#0F172A' }}>{heroPersonName}</strong>
                      </>
                    ) : (
                      <span style={{ color: '#64748B' }}>Klik masyarakat pada tabel untuk memanggil</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Status Badge + Service Name + Live Stopwatch */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 8,
                  paddingLeft: 20,
                  borderLeft: '1.5px solid rgba(148, 163, 184, 0.35)'
                }}
              >
                <BadgeStatus status={isServingActive ? 'DALAM_LAYANAN' : currentStatus} isRest={frame.isRest} size="md" />
                <div>
                  <div style={{ fontSize: '0.76rem', color: '#64748B', fontWeight: 700 }}>Layanan:</div>
                  <div style={{ fontSize: '1rem', fontWeight: 900, color: '#0F172A' }}>{frame.subCategory}</div>
                </div>
                {isServingActive && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background: '#047857',
                      color: '#FFFFFF',
                      padding: '4px 12px',
                      borderRadius: 999,
                      fontSize: '0.86rem',
                      fontWeight: 900,
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    <Clock size={14} />
                    <span>{formatDurationClock(elapsedServiceSeconds)}</span>
                  </div>
                )}
              </div>
            </div>

            {serviceError && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: '#FEF2F2',
                  border: '1px solid #FCA5A5',
                  color: '#B91C1C',
                  fontSize: '0.8rem',
                  fontWeight: 700
                }}
              >
                {serviceError}
              </div>
            )}

            {/* Service Action Strip: LAYANI / STOP LAYANI (Calling stays in table) */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 12, borderTop: '1px solid rgba(148, 163, 184, 0.25)' }}>
              {activeService ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 700, color: '#065F46' }}>
                    <Clock size={16} />
                    <span>
                      Sedang melayani <strong>{activeService.formattedNumber}</strong> &bull; Waktu berjalan <strong>{formatDurationClock(elapsedServiceSeconds)}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={serviceBusy}
                    onClick={handleStopService}
                    style={{
                      height: 44,
                      padding: '0 22px',
                      borderRadius: 11,
                      border: '1.5px solid #DC2626',
                      background: 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)',
                      color: '#FFFFFF',
                      fontSize: '0.88rem',
                      fontWeight: 900,
                      cursor: serviceBusy ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      boxShadow: '0 6px 14px rgba(220, 38, 38, 0.28)'
                    }}
                  >
                    <Square size={15} fill="#FFFFFF" />
                    <span>{serviceBusy ? 'Menyimpan...' : 'STOP LAYANI (SELESAI)'}</span>
                  </button>
                </>
              ) : hasActiveQueue ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 700, color: '#1E3A8A' }}>
                    <BellRing size={16} color="#2563EB" />
                    <span>
                      Antrean <strong>{calledOrCurrentTicket?.formattedNumber || currentFormattedQueue}</strong> siap dilayani di meja Anda.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={serviceBusy}
                    onClick={() => handleStartService(calledOrCurrentTicket?.id || null)}
                    style={{
                      height: 44,
                      padding: '0 24px',
                      borderRadius: 11,
                      border: '1.5px solid #1D4ED8',
                      background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                      color: '#FFFFFF',
                      fontSize: '0.9rem',
                      fontWeight: 900,
                      cursor: serviceBusy ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      boxShadow: '0 6px 16px rgba(37, 99, 235, 0.3)'
                    }}
                  >
                    <Play size={15} fill="#FFFFFF" />
                    <span>{serviceBusy ? 'Memulai...' : 'LAYANI SEKARANG'}</span>
                  </button>
                </>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>
                  <BellRing size={15} color="#2563EB" />
                  <span>Pilih atau klik baris masyarakat pada tabel di bawah untuk memanggil nomor antrean.</span>
                </div>
              )}
            </div>
          </div>

          {/* Tabel Antrean & Riwayat Layanan */}
          <OperatorTicketsList
            frame={frame}
            settings={settings}
            tickets={loketTickets}
            loading={ticketsLoading}
            onJumpCall={handleJumpCall}
            callingTicketId={callingTicketId}
          />

          {/* Galeri Foto & Video Meja + Format Nomor (Collapsible) */}
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: 16,
              padding: '14px 18px',
              boxShadow: '0 4px 14px rgba(15, 23, 42, 0.03)'
            }}
          >
            <button
              type="button"
              onClick={() => setShowSettingsDrawer(!showSettingsDrawer)}
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#0F172A'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Settings2 size={18} color="#2563EB" />
                <span style={{ fontSize: '0.92rem', fontWeight: 900 }}>
                  Galeri Foto &amp; Video Meja &amp; Format Nomor Antrean
                </span>
                <span
                  style={{
                    background: enabledGallery.length > 0 ? '#EFF6FF' : '#F1F5F9',
                    color: enabledGallery.length > 0 ? '#1D4ED8' : '#64748B',
                    border: `1px solid ${enabledGallery.length > 0 ? '#93C5FD' : '#CBD5E1'}`,
                    borderRadius: 999,
                    padding: '2px 9px',
                    fontSize: '0.7rem',
                    fontWeight: 800
                  }}
                >
                  {enabledGallery.length} Media Aktif
                </span>
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', fontWeight: 700, color: '#64748B' }}>
                <span>{showSettingsDrawer ? 'Tutup' : 'Buka Galeri & Pengaturan'}</span>
                {showSettingsDrawer ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </button>

            {showSettingsDrawer && (
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Galeri Foto & Video dengan Ceklis */}
                <MediaGalleryManager
                  frame={frame}
                  posterFit={posterFit}
                  onFitChange={handleFitChange}
                />

                {/* Format & Manual Queue Controls */}
                <div style={{ paddingTop: 12, borderTop: '1px solid #F1F5F9' }}>
                  <button
                    type="button"
                    onClick={() => setShowManualSetting(!showManualSetting)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#475569',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 0'
                    }}
                  >
                    <Sliders size={14} color="#2563EB" />
                    <span>{showManualSetting ? 'Tutup Pengaturan Format & Reset Nomor' : 'Atur Format Digit (A-01 / A-001), Nomor Manual & Reset'}</span>
                    {showManualSetting ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {showManualSetting && (
                    <div
                      style={{
                        marginTop: 10,
                        padding: '14px',
                        background: '#F8FAFC',
                        borderRadius: 10,
                        border: '1px solid #E2E8F0',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {[2, 3, 1].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleQuickDigitsChange(d)}
                            style={{
                              padding: '6px 14px',
                              borderRadius: 8,
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              border: (frame.queueDigits ?? queueDigits) === d ? '2px solid #2563EB' : '1px solid #CBD5E1',
                              background: (frame.queueDigits ?? queueDigits) === d ? '#EFF6FF' : '#FFFFFF',
                              color: (frame.queueDigits ?? queueDigits) === d ? '#1D4ED8' : '#475569'
                            }}
                          >
                            {d} Digit (cth: {frame.code || 'A'}-{String(1).padStart(d, '0')})
                          </button>
                        ))}
                      </div>

                      <form onSubmit={handleManualQueueSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10 }}>
                          <div>
                            <label style={{ fontSize: '0.73rem', color: '#475569', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                              Kode Meja
                            </label>
                            <input
                              type="text"
                              value={queueCode}
                              onChange={(e) => setQueueCode(e.target.value.toUpperCase())}
                              maxLength={4}
                              className="form-input"
                              style={{ height: 36, fontSize: '0.85rem', fontWeight: 800, textAlign: 'center' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.73rem', color: '#475569', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                              Nomor Aktif
                            </label>
                            <input
                              type="number"
                              value={manualCurrent}
                              onChange={(e) => {
                                setManualCurrent(e.target.value);
                                const num = parseInt(e.target.value, 10);
                                if (!isNaN(num)) setManualNext(num + 1);
                              }}
                              className="form-input"
                              style={{ height: 36, fontSize: '0.85rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.73rem', color: '#475569', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                              Nomor Berikutnya
                            </label>
                            <input
                              type="number"
                              value={manualNext}
                              onChange={(e) => setManualNext(e.target.value)}
                              className="form-input"
                              style={{ height: 36, fontSize: '0.85rem' }}
                            />
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="submit"
                            className="btn btn-emerald"
                            style={{ padding: '7px 14px', height: 34, fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 5 }}
                          >
                            <Save size={14} />
                            <span>Simpan Format &amp; Nomor</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleResetQueue}
                            className="btn btn-danger"
                            style={{ padding: '7px 12px', height: 34, fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4 }}
                          >
                            <RotateCcw size={13} />
                            <span>Reset Nomor (0)</span>
                          </button>
                          {queueSaveSuccess && (
                            <span style={{ fontSize: '0.78rem', color: '#047857', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <CheckCircle size={14} /> Format tersimpan!
                            </span>
                          )}
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Sleek Navy/White Live Preview Card (Matching Reference Mockup) */}
        <div style={{ position: 'sticky', top: 82 }}>
          <div
            className={isCalling ? 'calling-pulse' : ''}
            style={{
              background: '#FFFFFF',
              borderRadius: 20,
              overflow: 'hidden',
              border: '1px solid #E2E8F0',
              boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)'
            }}
          >
            {/* Deep Court Navy Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0D264D 0%, #163A70 100%)',
                padding: '20px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12
              }}
            >
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#5EEAD4', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                  {frame.title}
                </div>
                <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#FFFFFF', lineHeight: 1.15, marginTop: 2 }}>
                  {frame.subCategory}
                </div>
              </div>
              <Scale size={36} color="rgba(255,255,255,0.9)" strokeWidth={1.8} />
            </div>

            {/* White Body */}
            <div style={{ padding: '20px 20px 20px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              {shouldShowGalleryPreview ? (
                <div style={{ width: '100%', height: 260, borderRadius: 12, overflow: 'hidden', border: '1px solid #E2E8F0', background: '#0F172A', display: 'flex', flexDirection: 'column' }}>
                  {isInactive && (
                    <div
                      style={{
                        flexShrink: 0,
                        background: isBackOfficePreview
                          ? 'linear-gradient(90deg, #312E81 0%, #4338CA 100%)'
                          : 'linear-gradient(90deg, #B45309 0%, #D97706 100%)',
                        color: '#FFFFFF',
                        padding: '5px 8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexWrap: 'wrap',
                        gap: 6,
                        fontSize: '0.68rem',
                        fontWeight: 900
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {isBackOfficePreview ? <Briefcase size={12} /> : <Coffee size={12} />}
                        <span>{isBackOfficePreview ? 'BACK OFFICE / RAPAT' : 'SEDANG ISTIRAHAT'}</span>
                      </span>
                      <span style={{ background: 'rgba(255,255,255,0.18)', color: '#FEF08A', padding: '1px 6px', borderRadius: 999, fontSize: '0.64rem' }}>
                        Kembali {frame.restReturnTime || (isBackOfficePreview ? '14.30 WITA' : '13.00 WITA')}
                      </span>
                    </div>
                  )}
                  <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
                    <TikTokMediaCarousel
                      items={enabledGallery}
                      mediaFit={frame.posterFit || 'cover'}
                      slideDurationMs={20000}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <BadgeStatus status={isServingActive ? 'DALAM_LAYANAN' : currentStatus} isRest={frame.isRest} size="md" />

                  {hasActiveQueue && !isInactive && heroPhotoUrl && (
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        maxWidth: 210,
                        aspectRatio: '4 / 3',
                        borderRadius: 14,
                        overflow: 'hidden',
                        border: isServingActive
                          ? '2.5px solid #10B981'
                          : isCalling
                          ? '2.5px solid #F59E0B'
                          : '2px solid #CBD5E1',
                        boxShadow: '0 6px 16px rgba(15, 23, 42, 0.14)',
                        background: '#0F172A'
                      }}
                    >
                      <img
                        src={apiClient.resolveAssetUrl(heroPhotoUrl)}
                        alt={heroPersonName ? `Swafoto ${heroPersonName}` : 'Swafoto Pengambil Antrean'}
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
                          top: 7,
                          left: 7,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: isServingActive ? 'rgba(5, 150, 105, 0.92)' : 'rgba(15, 23, 42, 0.82)',
                          color: '#FFFFFF',
                          fontSize: '0.62rem',
                          fontWeight: 800,
                          letterSpacing: '0.4px',
                          textTransform: 'uppercase'
                        }}
                      >
                        <ShieldCheck size={11} />
                        <span>Verifikasi Wajah</span>
                      </div>
                      {heroPersonName && (
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            padding: '16px 8px 6px 8px',
                            background: 'linear-gradient(180deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.88) 100%)',
                            color: '#FFFFFF',
                            textAlign: 'center',
                            fontSize: '0.8rem',
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {heroPersonName}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ textAlign: 'center', marginTop: 2 }}>
                    <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#64748B' }}>
                      Nomor Antrean
                    </div>
                    <div
                      style={{
                        fontSize: '3.4rem',
                        fontWeight: 900,
                        color: '#0F172A',
                        lineHeight: 1.08,
                        fontVariantNumeric: 'tabular-nums',
                        letterSpacing: '1px',
                        marginTop: 4
                      }}
                    >
                      {activeService?.formattedNumber || currentFormattedQueue}
                    </div>
                  </div>

                  {!isServingActive && !isInactive && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: '#475569', fontWeight: 700 }}>
                      <Clock size={14} color="#64748B" />
                      <span>Berikutnya: <strong style={{ color: '#1D4ED8' }}>{formatQueueNumber(frame.code, frame.queueNext || (frame.queueCurrent || 0) + 1, frame.queueDigits || queueDigits, frame.queueFormat || queueFormat)}</strong></span>
                    </div>
                  )}
                </>
              )}

              {/* Papan Informasi Layanan Otomatis Terkunci (Tidak Bisa Ditimpa Poster maupun Teks Manual) */}
              <ServiceInfoBoard
                status={currentStatus}
                isRest={frame.isRest}
                restReturnTime={frame.restReturnTime}
                activeService={activeService}
                elapsedSeconds={elapsedServiceSeconds}
                variant="dashboard"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Pop-Up Modal Konfirmasi */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        variant={confirmModal.variant}
        loading={confirmModal.loading}
      />
    </div>
  );
}
