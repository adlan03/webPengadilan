import React, { useState, useEffect, useRef } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { Upload, CheckCircle, AlertCircle, Trash2 } from 'lucide-react';
import { Spinner } from '../atoms/Spinner.jsx';
import { ConfirmModal } from './ConfirmModal.jsx';

export function ImageUploader({
  label = 'Unggah Gambar',
  currentUrl = '',
  type = 'general',
  frameSlug = '',
  onUploaded = () => {},
  onReset = () => {},
  helperText = 'Format: PNG, JPG, WEBP, SVG (Maks. 15MB)'
}) {
  const [uploading, setUploading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [preview, setPreview] = useState(currentUrl);
  const [statusMessage, setStatusMessage] = useState(null);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Ya, Hapus',
    onConfirm: () => {},
    variant: 'danger',
    loading: false
  });
  const fileInputRef = useRef(null);

  useEffect(() => {
    setPreview(currentUrl);
  }, [currentUrl]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setUploading(true);
    setStatusMessage(null);

    try {
      const res = await apiClient.uploadImage(file, { type, frameSlug });
      setPreview(apiClient.resolveAssetUrl(res.url));
      const successMsg = type === 'poster'
        ? '✓ Poster tersimpan & Mode Poster diaktifkan otomatis!'
        : 'Gambar berhasil disimpan!';
      setStatusMessage({ type: 'success', text: successMsg });
      onUploaded(res.url);
    } catch (err) {
      console.error('Upload failed:', err);
      setStatusMessage({ type: 'error', text: err.message || 'Gagal mengunggah gambar' });
    } finally {
      setUploading(false);
    }
  };

  const handleResetImage = () => {
    const confirmTitle = type === 'poster'
      ? 'Hapus Poster Meja'
      : 'Hapus Gambar';

    const confirmMessage = type === 'poster'
      ? 'Hapus poster meja ini dan kembalikan ke mode tampilan antrean biasa?'
      : 'Hapus dan reset gambar ini?';

    setConfirmModal({
      isOpen: true,
      title: confirmTitle,
      message: confirmMessage,
      confirmText: 'Ya, Hapus Gambar',
      variant: 'danger',
      loading: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        setResetting(true);
        setStatusMessage(null);
        try {
          if (frameSlug && type === 'poster') {
            await apiClient.resetFrameImage(frameSlug, type);
          }
          setPreview('');
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
          setStatusMessage({ type: 'success', text: '✓ Gambar berhasil direset / dihapus!' });
          onUploaded('');
          onReset();
          setConfirmModal((prev) => ({ ...prev, isOpen: false, loading: false }));
        } catch (err) {
          console.error('Reset image failed:', err);
          setStatusMessage({ type: 'error', text: err.message || 'Gagal mereset gambar' });
          setConfirmModal((prev) => ({ ...prev, loading: false }));
        } finally {
          setResetting(false);
        }
      }
    });
  };

  const resetBtnLabel = type === 'poster'
    ? 'Reset Poster'
    : 'Reset Gambar';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {label && (
        <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#450A0A', letterSpacing: '0.2px' }}>
          {label}
        </span>
      )}

      <div
        style={{
          border: '2px dashed #CBD5E1',
          borderRadius: 12,
          padding: 14,
          background: '#F8FAFC',
          display: 'flex',
          alignItems: 'center',
          gap: 16
        }}
      >
        <div
          style={{
            width: 70,
            height: 70,
            borderRadius: 8,
            background: '#FFFFFF',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1.5px solid #CBD5E1',
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
            flexShrink: 0
          }}
        >
          {preview ? (
            <img
              src={apiClient.resolveAssetUrl(preview)}
              alt="Preview"
              style={{ width: '100%', height: '100%', objectFit: type === 'poster' ? 'contain' : 'cover' }}
            />
          ) : (
            <Upload size={24} color="#991B1B" />
          )}
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            style={{ display: 'none' }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              disabled={uploading || resetting}
              onClick={() => fileInputRef.current?.click()}
              className="btn btn-secondary"
              style={{
                padding: '7px 14px',
                fontSize: '0.82rem',
                fontWeight: 800,
                color: '#450A0A',
                border: '1.5px solid #991B1B'
              }}
            >
              {uploading ? (
                <>
                  <Spinner size={14} color="#991B1B" />
                  <span>Mengunggah...</span>
                </>
              ) : (
                <>
                  <Upload size={14} color="#991B1B" />
                  <span>Pilih Berkas Baru</span>
                </>
              )}
            </button>

            {preview && (
              <button
                type="button"
                disabled={uploading || resetting}
                onClick={handleResetImage}
                className="btn btn-danger"
                style={{
                  padding: '7px 12px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                {resetting ? (
                  <Spinner size={13} color="#FFFFFF" />
                ) : (
                  <Trash2 size={14} />
                )}
                <span>{resetBtnLabel}</span>
              </button>
            )}
          </div>

          <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 600 }}>{helperText}</span>

          {statusMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.8rem',
                fontWeight: 700,
                color: statusMessage.type === 'success' ? '#047857' : '#DC2626'
              }}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle size={14} />
              ) : (
                <AlertCircle size={14} />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Pop-Up Modal Konfirmasi Reset Gambar */}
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
