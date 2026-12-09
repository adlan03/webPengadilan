import React, { useState, useEffect, useMemo } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { socketClient } from '../../services/socketClient.js';
import { printThermalTicket } from '../../utils/ticketPrinter.js';
import { formatDurationClock, formatDurationHuman } from '../../utils/durationFormatter.js';
import { useServiceTimer } from '../../hooks/useServiceTimer.js';
import { ConfirmModal } from '../molecules/ConfirmModal.jsx';
import { Spinner } from '../atoms/Spinner.jsx';
import {
  Ticket,
  Search,
  Printer,
  Trash2,
  RotateCcw,
  Phone,
  User,
  Clock,
  CheckCircle,
  X
} from 'lucide-react';

function AdminLiveDuration({ startedAt }) {
  const elapsed = useServiceTimer(startedAt);
  return (
    <span
      style={{
        display: 'inline-block',
        background: '#047857',
        color: '#FFFFFF',
        padding: '2px 8px',
        borderRadius: 6,
        fontSize: '0.75rem',
        fontWeight: 900,
        fontVariantNumeric: 'tabular-nums'
      }}
    >
      {formatDurationClock(elapsed)}
    </span>
  );
}

function getAdminStatusBadge(status) {
  const s = status || 'MENUNGGU';
  if (s === 'DALAM_LAYANAN') return { label: 'DALAM LAYANAN', bg: '#ECFDF5', color: '#047857', border: '#10B981' };
  if (s === 'DIPANGGIL') return { label: 'DIPANGGIL', bg: '#FFFBEB', color: '#B45309', border: '#F59E0B' };
  if (s === 'SELESAI') return { label: 'SELESAI', bg: '#F0FDF4', color: '#15803D', border: '#86EFAC' };
  return { label: 'MENUNGGU', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' };
}

export function AdminTicketsView({ frames = [], settings = {} }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterSlug, setFilterSlug] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState('');
  const [zoomTicket, setZoomTicket] = useState(null);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Ya, Hapus',
    variant: 'danger',
    loading: false,
    onConfirm: () => {}
  });

  useEffect(() => {
    let mounted = true;
    apiClient
      .getTickets()
      .then((data) => {
        if (mounted) {
          setTickets(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const handleCreated = (ticket) => {
      setTickets((prev) => {
        if (prev.some((t) => t.id === ticket.id)) return prev;
        return [ticket, ...prev];
      });
    };

    const handleDeleted = ({ id }) => {
      setTickets((prev) => prev.filter((t) => t.id !== id));
    };

    const handleCleared = ({ frameSlug }) => {
      if (frameSlug) {
        setTickets((prev) => prev.filter((t) => t.frameSlug !== frameSlug));
      } else {
        setTickets([]);
      }
    };

    const handleSynced = ({ slug, tickets: syncedTickets }) => {
      if (!slug || !Array.isArray(syncedTickets)) return;
      setTickets((prev) => {
        const others = prev.filter((t) => t.frameSlug !== slug);
        return [...syncedTickets, ...others].sort((a, b) =>
          (b.createdAt || '').localeCompare(a.createdAt || '')
        );
      });
    };

    const u1 = socketClient.on('ticket:created', handleCreated);
    const u2 = socketClient.on('ticket:deleted', handleDeleted);
    const u3 = socketClient.on('tickets:cleared', handleCleared);
    const u4 = socketClient.on('tickets:synced', handleSynced);

    return () => {
      mounted = false;
      if (typeof u1 === 'function') u1();
      if (typeof u2 === 'function') u2();
      if (typeof u3 === 'function') u3();
      if (typeof u4 === 'function') u4();
    };
  }, []);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filterSlug !== 'all' && t.frameSlug !== filterSlug) return false;
      if (!q) return true;
      return (
        (t.visitorName || '').toLowerCase().includes(q) ||
        (t.whatsapp || '').toLowerCase().includes(q) ||
        (t.formattedNumber || '').toLowerCase().includes(q) ||
        (t.subCategory || '').toLowerCase().includes(q)
      );
    });
  }, [tickets, filterSlug, searchQuery]);

  const handleDeleteOne = (ticket) => {
    setConfirmModal({
      isOpen: true,
      title: 'Hapus Data Pendaftar',
      message: `Hapus antrean ${ticket.formattedNumber} atas nama "${ticket.visitorName}"?`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      loading: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
          await apiClient.deleteTicket(ticket.id);
          setTickets((prev) => prev.filter((t) => t.id !== ticket.id));
          showFeedback(`Data ${ticket.formattedNumber} berhasil dihapus.`);
        } catch (err) {
          showFeedback(err.message || 'Gagal menghapus data.');
        } finally {
          setConfirmModal((prev) => ({ ...prev, isOpen: false, loading: false }));
        }
      }
    });
  };

  const handleResetAll = () => {
    const targetSlug = filterSlug === 'all' ? '' : filterSlug;
    const targetLabel =
      filterSlug === 'all'
        ? 'SELURUH pendaftar antrean (semua meja)'
        : `pendaftar antrean meja ${filterSlug.toUpperCase()}`;

    setConfirmModal({
      isOpen: true,
      title: 'Reset Daftar Pendaftar Antrean',
      message: `Yakin ingin menghapus ${targetLabel}? Nomor antrean mandiri berikutnya akan dimulai menyesuaikan antrean aktif meja.`,
      confirmText: 'Ya, Reset Daftar',
      variant: 'danger',
      loading: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
          await apiClient.clearTickets(targetSlug);
          if (targetSlug) {
            setTickets((prev) => prev.filter((t) => t.frameSlug !== targetSlug));
          } else {
            setTickets([]);
          }
          showFeedback('Daftar pendaftar antrean berhasil direset.');
        } catch (err) {
          showFeedback(err.message || 'Gagal mereset daftar pendaftar.');
        } finally {
          setConfirmModal((prev) => ({ ...prev, isOpen: false, loading: false }));
        }
      }
    });
  };

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1.5px solid #E2E8F0',
        borderRadius: 14,
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
      }}
    >
      {/* Header & Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: '#EFF6FF',
              border: '1px solid #93C5FD',
              color: '#1D4ED8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Ticket size={20} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F172A', margin: 0 }}>
              Daftar Pendaftar Antrean Mandiri ({filteredTickets.length})
            </h3>
            <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '2px 0 0 0', fontWeight: 500 }}>
              Data masyarakat yang mendaftar mandiri melalui layar sentuh <strong>/antrean</strong> (terbaru di atas).
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {feedback && (
            <span style={{ fontSize: '0.8rem', color: '#047857', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 5 }}>
              <CheckCircle size={15} /> {feedback}
            </span>
          )}
          <button
            type="button"
            onClick={handleResetAll}
            disabled={tickets.length === 0}
            className="btn btn-danger"
            style={{
              padding: '7px 14px',
              fontSize: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              opacity: tickets.length === 0 ? 0.5 : 1
            }}
          >
            <RotateCcw size={14} />
            <span>{filterSlug === 'all' ? 'Reset Semua Pendaftar' : `Reset Meja ${filterSlug.toUpperCase()}`}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setFilterSlug('all')}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer',
              border: filterSlug === 'all' ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
              background: filterSlug === 'all' ? '#2563EB' : '#F8FAFC',
              color: filterSlug === 'all' ? '#FFFFFF' : '#475569'
            }}
          >
            Semua ({tickets.length})
          </button>
          {frames.map((frame) => {
            const count = tickets.filter((t) => t.frameSlug === frame.slug).length;
            const active = filterSlug === frame.slug;
            return (
              <button
                key={frame.slug}
                type="button"
                onClick={() => setFilterSlug(frame.slug)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: active ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
                  background: active ? '#2563EB' : '#F8FAFC',
                  color: active ? '#FFFFFF' : '#475569'
                }}
              >
                [{frame.code}] {frame.subCategory} ({count})
              </button>
            );
          })}
        </div>

        <div style={{ position: 'relative', minWidth: 230, flex: '0 1 280px' }}>
          <Search
            size={15}
            color="#64748B"
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, WA, atau nomor..."
            className="form-input"
            style={{ paddingLeft: 32, height: 36, fontSize: '0.82rem', width: '100%', boxSizing: 'border-box' }}
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}>
          <Spinner size={30} text="Memuat daftar pendaftar antrean..." />
        </div>
      ) : filteredTickets.length === 0 ? (
        <div
          style={{
            padding: '40px 20px',
            textAlign: 'center',
            background: '#F8FAFC',
            borderRadius: 12,
            border: '1.5px dashed #CBD5E1',
            color: '#64748B',
            fontWeight: 700,
            fontSize: '0.9rem'
          }}
        >
          Belum ada data pendaftar antrean untuk filter ini.
        </div>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: 10, border: '1px solid #E2E8F0' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ background: '#F8FAFC', borderBottom: '1.5px solid #E2E8F0', textAlign: 'left' }}>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569' }}>Nomor</th>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569' }}>Swafoto</th>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569' }}>Nama Pengunjung</th>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569' }}>No. WhatsApp</th>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569' }}>Tujuan Layanan</th>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569' }}>Status</th>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569' }}>Waktu / Durasi</th>
                <th style={{ padding: '10px 14px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredTickets.map((ticket) => (
                <tr key={ticket.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        background: '#EFF6FF',
                        color: '#1D4ED8',
                        border: '1.5px solid #93C5FD',
                        borderRadius: 8,
                        padding: '3px 10px',
                        fontWeight: 900,
                        fontSize: '0.92rem',
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
                      {ticket.formattedNumber}
                    </span>
                  </td>
                  <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                    {ticket.photoUrl ? (
                      <button
                        type="button"
                        onClick={() => setZoomTicket(ticket)}
                        style={{
                          padding: 0,
                          border: '2px solid #10B981',
                          borderRadius: 8,
                          overflow: 'hidden',
                          width: 42,
                          height: 42,
                          cursor: 'zoom-in',
                          background: '#F1F5F9',
                          display: 'block'
                        }}
                        title="Klik untuk memperbesar swafoto"
                      >
                        <img
                          src={apiClient.resolveAssetUrl(ticket.photoUrl)}
                          alt={`Swafoto ${ticket.visitorName}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      </button>
                    ) : (
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 8,
                          background: '#F1F5F9',
                          border: '1px solid #E2E8F0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#94A3B8'
                        }}
                      >
                        <User size={18} />
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '10px 14px', fontWeight: 800, color: '#0F172A' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <User size={14} color="#64748B" />
                      <span>{ticket.visitorName}</span>
                    </div>
                  </td>
                  <td style={{ padding: '10px 14px', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Phone size={13} color="#059669" />
                      <span>{ticket.whatsapp}</span>
                    </div>
                  </td>
                  <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                    <span style={{ fontWeight: 800, color: '#450A0A' }}>{ticket.subCategory}</span>
                    <span style={{ fontSize: '0.74rem', color: '#64748B', marginLeft: 6 }}>({ticket.loketTitle})</span>
                  </td>
                  <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                    {(() => {
                      const badge = getAdminStatusBadge(ticket.serviceStatus);
                      return (
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '3px 9px',
                            borderRadius: 999,
                            fontSize: '0.7rem',
                            fontWeight: 900,
                            background: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`
                          }}
                        >
                          {badge.label}
                        </span>
                      );
                    })()}
                  </td>
                  <td style={{ padding: '10px 14px', color: '#475569', whiteSpace: 'nowrap', fontSize: '0.78rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={13} color="#94A3B8" />
                      <span>{ticket.timeWita}</span>
                    </div>
                    {ticket.serviceStatus === 'DALAM_LAYANAN' && ticket.serviceStartedAt ? (
                      <div style={{ marginTop: 3 }}>
                        <AdminLiveDuration startedAt={ticket.serviceStartedAt} />
                      </div>
                    ) : ticket.serviceStatus === 'SELESAI' && ticket.serviceDurationSeconds != null ? (
                      <div style={{ fontSize: '0.72rem', color: '#15803D', fontWeight: 800, marginTop: 2 }}>
                        Dilayani: {formatDurationClock(ticket.serviceDurationSeconds)} ({formatDurationHuman(ticket.serviceDurationSeconds)})
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.7rem', color: '#94A3B8' }}>{ticket.dateFormatted}</div>
                    )}
                  </td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => printThermalTicket(ticket, settings)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 6,
                          border: '1px solid #F59E0B',
                          background: '#FFFBEB',
                          color: '#B45309',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                        title="Cetak ulang struk antrean ini"
                      >
                        <Printer size={13} />
                        <span>Cetak</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOne(ticket)}
                        style={{
                          padding: '5px 8px',
                          borderRadius: 6,
                          border: '1px solid #FCA5A5',
                          background: '#FEF2F2',
                          color: '#B91C1C',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center'
                        }}
                        title="Hapus data pendaftar ini"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

      {zoomTicket && zoomTicket.photoUrl && (
        <div
          onClick={() => setZoomTicket(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.82)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            cursor: 'zoom-out'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#FFFFFF',
              borderRadius: 16,
              padding: 16,
              maxWidth: 460,
              width: '100%',
              boxShadow: '0 20px 50px rgba(0,0,0,0.4)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              cursor: 'default'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#450A0A' }}>
                  {zoomTicket.formattedNumber} &bull; {zoomTicket.visitorName}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#64748B', fontWeight: 700 }}>
                  {zoomTicket.subCategory} &bull; WA: {zoomTicket.whatsapp} &bull; {zoomTicket.timeWita}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setZoomTicket(null)}
                style={{
                  border: 'none',
                  background: '#F1F5F9',
                  borderRadius: 8,
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#334155'
                }}
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={apiClient.resolveAssetUrl(zoomTicket.photoUrl)}
              alt={`Swafoto ${zoomTicket.visitorName}`}
              style={{
                width: '100%',
                maxHeight: '65vh',
                objectFit: 'contain',
                borderRadius: 10,
                background: '#0F172A'
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
