import React, { useState, useEffect, useRef } from 'react';
import { useVideotron } from '../../context/VideotronContext.jsx';
import { apiClient } from '../../services/apiClient.js';
import { printThermalTicket } from '../../utils/ticketPrinter.js';
import { ClockText } from '../atoms/ClockText.jsx';
import { Spinner } from '../atoms/Spinner.jsx';
import { SelfieCaptureBox } from '../molecules/SelfieCaptureBox.jsx';
import {
  User,
  Phone,
  CheckCircle2,
  Printer,
  RotateCcw,
  Ticket,
  AlertCircle,
  Sparkles,
  X
} from 'lucide-react';

const LOKET_THEMES = {
  ecourt: {
    accent: '#059669',
    softBg: '#ECFDF5',
    border: '#10B981',
    badgeBg: '#047857'
  },
  pidana: {
    accent: '#DC2626',
    softBg: '#FEF2F2',
    border: '#EF4444',
    badgeBg: '#991B1B'
  },
  perdata: {
    accent: '#2563EB',
    softBg: '#EFF6FF',
    border: '#3B82F6',
    badgeBg: '#1D4ED8'
  },
  umum: {
    accent: '#D97706',
    softBg: '#FFFBEB',
    border: '#F59E0B',
    badgeBg: '#B45309'
  },
  hukum: {
    accent: '#7C3AED',
    softBg: '#F5F3FF',
    border: '#8B5CF6',
    badgeBg: '#6D28D9'
  },
  posbakum: {
    accent: '#0D9488',
    softBg: '#F0FDFA',
    border: '#14B8A6',
    badgeBg: '#0F766E'
  },
  btn: {
    accent: '#EA580C',
    softBg: '#FFF7ED',
    border: '#F97316',
    badgeBg: '#C2410C'
  }
};

const CUSTOM_THEMES = [
  { accent: '#0284C7', softBg: '#F0F9FF', border: '#38BDF8', badgeBg: '#0369A1' },
  { accent: '#DB2777', softBg: '#FDF2F8', border: '#F472B6', badgeBg: '#BE185D' },
  { accent: '#4F46E5', softBg: '#EEF2FF', border: '#818CF8', badgeBg: '#4338CA' }
];

const DEFAULT_THEME = {
  accent: '#991B1B',
  softBg: '#FFF1F2',
  border: '#DC2626',
  badgeBg: '#991B1B'
};

const AUTO_RESET_SECONDS = 25;

export function SelfServiceQueuePage() {
  const { frames, settings, loading } = useVideotron();

  const [visitorName, setVisitorName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [selfieFile, setSelfieFile] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState('');
  const [selectedSlug, setSelectedSlug] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdTicket, setCreatedTicket] = useState(null);
  const [countdown, setCountdown] = useState(AUTO_RESET_SECONDS);
  const [countdownPaused, setCountdownPaused] = useState(false);
  const [printedOnce, setPrintedOnce] = useState(false);

  const nameInputRef = useRef(null);

  const logoUrl = settings?.logoUrl
    ? apiClient.resolveAssetUrl(settings.logoUrl)
    : apiClient.resolveAssetUrl('/uploads/logo-pn-sungguminasa.png');

  useEffect(() => {
    return () => {
      if (selfiePreview) {
        URL.revokeObjectURL(selfiePreview);
      }
    };
  }, [selfiePreview]);

  useEffect(() => {
    if (!createdTicket || countdownPaused) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setCreatedTicket(null);
          setVisitorName('');
          setWhatsapp('');
          setSelfieFile(null);
          setSelfiePreview('');
          setSelectedSlug('');
          setErrorMsg('');
          setPrintedOnce(false);
          setCountdownPaused(false);
          return AUTO_RESET_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [createdTicket, countdownPaused]);

  const handleResetForm = () => {
    setCreatedTicket(null);
    setVisitorName('');
    setWhatsapp('');
    setSelfieFile(null);
    setSelfiePreview('');
    setSelectedSlug('');
    setErrorMsg('');
    setPrintedOnce(false);
    setCountdown(AUTO_RESET_SECONDS);
    setCountdownPaused(false);
    setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);
  };

  const handleWaChange = (e) => {
    const raw = e.target.value;
    const cleaned = raw.startsWith('+')
      ? `+${raw.slice(1).replace(/\D/g, '')}`
      : raw.replace(/\D/g, '');
    setWhatsapp(cleaned.slice(0, 16));
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = visitorName.trim();
    const waDigits = whatsapp.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setErrorMsg('Mohon masukkan Nama Lengkap Anda terlebih dahulu.');
      nameInputRef.current?.focus();
      return;
    }

    if (waDigits.length < 8) {
      setErrorMsg('Mohon masukkan Nomor WhatsApp yang aktif (minimal 8 digit angka, contoh: 081234567890).');
      return;
    }

    if (!selfieFile) {
      setErrorMsg('Mohon ambil Swafoto Anda terlebih dahulu sebelum mengambil nomor antrean.');
      return;
    }

    if (!selectedSlug) {
      setErrorMsg('Mohon sentuh salah satu Tujuan Layanan di bawah sebelum melanjutkan.');
      return;
    }

    setSubmitting(true);
    try {
      const uploadRes = await apiClient.uploadImage(selfieFile, { type: 'visitor_selfie' });
      const ticket = await apiClient.createTicket({
        visitorName: cleanName,
        whatsapp,
        frameSlug: selectedSlug,
        photoUrl: uploadRes?.url || ''
      });
      setCreatedTicket(ticket);
      setCountdown(AUTO_RESET_SECONDS);
      setCountdownPaused(false);
      setPrintedOnce(false);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal mengambil nomor antrean. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    if (!createdTicket) return;
    setPrintedOnce(true);
    setCountdownPaused(false);
    setCountdown(12);
    printThermalTicket(createdTicket, settings);
  };

  const visibleFrames = (frames || []).filter((f) => f.enabled !== false);
  const selectedFrame = visibleFrames.find((f) => f.slug === selectedSlug);
  const canSubmit =
    visitorName.trim().length >= 2 &&
    whatsapp.replace(/\D/g, '').length >= 8 &&
    Boolean(selfieFile) &&
    Boolean(selectedSlug) &&
    !submitting;

  return (
    <div className="self-queue-page">
      {/* Header Resmi Ringkas */}
      <header className="self-queue-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <img
            src={logoUrl}
            alt="Logo Pengadilan Negeri Sungguminasa"
            onError={(e) => {
              e.currentTarget.src = apiClient.resolveAssetUrl('/uploads/logo.png');
            }}
            style={{
              width: 40,
              height: 40,
              objectFit: 'contain',
              filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.35))',
              flexShrink: 0
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 'clamp(0.68rem, 1.2vw, 0.78rem)', fontWeight: 800, color: '#FEF08A', letterSpacing: '1.2px', textTransform: 'uppercase' }}>
              {settings?.mainTitle || 'PELAYANAN TERPADU SATU PINTU (PTSP)'}
            </div>
            <h1 style={{ fontSize: 'clamp(1rem, 2.2vw, 1.38rem)', fontWeight: 900, color: '#FFFFFF', margin: 0, lineHeight: 1.2, letterSpacing: '0.4px' }}>
              {settings?.subTitle || 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA'}
            </h1>
          </div>
        </div>

        <div style={{ flexShrink: 0 }}>
          <ClockText variant="compact" />
        </div>
      </header>

      {/* Konten Utama */}
      <main className="self-queue-main">
        {loading && (!frames || frames.length === 0) ? (
          <div className="self-queue-card" style={{ padding: '60px 24px', textAlign: 'center' }}>
            <Spinner size={42} text="Memuat daftar layanan PTSP..." />
          </div>
        ) : createdTicket ? (
          /* LAYAR KONFIRMASI NOMOR ANTREAN & CETAK */
          <section className="ticket-result-card" aria-live="polite">
            <div className="ticket-result-badge">
              <CheckCircle2 size={22} />
              <span>NOMOR ANTREAN BERHASIL DIBUAT</span>
            </div>

            <div className="ticket-result-number-wrap">
              <span className="ticket-result-label">NOMOR ANTREAN ANDA</span>
              <div className="ticket-result-number">{createdTicket.formattedNumber}</div>
              <div className="ticket-result-loket">
                {createdTicket.loketTitle} &bull; {createdTicket.subCategory}
              </div>
            </div>

            <div className="ticket-result-details">
              {createdTicket.photoUrl && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 10, borderBottom: '1px solid #E2E8F0' }}>
                  <img
                    src={apiClient.resolveAssetUrl(createdTicket.photoUrl)}
                    alt={`Swafoto ${createdTicket.visitorName}`}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 12,
                      objectFit: 'cover',
                      border: '2px solid #10B981',
                      flexShrink: 0
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>
                      Swafoto Terverifikasi
                    </div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F172A' }}>
                      {createdTicket.visitorName}
                    </div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#475569' }}>
                      WA: {createdTicket.whatsapp}
                    </div>
                  </div>
                </div>
              )}
              {!createdTicket.photoUrl && (
                <>
                  <div className="ticket-detail-row">
                    <span className="ticket-detail-key">Nama Pengunjung</span>
                    <span className="ticket-detail-val">{createdTicket.visitorName}</span>
                  </div>
                  <div className="ticket-detail-row">
                    <span className="ticket-detail-key">Nomor WhatsApp</span>
                    <span className="ticket-detail-val">{createdTicket.whatsapp}</span>
                  </div>
                </>
              )}
              <div className="ticket-detail-row">
                <span className="ticket-detail-key">Waktu Pendaftaran</span>
                <span className="ticket-detail-val">
                  {createdTicket.dateFormatted} &bull; {createdTicket.timeWita}
                </span>
              </div>
            </div>

            <div className="ticket-result-actions">
              <button
                type="button"
                onClick={handlePrint}
                className="self-queue-print-btn"
              >
                <Printer size={24} />
                <span>{printedOnce ? 'Cetak Ulang Nomor Antrean' : 'Cetak Nomor Antrean'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetForm}
                className="self-queue-done-btn"
              >
                <RotateCcw size={22} />
                <span>Selesai / Pengunjung Berikutnya</span>
              </button>
            </div>

            <div style={{ fontSize: '0.84rem', color: '#64748B', fontWeight: 600, textAlign: 'center', marginTop: 4 }}>
              {countdownPaused ? (
                <span>Silakan tekan <strong>Selesai / Pengunjung Berikutnya</strong> setelah struk selesai dicetak.</span>
              ) : (
                <span>
                  Layar akan kembali ke formulir awal otomatis dalam <strong>{countdown} detik</strong>.
                </span>
              )}
            </div>
          </section>
        ) : (
          /* FORMULIR PENGAMBILAN ANTREAN MANDIRI (1 LAYAR PENUH TANPA SCROLL) */
          <form className="self-queue-card" onSubmit={handleSubmit} noValidate>
            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#FEF3C7',
                  color: '#92400E',
                  border: '1px solid #F59E0B',
                  borderRadius: 999,
                  padding: '2px 12px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  marginBottom: 4
                }}
              >
                <Sparkles size={13} />
                <span>LAYANAN PENGAMBILAN ANTREAN MANDIRI</span>
              </div>
              <h2 style={{ fontSize: 'clamp(1.08rem, 2vw, 1.48rem)', fontWeight: 900, color: '#450A0A', margin: 0, lineHeight: 1.2 }}>
                Silakan Isi Data &amp; Sentuh Tujuan Layanan Anda
              </h2>
            </div>

            {errorMsg && (
              <div className="self-queue-error" role="alert" style={{ padding: '8px 14px', fontSize: '0.84rem', flexShrink: 0 }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Langkah 1: Data Diri & Swafoto */}
            <div className="self-queue-section step1-flex">
              <div className="self-queue-step-label">
                <span className="self-queue-step-num">1</span>
                <span>Isi Data Diri &amp; Ambil Swafoto</span>
              </div>

              <div className="self-queue-step1-grid">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(8px, 1.2vh, 14px)', justifyContent: 'center' }}>
                  <div className="self-queue-field">
                    <label htmlFor="visitor-name" className="self-queue-label">
                      <User size={17} color="#991B1B" />
                      <span>Nama Lengkap</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        ref={nameInputRef}
                        id="visitor-name"
                        type="text"
                        value={visitorName}
                        onChange={(e) => {
                          setVisitorName(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="Ketik nama lengkap Anda..."
                        autoComplete="off"
                        maxLength={100}
                        className="self-queue-input"
                      />
                      {visitorName && (
                        <button
                          type="button"
                          onClick={() => setVisitorName('')}
                          aria-label="Hapus nama"
                          className="self-queue-clear-btn"
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="self-queue-field">
                    <label htmlFor="visitor-wa" className="self-queue-label">
                      <Phone size={17} color="#047857" />
                      <span>Nomor WhatsApp (WA)</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="visitor-wa"
                        type="tel"
                        inputMode="numeric"
                        value={whatsapp}
                        onChange={handleWaChange}
                        placeholder="Contoh: 081234567890"
                        autoComplete="off"
                        maxLength={16}
                        className="self-queue-input"
                      />
                      {whatsapp && (
                        <button
                          type="button"
                          onClick={() => setWhatsapp('')}
                          aria-label="Hapus nomor WhatsApp"
                          className="self-queue-clear-btn"
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <SelfieCaptureBox
                  previewUrl={selfiePreview}
                  onCapture={({ file, previewUrl: url }) => {
                    setSelfieFile(file);
                    setSelfiePreview(url);
                    if (errorMsg) setErrorMsg('');
                  }}
                  onClear={() => {
                    setSelfieFile(null);
                    setSelfiePreview('');
                  }}
                />
              </div>
            </div>

            {/* Langkah 2: Pilih Tujuan (Tinggal Klik / Sentuh) */}
            <div className="self-queue-section">
              <div className="self-queue-step-label">
                <span className="self-queue-step-num">2</span>
                <span>Sentuh Tujuan Layanan Anda</span>
                <span style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: 600, marginLeft: 4 }}>
                  (Cukup klik 1 tombol tujuan di bawah)
                </span>
              </div>

              <div
                className="purpose-grid"
                style={{ '--purpose-cols': Math.min(Math.max(visibleFrames.length, 1), 8) }}
              >
                {visibleFrames.map((frame, idx) => {
                  const theme = LOKET_THEMES[frame.slug] || CUSTOM_THEMES[idx % CUSTOM_THEMES.length] || DEFAULT_THEME;
                  const isClosed = frame.status === 'TUTUP';
                  const isRest = frame.status === 'ISTIRAHAT' || (frame.isRest && !isClosed);
                  const isSelected = selectedSlug === frame.slug;

                  return (
                    <button
                      key={frame.slug || frame.id}
                      type="button"
                      disabled={isClosed}
                      onClick={() => {
                        if (isClosed) return;
                        setSelectedSlug(frame.slug);
                        if (errorMsg) setErrorMsg('');
                      }}
                      className={`purpose-tile ${isSelected ? 'selected' : ''} ${isClosed ? 'disabled' : ''}`}
                      style={{
                        borderColor: isSelected ? theme.accent : isClosed ? '#CBD5E1' : '#E2E8F0',
                        background: isSelected ? theme.softBg : isClosed ? '#F1F5F9' : '#FFFFFF',
                        boxShadow: isSelected ? `0 8px 22px ${theme.accent}33` : undefined
                      }}
                      aria-pressed={isSelected}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                        <span
                          className="purpose-code-badge"
                          style={{
                            background: isClosed ? '#94A3B8' : theme.badgeBg
                          }}
                        >
                          {frame.code}
                        </span>

                        {isSelected ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              background: theme.accent,
                              color: '#FFFFFF',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              padding: '3px 9px',
                              borderRadius: 999
                            }}
                          >
                            <CheckCircle2 size={14} />
                            <span>Dipilih</span>
                          </span>
                        ) : isClosed ? (
                          <span
                            style={{
                              background: '#EEF2FF',
                              color: '#3730A3',
                              border: '1px solid #818CF8',
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: 999
                            }}
                          >
                            BACK OFFICE
                          </span>
                        ) : isRest ? (
                          <span
                            style={{
                              background: '#FEF3C7',
                              color: '#B45309',
                              border: '1px solid #FCD34D',
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: 999
                            }}
                          >
                            ISTIRAHAT
                          </span>
                        ) : null}
                      </div>

                      <div style={{ marginTop: 6, textAlign: 'left', width: '100%' }}>
                        <div
                          style={{
                            fontSize: 'clamp(0.95rem, 1.45vw, 1.18rem)',
                            fontWeight: 900,
                            color: isClosed ? '#64748B' : '#0F172A',
                            letterSpacing: '0.3px',
                            lineHeight: 1.18
                          }}
                        >
                          {frame.subCategory || frame.title}
                        </div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: isClosed ? '#94A3B8' : theme.accent, marginTop: 2 }}>
                          {frame.title}
                        </div>
                        {isRest && frame.restReturnTime && (
                          <div style={{ fontSize: '0.68rem', color: '#B45309', fontWeight: 700, marginTop: 3 }}>
                            Kembali: {frame.restReturnTime}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Langkah 3: Tombol Submit Besar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
              <button
                type="submit"
                disabled={submitting}
                className={`self-queue-submit-btn ${canSubmit ? 'ready' : ''}`}
              >
                {submitting ? (
                  <>
                    <Spinner size={22} color="#FFFFFF" />
                    <span>Memproses Nomor Antrean...</span>
                  </>
                ) : (
                  <>
                    <Ticket size={24} />
                    <span>
                      {selectedFrame
                        ? `AMBIL NOMOR ANTREAN — ${selectedFrame.subCategory} (${selectedFrame.title})`
                        : 'AMBIL NOMOR ANTREAN'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
