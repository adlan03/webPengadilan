import React, { useState, useRef } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { Spinner } from '../atoms/Spinner.jsx';
import { ConfirmModal } from './ConfirmModal.jsx';
import {
  Upload,
  Plus,
  Film,
  Image as ImageIcon,
  Images,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Check,
  CheckCircle,
  AlertCircle,
  Play,
  Maximize2,
  X,
  Eye,
  EyeOff
} from 'lucide-react';

export function MediaGalleryManager({
  frame,
  posterFit = 'cover',
  onFitChange = () => {}
}) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [busyItemId, setBusyItemId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'active' | 'image' | 'video'
  const [lightboxId, setLightboxId] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Ya, Hapus',
    variant: 'danger',
    loading: false,
    onConfirm: () => {}
  });

  const gallery = Array.isArray(frame?.gallery)
    ? frame.gallery
    : frame?.posterUrl
    ? [
        {
          id: `med-legacy-${frame.slug || frame.id}`,
          url: frame.posterUrl,
          mediaType: 'image',
          title: 'Poster Meja',
          enabled: frame.displayMode === 'poster'
        }
      ]
    : [];

  const activeCount = gallery.filter((it) => it.enabled !== false).length;
  const imageCount = gallery.filter((it) => it.mediaType !== 'video').length;
  const videoCount = gallery.filter((it) => it.mediaType === 'video').length;

  const filteredGallery = gallery.filter((item) => {
    if (activeFilter === 'active') return item.enabled !== false;
    if (activeFilter === 'image') return item.mediaType !== 'video';
    if (activeFilter === 'video') return item.mediaType === 'video';
    return true;
  });

  const lightboxIndex = lightboxId ? gallery.findIndex((it) => it.id === lightboxId) : -1;
  const lightboxItem = lightboxIndex >= 0 ? gallery[lightboxIndex] : null;

  const showNotice = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage(null), 3200);
  };

  const uploadFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setUploading(true);
    setStatusMessage(null);
    try {
      await apiClient.uploadGalleryMedia(frame.slug, files);
      showNotice('success', `${files.length} berkas media berhasil ditambahkan ke galeri.`);
    } catch (err) {
      showNotice('error', err.message || 'Gagal mengunggah media.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFilesSelected = async (e) => {
    await uploadFiles(e.target.files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    if (e.dataTransfer?.files?.length > 0) {
      await uploadFiles(e.dataTransfer.files);
    }
  };

  const handleToggleEnabled = async (item) => {
    setBusyItemId(item.id);
    try {
      await apiClient.toggleGalleryItem(frame.slug, item.id, {
        enabled: item.enabled === false
      });
    } catch (err) {
      showNotice('error', err.message || 'Gagal memperbarui status media.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleMove = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= gallery.length) return;

    const ids = gallery.map((it) => it.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);

    setBusyItemId(moved);
    try {
      await apiClient.reorderGallery(frame.slug, ids);
    } catch (err) {
      showNotice('error', err.message || 'Gagal mengubah urutan galeri.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDelete = (item) => {
    setConfirmModal({
      isOpen: true,
      title: 'Hapus Media dari Galeri',
      message: `Yakin ingin menghapus ${item.mediaType === 'video' ? 'video' : 'foto'} "${item.title || 'Media'}" dari galeri ${frame.title}?`,
      confirmText: 'Ya, Hapus Media',
      variant: 'danger',
      loading: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
          await apiClient.deleteGalleryItem(frame.slug, item.id);
          if (lightboxId === item.id) setLightboxId(null);
          showNotice('success', 'Media berhasil dihapus dari galeri.');
        } catch (err) {
          showNotice('error', err.message || 'Gagal menghapus media.');
        } finally {
          setConfirmModal((prev) => ({ ...prev, isOpen: false, loading: false }));
        }
      }
    });
  };

  const openPrevLightbox = () => {
    if (gallery.length <= 1 || lightboxIndex < 0) return;
    const prevIdx = (lightboxIndex - 1 + gallery.length) % gallery.length;
    setLightboxId(gallery[prevIdx].id);
  };

  const openNextLightbox = () => {
    if (gallery.length <= 1 || lightboxIndex < 0) return;
    const nextIdx = (lightboxIndex + 1) % gallery.length;
    setLightboxId(gallery[nextIdx].id);
  };

  const filterTabs = [
    { id: 'all', label: 'Semua', count: gallery.length },
    { id: 'active', label: 'Tampil di Layar', count: activeCount },
    { id: 'image', label: 'Foto', count: imageCount },
    { id: 'video', label: 'Video', count: videoCount }
  ];

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        position: 'relative',
        borderRadius: 14,
        transition: 'box-shadow 0.2s ease'
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
        onChange={handleFilesSelected}
        style={{ display: 'none' }}
      />

      {/* Drag & Drop Visual Overlay */}
      {isDragging && (
        <div
          style={{
            position: 'absolute',
            inset: -6,
            zIndex: 30,
            background: 'rgba(239, 246, 255, 0.94)',
            border: '2.5px dashed #2563EB',
            borderRadius: 16,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            pointerEvents: 'none',
            backdropFilter: 'blur(3px)'
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: '#2563EB',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px rgba(37, 99, 235, 0.35)'
            }}
          >
            <Upload size={24} />
          </div>
          <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#1E3A8A' }}>
            Lepaskan Foto atau Video di Sini
          </div>
          <div style={{ fontSize: '0.76rem', color: '#475569', fontWeight: 600 }}>
            Mendukung banyak file JPG, PNG, WEBP, MP4, WEBM, MOV sekaligus
          </div>
        </div>
      )}

      {/* Gallery Header Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              background: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
              border: '1px solid #BFDBFE',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Images size={19} color="#2563EB" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.94rem', fontWeight: 900, color: '#0F172A' }}>
                Galeri Media
              </span>
              <span
                style={{
                  background: activeCount > 0 ? '#EFF6FF' : '#F1F5F9',
                  color: activeCount > 0 ? '#1D4ED8' : '#64748B',
                  border: `1px solid ${activeCount > 0 ? '#93C5FD' : '#CBD5E1'}`,
                  borderRadius: 999,
                  padding: '2px 9px',
                  fontSize: '0.71rem',
                  fontWeight: 800
                }}
              >
                {activeCount}/{gallery.length} Ditampilkan
              </span>
            </div>
            <div style={{ fontSize: '0.73rem', color: '#64748B', fontWeight: 600, marginTop: 1 }}>
              Foto berganti <strong>20 dtk</strong> • Swafoto &amp; antrean tampil <strong>30 dtk</strong> saat Panggil &amp; <strong>10 dtk</strong> saat Layani
            </div>
          </div>
        </div>

        {/* Fit Selector + Primary Upload Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              background: '#F1F5F9',
              padding: 3,
              borderRadius: 10,
              border: '1px solid #E2E8F0'
            }}
          >
            <button
              type="button"
              onClick={() => onFitChange('cover')}
              style={{
                padding: '5px 10px',
                borderRadius: 7,
                fontSize: '0.73rem',
                fontWeight: 800,
                border: 'none',
                cursor: 'pointer',
                background: posterFit === 'cover' ? '#FFFFFF' : 'transparent',
                color: posterFit === 'cover' ? '#1D4ED8' : '#64748B',
                boxShadow: posterFit === 'cover' ? '0 1px 3px rgba(15,23,42,0.1)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              Isi Penuh
            </button>
            <button
              type="button"
              onClick={() => onFitChange('contain')}
              style={{
                padding: '5px 10px',
                borderRadius: 7,
                fontSize: '0.73rem',
                fontWeight: 800,
                border: 'none',
                cursor: 'pointer',
                background: posterFit === 'contain' ? '#FFFFFF' : 'transparent',
                color: posterFit === 'contain' ? '#1D4ED8' : '#64748B',
                boxShadow: posterFit === 'contain' ? '0 1px 3px rgba(15,23,42,0.1)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              Muat Utuh
            </button>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="btn btn-primary"
            style={{
              padding: '7px 14px',
              borderRadius: 10,
              fontSize: '0.79rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            {uploading ? (
              <>
                <Spinner size={14} color="#FFFFFF" />
                <span>Mengunggah...</span>
              </>
            ) : (
              <>
                <Plus size={15} strokeWidth={2.8} />
                <span>Tambah Media</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Filter Pills Bar */}
      {gallery.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            paddingBottom: 2
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {filterTabs.map((tab) => {
              const isSelected = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 999,
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: isSelected ? '1px solid #2563EB' : '1px solid #E2E8F0',
                    background: isSelected ? '#2563EB' : '#FFFFFF',
                    color: isSelected ? '#FFFFFF' : '#475569',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: '0.71rem', color: '#94A3B8', fontWeight: 600 }}>
            Klik bulatan kiri atas untuk ceklis • Klik foto/video untuk pratinjau penuh
          </span>
        </div>
      )}

      {/* Status Notice */}
      {statusMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            padding: '9px 12px',
            borderRadius: 10,
            fontSize: '0.8rem',
            fontWeight: 700,
            background: statusMessage.type === 'success' ? '#ECFDF5' : '#FEF2F2',
            color: statusMessage.type === 'success' ? '#047857' : '#B91C1C',
            border: `1px solid ${statusMessage.type === 'success' ? '#6EE7B7' : '#FCA5A5'}`
          }}
        >
          {statusMessage.type === 'success' ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Gallery Canvas */}
      {gallery.length === 0 ? (
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          style={{
            width: '100%',
            padding: '32px 20px',
            borderRadius: 16,
            border: '2px dashed #93C5FD',
            background: 'linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            cursor: uploading ? 'wait' : 'pointer',
            transition: 'all 0.18s ease'
          }}
        >
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: '50%',
              background: '#2563EB',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 18px -4px rgba(37, 99, 235, 0.4)'
            }}
          >
            {uploading ? <Spinner size={24} color="#FFFFFF" /> : <Upload size={24} />}
          </div>
          <div style={{ fontSize: '0.92rem', fontWeight: 900, color: '#0F172A' }}>
            Galeri Meja Masih Kosong
          </div>
          <div style={{ fontSize: '0.77rem', color: '#64748B', fontWeight: 600, maxWidth: 420 }}>
            Klik di sini atau seret (drag &amp; drop) beberapa foto poster &amp; video sekaligus (JPG, PNG, WEBP, MP4, WEBM, MOV).
          </div>
        </button>
      ) : filteredGallery.length === 0 ? (
        <div
          style={{
            padding: '26px 14px',
            textAlign: 'center',
            background: '#F8FAFC',
            borderRadius: 14,
            border: '1px dashed #CBD5E1',
            color: '#64748B',
            fontSize: '0.82rem',
            fontWeight: 600
          }}
        >
          Tidak ada media pada filter ini.
        </div>
      ) : (
        <div className="ptsp-gallery-grid">
          {filteredGallery.map((item) => {
            const actualIdx = gallery.findIndex((g) => g.id === item.id);
            const isChecked = item.enabled !== false;
            const isVideo = item.mediaType === 'video';
            const isBusy = busyItemId === item.id;
            const resolvedUrl = apiClient.resolveAssetUrl(item.url);

            return (
              <div
                key={item.id}
                onClick={() => setLightboxId(item.id)}
                className={`ptsp-gallery-tile ${isChecked ? 'is-active' : 'is-inactive'}`}
                title="Klik untuk membuka pratinjau penuh"
              >
                {/* Full-Bleed Portrait Media */}
                {isVideo ? (
                  <video
                    src={resolvedUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="ptsp-gallery-tile-media"
                  />
                ) : (
                  <img
                    src={resolvedUrl}
                    alt={item.title || 'Poster'}
                    className="ptsp-gallery-tile-media"
                  />
                )}

                {/* Gradient Scrim */}
                <div className="ptsp-gallery-scrim" />

                {/* Top-Left Circular Selection Checkbox (Google Photos / iOS Style) */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleEnabled(item);
                  }}
                  title={isChecked ? 'Aktif di Layar — klik untuk sembunyikan' : 'Tidak tampil — klik untuk tampilkan di layar'}
                  style={{
                    position: 'absolute',
                    top: 9,
                    left: 9,
                    zIndex: 6,
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    border: isChecked ? '2px solid #FFFFFF' : '2px solid rgba(255, 255, 255, 0.85)',
                    background: isChecked ? '#2563EB' : 'rgba(15, 23, 42, 0.48)',
                    backdropFilter: 'blur(6px)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isBusy ? 'wait' : 'pointer',
                    padding: 0,
                    boxShadow: isChecked
                      ? '0 4px 10px rgba(37, 99, 235, 0.55)'
                      : '0 2px 6px rgba(0, 0, 0, 0.3)',
                    transition: 'all 0.16s ease'
                  }}
                >
                  {isBusy ? (
                    <Spinner size={12} color="#FFFFFF" />
                  ) : isChecked ? (
                    <Check size={15} strokeWidth={3.2} />
                  ) : null}
                </button>

                {/* Top-Right Order & Type Badges */}
                <div
                  style={{
                    position: 'absolute',
                    top: 9,
                    right: 9,
                    zIndex: 5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  {isVideo && (
                    <span
                      style={{
                        background: 'rgba(124, 58, 237, 0.88)',
                        color: '#FFFFFF',
                        backdropFilter: 'blur(6px)',
                        borderRadius: 999,
                        padding: '2px 7px',
                        fontSize: '0.62rem',
                        fontWeight: 900,
                        letterSpacing: '0.4px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3
                      }}
                    >
                      <Film size={10} />
                      <span>VIDEO</span>
                    </span>
                  )}
                  <span
                    style={{
                      background: 'rgba(15, 23, 42, 0.68)',
                      color: isChecked ? '#FDE047' : '#CBD5E1',
                      backdropFilter: 'blur(6px)',
                      borderRadius: 999,
                      padding: '2px 7px',
                      fontSize: '0.65rem',
                      fontWeight: 900
                    }}
                  >
                    #{actualIdx + 1}
                  </span>
                </div>

                {/* Center Play Badge for Videos */}
                {isVideo && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '46%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      zIndex: 4,
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      background: 'rgba(15, 23, 42, 0.58)',
                      border: '2px solid rgba(255, 255, 255, 0.85)',
                      backdropFilter: 'blur(4px)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                      boxShadow: '0 6px 16px rgba(0,0,0,0.35)'
                    }}
                  >
                    <Play size={18} color="#FFFFFF" fill="#FFFFFF" style={{ marginLeft: 2 }} />
                  </div>
                )}

                {/* Bottom Overlay: Title + Status Pill + Floating Glass Controls */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 6,
                    padding: '8px 9px 9px 9px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      color: '#FFFFFF',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      textShadow: '0 1px 4px rgba(0,0,0,0.7)'
                    }}
                    title={item.title}
                  >
                    {item.title || (isVideo ? 'Video Meja' : 'Poster Meja')}
                  </div>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4
                    }}
                  >
                    {/* Reorder Arrows (Left/Right in Grid) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {activeFilter === 'all' && (
                        <>
                          <button
                            type="button"
                            className="ptsp-gallery-icon-btn"
                            disabled={isBusy || actualIdx === 0}
                            onClick={() => handleMove(actualIdx, -1)}
                            title="Geser ke kiri (lebih awal)"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <button
                            type="button"
                            className="ptsp-gallery-icon-btn"
                            disabled={isBusy || actualIdx === gallery.length - 1}
                            onClick={() => handleMove(actualIdx, 1)}
                            title="Geser ke kanan (lebih akhir)"
                          >
                            <ChevronRight size={14} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="ptsp-gallery-icon-btn"
                        onClick={() => setLightboxId(item.id)}
                        title="Pratinjau Penuh"
                      >
                        <Maximize2 size={12} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="ptsp-gallery-icon-btn is-danger"
                      disabled={isBusy}
                      onClick={() => handleDelete(item)}
                      title="Hapus media ini"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Inline "Tambah Media" Portrait Tile */}
          {activeFilter === 'all' && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="ptsp-gallery-add-tile"
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  background: '#FFFFFF',
                  border: '1.5px solid #BFDBFE',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 10px rgba(37, 99, 235, 0.14)'
                }}
              >
                {uploading ? <Spinner size={18} color="#2563EB" /> : <Plus size={22} color="#2563EB" strokeWidth={2.6} />}
              </div>
              <div style={{ fontSize: '0.78rem', fontWeight: 900, color: '#1E3A8A', lineHeight: 1.25 }}>
                {uploading ? 'Mengunggah...' : 'Tambah Foto / Video'}
              </div>
              <div style={{ fontSize: '0.67rem', color: '#64748B', fontWeight: 600 }}>
                Klik atau seret file ke sini
              </div>
            </button>
          )}
        </div>
      )}

      {/* Full-Screen Gallery Lightbox Viewer */}
      {lightboxItem && (
        <div
          onClick={() => setLightboxId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(2, 6, 23, 0.92)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '16px 20px'
          }}
        >
          {/* Lightbox Top Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              color: '#FFFFFF'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  background: 'rgba(255, 255, 255, 0.14)',
                  borderRadius: 999,
                  padding: '4px 10px',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  color: '#FDE047'
                }}
              >
                {lightboxIndex + 1} / {gallery.length}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: lightboxItem.mediaType === 'video' ? 'rgba(124, 58, 237, 0.85)' : 'rgba(37, 99, 235, 0.8)',
                  borderRadius: 999,
                  padding: '3px 9px',
                  fontSize: '0.7rem',
                  fontWeight: 800
                }}
              >
                {lightboxItem.mediaType === 'video' ? <Film size={12} /> : <ImageIcon size={12} />}
                <span>{lightboxItem.mediaType === 'video' ? 'VIDEO' : 'FOTO'}</span>
              </span>
              <span style={{ fontSize: '0.92rem', fontWeight: 800 }}>
                {lightboxItem.title || 'Media Galeri'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                disabled={busyItemId === lightboxItem.id}
                onClick={() => handleToggleEnabled(lightboxItem)}
                style={{
                  padding: '6px 13px',
                  borderRadius: 999,
                  border: lightboxItem.enabled !== false ? '1px solid #60A5FA' : '1px solid rgba(255,255,255,0.28)',
                  background: lightboxItem.enabled !== false ? '#2563EB' : 'rgba(255,255,255,0.12)',
                  color: '#FFFFFF',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                {lightboxItem.enabled !== false ? <Eye size={14} /> : <EyeOff size={14} />}
                <span>{lightboxItem.enabled !== false ? 'Tampil di Layar' : 'Disembunyikan'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleDelete(lightboxItem)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: '1px solid rgba(248, 113, 113, 0.5)',
                  background: 'rgba(220, 38, 38, 0.25)',
                  color: '#FCA5A5',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <Trash2 size={14} />
                <span>Hapus</span>
              </button>

              <button
                type="button"
                onClick={() => setLightboxId(null)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(255,255,255,0.14)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title="Tutup Pratinjau"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Lightbox Center Stage */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              margin: '14px 0'
            }}
          >
            {gallery.length > 1 && (
              <button
                type="button"
                onClick={openPrevLightbox}
                style={{
                  position: 'absolute',
                  left: 0,
                  zIndex: 5,
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(15, 23, 42, 0.72)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title="Media Sebelumnya"
              >
                <ChevronLeft size={24} />
              </button>
            )}

            {lightboxItem.mediaType === 'video' ? (
              <video
                key={lightboxItem.id}
                src={apiClient.resolveAssetUrl(lightboxItem.url)}
                controls
                autoPlay
                playsInline
                style={{
                  maxWidth: '84vw',
                  maxHeight: '72vh',
                  borderRadius: 14,
                  background: '#000000',
                  boxShadow: '0 24px 50px rgba(0, 0, 0, 0.6)'
                }}
              />
            ) : (
              <img
                src={apiClient.resolveAssetUrl(lightboxItem.url)}
                alt={lightboxItem.title || 'Media Galeri'}
                style={{
                  maxWidth: '84vw',
                  maxHeight: '72vh',
                  objectFit: 'contain',
                  borderRadius: 14,
                  boxShadow: '0 24px 50px rgba(0, 0, 0, 0.6)'
                }}
              />
            )}

            {gallery.length > 1 && (
              <button
                type="button"
                onClick={openNextLightbox}
                style={{
                  position: 'absolute',
                  right: 0,
                  zIndex: 5,
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(15, 23, 42, 0.72)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title="Media Berikutnya"
              >
                <ChevronRight size={24} />
              </button>
            )}
          </div>

          {/* Lightbox Bottom Filmstrip */}
          {gallery.length > 1 && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                overflowX: 'auto',
                padding: '4px 0'
              }}
            >
              {gallery.map((thumb) => {
                const isCurrent = thumb.id === lightboxItem.id;
                const thumbUrl = apiClient.resolveAssetUrl(thumb.url);
                return (
                  <button
                    key={thumb.id}
                    type="button"
                    onClick={() => setLightboxId(thumb.id)}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 10,
                      overflow: 'hidden',
                      padding: 0,
                      border: isCurrent ? '2.5px solid #60A5FA' : '1.5px solid rgba(255,255,255,0.22)',
                      opacity: isCurrent ? 1 : 0.58,
                      cursor: 'pointer',
                      flexShrink: 0,
                      background: '#0F172A',
                      position: 'relative'
                    }}
                  >
                    {thumb.mediaType === 'video' ? (
                      <video
                        src={thumbUrl}
                        muted
                        playsInline
                        preload="metadata"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <img
                        src={thumbUrl}
                        alt={thumb.title || 'Thumb'}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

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
