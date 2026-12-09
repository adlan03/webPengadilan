import React from 'react';

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon = null,
  type = 'button',
  className = '',
  style = {}
}) {
  const sizeStyles = {
    sm: { padding: '6px 12px', fontSize: '0.8rem' },
    md: { padding: '10px 18px', fontSize: '0.92rem' },
    lg: { padding: '14px 24px', fontSize: '1.05rem', fontWeight: '700' },
    xl: { padding: '18px 32px', fontSize: '1.25rem', fontWeight: '800' }
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`btn btn-${variant} ${className}`}
      style={{ ...sizeStyles[size], ...style }}
    >
      {loading ? (
        <span className="spinner-sm" style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.6s linear infinite' }} />
      ) : icon ? (
        <span className="btn-icon" style={{ display: 'inline-flex' }}>{icon}</span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}
