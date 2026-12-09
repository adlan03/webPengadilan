import React, { useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { ShieldCheck, Lock, Eye, EyeOff, KeyRound, AlertCircle, CheckCircle, ArrowLeft, ArrowRight, Delete } from 'lucide-react';
import { Spinner } from '../atoms/Spinner.jsx';

export function OperatorLoginGate({ slug = 'ecourt', frame = {}, onLoginSuccess = () => {} }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const loketCode = frame.code || (slug === 'ecourt' ? 'A' : slug === 'pidana' ? 'B' : slug === 'perdata' ? 'C' : slug === 'umum' ? 'D' : 'E');
  const loketTitle = frame.title || `MEJA ${slug.toUpperCase()}`;
  const loketCategory = frame.subCategory || frame.serviceName || slug.toUpperCase();

  const handleVerify = async (pinValue) => {
    const val = pinValue !== undefined ? pinValue : pin;
    if (!val || !val.trim()) {
      setError('Harap masukkan PIN meja.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await apiClient.verifyLoketPin(slug, val.trim());
      if (res.success) {
        setSuccess(true);
        try {
          sessionStorage.setItem(`ptsp_operator_${slug}_auth`, 'true');
        } catch {}
        setTimeout(() => {
          onLoginSuccess();
        }, 400);
      } else {
        setError(res.message || 'PIN meja salah.');
      }
    } catch (err) {
      setError(err.message || 'PIN meja tidak valid. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleVerify(pin);
  };

  const handleKeypadPress = (digit) => {
    if (loading || success) return;
    setError('');
    if (pin.length < 8) {
      const nextPin = pin + digit;
      setPin(nextPin);
      if (nextPin.length === 4) {
        handleVerify(nextPin);
      }
    }
  };

  const handleBackspace = () => {
    if (loading || success) return;
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleClear = () => {
    if (loading || success) return;
    setPin('');
    setError('');
  };

  const logoUrl = apiClient.resolveAssetUrl('/uploads/logo-pn-sungguminasa.png');

  return (
    <div
      style={{
        minHeight: '82vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        background: 'transparent'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          background: 'linear-gradient(145deg, #1C0A0A 0%, #2D0808 50%, #150505 100%)',
          border: '2px solid rgba(245, 158, 11, 0.45)',
          borderRadius: 22,
          padding: '34px 28px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65), 0 0 35px rgba(234, 88, 12, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Decorative glow */}
        <div
          style={{
            position: 'absolute',
            top: -60,
            right: -60,
            width: 160,
            height: 160,
            background: 'radial-gradient(circle, rgba(245, 158, 11, 0.25) 0%, transparent 70%)',
            pointerEvents: 'none'
          }}
        />

        {/* Loket Badge Icon */}
        <div style={{ position: 'relative', marginBottom: 14 }}>
          <div
            style={{
              width: 70,
              height: 70,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #991B1B 0%, #450A0A 100%)',
              border: '2.5px solid #F59E0B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FDE047',
              fontSize: '2.1rem',
              fontWeight: 900,
              boxShadow: '0 0 24px rgba(245, 158, 11, 0.4)',
              letterSpacing: '1px'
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
              background: '#F59E0B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#450A0A',
              border: '2px solid #1C0A0A'
            }}
          >
            <Lock size={13} strokeWidth={2.5} />
          </div>
        </div>

        {/* Title */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '3px 12px',
              borderRadius: 20,
              background: 'rgba(245, 158, 11, 0.15)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              color: '#FDE047',
              fontSize: '0.72rem',
              fontWeight: 800,
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
              marginBottom: 8
            }}
          >
            <ShieldCheck size={13} />
            <span>Keamanan Meja Pelayanan</span>
          </div>

          <h2
            style={{
              fontSize: '1.4rem',
              fontWeight: 900,
              color: '#FFFFFF',
              margin: '0 0 4px 0',
              letterSpacing: '0.5px'
            }}
          >
            {loketTitle} &bull; {loketCategory}
          </h2>
          <p
            style={{
              fontSize: '0.78rem',
              color: '#CBD5E1',
              fontWeight: 600,
              margin: 0
            }}
          >
            PENGADILAN NEGERI SUNGGUMINASA KELAS IA
          </p>
        </div>

        {/* Notifications */}
        {error && (
          <div
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.2)',
              border: '1.5px solid #EF4444',
              color: '#FCA5A5',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 16
            }}
          >
            <AlertCircle size={16} color="#EF4444" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: 10,
              background: 'rgba(16, 185, 129, 0.2)',
              border: '1.5px solid #10B981',
              color: '#6EE7B7',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 16
            }}
          >
            <CheckCircle size={16} color="#10B981" style={{ flexShrink: 0 }} />
            <span>PIN Terverifikasi! Membuka meja antrean...</span>
          </div>
        )}

        {/* Input PIN Form */}
        <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label
              htmlFor={`pin-input-${slug}`}
              style={{
                display: 'block',
                fontSize: '0.78rem',
                fontWeight: 800,
                color: '#E2E8F0',
                marginBottom: 6,
                letterSpacing: '0.4px',
                textAlign: 'center'
              }}
            >
              Masukkan PIN {loketTitle} (4 Digit)
            </label>
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 14,
                  color: '#F59E0B',
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <KeyRound size={18} />
              </div>

              <input
                id={`pin-input-${slug}`}
                type={showPin ? 'text' : 'password'}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="PIN Meja (cth: 1111)"
                maxLength={10}
                autoFocus
                disabled={loading || success}
                style={{
                  width: '100%',
                  height: 48,
                  padding: '0 46px 0 44px',
                  borderRadius: 10,
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1.5px solid rgba(245, 158, 11, 0.45)',
                  color: '#FFFFFF',
                  fontSize: '1.2rem',
                  fontWeight: 900,
                  textAlign: 'center',
                  letterSpacing: showPin ? '3px' : '6px',
                  outline: 'none',
                  transition: 'all 0.2s ease'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#F59E0B';
                  e.target.style.boxShadow = '0 0 14px rgba(245, 158, 11, 0.35)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(245, 158, 11, 0.45)';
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
                  color: '#CBD5E1',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
              >
                {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Quick On-Screen Numpad for Touchscreen / Fast Click */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
              marginTop: 4
            }}
          >
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleKeypadPress(digit)}
                disabled={loading || success}
                style={{
                  height: 44,
                  borderRadius: 8,
                  background: 'rgba(255, 255, 255, 0.07)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#FFFFFF',
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  transition: 'all 0.1s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                onMouseDown={(e) => (e.currentTarget.style.background = 'rgba(245, 158, 11, 0.25)')}
                onMouseUp={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.07)')}
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClear}
              disabled={loading || success}
              style={{
                height: 44,
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#FCA5A5',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              Hapus
            </button>
            <button
              type="button"
              onClick={() => handleKeypadPress('0')}
              disabled={loading || success}
              style={{
                height: 44,
                borderRadius: 8,
                background: 'rgba(255, 255, 255, 0.07)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#FFFFFF',
                fontSize: '1.15rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              disabled={loading || success}
              style={{
                height: 44,
                borderRadius: 8,
                background: 'rgba(255, 255, 255, 0.07)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
              title="Hapus Digit Terakhir"
            >
              <Delete size={17} />
            </button>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            <button
              type="submit"
              disabled={loading || success || !pin.trim()}
              style={{
                height: 46,
                borderRadius: 10,
                background: loading || success || !pin.trim()
                  ? 'rgba(245, 158, 11, 0.4)'
                  : 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                color: '#450A0A',
                border: '1px solid #FDE047',
                fontSize: '0.92rem',
                fontWeight: 900,
                letterSpacing: '0.5px',
                cursor: loading || success || !pin.trim() ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 4px 15px rgba(245, 158, 11, 0.35)',
                transition: 'all 0.15s ease'
              }}
            >
              {loading ? (
                <Spinner size={18} text="" />
              ) : (
                <>
                  <span>BUKA MEJA OPERATOR</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>

            <a
              href="/display"
              style={{
                padding: '8px 12px',
                fontSize: '0.78rem',
                color: '#CBD5E1',
                textDecoration: 'none',
                textAlign: 'center',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                fontWeight: 700
              }}
            >
              <ArrowLeft size={14} />
              <span>Kembali ke Layar Display Videotron</span>
            </a>
          </div>
        </form>

        <div style={{ marginTop: 14, textAlign: 'center', borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: 10, width: '100%' }}>
          <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>
            Lupa PIN? Hubungi Super Admin atau gunakan Master Key Administrator.
          </span>
        </div>
      </div>
    </div>
  );
}
