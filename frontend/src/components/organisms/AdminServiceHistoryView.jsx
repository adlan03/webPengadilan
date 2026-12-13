import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { socketClient } from '../../services/socketClient.js';
import { formatDurationClock, formatDurationHuman } from '../../utils/durationFormatter.js';
import {
  computeServiceStats,
  formatDateId,
  formatMinutesLabel,
  formatTimeWita,
  exportServiceLogsToPdf,
  exportServiceLogsToExcel
} from '../../utils/serviceReportExporter.js';
import { Spinner } from '../atoms/Spinner.jsx';
import {
  ClipboardList,
  FileText,
  FileSpreadsheet,
  Search,
  RefreshCw,
  Clock,
  Users,
  Timer,
  Gauge,
  Calendar,
  Phone,
  User,
  CheckCircle,
  X
} from 'lucide-react';

function getWitaDateKey(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

function getWitaMonthStartKey() {
  const today = getWitaDateKey(0);
  return `${today.slice(0, 7)}-01`;
}

export function AdminServiceHistoryView({ frames = [], settings = {} }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [periodPreset, setPeriodPreset] = useState('all'); // 'today' | '7days' | 'month' | 'all' | 'custom'
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterSlug, setFilterSlug] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNotice, setExportNotice] = useState('');
  const [zoomLog, setZoomLog] = useState(null);

  const loadLogs = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError('');
    try {
      const data = await apiClient.getServiceLogs({
        slug: filterSlug === 'all' ? '' : filterSlug,
        dateFrom,
        dateTo,
        limit: 2000
      });
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Gagal memuat riwayat pelayanan.');
    } finally {
      setLoading(false);
    }
  }, [filterSlug, dateFrom, dateTo]);

  useEffect(() => {
    loadLogs(true);
  }, [loadLogs]);

  // Auto-refresh saat ada pelayanan selesai di meja mana pun
  useEffect(() => {
    const unsub = socketClient.on('tickets:synced', () => {
      loadLogs(false);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [loadLogs]);

  const applyPreset = (preset) => {
    setPeriodPreset(preset);
    const today = getWitaDateKey(0);
    if (preset === 'today') {
      setDateFrom(today);
      setDateTo(today);
    } else if (preset === '7days') {
      setDateFrom(getWitaDateKey(-6));
      setDateTo(today);
    } else if (preset === 'month') {
      setDateFrom(getWitaMonthStartKey());
      setDateTo(today);
    } else {
      setDateFrom('');
      setDateTo('');
    }
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((item) =>
      (item.visitorName || '').toLowerCase().includes(q) ||
      (item.whatsapp || '').toLowerCase().includes(q) ||
      (item.formattedNumber || '').toLowerCase().includes(q) ||
      (item.subCategory || '').toLowerCase().includes(q) ||
      (item.loketTitle || '').toLowerCase().includes(q)
    );
  }, [logs, searchQuery]);

  const stats = useMemo(() => computeServiceStats(filteredLogs), [filteredLogs]);

  const perDeskSummary = useMemo(() => {
    const map = new Map();
    for (const item of filteredLogs) {
      const key = item.frameSlug || item.loketTitle || 'lainnya';
      if (!map.has(key)) {
        map.set(key, {
          slug: key,
          label: `${item.loketTitle || ''} ${item.subCategory ? `(${item.subCategory})` : ''}`.trim() || key,
          count: 0,
          totalSeconds: 0
        });
      }
      const entry = map.get(key);
      entry.count += 1;
      entry.totalSeconds += Math.max(0, Number(item.durationSeconds) || 0);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [filteredLogs]);

  const filterLabel = useMemo(() => {
    if (filterSlug === 'all') return 'Semua Meja PTSP';
    const f = frames.find((fr) => fr.slug === filterSlug);
    return f ? `${f.title} (${f.subCategory})` : filterSlug.toUpperCase();
  }, [filterSlug, frames]);

  const dateLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      return dateFrom === dateTo
        ? formatDateId(dateFrom)
        : `${formatDateId(dateFrom)} s.d. ${formatDateId(dateTo)}`;
    }
    if (dateFrom) return `Mulai ${formatDateId(dateFrom)}`;
    if (dateTo) return `Sampai ${formatDateId(dateTo)}`;
    return 'Semua Periode';
  }, [dateFrom, dateTo]);

  const flashNotice = (msg) => {
    setExportNotice(msg);
    setTimeout(() => setExportNotice(''), 3500);
  };

  const handleExportPdf = () => {
    const file = exportServiceLogsToPdf(filteredLogs, { settings, filterLabel, dateLabel });
    flashNotice(`PDF berhasil diunduh: ${file}`);
  };

  const handleExportExcel = () => {
    const file = exportServiceLogsToExcel(filteredLogs, { settings, filterLabel, dateLabel });
    flashNotice(`Excel berhasil diunduh: ${file}`);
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
      {/* Header & Export Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: '#ECFDF5',
              border: '1px solid #6EE7B7',
              color: '#047857',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <ClipboardList size={20} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.06rem', fontWeight: 900, color: '#0F172A', margin: 0 }}>
              Riwayat &amp; Laporan Durasi Pelayanan ({filteredLogs.length})
            </h3>
            <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '2px 0 0 0', fontWeight: 500 }}>
              Arsip permanen setiap masyarakat yang selesai dilayani beserta lama waktu pelayanan (menit &amp; detik). Tetap tersimpan meski antrean harian di-reset.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => loadLogs(true)}
            style={{
              padding: '8px 12px',
              borderRadius: 9,
              border: '1px solid #CBD5E1',
              background: '#F8FAFC',
              color: '#334155',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6
            }}
            title="Muat ulang data riwayat pelayanan"
          >
            <RefreshCw size={14} />
            <span>Segarkan</span>
          </button>

          <button
            type="button"
            disabled={filteredLogs.length === 0}
            onClick={handleExportPdf}
            style={{
              padding: '8px 14px',
              borderRadius: 9,
              border: '1.5px solid #B91C1C',
              background: filteredLogs.length === 0 ? '#FCA5A5' : 'linear-gradient(135deg, #DC2626 0%, #991B1B 100%)',
              color: '#FFFFFF',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: filteredLogs.length === 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: filteredLogs.length === 0 ? 'none' : '0 4px 12px rgba(185, 28, 28, 0.25)'
            }}
            title="Unduh laporan resmi format PDF (A4 Landscape)"
          >
            <FileText size={15} />
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            disabled={filteredLogs.length === 0}
            onClick={handleExportExcel}
            style={{
              padding: '8px 14px',
              borderRadius: 9,
              border: '1.5px solid #047857',
              background: filteredLogs.length === 0 ? '#6EE7B7' : 'linear-gradient(135deg, #10B981 0%, #047857 100%)',
              color: '#FFFFFF',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: filteredLogs.length === 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: filteredLogs.length === 0 ? 'none' : '0 4px 12px rgba(4, 120, 87, 0.25)'
            }}
            title="Unduh laporan format Microsoft Excel (.xls)"
          >
            <FileSpreadsheet size={15} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '9px 14px',
            borderRadius: 10,
            background: '#ECFDF5',
            border: '1px solid #6EE7B7',
            color: '#047857',
            fontSize: '0.82rem',
            fontWeight: 800
          }}
        >
          <CheckCircle size={16} />
          <span>{exportNotice}</span>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#B91C1C',
            fontSize: '0.82rem',
            fontWeight: 700
          }}
        >
          {error}
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 10
        }}
      >
        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 11 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: '#EFF6FF', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Users size={18} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Total Dilayani</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#0F172A' }}>{stats.count} Orang</div>
          </div>
        </div>

        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 11 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: '#FFFFFF', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Timer size={18} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#065F46', textTransform: 'uppercase' }}>Rata-Rata Durasi</div>
            <div style={{ fontSize: '1.12rem', fontWeight: 900, color: '#047857' }}>{formatMinutesLabel(stats.avgSeconds)}</div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#059669' }}>{formatDurationHuman(stats.avgSeconds)}</div>
          </div>
        </div>

        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 11 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: '#FFFFFF', color: '#B45309', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Clock size={18} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#92400E', textTransform: 'uppercase' }}>Total Waktu Layanan</div>
            <div style={{ fontSize: '1.12rem', fontWeight: 900, color: '#B45309' }}>{formatMinutesLabel(stats.totalSeconds)}</div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#D97706' }}>{formatDurationHuman(stats.totalSeconds)}</div>
          </div>
        </div>

        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 11 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: '#F5F3FF', color: '#6D28D9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Gauge size={18} />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Tercepat / Terlama</div>
            <div style={{ fontSize: '0.94rem', fontWeight: 900, color: '#0F172A' }}>
              {stats.count > 0 ? `${formatDurationHuman(stats.minSeconds)} / ${formatDurationHuman(stats.maxSeconds)}` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Per-Meja Mini Breakdown */}
      {perDeskSummary.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '8px 12px', background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Rekap Per Meja:</span>
          {perDeskSummary.map((d) => {
            const avgSecs = Math.round(d.totalSeconds / d.count);
            return (
              <span
                key={d.slug}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: 999,
                  padding: '3px 10px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#334155'
                }}
              >
                <strong style={{ color: '#0F172A' }}>{d.label}</strong>
                <span>{d.count} org</span>
                <span style={{ color: '#047857', fontWeight: 800 }}>Ø {formatMinutesLabel(avgSecs)}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Filter Toolbar: Period Presets + Date Range + Desk + Search */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          {/* Quick Period Presets */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'today', label: 'Hari Ini' },
              { id: '7days', label: '7 Hari Terakhir' },
              { id: 'month', label: 'Bulan Ini' },
              { id: 'all', label: 'Semua Riwayat' }
            ].map((p) => {
              const active = periodPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: active ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
                    background: active ? '#2563EB' : '#F8FAFC',
                    color: active ? '#FFFFFF' : '#475569'
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Custom Date Range Pickers */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 700, color: '#475569' }}>
              <Calendar size={14} color="#64748B" />
              <span>Dari:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setPeriodPreset('custom');
                  setDateFrom(e.target.value);
                }}
                className="form-input"
                style={{ height: 32, fontSize: '0.76rem', padding: '2px 8px' }}
              />
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 700, color: '#475569' }}>
              <span>s.d.</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setPeriodPreset('custom');
                  setDateTo(e.target.value);
                }}
                className="form-input"
                style={{ height: 32, fontSize: '0.76rem', padding: '2px 8px' }}
              />
            </div>
          </div>
        </div>

        {/* Desk Filter & Search */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setFilterSlug('all')}
              style={{
                padding: '5px 11px',
                borderRadius: 8,
                fontSize: '0.75rem',
                fontWeight: 800,
                cursor: 'pointer',
                border: filterSlug === 'all' ? '1.5px solid #047857' : '1px solid #CBD5E1',
                background: filterSlug === 'all' ? '#047857' : '#F8FAFC',
                color: filterSlug === 'all' ? '#FFFFFF' : '#475569'
              }}
            >
              Semua Meja
            </button>
            {frames.map((fr) => {
              const active = filterSlug === fr.slug;
              return (
                <button
                  key={fr.slug}
                  type="button"
                  onClick={() => setFilterSlug(fr.slug)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 8,
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: active ? '1.5px solid #047857' : '1px solid #CBD5E1',
                    background: active ? '#047857' : '#F8FAFC',
                    color: active ? '#FFFFFF' : '#475569'
                  }}
                >
                  [{fr.code}] {fr.subCategory}
                </button>
              );
            })}
          </div>

          <div style={{ position: 'relative', minWidth: 220, flex: '0 1 280px' }}>
            <Search
              size={15}
              color="#64748B"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, WA, nomor, meja..."
              className="form-input"
              style={{ paddingLeft: 32, height: 34, fontSize: '0.8rem', width: '100%', boxSizing: 'border-box' }}
            />
          </div>
        </div>
      </div>

      {/* Data Table */}
      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}>
          <Spinner size={30} text="Memuat arsip riwayat pelayanan PTSP..." />
        </div>
      ) : filteredLogs.length === 0 ? (
        <div
          style={{
            padding: '40px 20px',
            textAlign: 'center',
            background: '#F8FAFC',
            borderRadius: 12,
            border: '1.5px dashed #CBD5E1',
            color: '#64748B',
            fontWeight: 700,
            fontSize: '0.88rem'
          }}
        >
          Belum ada catatan riwayat pelayanan untuk periode dan meja ini.
        </div>
      ) : (
        <div style={{ overflowX: 'auto', maxHeight: 520, overflowY: 'auto', borderRadius: 10, border: '1px solid #E2E8F0' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 2, background: '#F8FAFC' }}>
              <tr style={{ borderBottom: '1.5px solid #E2E8F0', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569' }}>No</th>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569' }}>Swafoto</th>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569' }}>Tanggal</th>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569' }}>Nomor</th>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569' }}>Meja / Layanan</th>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569' }}>Pengunjung &amp; WA</th>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569' }}>Mulai – Selesai (WITA)</th>
                <th style={{ padding: '10px 12px', fontWeight: 800, color: '#475569', textAlign: 'right' }}>Lama Dilayani</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((item, idx) => {
                const secs = Math.max(0, Number(item.durationSeconds) || 0);
                return (
                  <tr key={item.id || `${item.ticketId}-${idx}`} style={{ borderBottom: '1px solid #F1F5F9', background: idx % 2 === 1 ? '#FAFAFA' : '#FFFFFF' }}>
                    <td style={{ padding: '9px 12px', color: '#64748B', fontWeight: 700 }}>{idx + 1}</td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}>
                      {item.photoUrl ? (
                        <button
                          type="button"
                          onClick={() => setZoomLog(item)}
                          style={{
                            padding: 0,
                            border: '2px solid #10B981',
                            borderRadius: 8,
                            overflow: 'hidden',
                            width: 38,
                            height: 38,
                            cursor: 'zoom-in',
                            background: '#F1F5F9',
                            display: 'block'
                          }}
                          title="Klik untuk perbesar swafoto"
                        >
                          <img
                            src={apiClient.resolveAssetUrl(item.photoUrl)}
                            alt={`Swafoto ${item.visitorName}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        </button>
                      ) : (
                        <div style={{ width: 38, height: 38, borderRadius: 8, background: '#F1F5F9', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                          <User size={16} />
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', fontWeight: 700, color: '#334155' }}>
                      {formatDateId(item.dateKey || item.endedAt)}
                    </td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          background: '#EFF6FF',
                          color: '#1D4ED8',
                          border: '1px solid #93C5FD',
                          borderRadius: 7,
                          padding: '2px 9px',
                          fontWeight: 900,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {item.formattedNumber || '—'}
                      </span>
                    </td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 800, color: '#450A0A' }}>{item.subCategory || item.frameSlug}</div>
                      <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600 }}>{item.loketTitle}</div>
                    </td>
                    <td style={{ padding: '9px 12px', minWidth: 150 }}>
                      <div style={{ fontWeight: 800, color: '#0F172A' }}>{item.visitorName || '—'}</div>
                      {item.whatsapp && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', color: '#047857', fontWeight: 700 }}>
                          <Phone size={11} />
                          <span>{item.whatsapp}</span>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: '#334155', fontWeight: 600 }}>
                      <span>{formatTimeWita(item.startedAt)}</span>
                      <span style={{ color: '#94A3B8', margin: '0 5px' }}>&rarr;</span>
                      <span>{formatTimeWita(item.endedAt)}</span>
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div
                        style={{
                          display: 'inline-flex',
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: 2
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-block',
                            background: '#ECFDF5',
                            color: '#047857',
                            border: '1px solid #6EE7B7',
                            borderRadius: 999,
                            padding: '2px 10px',
                            fontWeight: 900,
                            fontSize: '0.78rem',
                            fontVariantNumeric: 'tabular-nums'
                          }}
                        >
                          {formatMinutesLabel(secs)}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                          {formatDurationHuman(secs)} ({formatDurationClock(secs)})
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Lightbox Swafoto */}
      {zoomLog && zoomLog.photoUrl && (
        <div
          onClick={() => setZoomLog(null)}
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
                <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#450A0A' }}>
                  {zoomLog.formattedNumber} &bull; {zoomLog.visitorName}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 700 }}>
                  {zoomLog.loketTitle} ({zoomLog.subCategory}) &bull; Dilayani {formatMinutesLabel(zoomLog.durationSeconds)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setZoomLog(null)}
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
              src={apiClient.resolveAssetUrl(zoomLog.photoUrl)}
              alt={`Swafoto ${zoomLog.visitorName}`}
              style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: 10, background: '#0F172A' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
