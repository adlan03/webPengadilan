import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { Spinner } from '../atoms/Spinner.jsx';
import {
  Plus,
  X,
  ExternalLink,
  Trash2,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Layers
} from 'lucide-react';

const MAX_ACTIVE_FRAMES = 8;

const BADGE_COLORS = {
  posbakum: '#0D9488',
  btn: '#EA580C'
};

export function OptionalMejaPopover({ frames = [], currentSlug = '' }) {
  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const popoverRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState(null);
  const [busySlug, setBusySlug] = useState(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [subCategory, setSubCategory] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState(null);
  const [notice, setNotice] = useState(null);

  const optionalFrames = (frames || []).filter((f) => f.isOptional);
  const activeFramesCount = (frames || []).filter((f) => f.enabled !== false).length;
  const activeOptionalCount = optionalFrames.filter((f) => f.enabled !== false).length;

  const updatePopoverPosition = useCallback(() => {
    if (!buttonRef.current || typeof window === 'undefined') return;
    const rect = buttonRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(390, vw - 24);

    // Hindari tertimpa sidebar kiri pada layar desktop
    let minLeft = 12;
    const sidebarEl = document.querySelector('.dashboard-sidebar');
    if (sidebarEl) {
      const sbRect = sidebarEl.getBoundingClientRect();
      if (sbRect.height > 200 && sbRect.left <= 10 && sbRect.right < vw - width - 24) {
        minLeft = Math.max(minLeft, Math.round(sbRect.right) + 12);
      }
    }

    const maxLeft = Math.max(minLeft, vw - width - 16);
    // Buka sejajar kiri tombol jika cukup ruang, jika mepet kanan sejajarkan kanan tombol
    let preferredLeft = rect.left;
    if (preferredLeft + width > vw - 16) {
      preferredLeft = rect.right - width;
    }
    const clampedLeft = Math.max(minLeft, Math.min(preferredLeft, maxLeft));

    const belowTop = rect.bottom + 8;
    const spaceBelow = vh - belowTop - 16;
    const top = spaceBelow >= 240 ? belowTop : Math.max(16, vh - Math.min(520, vh - 32) - 16);
    const maxHeight = Math.max(240, vh - top - 16);

    setPopoverStyle({
      position: 'fixed',
      top: Math.round(top),
      left: Math.round(clampedLeft),
      width: Math.round(width),
      maxHeight: Math.round(maxHeight),
      overflowY: 'auto',
      zIndex: 1200
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePopoverPosition();
    const rafId = window.requestAnimationFrame(updatePopoverPosition);
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
    };
  }, [open, activeFramesCount, optionalFrames.length, showCustomForm, updatePopoverPosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        (!popoverRef.current || !popoverRef.current.contains(e.target))
      ) {
        setOpen(false);
        setConfirmDeleteSlug(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const flashNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const handleToggle = async (item) => {
    const nextEnabled = !item.enabled;
    setBusySlug(item.slug);
    setNotice(null);
    try {
      await apiClient.setFrameVisibility(item.slug, nextEnabled);
      flashNotice(
        'success',
        nextEnabled
          ? `${item.title} (${item.subCategory}) ditampilkan di Videotron & /antrean.`
          : `${item.title} (${item.subCategory}) disembunyikan (data tetap tersimpan).`
      );
    } catch (err) {
      flashNotice('error', err.message || 'Gagal mengubah tampilan meja.');
    } finally {
      setBusySlug(null);
    }
  };

  const handleCreateCustom = async (e) => {
    e.preventDefault();
    const cleanSub = subCategory.trim();
    if (cleanSub.length < 2) {
      flashNotice('error', 'Nama layanan / meja wajib diisi minimal 2 huruf.');
      return;
    }

    setCreating(true);
    setNotice(null);
    try {
      await apiClient.createCustomFrame({
        subCategory: cleanSub,
        serviceName: serviceName.trim() || cleanSub,
        code: code.trim().toUpperCase()
      });
      setSubCategory('');
      setServiceName('');
      setCode('');
      setShowCustomForm(false);
      flashNotice('success', `Meja "${cleanSub.toUpperCase()}" berhasil ditambahkan & diaktifkan.`);
    } catch (err) {
      flashNotice('error', err.message || 'Gagal menambahkan meja baru.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteCustom = async (item) => {
    setBusySlug(item.slug);
    setNotice(null);
    try {
      await apiClient.deleteCustomFrame(item.slug);
      setConfirmDeleteSlug(null);
      flashNotice('success', `${item.title} (${item.subCategory}) berhasil dihapus.`);
    } catch (err) {
      flashNotice('error', err.message || 'Gagal menghapus meja.');
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          padding: '9px 15px',
          borderRadius: 11,
          fontSize: '0.84rem',
          fontWeight: 800,
          cursor: 'pointer',
          border: open || activeOptionalCount > 0 ? '1.5px solid #2563EB' : '1.5px dashed #93C5FD',
          background: open ? '#EFF6FF' : activeOptionalCount > 0 ? '#F0F9FF' : '#FFFFFF',
          color: '#1D4ED8',
          boxShadow: open ? '0 6px 16px rgba(37, 99, 235, 0.16)' : '0 2px 6px rgba(15, 23, 42, 0.03)',
          transition: 'all 0.15s ease'
        }}
        title="Aktifkan/sembunyikan Meja Posbakum, Bank BTN, atau tambah meja baru"
      >
        <Plus size={15} strokeWidth={2.8} />
        <span>Meja Opsional</span>
        {activeOptionalCount > 0 && (
          <span
            style={{
              background: '#2563EB',
              color: '#FFFFFF',
              borderRadius: 999,
              padding: '1px 7px',
              fontSize: '0.7rem',
              fontWeight: 900
            }}
          >
            +{activeOptionalCount}
          </span>
        )}
      </button>

      {open && popoverStyle && (
        <div
          ref={popoverRef}
          style={{
            ...popoverStyle,
            background: '#FFFFFF',
            borderRadius: 16,
            border: '1.5px solid #CBD5E1',
            boxShadow: '0 20px 44px -10px rgba(15, 23, 42, 0.28)',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          {/* Popover Header */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Layers size={16} color="#2563EB" />
                <span style={{ fontSize: '0.92rem', fontWeight: 900, color: '#0F172A' }}>
                  Meja Tambahan (Opsional)
                </span>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.73rem', color: '#64748B', fontWeight: 600, lineHeight: 1.35 }}>
                Aktifkan untuk memunculkan di Videotron &amp; Ambil Antrean. Maksimal <strong>{MAX_ACTIVE_FRAMES} meja aktif</strong> agar tetap rapi 1 baris.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: '1px solid #E2E8F0',
                background: '#F8FAFC',
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0
              }}
              title="Tutup"
            >
              <X size={15} />
            </button>
          </div>

          {/* Active Capacity Pill */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '7px 11px',
              borderRadius: 10,
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#334155'
            }}
          >
            <span>Slot Meja Aktif di Layar</span>
            <span
              style={{
                background: activeFramesCount >= MAX_ACTIVE_FRAMES ? '#FEF2F2' : '#EFF6FF',
                color: activeFramesCount >= MAX_ACTIVE_FRAMES ? '#DC2626' : '#1D4ED8',
                padding: '2px 9px',
                borderRadius: 999,
                fontWeight: 900
              }}
            >
              {activeFramesCount} / {MAX_ACTIVE_FRAMES} Meja
            </span>
          </div>

          {notice && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 10px',
                borderRadius: 9,
                fontSize: '0.76rem',
                fontWeight: 700,
                background: notice.type === 'success' ? '#ECFDF5' : '#FEF2F2',
                color: notice.type === 'success' ? '#047857' : '#B91C1C',
                border: `1px solid ${notice.type === 'success' ? '#6EE7B7' : '#FCA5A5'}`
              }}
            >
              {notice.type === 'success' ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
              <span>{notice.text}</span>
            </div>
          )}

          {/* Optional Meja List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
            {optionalFrames.map((item) => {
              const isEnabled = item.enabled === true;
              const isBusy = busySlug === item.slug;
              const badgeColor = BADGE_COLORS[item.slug] || '#2563EB';

              return (
                <div
                  key={item.slug}
                  style={{
                    padding: '10px 11px',
                    borderRadius: 12,
                    border: isEnabled ? '1.5px solid #93C5FD' : '1px solid #E2E8F0',
                    background: isEnabled ? '#F0F9FF' : '#FFFFFF',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          background: isEnabled ? badgeColor : '#94A3B8',
                          color: '#FFFFFF',
                          fontWeight: 900,
                          fontSize: '0.92rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        {item.code}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 900,
                            color: '#0F172A',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {item.title} &mdash; {item.subCategory}
                        </div>
                        <div
                          style={{
                            fontSize: '0.71rem',
                            color: '#64748B',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {item.serviceName}
                        </div>
                      </div>
                    </div>

                    {/* Toggle Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isEnabled}
                      disabled={isBusy}
                      onClick={() => handleToggle(item)}
                      style={{
                        width: 46,
                        height: 26,
                        borderRadius: 999,
                        border: 'none',
                        padding: 3,
                        background: isEnabled ? '#2563EB' : '#CBD5E1',
                        cursor: isBusy ? 'wait' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: isEnabled ? 'flex-end' : 'flex-start',
                        transition: 'background 0.18s ease',
                        flexShrink: 0
                      }}
                      title={isEnabled ? 'Klik untuk sembunyikan dari layar' : 'Klik untuk tampilkan di layar'}
                    >
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          background: '#FFFFFF',
                          boxShadow: '0 2px 4px rgba(15, 23, 42, 0.2)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        {isBusy && <Spinner size={11} color="#2563EB" />}
                      </span>
                    </button>
                  </div>

                  {/* Quick Actions Row */}
                  {(isEnabled || item.isCustom) && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingTop: 2 }}>
                      {isEnabled && item.slug !== currentSlug ? (
                        <a
                          href={`/operator/${item.slug}`}
                          onClick={() => setOpen(false)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: '0.73rem',
                            fontWeight: 800,
                            color: '#1D4ED8',
                            textDecoration: 'none'
                          }}
                        >
                          <ExternalLink size={12} />
                          <span>Buka Kontrol {item.title}</span>
                        </a>
                      ) : (
                        <span style={{ fontSize: '0.71rem', color: isEnabled ? '#059669' : '#94A3B8', fontWeight: 700 }}>
                          {isEnabled ? 'Sedang dibuka' : 'Disembunyikan'}
                        </span>
                      )}

                      {item.isCustom && (
                        confirmDeleteSlug === item.slug ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteCustom(item)}
                              style={{
                                padding: '3px 8px',
                                borderRadius: 6,
                                border: 'none',
                                background: '#DC2626',
                                color: '#FFFFFF',
                                fontSize: '0.7rem',
                                fontWeight: 800,
                                cursor: 'pointer'
                              }}
                            >
                              Ya, Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlug(null)}
                              style={{
                                padding: '3px 7px',
                                borderRadius: 6,
                                border: '1px solid #CBD5E1',
                                background: '#FFFFFF',
                                color: '#475569',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlug(item.slug)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 8px',
                              borderRadius: 6,
                              border: '1px solid #FCA5A5',
                              background: '#FEF2F2',
                              color: '#DC2626',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            <Trash2 size={11} />
                            <span>Hapus</span>
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Collapsible Custom Meja Creator */}
          <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 10 }}>
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: 10,
                padding: '8px 11px',
                fontSize: '0.78rem',
                fontWeight: 800,
                color: '#1E3A8A',
                cursor: 'pointer'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Plus size={14} color="#2563EB" />
                <span>Tambah Meja Kustom Lainnya</span>
              </span>
              {showCustomForm ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showCustomForm && (
              <form onSubmit={handleCreateCustom} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 78px', gap: 8 }}>
                  <input
                    type="text"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    placeholder="Nama Meja (cth: MEDIASI)"
                    maxLength={32}
                    className="form-input"
                    style={{ height: 36, fontSize: '0.8rem' }}
                  />
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="Kode"
                    maxLength={2}
                    className="form-input"
                    style={{ height: 36, fontSize: '0.8rem', textAlign: 'center', fontWeight: 800 }}
                  />
                </div>
                <input
                  type="text"
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  placeholder="Deskripsi layanan (opsional)"
                  maxLength={90}
                  className="form-input"
                  style={{ height: 36, fontSize: '0.8rem' }}
                />
                <button
                  type="submit"
                  disabled={creating || activeFramesCount >= MAX_ACTIVE_FRAMES}
                  className="btn btn-primary"
                  style={{ height: 36, fontSize: '0.8rem', justifyContent: 'center' }}
                >
                  {creating ? (
                    <>
                      <Spinner size={14} color="#FFFFFF" />
                      <span>Menambahkan...</span>
                    </>
                  ) : (
                    <span>Simpan &amp; Aktifkan Meja</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
