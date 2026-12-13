import React, { useState, useEffect } from 'react';
import { useVideotron } from '../../context/VideotronContext.jsx';
import { Button } from '../atoms/Button.jsx';
import { Input, TextArea } from '../atoms/Input.jsx';
import { ImageUploader } from '../molecules/ImageUploader.jsx';
import { ConfirmModal } from '../molecules/ConfirmModal.jsx';
import { OptionalMejaPopover } from '../molecules/OptionalMejaPopover.jsx';
import { AdminTicketsView } from './AdminTicketsView.jsx';
import { AdminServiceHistoryView } from './AdminServiceHistoryView.jsx';
import { apiClient } from '../../services/apiClient.js';
import { BadgeStatus } from '../atoms/BadgeStatus.jsx';
import { formatQueueNumber } from '../../utils/queueFormatter.js';
import { audioAnnouncer } from '../../utils/audioAnnouncer.js';
import {
  Settings,
  Coffee,
  CheckCircle,
  RotateCcw,
  Image as ImageIcon,
  Save,
  Layers,
  Users,
  Eye,
  ShieldCheck,
  Activity,
  Lock,
  ArrowUpRight,
  Briefcase,
  Volume2,
  Megaphone,
  KeyRound,
  Ticket,
  ClipboardList,
  X
} from 'lucide-react';

export function AdminGlobalForm({ onLogout }) {
  const {
    settings,
    frames,
    updateSettings,
    updateFrame,
    resetQueue,
    bulkResetQueues,
    bulkSetQueueDigits,
    bulkSetStatus
  } = useVideotron();

  const [mainTitle, setMainTitle] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [agencyBadge, setAgencyBadge] = useState('');
  const [runningText, setRunningText] = useState('');
  const [restTimeDefault, setRestTimeDefault] = useState('13.00 WITA');
  const [globalSaved, setGlobalSaved] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Ya, Lanjutkan',
    onConfirm: () => {},
    variant: 'danger',
    loading: false
  });
  const [activeMainTab, setActiveMainTab] = useState('loket');
  const [pinModal, setPinModal] = useState({
    isOpen: false,
    frame: null,
    newPin: '',
    error: '',
    success: false
  });

  useEffect(() => {
    if (settings) {
      setMainTitle(settings.mainTitle || '');
      setSubTitle(settings.subTitle || '');
      setAgencyBadge(settings.agencyBadge || '');
      setRunningText(settings.runningText || '');
    }
  }, [settings]);

  const visibleFrames = frames.filter((f) => f.enabled !== false);
  const activeCount = visibleFrames.filter((f) => (f.status || 'MELAYANI') === 'MELAYANI' && !f.isRest).length;
  const restCount = visibleFrames.filter((f) => f.status === 'ISTIRAHAT' || (f.isRest && f.status !== 'TUTUP')).length;
  const totalQueueCalls = visibleFrames.reduce((acc, curr) => acc + (curr.queueCurrent || 0), 0);

  const handleSaveGlobal = async (e) => {
    e.preventDefault();
    await updateSettings({
      mainTitle,
      subTitle,
      agencyBadge,
      runningText
    });
    setGlobalSaved(true);
    setTimeout(() => setGlobalSaved(false), 2500);
  };

  const handleBulkStatus = (status) => {
    let t = restTimeDefault;
    if (status === 'TUTUP' && (!t || t.includes('13.00') || t.includes('Besok'))) {
      t = '14.30 WITA';
      setRestTimeDefault(t);
    } else if (status === 'ISTIRAHAT' && (!t || t.includes('14.30') || t.includes('08.00'))) {
      t = '13.00 WITA';
      setRestTimeDefault(t);
    }
    const label = status === 'MELAYANI' ? 'MELAYANI (Buka Semua)' : status === 'ISTIRAHAT' ? 'ISTIRAHAT SEMUA' : 'BACK OFFICE / RAPAT SEMUA';

    setConfirmModal({
      isOpen: true,
      title: 'Ubah Status Seluruh Meja',
      message: `Apakah Anda yakin ingin mengubah status operasional SELURUH ${visibleFrames.length} meja PTSP aktif menjadi "${label}"?`,
      confirmText: 'Ya, Ubah Status',
      variant: status === 'TUTUP' ? 'danger' : 'warning',
      onConfirm: () => {
        if (bulkSetStatus) {
          bulkSetStatus(status, t);
        } else {
          frames.forEach((f) => updateFrame(f.slug, { status, isRest: status !== 'MELAYANI', restReturnTime: t }));
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  const handleSetSingleLoketStatus = (targetFrame, newStatus) => {
    let t = targetFrame.restReturnTime || '13.00 WITA';
    if (newStatus === 'TUTUP' && (!t || t.includes('13.00') || t.includes('Besok'))) t = '14.30 WITA';
    if (newStatus === 'ISTIRAHAT' && (!t || t.includes('14.30') || t.includes('08.00'))) t = '13.00 WITA';
    updateFrame(targetFrame.slug, {
      status: newStatus,
      isRest: newStatus !== 'MELAYANI',
      restReturnTime: t
    });
  };

  const handleOpenPinModal = (frame) => {
    setPinModal({
      isOpen: true,
      frame,
      newPin: '',
      error: '',
      success: false
    });
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    if (!pinModal.frame) return;
    const cleanPin = (pinModal.newPin || '').trim();
    if (!cleanPin || cleanPin.length < 3) {
      setPinModal((prev) => ({ ...prev, error: 'PIN minimal 3 digit / karakter.' }));
      return;
    }

    try {
      await updateFrame(pinModal.frame.slug, { pin: cleanPin });
      setPinModal((prev) => ({ ...prev, success: true, error: '' }));
      setTimeout(() => {
        setPinModal({ isOpen: false, frame: null, newPin: '', error: '', success: false });
      }, 700);
    } catch (err) {
      setPinModal((prev) => ({ ...prev, error: err.message || 'Gagal menyimpan PIN meja.' }));
    }
  };

  const handleToggleDigits = async (targetFrame) => {
    const nextDigits = (targetFrame.queueDigits || 2) === 2 ? 3 : 2;
    await updateFrame(targetFrame.slug, { queueDigits: nextDigits });
  };

  const handleBulkSetDigits = async (digits) => {
    if (bulkSetQueueDigits) {
      await bulkSetQueueDigits(digits);
    } else {
      frames.forEach((f) => updateFrame(f.slug, { queueDigits: digits }));
    }
  };

  const handleResetSingleQueue = async (frame) => {
    setConfirmModal({
      isOpen: true,
      title: 'Reset Antrean Meja',
      message: `Reset nomor antrean ${frame.title} (${frame.code}) kembali ke 0?`,
      confirmText: 'Ya, Reset Nomor',
      variant: 'warning',
      onConfirm: async () => {
        await resetQueue(frame.slug);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  const handleBulkReset = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Reset Seluruh Antrean Harian',
      message: `PERINGATAN: Yakin ingin MERESET seluruh antrean harian (${frames.length} meja beserta daftar pendaftar aktif) kembali mulai dari 01? Riwayat pelayanan yang sudah selesai tetap tersimpan di arsip.`,
      confirmText: 'Ya, Reset Semua Antrean',
      variant: 'danger',
      onConfirm: () => {
        bulkResetQueues();
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  const applyTemplateMaklumat = () => {
    setRunningText(
      'PENGADILAN NEGERI SUNGGUMINASA KELAS IA BERKOMITMEN MENYELENGGARAKAN PELAYANAN TERPADU SATU PINTU (PTSP) YANG CEPAT, TRANSPARAN, PASTI, DAN TANPA PUNGUTAN LIAR MENUJU WILAYAH BEBAS DARI KORUPSI (WBK) DAN WILAYAH BIROKRASI BERSIH DAN MELAYANI (WBBM).'
    );
  };

  if (!frames || frames.length === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center', background: '#FFFFFF', borderRadius: 16 }}>
        <p style={{ color: '#64748B', fontWeight: 700, fontSize: '0.95rem' }}>
          Menghubungkan ke data meja PTSP...
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Organized Action Bar (2 Clean Rows for Easier Navigation) */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1.5px solid #E2E8F0',
          borderRadius: 14,
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.02)'
        }}
      >
        {/* Row 1: Kendali Status Operasional Serentak + Logout */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.76rem', color: '#450A0A', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
              Status Semua Meja:
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#F8FAFC', padding: '3px 8px', borderRadius: 8, border: '1px solid #CBD5E1' }}>
              <span style={{ fontSize: '0.73rem', color: '#64748B', fontWeight: 700 }}>Jam Kembali:</span>
              <input
                type="text"
                value={restTimeDefault}
                onChange={(e) => setRestTimeDefault(e.target.value)}
                placeholder="13.00 WITA"
                style={{
                  width: 90,
                  padding: '2px 6px',
                  fontSize: '0.76rem',
                  height: 26,
                  borderRadius: 6,
                  border: '1px solid #CBD5E1',
                  outline: 'none',
                  background: '#FFFFFF',
                  fontWeight: 600
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => handleBulkStatus('MELAYANI')}
              className="btn btn-emerald"
              style={{ padding: '6px 12px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <CheckCircle size={14} />
              <span>Buka Semua</span>
            </button>

            <button
              type="button"
              onClick={() => handleBulkStatus('ISTIRAHAT')}
              className="btn btn-warning"
              style={{ padding: '6px 12px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <Coffee size={14} />
              <span>Istirahat Semua</span>
            </button>

            <button
              type="button"
              onClick={() => handleBulkStatus('TUTUP')}
              style={{
                padding: '6px 12px',
                fontSize: '0.76rem',
                fontWeight: 800,
                borderRadius: 8,
                border: '1.5px solid #4338CA',
                background: '#4338CA',
                color: '#FFFFFF',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Briefcase size={14} />
              <span>Back Office Semua</span>
            </button>
          </div>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              style={{
                background: '#FEF2F2',
                border: '1px solid #FCA5A5',
                color: '#B91C1C',
                padding: '6px 12px',
                fontSize: '0.76rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                borderRadius: 8,
                cursor: 'pointer'
              }}
              title="Kunci sesi Super Admin"
            >
              <Lock size={13} />
              <span>Kunci Admin</span>
            </button>
          )}
        </div>

        {/* Row 2: Pintasan & Utilitas Cepat */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid #F1F5F9' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <a
              href="/antrean"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: '6px 12px',
                fontSize: '0.76rem',
                fontWeight: 800,
                borderRadius: 8,
                border: '1.5px solid #10B981',
                background: '#ECFDF5',
                color: '#047857',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                textDecoration: 'none'
              }}
              title="Buka Halaman Pengambilan Antrean Mandiri Masyarakat (/antrean)"
            >
              <Ticket size={14} />
              <span>Buka Layar Antrean (/antrean)</span>
            </a>

            <button
              type="button"
              onClick={() => audioAnnouncer.testVoice()}
              style={{
                padding: '6px 12px',
                fontSize: '0.76rem',
                fontWeight: 800,
                borderRadius: 8,
                border: '1.5px solid #F59E0B',
                background: '#FFFBEB',
                color: '#B45309',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer'
              }}
            >
              <Volume2 size={14} />
              <span>Tes Suara</span>
            </button>

            <button
              type="button"
              onClick={() => handleBulkSetDigits(2)}
              style={{
                padding: '6px 10px',
                fontSize: '0.74rem',
                fontWeight: 800,
                borderRadius: 8,
                border: '1px solid #CBD5E1',
                background: '#F8FAFC',
                color: '#334155',
                cursor: 'pointer'
              }}
            >
              Format A-01 (2 Digit)
            </button>

            <button
              type="button"
              onClick={() => handleBulkSetDigits(3)}
              style={{
                padding: '6px 10px',
                fontSize: '0.74rem',
                fontWeight: 800,
                borderRadius: 8,
                border: '1px solid #CBD5E1',
                background: '#F8FAFC',
                color: '#334155',
                cursor: 'pointer'
              }}
            >
              Format A-001 (3 Digit)
            </button>
          </div>

          <button
            type="button"
            onClick={handleBulkReset}
            className="btn btn-danger"
            style={{ padding: '6px 12px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: 5 }}
            title="Reset seluruh antrean ke 0"
          >
            <RotateCcw size={14} />
            <span>Reset Antrean Harian (0)</span>
          </button>
        </div>
      </div>

      {/* 5 KPI Cards (Balanced 5-Column Grid) */}
      <div className="admin-5stats-grid">
        <div
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #E2E8F0',
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 8,
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              color: '#475569'
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Total Meja
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0F172A', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>
              {frames.length} <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>Meja</span>
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #E2E8F0',
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 8,
              background: '#ECFDF5',
              border: '1px solid #10B981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              color: '#047857'
            }}
          >
            <Activity size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Aktif Melayani
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#047857', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>
              {activeCount} <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>Meja</span>
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #E2E8F0',
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 8,
              background: '#FFFBEB',
              border: '1px solid #F59E0B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              color: '#D97706'
            }}
          >
            <Coffee size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Sedang Istirahat
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#D97706', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>
              {restCount} <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>Meja</span>
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #E2E8F0',
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 8,
              background: '#FEF3C7',
              border: '1px solid #FACC15',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              color: '#B45309'
            }}
          >
            <Users size={20} />
          </div>
          <div>
            <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Antrean Hari Ini
            </span>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#B45309', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>
              {totalQueueCalls} <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>Panggilan</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: '#F1F5F9',
          padding: '4px',
          borderRadius: 10,
          border: '1px solid #CBD5E1',
          flexWrap: 'wrap'
        }}
      >
        <button
          type="button"
          onClick={() => setActiveMainTab('loket')}
          style={{
            flex: '1 1 180px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '9px 14px',
            borderRadius: 8,
            fontSize: '0.84rem',
            fontWeight: 800,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            border: activeMainTab === 'loket' ? '1px solid #1D4ED8' : '1px solid transparent',
            background: activeMainTab === 'loket' ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' : 'transparent',
            color: activeMainTab === 'loket' ? '#FFFFFF' : '#475569',
            boxShadow: activeMainTab === 'loket' ? '0 3px 10px rgba(37, 99, 235, 0.25)' : 'none'
          }}
        >
          <Layers size={15} />
          <span>Monitoring Meja PTSP ({visibleFrames.length} Aktif)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('text')}
          style={{
            flex: '1 1 180px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '9px 14px',
            borderRadius: 8,
            fontSize: '0.84rem',
            fontWeight: 800,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            border: activeMainTab === 'text' ? '1px solid #1D4ED8' : '1px solid transparent',
            background: activeMainTab === 'text' ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' : 'transparent',
            color: activeMainTab === 'text' ? '#FFFFFF' : '#475569',
            boxShadow: activeMainTab === 'text' ? '0 3px 10px rgba(37, 99, 235, 0.25)' : 'none'
          }}
        >
          <Settings size={15} />
          <span>Teks &amp; Maklumat Pelayanan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('media')}
          style={{
            flex: '1 1 180px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '9px 14px',
            borderRadius: 8,
            fontSize: '0.84rem',
            fontWeight: 800,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            border: activeMainTab === 'media' ? '1px solid #1D4ED8' : '1px solid transparent',
            background: activeMainTab === 'media' ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' : 'transparent',
            color: activeMainTab === 'media' ? '#FFFFFF' : '#475569',
            boxShadow: activeMainTab === 'media' ? '0 3px 10px rgba(37, 99, 235, 0.25)' : 'none'
          }}
        >
          <ImageIcon size={15} />
          <span>Media &amp; Tampilan Layar</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('tickets')}
          style={{
            flex: '1 1 165px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '9px 14px',
            borderRadius: 8,
            fontSize: '0.84rem',
            fontWeight: 800,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            border: activeMainTab === 'tickets' ? '1px solid #1D4ED8' : '1px solid transparent',
            background: activeMainTab === 'tickets' ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' : 'transparent',
            color: activeMainTab === 'tickets' ? '#FFFFFF' : '#475569',
            boxShadow: activeMainTab === 'tickets' ? '0 3px 10px rgba(37, 99, 235, 0.25)' : 'none'
          }}
        >
          <Ticket size={15} />
          <span>Daftar Pendaftar Antrean</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('history')}
          style={{
            flex: '1 1 180px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '9px 14px',
            borderRadius: 8,
            fontSize: '0.84rem',
            fontWeight: 800,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            border: activeMainTab === 'history' ? '1px solid #047857' : '1px solid transparent',
            background: activeMainTab === 'history' ? 'linear-gradient(135deg, #059669 0%, #047857 100%)' : 'transparent',
            color: activeMainTab === 'history' ? '#FFFFFF' : '#475569',
            boxShadow: activeMainTab === 'history' ? '0 3px 10px rgba(5, 150, 105, 0.25)' : 'none'
          }}
        >
          <ClipboardList size={15} />
          <span>Riwayat &amp; Export Laporan</span>
        </button>
      </div>

      {/* Tab 1: Monitoring Meja PTSP (Core + Opsional Posbakum/Bank BTN/Kustom) */}
      {activeMainTab === 'loket' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>
              Menampilkan <strong>{visibleFrames.length}</strong> meja aktif di Layar Videotron dari total <strong>{frames.length}</strong> meja terdaftar.
            </span>
            <OptionalMejaPopover frames={frames} />
          </div>

          <div className="admin-5loket-grid">
            {frames.map((frame) => {
              const isHidden = frame.enabled === false;
              return (
                <div
                  key={frame.slug || frame.id}
                  style={{
                    background: isHidden ? '#F8FAFC' : '#FFFFFF',
                    border: isHidden ? '1.5px dashed #CBD5E1' : '1.5px solid #E2E8F0',
                    borderRadius: 14,
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                    opacity: isHidden ? 0.78 : 1,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                    transition: 'border-color 0.15s ease, box-shadow 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {frame.isOptional && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span
                          style={{
                            fontSize: '0.64rem',
                            fontWeight: 900,
                            letterSpacing: '0.4px',
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: isHidden ? '#F1F5F9' : '#EFF6FF',
                            color: isHidden ? '#64748B' : '#1D4ED8',
                            border: `1px solid ${isHidden ? '#CBD5E1' : '#93C5FD'}`
                          }}
                        >
                          {isHidden ? 'OPSIONAL • TERSEMBUNYI' : 'OPSIONAL • AKTIF'}
                        </span>
                        <button
                          type="button"
                          onClick={() => apiClient.setFrameVisibility(frame.slug, isHidden)}
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 6,
                            border: isHidden ? '1px solid #2563EB' : '1px solid #CBD5E1',
                            background: isHidden ? '#2563EB' : '#FFFFFF',
                            color: isHidden ? '#FFFFFF' : '#475569',
                            cursor: 'pointer'
                          }}
                        >
                          {isHidden ? 'Aktifkan' : 'Sembunyikan'}
                        </button>
                      </div>
                    )}
                  {/* Top Bar: Code Badge, Title, Status */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          background: 'linear-gradient(135deg, #12315E 0%, #2563EB 100%)',
                          color: '#FFFFFF',
                          fontWeight: 900,
                          fontSize: '0.95rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          border: '1.5px solid #1D4ED8'
                        }}
                      >
                        {frame.code}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <h4 style={{ fontSize: '0.88rem', fontWeight: 900, color: '#0F172A', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {frame.title}
                        </h4>
                        <span style={{ fontSize: '0.72rem', color: '#2563EB', fontWeight: 800, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {frame.subCategory}
                        </span>
                      </div>
                    </div>

                    <BadgeStatus status={frame.activeService?.startedAt ? 'DALAM_LAYANAN' : frame.status} isRest={frame.isRest} size="sm" />
                  </div>

                  {/* Service Description (2 lines max) */}
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.72rem',
                      color: '#64748B',
                      lineHeight: 1.35,
                      height: 32,
                      overflow: 'hidden',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical'
                    }}
                  >
                    {frame.serviceInfo || frame.serviceName || 'Layanan terpadu satu pintu.'}
                  </p>

                  {/* Queue Number Box */}
                  <div
                    style={{
                      padding: '6px 10px',
                      background: '#F8FAFC',
                      borderRadius: 8,
                      border: '1px solid #E2E8F0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '0.62rem', color: '#94A3B8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Antrean Aktif
                      </span>
                      <div style={{ fontSize: '1.22rem', fontWeight: 900, color: '#1D4ED8', fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}>
                        {formatQueueNumber(frame.code, frame.queueCurrent, frame.queueDigits || 3, frame.queueFormat)}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => handleToggleDigits(frame)}
                        style={{
                          background: (frame.queueDigits || 3) === 2 ? '#EFF6FF' : '#FFFFFF',
                          border: (frame.queueDigits || 3) === 2 ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
                          borderRadius: 6,
                          padding: '3px 6px',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          color: (frame.queueDigits || 3) === 2 ? '#1D4ED8' : '#475569',
                          cursor: 'pointer'
                        }}
                        title="Klik untuk ubah format antara 2-Digit (A-01) dan 3-Digit (A-001)"
                      >
                        {(frame.queueDigits || 3) === 2 ? '2-Digit' : '3-Digit'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleResetSingleQueue(frame)}
                        style={{
                          background: '#FFFFFF',
                          border: '1px solid #CBD5E1',
                          borderRadius: 6,
                          padding: '3px 7px',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          color: '#475569',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 3
                        }}
                        title="Reset nomor antrean meja ini ke 0"
                      >
                        <RotateCcw size={11} />
                        <span>0</span>
                      </button>
                    </div>
                  </div>

                  {/* PIN Keamanan Meja */}
                  <div
                    style={{
                      padding: '5px 8px',
                      background: '#FFFBEB',
                      borderRadius: 8,
                      border: '1px solid #FDE68A',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <KeyRound size={12} color="#B45309" />
                      <span style={{ fontSize: '0.68rem', color: '#92400E', fontWeight: 800 }}>
                        PIN:
                      </span>
                      <span style={{ fontSize: '0.74rem', color: '#B45309', fontWeight: 900, letterSpacing: '2px' }}>
                        &bull;&bull;&bull;&bull;
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenPinModal(frame)}
                      style={{
                        background: '#FFFFFF',
                        border: '1px solid #F59E0B',
                        borderRadius: 5,
                        padding: '2px 7px',
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        color: '#B45309',
                        cursor: 'pointer'
                      }}
                      title="Ubah PIN untuk meja ini"
                    >
                      Ubah PIN
                    </button>
                  </div>
                </div>

                {/* Bottom Actions: 3 Status Buttons + Operator Desk Link */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 8, borderTop: '1px solid #F1F5F9' }}>
                  {frame.activeService?.startedAt && (
                    <div
                      style={{
                        padding: '5px 8px',
                        borderRadius: 7,
                        background: '#EFF6FF',
                        border: '1px solid #93C5FD',
                        color: '#1D4ED8',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      Melayani: {frame.activeService.formattedNumber}
                      {frame.activeService.visitorName ? ` (${frame.activeService.visitorName})` : ''}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => handleSetSingleLoketStatus(frame, 'MELAYANI')}
                      style={{
                        padding: '5px 4px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        borderRadius: 6,
                        cursor: 'pointer',
                        border: (frame.status || 'MELAYANI') === 'MELAYANI' && !frame.isRest ? '1.5px solid #10B981' : '1px solid #E2E8F0',
                        background: (frame.status || 'MELAYANI') === 'MELAYANI' && !frame.isRest ? '#ECFDF5' : '#FFFFFF',
                        color: (frame.status || 'MELAYANI') === 'MELAYANI' && !frame.isRest ? '#047857' : '#64748B',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 2
                      }}
                      title="Set status meja ini: Melayani"
                    >
                      <CheckCircle size={11} />
                      <span>Melayani</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetSingleLoketStatus(frame, 'ISTIRAHAT')}
                      style={{
                        padding: '5px 4px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        borderRadius: 6,
                        cursor: 'pointer',
                        border: frame.status === 'ISTIRAHAT' || (frame.isRest && frame.status !== 'TUTUP') ? '1.5px solid #F59E0B' : '1px solid #E2E8F0',
                        background: frame.status === 'ISTIRAHAT' || (frame.isRest && frame.status !== 'TUTUP') ? '#FFFBEB' : '#FFFFFF',
                        color: frame.status === 'ISTIRAHAT' || (frame.isRest && frame.status !== 'TUTUP') ? '#B45309' : '#64748B',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 2
                      }}
                      title="Set status meja ini: Istirahat"
                    >
                      <Coffee size={11} />
                      <span>Istirahat</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetSingleLoketStatus(frame, 'TUTUP')}
                      style={{
                        padding: '5px 4px',
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        borderRadius: 6,
                        cursor: 'pointer',
                        border: frame.status === 'TUTUP' ? '1.5px solid #4338CA' : '1px solid #E2E8F0',
                        background: frame.status === 'TUTUP' ? '#4338CA' : '#FFFFFF',
                        color: frame.status === 'TUTUP' ? '#FFFFFF' : '#475569',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 2
                      }}
                      title="Set status meja ini: Back Office / Rapat"
                    >
                      <Briefcase size={11} />
                      <span>Back Office</span>
                    </button>
                  </div>

                  <a
                    href={`/operator/${frame.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      padding: '5px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      borderRadius: 6,
                      background: '#F8FAFC',
                      border: '1px solid #CBD5E1',
                      color: '#475569',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      textDecoration: 'none',
                      transition: 'all 0.15s ease'
                    }}
                    title="Buka Meja Operator untuk panggil antrean, foto, poster & teks"
                  >
                    <span>Buka Dashboard Operator [{frame.code}]</span>
                    <ArrowUpRight size={13} />
                  </a>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* Tab 2: Teks & Maklumat Pelayanan */}
      {activeMainTab === 'text' && (
        <div className="admin-text-grid">
          <form
            onSubmit={handleSaveGlobal}
            style={{
              background: '#FFFFFF',
              border: '1.5px solid #E2E8F0',
              borderRadius: 14,
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
              minWidth: 0,
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#450A0A', margin: 0 }}>
                Identitas Layanan &amp; Maklumat Pengadilan
              </h3>
              <p style={{ color: '#64748B', fontSize: '0.78rem', marginTop: 2, fontWeight: 500 }}>
                Pengaturan teks ini tampil di header atas dan footer berjalan layar videotron publik.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <Input
                label="Judul Utama Header (Layanan)"
                value={mainTitle}
                onChange={(e) => setMainTitle(e.target.value)}
                placeholder="cth: PELAYANAN TERPADU SATU PINTU (PTSP)"
                required
              />
              <Input
                label="Subjudul Header (Pengadilan)"
                value={subTitle}
                onChange={(e) => setSubTitle(e.target.value)}
                placeholder="cth: PENGADILAN NEGERI SUNGGUMINASA KELAS IA"
                required
              />
            </div>

            <Input
              label="Badan Induk / Mahkamah"
              value={agencyBadge}
              onChange={(e) => setAgencyBadge(e.target.value)}
              placeholder="cth: MAHKAMAH AGUNG REPUBLIK INDONESIA"
            />

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <label style={{ fontSize: '0.84rem', fontWeight: 800, color: '#450A0A' }}>
                  Teks Berjalan Footer (Maklumat Pelayanan)
                </label>
                <button
                  type="button"
                  onClick={applyTemplateMaklumat}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#991B1B',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                >
                  Gunakan Template Standar
                </button>
              </div>

              <TextArea
                value={runningText}
                onChange={(e) => setRunningText(e.target.value)}
                placeholder="Ketik teks maklumat pelayanan yang akan berjalan dari kanan ke kiri..."
                rows={4}
                required
              />
              <span style={{ fontSize: '0.7rem', color: '#64748B', marginTop: 4, display: 'block' }}>
                Panjang karakter: {runningText.length} karakter
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 4 }}>
              <Button type="submit" variant="emerald" icon={<Save size={15} />}>
                Simpan &amp; Siarkan ke Layar
              </Button>
              {globalSaved && (
                <span style={{ fontSize: '0.82rem', color: '#047857', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                  <CheckCircle size={15} /> Pengaturan tersimpan dan aktif di layar!
                </span>
              )}
            </div>
          </form>

          <div
            style={{
              background: '#FFFFFF',
              border: '1.5px solid #E2E8F0',
              borderRadius: 14,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
              minWidth: 0,
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Eye size={16} color="#D97706" />
                <h4 style={{ fontSize: '0.94rem', fontWeight: 900, color: '#450A0A', margin: 0 }}>
                  Simulasi Tampilan Videotron
                </h4>
              </div>
              <p style={{ fontSize: '0.75rem', color: '#64748B', marginTop: 2 }}>
                Tampilan di bawah merefleksikan judul dan maklumat berjalan seperti yang dilihat publik.
              </p>
            </div>

            <div
              style={{
                background: '#360808',
                border: '1.5px solid #F59E0B',
                borderRadius: 10,
                padding: '14px 12px',
                textAlign: 'center',
                boxShadow: '0 3px 12px rgba(0,0,0,0.25)',
                wordBreak: 'break-word',
                overflow: 'hidden',
                width: '100%',
                boxSizing: 'border-box'
              }}
            >
              <div style={{ fontSize: '0.64rem', fontWeight: 800, color: '#FEF08A', letterSpacing: '2px', textTransform: 'uppercase' }}>
                {agencyBadge || 'MAHKAMAH AGUNG REPUBLIK INDONESIA'}
              </div>
              <div style={{ fontSize: 'clamp(0.9rem, 2vw, 1.05rem)', fontWeight: 900, color: '#FFFFFF', marginTop: 3, letterSpacing: '0.6px' }}>
                {mainTitle || 'PELAYANAN TERPADU SATU PINTU (PTSP)'}
              </div>
              <div style={{ fontSize: 'clamp(0.68rem, 1.5vw, 0.78rem)', fontWeight: 800, color: '#FDE047', marginTop: 3, letterSpacing: '1.2px', textTransform: 'uppercase' }}>
                {subTitle || 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA'}
              </div>
            </div>

            <div
              style={{
                background: '#360808',
                border: '1px solid #F59E0B',
                borderRadius: 8,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                height: 38,
                width: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box'
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                  color: '#450A0A',
                  fontWeight: 900,
                  fontSize: '0.68rem',
                  padding: '0 10px',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  zIndex: 2
                }}
              >
                MAKLUMAT
              </div>
              <div className="ticker-wrapper" style={{ margin: 0, padding: '0 8px', flex: 1, minWidth: 0, overflow: 'hidden' }}>
                <div className="ticker-track">
                  <span style={{ paddingRight: 60, fontSize: '0.75rem', color: '#FFFFFF', fontWeight: 700 }}>
                    {runningText || 'Maklumat pelayanan belum diatur...'}
                  </span>
                  <span style={{ paddingRight: 60, fontSize: '0.75rem', color: '#FFFFFF', fontWeight: 700 }}>
                    {runningText || 'Maklumat pelayanan belum diatur...'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Media & Tampilan Layar */}
      {activeMainTab === 'media' && (
        <div
          className="admin-media-grid"
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #E2E8F0',
            borderRadius: 14,
            padding: 20,
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <h4 style={{ fontSize: '1rem', fontWeight: 900, color: '#450A0A', margin: 0 }}>
                Logo Resmi Instansi Pengadilan
              </h4>
              <p style={{ color: '#64748B', fontSize: '0.78rem', marginTop: 2 }}>
                Logo emblem resmi Pengadilan Negeri Sungguminasa yang tampil di header kiri videotron.
              </p>
            </div>

            <ImageUploader
              label="Ganti Logo Instansi (PNG Transparan)"
              currentUrl={settings?.logoUrl}
              type="logo"
              helperText="Format disarankan: PNG transparan resolusi tinggi"
              onUploaded={() => updateSettings({})}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <h4 style={{ fontSize: '1rem', fontWeight: 900, color: '#450A0A', margin: 0 }}>
                Gambar Latar Belakang Utama Layar
              </h4>
              <p style={{ color: '#64748B', fontSize: '0.78rem', marginTop: 2 }}>
                Gambar latar layar penuh beresolusi 1920x1080 (16:9).
              </p>
            </div>

            <ImageUploader
              label="Ganti Background Videotron (1920x1080)"
              currentUrl={settings?.backgroundImage}
              type="background"
              helperText="Resolusi disarankan: 1920 x 1080 px (16:9)"
              onUploaded={() => updateSettings({})}
            />
          </div>

          {/* Sistem Panggilan Suara Antrean (Voice Announcer) */}
          <div
            style={{
              gridColumn: '1 / -1',
              background: '#F8FAFC',
              border: '1.5px solid #CBD5E1',
              borderRadius: 14,
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 16
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    background: '#FEF3C7',
                    border: '1px solid #F59E0B',
                    color: '#B45309',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Megaphone size={22} />
                </div>
                <div>
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#1E293B', margin: 0 }}>
                    Sistem Audio & Panggilan Suara Antrean (Voice Announcer)
                  </h4>
                  <p style={{ color: '#64748B', fontSize: '0.8rem', margin: '3px 0 0 0' }}>
                    Suara berdentang (chime lonceng harmonik) dan pelafalan nomor antrean resmi dalam Bahasa Indonesia otomatis diputar pada <strong>Layar Videotron Utama (TV Ruang Tunggu)</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => audioAnnouncer.testVoice()}
                style={{
                  background: '#991B1B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '9px 18px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(153, 27, 27, 0.25)'
                }}
              >
                <Volume2 size={16} />
                <span>Uji Panggilan Sekarang (A-03)</span>
              </button>
            </div>

            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 10,
                padding: '12px 16px',
                border: '1px solid #E2E8F0',
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}
            >
              <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Format Kalimat Panggilan Resmi:
              </div>
              <div style={{ fontSize: '0.92rem', color: '#0F172A', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ background: '#FEF3C7', color: '#B45309', padding: '2px 8px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 800 }}>🔔 CHIME</span>
                <span>&rarr;</span>
                <span style={{ color: '#991B1B', fontWeight: 800 }}>"Nomor antrean, A, kosong tiga, silakan menuju ke Meja 1, E-Court."</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                Pelafalan angka nol diucapkan sebagai <em>"kosong"</em> sesuai standar operasional PTSP Pengadilan Negeri Sungguminasa.
              </div>
            </div>

            {/* Tombol Uji Panggilan Per Meja */}
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', marginBottom: 8, letterSpacing: '0.5px' }}>
                Uji Panggilan Cepat Berdasarkan Meja PTSP:
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {frames.map((f) => (
                  <button
                    key={f.slug}
                    type="button"
                    onClick={() => {
                      audioAnnouncer.enqueueCall({
                        visitorName: f.activeService?.visitorName || f.lastCalledVisitorName || 'Budi Santoso',
                        code: f.code || 'A',
                        num: f.queueCurrent > 0 ? f.queueCurrent : 3,
                        digits: f.queueDigits || 2,
                        loketTitle: f.title || 'Meja',
                        serviceName: f.subCategory || f.serviceName || ''
                      });
                    }}
                    style={{
                      background: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: 8,
                      padding: '6px 12px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: '#334155',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6
                    }}
                    title={`Uji panggilan suara untuk ${f.title} (${f.subCategory})`}
                  >
                    <Volume2 size={13} color="#991B1B" />
                    <span>Uji {f.title} ({f.code}-{String(f.queueCurrent > 0 ? f.queueCurrent : 3).padStart(2, '0')})</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Daftar Pendaftar Antrean Mandiri */}
      {activeMainTab === 'tickets' && (
        <AdminTicketsView frames={frames} settings={settings} />
      )}

      {activeMainTab === 'history' && (
        <AdminServiceHistoryView frames={frames} settings={settings} />
      )}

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

      {/* Pop-Up Modal Ubah PIN Meja Loket */}
      {pinModal.isOpen && pinModal.frame && (
        <div
          onClick={() => setPinModal((prev) => ({ ...prev, isOpen: false }))}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 380,
              background: '#FFFFFF',
              borderRadius: 16,
              padding: '24px 22px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
              border: '2px solid #F59E0B',
              display: 'flex',
              flexDirection: 'column',
              gap: 14
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: '#991B1B',
                    color: '#FDE047',
                    fontWeight: 900,
                    fontSize: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {pinModal.frame.code}
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 900, color: '#450A0A' }}>
                    Ubah PIN {pinModal.frame.title}
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 700 }}>
                    {pinModal.frame.subCategory}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPinModal((prev) => ({ ...prev, isOpen: false }))}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
              >
                <X size={18} />
              </button>
            </div>

            {pinModal.error && (
              <div style={{ padding: '8px 12px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 8, color: '#B91C1C', fontSize: '0.78rem', fontWeight: 700 }}>
                {pinModal.error}
              </div>
            )}

            {pinModal.success && (
              <div style={{ padding: '8px 12px', background: '#ECFDF5', border: '1px solid #10B981', borderRadius: 8, color: '#047857', fontSize: '0.78rem', fontWeight: 700 }}>
                ✓ PIN berhasil diperbarui!
              </div>
            )}

            <form onSubmit={handleSavePin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#334155', marginBottom: 4 }}>
                  PIN Meja Baru (4-6 Digit):
                </label>
                <input
                  type="text"
                  value={pinModal.newPin}
                  onChange={(e) => setPinModal((prev) => ({ ...prev, newPin: e.target.value }))}
                  placeholder="Masukkan PIN baru"
                  maxLength={10}
                  autoFocus
                  style={{
                    width: '100%',
                    height: 42,
                    fontSize: '1.2rem',
                    fontWeight: 900,
                    textAlign: 'center',
                    letterSpacing: '3px',
                    borderRadius: 8,
                    border: '1.5px solid #CBD5E1',
                    outline: 'none',
                    color: '#0F172A'
                  }}
                />
              </div>

              <span style={{ fontSize: '0.7rem', color: '#64748B', lineHeight: 1.3 }}>
                * Catatan: Operator meja ini wajib memasukkan PIN ini untuk membuka meja. Kata sandi Super Admin tetap dapat dipakai sebagai Master Key.
              </span>

              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setPinModal((prev) => ({ ...prev, isOpen: false }))}
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 8,
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    color: '#475569',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 8,
                    background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                    border: '1px solid #FDE047',
                    color: '#450A0A',
                    fontSize: '0.8rem',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  Simpan PIN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
