import React, { useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { ShieldCheck, Lock, Eye, EyeOff, ArrowLeft, KeyRound, AlertCircle, CheckCircle } from 'lucide-react';
import { Spinner } from '../atoms/Spinner.jsx';

export function AdminLoginGate({ onLoginSuccess }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Silakan masukkan kata sandi Super Admin.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await apiClient.verifyAdminPassword(password);
      if (res.success) {
        setSuccess(true);
        sessionStorage.setItem('ptsp_admin_authenticated', 'true');
        setTimeout(() => {
          if (onLoginSuccess) onLoginSuccess();
        }, 500);
      } else {
        setError(res.message || 'Kata sandi tidak valid.');
      }
    } catch (err) {
      setError(err.message || 'Kata sandi salah. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const logoUrl = apiClient.resolveAssetUrl('/uploads/logo-pn-sungguminasa.png');

  return (
    <div
      style={{
        minHeight: '80vh',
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
          padding: '36px 32px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65), 0 0 35px rgba(234, 88, 12, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Decorative ambient glow */}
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

        {/* Logo and Emblem */}
        <div style={{ position: 'relative', marginBottom: 16 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: 'radial-gradient(circle, #7F1D1D 0%, #450A0A 100%)',
              border: '2px solid #F59E0B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 20px rgba(245, 158, 11, 0.35)'
            }}
          >
            <img
              src={logoUrl}
              alt="Logo PN Sungguminasa"
              onError={(e) => {
                e.currentTarget.src = apiClient.resolveAssetUrl('/uploads/logo.png');
              }}
              style={{ width: 48, height: 48, objectFit: 'contain' }}
            />
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: -4,
              right: -4,
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: '#F59E0B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#450A0A',
              border: '2px solid #1C0A0A'
            }}
          >
            <Lock size={14} strokeWidth={2.5} />
          </div>
        </div>

        {/* Header Texts */}
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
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
            <span>Zona Terproteksi Sandi</span>
          </div>

          <h2
            style={{
              fontSize: '1.45rem',
              fontWeight: 900,
              color: '#FFFFFF',
              margin: '0 0 4px 0',
              letterSpacing: '0.4px',
              textShadow: '0 2px 8px rgba(0,0,0,0.5)'
            }}
          >
            SUPER ADMINISTRATOR
          </h2>
          <p
            style={{
              fontSize: '0.78rem',
              color: '#CBD5E1',
              fontWeight: 600,
              margin: 0,
              letterSpacing: '0.3px'
            }}
          >
            PENGADILAN NEGERI SUNGGUMINASA KELAS IA
          </p>
        </div>

        {/* Error / Success Notifications */}
        {error && (
          <div
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.18)',
              border: '1.5px solid #EF4444',
              color: '#FCA5A5',
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 18,
              animation: 'fadeIn 0.2s ease-in'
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
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(16, 185, 129, 0.18)',
              border: '1.5px solid #10B981',
              color: '#6EE7B7',
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 18
            }}
          >
            <CheckCircle size={16} color="#10B981" style={{ flexShrink: 0 }} />
            <span>Autentikasi berhasil! Mengalihkan ke panel admin...</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <label
              htmlFor="admin-password-input"
              style={{
                display: 'block',
                fontSize: '0.78rem',
                fontWeight: 800,
                color: '#E2E8F0',
                marginBottom: 6,
                letterSpacing: '0.3px'
              }}
            >
              Kata Sandi Super Admin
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
                  left: 12,
                  color: '#94A3B8',
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <KeyRound size={17} />
              </div>
              <input
                id="admin-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi..."
                autoFocus
                disabled={loading || success}
                style={{
                  width: '100%',
                  height: 46,
                  padding: '0 44px 0 38px',
                  borderRadius: 10,
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1.5px solid rgba(245, 158, 11, 0.4)',
                  color: '#FFFFFF',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  outline: 'none',
                  transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#F59E0B';
                  e.target.style.boxShadow = '0 0 12px rgba(245, 158, 11, 0.3)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(245, 158, 11, 0.4)';
                  e.target.style.boxShadow = 'none';
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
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
                title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <span style={{ fontSize: '0.72rem', color: '#94A3B8', marginTop: 4, display: 'block' }}>
              Masukkan sandi verifikasi Super Admin untuk membuka akses.
            </span>
          </div>

          <button
            type="submit"
            disabled={loading || success}
            style={{
              width: '100%',
              height: 46,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              border: '1px solid #FEF08A',
              color: '#450A0A',
              fontSize: '0.92rem',
              fontWeight: 900,
              letterSpacing: '0.5px',
              cursor: loading || success ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 4px 16px rgba(245, 158, 11, 0.35)',
              transition: 'transform 0.15s ease, filter 0.15s ease'
            }}
            onMouseEnter={(e) => {
              if (!loading && !success) e.currentTarget.style.filter = 'brightness(1.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.filter = 'brightness(1)';
            }}
          >
            {loading ? (
              <Spinner size={18} text="Memverifikasi..." />
            ) : (
              <>
                <ShieldCheck size={18} />
                <span>Buka Akses Administrator</span>
              </>
            )}
          </button>
        </form>

        {/* Back Link */}
        <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid rgba(255, 255, 255, 0.1)', width: '100%', textAlign: 'center' }}>
          <a
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#CBD5E1',
              fontSize: '0.78rem',
              fontWeight: 700,
              textDecoration: 'none',
              transition: 'color 0.15s ease'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#FDE047')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#CBD5E1')}
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Tampilan Layar Videotron</span>
          </a>
        </div>
      </div>
    </div>
  );
}
