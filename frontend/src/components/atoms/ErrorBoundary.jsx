import React from 'react';
import { AlertTriangle, RefreshCw, Home, ChevronDown } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, showDetails: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary caught error]:', error, errorInfo);
  }

  handleReload = () => {
    // Cache-busting reload to fetch fresh bundle
    const url = new URL(window.location.href);
    url.searchParams.set('t', Date.now().toString());
    window.location.href = url.toString();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#360808',
            padding: 24,
            fontFamily: 'Inter, sans-serif'
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 16,
              padding: '32px 28px',
              maxWidth: 480,
              width: '100%',
              textAlign: 'center',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#FEE2E2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#DC2626'
              }}
            >
              <AlertTriangle size={30} />
            </div>

            <div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#450A0A', margin: 0 }}>
                Terjadi Kendala Memuat Halaman
              </h2>
              <p style={{ fontSize: '0.85rem', color: '#64748B', marginTop: 8, lineHeight: 1.4 }}>
                Pembaruan sistem telah diterapkan. Silakan klik tombol <strong>Muat Ulang Halaman</strong> di bawah untuk memuat data terbaru.
              </p>
            </div>

            {this.state.error && (
              <div style={{ width: '100%', textAlign: 'left' }}>
                <button
                  type="button"
                  onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748B',
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: 0,
                    margin: '0 auto'
                  }}
                >
                  <ChevronDown size={14} style={{ transform: this.state.showDetails ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                  <span>{this.state.showDetails ? 'Sembunyikan Rincian Teknis' : 'Lihat Rincian Teknis'}</span>
                </button>

                {this.state.showDetails && (
                  <div
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 8,
                      padding: 10,
                      marginTop: 8,
                      maxHeight: 140,
                      overflowY: 'auto',
                      fontSize: '0.72rem',
                      color: '#DC2626',
                      fontFamily: 'monospace',
                      wordBreak: 'break-all',
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    {this.state.error?.toString()}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, width: '100%', justifyContent: 'center', marginTop: 4 }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 20px',
                  background: '#991B1B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(153, 27, 27, 0.3)'
                }}
              >
                <RefreshCw size={15} />
                <span>Muat Ulang Halaman</span>
              </button>

              <button
                type="button"
                onClick={this.handleGoHome}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 18px',
                  background: '#F1F5F9',
                  color: '#334155',
                  border: '1.5px solid #CBD5E1',
                  borderRadius: 8,
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                <Home size={15} />
                <span>Ke Layar Utama</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
