import React, { useState, useMemo } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { printThermalTicket } from '../../utils/ticketPrinter.js';
import { formatDurationClock, formatDurationHuman } from '../../utils/durationFormatter.js';
import {
  exportServiceLogsToPdf,
  exportServiceLogsToExcel,
  formatMinutesLabel
} from '../../utils/serviceReportExporter.js';
import { useServiceTimer } from '../../hooks/useServiceTimer.js';
import {
  Ticket,
  Phone,
  Clock,
  Printer,
  User,
  X,
  BellRing,
  CheckCircle2,
  PlayCircle,
  FileText,
  FileSpreadsheet
} from 'lucide-react';

function getStatusMeta(status) {
  const s = status || 'MENUNGGU';
  if (s === 'DALAM_LAYANAN') {
    return {
      label: 'DALAM LAYANAN',
      bg: '#ECFDF5',
      color: '#047857',
      border: '#10B981'
    };
  }
  if (s === 'DIPANGGIL') {
    return {
      label: 'DIPANGGIL',
      bg: '#FFFBEB',
      color: '#B45309',
      border: '#F59E0B'
    };
  }
  if (s === 'SELESAI') {
    return {
      label: 'SELESAI',
      bg: '#F0FDF4',
      color: '#15803D',
      border: '#86EFAC'
    };
  }
  return {
    label: 'MENUNGGU',
    bg: '#EFF6FF',
    color: '#1D4ED8',
    border: '#BFDBFE'
  };
}

function LiveRowDuration({ startedAt }) {
  const elapsed = useServiceTimer(startedAt);
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: '#047857',
        color: '#FFFFFF',
        padding: '2px 8px',
        borderRadius: 6,
        fontSize: '0.76rem',
        fontWeight: 900,
        fontVariantNumeric: 'tabular-nums'
      }}
    >
      <PlayCircle size={12} />
      <span>{formatDurationClock(elapsed)}</span>
    </span>
  );
}

export function OperatorTicketsList({
  frame,
  settings = {},
  tickets = [],
  loading = false,
  onJumpCall = null,
  callingTicketId = null
}) {
  const [filterTab, setFilterTab] = useState('waiting'); // 'waiting' | 'serving' | 'done' | 'all'
  const [zoomTicket, setZoomTicket] = useState(null);
  const [exportingType, setExportingType] = useState('');

  const handleExportDeskHistory = async (format) => {
    if (!frame?.slug || exportingType) return;
    setExportingType(format);
    try {
      const logs = await apiClient.getServiceLogs({ slug: frame.slug, limit: 2000 });
      const label = `${frame.title || 'MEJA'} (${frame.subCategory || frame.slug})`;
      if (format === 'pdf') {
        exportServiceLogsToPdf(Array.isArray(logs) ? logs : [], {
          settings,
          filterLabel: label,
          dateLabel: 'Semua Riwayat Meja'
        });
      } else {
        exportServiceLogsToExcel(Array.isArray(logs) ? logs : [], {
          settings,
          filterLabel: label,
          dateLabel: 'Semua Riwayat Meja'
        });
      }
    } catch (err) {
      console.error('[OperatorTicketsList] Export error:', err);
    } finally {
      setExportingType('');
    }
  };

  const counts = useMemo(() => {
    let waiting = 0;
    let serving = 0;
    let done = 0;
    for (const t of tickets) {
      const s = t.serviceStatus || 'MENUNGGU';
      if (s === 'SELESAI') done += 1;
      else if (s === 'DALAM_LAYANAN') serving += 1;
      else waiting += 1;
    }
    return { all: tickets.length, waiting, serving, done };
  }, [tickets]);

  const sortedFilteredTickets = useMemo(() => {
    const filtered = tickets.filter((t) => {
      const s = t.serviceStatus || 'MENUNGGU';
      if (filterTab === 'waiting') return s === 'MENUNGGU' || s === 'DIPANGGIL';
      if (filterTab === 'serving') return s === 'DALAM_LAYANAN';
      if (filterTab === 'done') return s === 'SELESAI';
      return true;
    });

    const rank = (s) => {
      if (s === 'DALAM_LAYANAN') return 0;
      if (s === 'DIPANGGIL') return 1;
      if (s === 'MENUNGGU') return 2;
      return 3;
    };

    return [...filtered].sort((a, b) => {
      const ra = rank(a.serviceStatus || 'MENUNGGU');
      const rb = rank(b.serviceStatus || 'MENUNGGU');
      if (ra !== rb) return ra - rb;
      if (ra === 3) {
        return (b.serviceEndedAt || b.createdAt || '').localeCompare(a.serviceEndedAt || a.createdAt || '');
      }
      return (a.ticketNumber || 0) - (b.ticketNumber || 0);
    });
  }, [tickets, filterTab]);

  const handleRowClick = (ticket) => {
    if (!onJumpCall) return;
    const s = ticket.serviceStatus || 'MENUNGGU';
    if (s === 'DALAM_LAYANAN' || s === 'SELESAI') return;
    onJumpCall(ticket);
  };

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: 16,
        padding: '18px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)'
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: '#EFF6FF',
              color: '#1D4ED8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Ticket size={18} />
          </div>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 900, color: '#0F172A', margin: 0 }}>
              Tabel Antrean &amp; Riwayat Layanan {frame?.subCategory || ''}
            </h3>
            <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 600 }}>
              Klik baris masyarakat pada tabel untuk <strong>loncat pemanggilan</strong> secara langsung.
            </span>
          </div>
        </div>

        {/* Filter Pills + Export PDF/Excel */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={Boolean(exportingType)}
            onClick={() => handleExportDeskHistory('pdf')}
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              fontSize: '0.72rem',
              fontWeight: 800,
              cursor: exportingType ? 'wait' : 'pointer',
              border: '1px solid #FCA5A5',
              background: '#FEF2F2',
              color: '#B91C1C',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
            title="Export riwayat durasi pelayanan meja ini ke PDF"
          >
            <FileText size={13} />
            <span>{exportingType === 'pdf' ? '...' : 'PDF'}</span>
          </button>
          <button
            type="button"
            disabled={Boolean(exportingType)}
            onClick={() => handleExportDeskHistory('excel')}
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              fontSize: '0.72rem',
              fontWeight: 800,
              cursor: exportingType ? 'wait' : 'pointer',
              border: '1px solid #6EE7B7',
              background: '#ECFDF5',
              color: '#047857',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
            title="Export riwayat durasi pelayanan meja ini ke Excel (.xls)"
          >
            <FileSpreadsheet size={13} />
            <span>{exportingType === 'excel' ? '...' : 'Excel'}</span>
          </button>
          <div style={{ width: 1, height: 18, background: '#E2E8F0', margin: '0 2px' }} />
          {[
            { key: 'waiting', label: `Menunggu (${counts.waiting})` },
            { key: 'serving', label: `Dalam Layanan (${counts.serving})` },
            { key: 'done', label: `Selesai (${counts.done})` },
            { key: 'all', label: `Semua (${counts.all})` }
          ].map((tab) => {
            const active = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: active ? '1.5px solid #2563EB' : '1px solid #E2E8F0',
                  background: active ? '#2563EB' : '#F8FAFC',
                  color: active ? '#FFFFFF' : '#475569'
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table Content */}
      {loading ? (
        <div style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: 600, padding: '14px 0', textAlign: 'center' }}>
          Memuat tabel pendaftar antrean...
        </div>
      ) : sortedFilteredTickets.length === 0 ? (
        <div
          style={{
            padding: '22px 14px',
            background: '#F8FAFC',
            borderRadius: 10,
            border: '1px dashed #CBD5E1',
            fontSize: '0.82rem',
            color: '#64748B',
            fontWeight: 600,
            textAlign: 'center'
          }}
        >
          Belum ada data antrean untuk filter ini.
        </div>
      ) : (
        <div style={{ overflowX: 'auto', maxHeight: 440, overflowY: 'auto', borderRadius: 10, border: '1px solid #E2E8F0' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 2, background: '#F8FAFC' }}>
              <tr style={{ borderBottom: '1.5px solid #E2E8F0', textAlign: 'left' }}>
                <th style={{ padding: '9px 10px', fontWeight: 800, color: '#475569' }}>Foto</th>
                <th style={{ padding: '9px 10px', fontWeight: 800, color: '#475569' }}>Nomor</th>
                <th style={{ padding: '9px 10px', fontWeight: 800, color: '#475569' }}>Nama &amp; WA</th>
                <th style={{ padding: '9px 10px', fontWeight: 800, color: '#475569' }}>Status</th>
                <th style={{ padding: '9px 10px', fontWeight: 800, color: '#475569' }}>Waktu / Durasi</th>
                <th style={{ padding: '9px 10px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sortedFilteredTickets.map((ticket) => {
                const status = ticket.serviceStatus || 'MENUNGGU';
                const meta = getStatusMeta(status);
                const isServing = status === 'DALAM_LAYANAN';
                const isCalled = status === 'DIPANGGIL';
                const isDone = status === 'SELESAI';
                const isJumping = callingTicketId === ticket.id;

                const rowBg = isServing
                  ? '#ECFDF5'
                  : isCalled
                  ? '#FFFBEB'
                  : isDone
                  ? '#FAFAFA'
                  : '#FFFFFF';

                return (
                  <tr
                    key={ticket.id}
                    onClick={() => handleRowClick(ticket)}
                    title={
                      isServing
                        ? 'Pengunjung ini sedang dalam layanan'
                        : isDone
                        ? 'Pelayanan pengunjung ini sudah selesai (gunakan tombol Panggil Ulang jika perlu)'
                        : `Klik untuk loncat pemanggilan ke ${ticket.formattedNumber} (${ticket.visitorName})`
                    }
                    style={{
                      borderBottom: '1px solid #F1F5F9',
                      background: rowBg,
                      cursor: isServing || isDone ? 'default' : 'pointer',
                      transition: 'background 0.14s ease'
                    }}
                  >
                    {/* Foto Swafoto */}
                    <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                      {ticket.photoUrl ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomTicket(ticket);
                          }}
                          style={{
                            padding: 0,
                            border: isServing ? '2px solid #10B981' : '1.5px solid #CBD5E1',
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
                            background: '#E2E8F0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#64748B'
                          }}
                        >
                          <User size={18} />
                        </div>
                      )}
                    </td>

                    {/* Nomor */}
                    <td style={{ padding: '10px 10px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          background: isServing ? '#047857' : isCalled ? '#D97706' : isDone ? '#64748B' : '#1D4ED8',
                          color: '#FFFFFF',
                          fontWeight: 900,
                          fontSize: '0.88rem',
                          padding: '4px 10px',
                          borderRadius: 8,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {ticket.formattedNumber}
                      </span>
                    </td>

                    {/* Nama & WA */}
                    <td style={{ padding: '8px 10px', minWidth: 150 }}>
                      <div style={{ fontWeight: 800, color: '#0F172A', fontSize: '0.86rem' }}>
                        {ticket.visitorName}
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.73rem', color: '#047857', fontWeight: 700, marginTop: 2 }}>
                        <Phone size={11} />
                        <span>{ticket.whatsapp}</span>
                      </div>
                    </td>

                    {/* Status */}
                    <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontSize: '0.68rem',
                          fontWeight: 900,
                          background: meta.bg,
                          color: meta.color,
                          border: `1px solid ${meta.border}`
                        }}
                      >
                        {isDone && <CheckCircle2 size={11} />}
                        <span>{meta.label}</span>
                      </span>
                    </td>

                    {/* Waktu & Durasi */}
                    <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.73rem', color: '#64748B', fontWeight: 600 }}>
                          <Clock size={11} /> {ticket.timeWita}
                        </span>
                        {isServing && ticket.serviceStartedAt && (
                          <LiveRowDuration startedAt={ticket.serviceStartedAt} />
                        )}
                        {isDone && ticket.serviceDurationSeconds != null && (
                          <span
                            style={{
                              fontSize: '0.74rem',
                              fontWeight: 800,
                              color: '#15803D',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                            title={`Total dilayani: ${formatMinutesLabel(ticket.serviceDurationSeconds)} (${formatDurationHuman(ticket.serviceDurationSeconds)})`}
                          >
                            Durasi: {formatMinutesLabel(ticket.serviceDurationSeconds)} ({formatDurationHuman(ticket.serviceDurationSeconds)})
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Aksi */}
                    <td style={{ padding: '8px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {onJumpCall && (
                          <button
                            type="button"
                            disabled={isJumping}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpCall(ticket);
                            }}
                            style={{
                              padding: '6px 11px',
                              borderRadius: 8,
                              border: isCalled || isServing ? '1px solid #CBD5E1' : '1px solid #1D4ED8',
                              background: isCalled || isServing
                                ? '#FFFFFF'
                                : 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                              color: isCalled || isServing ? '#334155' : '#FFFFFF',
                              fontSize: '0.73rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                            title={isCalled || isServing ? `Panggil ulang ${ticket.formattedNumber}` : `Panggil ${ticket.formattedNumber}`}
                          >
                            <BellRing size={12} />
                            <span>{isJumping ? '...' : isCalled || isServing ? 'Panggil Ulang' : 'Panggil'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            printThermalTicket(ticket, settings);
                          }}
                          style={{
                            padding: '5px 8px',
                            borderRadius: 7,
                            border: '1px solid #CBD5E1',
                            background: '#FFFFFF',
                            color: '#334155',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}
                          title="Cetak ulang struk antrean"
                        >
                          <Printer size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Lightbox Zoom Swafoto */}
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
              maxWidth: 440,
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
                <div style={{ fontSize: '0.94rem', fontWeight: 900, color: '#450A0A' }}>
                  {zoomTicket.formattedNumber} &bull; {zoomTicket.visitorName}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 700 }}>
                  WA: {zoomTicket.whatsapp} &bull; {zoomTicket.timeWita}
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
