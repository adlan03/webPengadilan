import React from 'react';

export function Input({
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  helperText,
  disabled = false,
  required = false,
  className = '',
  id
}) {
  const inputId = id || `input-${Math.random().toString(36).substring(2, 9)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
      {label && (
        <label htmlFor={inputId} style={{ fontSize: '0.9rem', fontWeight: 800, color: '#450A0A', letterSpacing: '0.2px' }}>
          {label} {required && <span style={{ color: '#DC2626' }}>*</span>}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className={`form-input ${className}`}
      />
      {helperText && <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>{helperText}</span>}
    </div>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  helperText,
  rows = 3,
  disabled = false,
  required = false,
  className = '',
  id
}) {
  const inputId = id || `textarea-${Math.random().toString(36).substring(2, 9)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
      {label && (
        <label htmlFor={inputId} style={{ fontSize: '0.9rem', fontWeight: 800, color: '#450A0A', letterSpacing: '0.2px' }}>
          {label} {required && <span style={{ color: '#DC2626' }}>*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        required={required}
        className={`form-textarea ${className}`}
        style={{ resize: 'vertical' }}
      />
      {helperText && <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>{helperText}</span>}
    </div>
  );
}
