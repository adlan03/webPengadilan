import React, { useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { Lock, Eye, EyeOff, KeyRound, AlertCircle, CheckCircle, ArrowLeft, ArrowRight } from 'lucide-react';
import { Spinner } from '../atoms/Spinner.jsx';

export function OperatorLoginGate({ slug = 'ecourt', frame = {}, onLoginSuccess = () => {} }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const loketCode =
    frame.code ||
    (slug === 'ecourt'
      ? 'A'
      : slug === 'pidana'
      ? 'B'
      : slug === 'perdata'
      ? 'C'
      : slug === 'umum'
      ? 'D'
      : slug === 'hukum'
      ? 'E'
      : slug === 'posbakum'
      ? 'F'
      : slug === 'btn' || slug === 'bni'
      ? 'G'
      : 'M');
  const loketTitle = frame.title || `MEJA ${slug.toUpperCase()}`;
  const loketCategory = frame.subCategory || frame.serviceName || slug.toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const val = pin.trim();
    if (!val) {
      setError('Harap masukkan sandi / PIN meja.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await apiClient.verifyLoketPin(slug, val);
      if (res.success) {
        setSuccess(true);
        try {
          sessionStorage.setItem(`ptsp_operator_${slug}_auth`, 'true');
        } catch {}
        setTimeout(() => {
          onLoginSuccess();
        }, 350);
      } else {
        setError(res.message || 'Sandi / PIN meja salah.');
      }
    } catch (err) {
      setError(err.message || 'Sandi / PIN meja tidak valid. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '72vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 400,
          background: '#FFFFFF',
          border: '1.5px solid #E2E8F0',
          borderRadius: 20,
          padding: '32px 28px',
          boxShadow: '0 14px 36px rgba(15, 23, 42, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18
        }}
      >
        {/* Compact Desk Badge */}
        <div style={{ position: 'relative' }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #12315E 0%, #2563EB 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontSize: '1.75rem',
              fontWeight: 900,
              boxShadow: '0 8px 20px rgba(37, 99, 235, 0.28)'
            }}
          >
            {loketCode}
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: -4,
              right: -4,
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: '#EFF6FF',
              border: '2px solid #FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#1D4ED8',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.14)'
            }}
          >
            <Lock size={12} strokeWidth={2.5} />
          </div>
        </div>

        {/* Clean Title */}
        <div style={{ textAlign: 'center' }}>
          <h2
            style={{
              fontSize: '1.25rem',
              fontWeight: 900,
              color: '#0F172A',
              margin: '0 0 4px 0',
              letterSpacing: '0.2px'
            }}
          >
            {loketTitle} &bull; {loketCategory}
          </h2>
          <p style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: 600, margin: 0 }}>
            Masukkan sandi atau PIN untuk membuka meja
          </p>
        </div>

        {/* Status Alerts */}
        {error && (
          <div
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: 10,
              background: '#FEF2F2',
              border: '1px solid #FCA5A5',
              color: '#B91C1C',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxSizing: 'border-box'
            }}
          >
            <AlertCircle size={16} color="#DC2626" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: 10,
              background: '#ECFDF5',
              border: '1px solid #6EE7B7',
              color: '#047857',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxSizing: 'border-box'
            }}
          >
            <CheckCircle size={16} color="#059669" style={{ flexShrink: 0 }} />
            <span>Sandi terverifikasi! Membuka dashboard...</span>
          </div>
        )}

        {/* Simple Password/PIN Input Form */}
        <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <div
              style={{
                position: 'absolute',
                left: 14,
                color: '#64748B',
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <KeyRound size={17} />
            </div>

            <input
              id={`pin-input-${slug}`}
              type={showPin ? 'text' : 'password'}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError('');
              }}
              placeholder="Masukkan sandi / PIN..."
              maxLength={32}
              autoFocus
              disabled={loading || success}
              style={{
                width: '100%',
                height: 46,
                padding: '0 44px 0 42px',
                borderRadius: 11,
                background: '#F8FAFC',
                border: '1.5px solid #CBD5E1',
                color: '#0F172A',
                fontSize: '0.98rem',
                fontWeight: 700,
                letterSpacing: showPin ? '1px' : '3px',
                outline: 'none',
                boxSizing: 'border-box',
                transition: 'border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease'
              }}
              onFocus={(e) => {
                e.target.style.background = '#FFFFFF';
                e.target.style.borderColor = '#2563EB';
                e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.14)';
              }}
              onBlur={(e) => {
                e.target.style.background = '#F8FAFC';
                e.target.style.borderColor = '#CBD5E1';
                e.target.style.boxShadow = 'none';
              }}
            />

            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              tabIndex={-1}
              style={{
                position: 'absolute',
                right: 12,
                background: 'transparent',
                border: 'none',
                color: '#64748B',
                cursor: 'pointer',
                padding: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title={showPin ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
            >
              {showPin ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || success || !pin.trim()}
            style={{
              height: 46,
              borderRadius: 11,
              background:
                loading || success || !pin.trim()
                  ? '#93C5FD'
                  : 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
              color: '#FFFFFF',
              border: 'none',
              fontSize: '0.9rem',
              fontWeight: 800,
              cursor: loading || success || !pin.trim() ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow:
                loading || success || !pin.trim()
                  ? 'none'
                  : '0 6px 16px rgba(37, 99, 235, 0.28)',
              transition: 'all 0.15s ease'
            }}
          >
            {loading ? (
              <Spinner size={18} color="#FFFFFF" text="" />
            ) : (
              <>
                <span>Masuk Dashboard</span>
                <ArrowRight size={17} />
              </>
            )}
          </button>

          <a
            href="/display"
            style={{
              padding: '6px 10px',
              fontSize: '0.78rem',
              color: '#64748B',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              fontWeight: 700
            }}
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Layar Videotron</span>
          </a>
        </form>
      </div>
    </div>
  );
}
