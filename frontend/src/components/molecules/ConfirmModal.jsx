import React from 'react';
import { AlertTriangle, Trash2, X, CheckCircle, Info } from 'lucide-react';
import { Spinner } from '../atoms/Spinner.jsx';

export function ConfirmModal({
  isOpen = false,
  onClose = () => {},
  onConfirm = () => {},
  title = 'Konfirmasi Tindakan',
  message = 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  variant = 'danger', // 'danger' | 'warning' | 'primary'
  loading = false,
  icon = null
}) {
  if (!isOpen) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          iconBg: '#FEF2F2',
          iconBorder: '#EF4444',
          iconColor: '#DC2626',
          confirmBg: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)',
          confirmHover: '#991B1B',
          confirmShadow: '0 4px 14px rgba(220, 38, 38, 0.4)',
          defaultIcon: <Trash2 size={24} />
        };
      case 'warning':
        return {
          iconBg: '#FFFBEB',
          iconBorder: '#F59E0B',
          iconColor: '#D97706',
          confirmBg: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
          confirmHover: '#92400E',
          confirmShadow: '0 4px 14px rgba(217, 119, 6, 0.35)',
          defaultIcon: <AlertTriangle size={24} />
        };
      case 'primary':
      default:
        return {
          iconBg: '#EFF6FF',
          iconBorder: '#3B82F6',
          iconColor: '#2563EB',
          confirmBg: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
          confirmHover: '#1E40AF',
          confirmShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
          defaultIcon: <Info size={24} />
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={loading ? undefined : onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 20,
          maxWidth: 440,
          width: '100%',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.3)',
          display: 'flex',
          flexDirection: 'column',
          border: '1.5px solid #E2E8F0',
          animation: 'modalSlideIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div
          style={{
            padding: '20px 24px 14px 24px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 16
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: styles.iconBg,
              border: `1.5px solid ${styles.iconBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: styles.iconColor,
              flexShrink: 0
            }}
          >
            {icon || styles.defaultIcon}
          </div>

          <div style={{ flex: 1 }}>
            <h3
              style={{
                fontSize: '1.12rem',
                fontWeight: 900,
                color: '#0F172A',
                margin: '0 0 6px 0',
                lineHeight: 1.3
              }}
            >
              {title}
            </h3>
            <div
              style={{
                fontSize: '0.88rem',
                color: '#475569',
                lineHeight: 1.5,
                fontWeight: 600
              }}
            >
              {message}
            </div>
          </div>

          {!loading && (
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94A3B8',
                cursor: 'pointer',
                padding: 4,
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div
          style={{
            padding: '14px 24px 20px 24px',
            background: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10
          }}
        >
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            style={{
              padding: '9px 18px',
              borderRadius: 10,
              fontSize: '0.86rem',
              fontWeight: 800,
              background: '#FFFFFF',
              border: '1.5px solid #CBD5E1',
              color: '#334155',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {cancelText}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            style={{
              padding: '10px 22px',
              borderRadius: 10,
              fontSize: '0.88rem',
              fontWeight: 900,
              background: styles.confirmBg,
              border: 'none',
              color: '#FFFFFF',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: styles.confirmShadow
            }}
          >
            {loading ? (
              <>
                <Spinner size={16} color="#FFFFFF" />
                <span>Memproses...</span>
              </>
            ) : (
              <span>{confirmText}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
