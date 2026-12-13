import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDurationClock, formatDurationHuman } from './durationFormatter.js';

const TZ = 'Asia/Makassar';

export function formatTimeWita(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
    .format(d)
    .replace(/\./g, ':');
}

export function formatDateId(dateKeyOrIso) {
  if (!dateKeyOrIso) return '—';
  const str = String(dateKeyOrIso).trim();
  const dateObj = /^\d{4}-\d{2}-\d{2}$/.test(str)
    ? new Date(`${str}T12:00:00+08:00`)
    : new Date(str);
  if (isNaN(dateObj.getTime())) return str;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(dateObj);
}

export function secondsToMinutesDecimal(totalSeconds = 0) {
  const secs = Math.max(0, Number(totalSeconds) || 0);
  return Math.round((secs / 60) * 100) / 100;
}

export function formatMinutesLabel(totalSeconds = 0) {
  const mins = secondsToMinutesDecimal(totalSeconds);
  return `${mins.toFixed(2).replace('.', ',')} menit`;
}

export function computeServiceStats(logs = []) {
  const count = logs.length;
  if (count === 0) {
    return {
      count: 0,
      totalSeconds: 0,
      avgSeconds: 0,
      minSeconds: 0,
      maxSeconds: 0,
      totalMinutes: 0,
      avgMinutes: 0
    };
  }

  let totalSeconds = 0;
  let minSeconds = Infinity;
  let maxSeconds = 0;

  for (const item of logs) {
    const secs = Math.max(0, Number(item.durationSeconds) || 0);
    totalSeconds += secs;
    if (secs < minSeconds) minSeconds = secs;
    if (secs > maxSeconds) maxSeconds = secs;
  }

  const avgSeconds = Math.round(totalSeconds / count);
  return {
    count,
    totalSeconds,
    avgSeconds,
    minSeconds: minSeconds === Infinity ? 0 : minSeconds,
    maxSeconds,
    totalMinutes: secondsToMinutesDecimal(totalSeconds),
    avgMinutes: secondsToMinutesDecimal(avgSeconds)
  };
}

function getTodayWitaKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function getPrintTimestampWita() {
  const now = new Date();
  const d = new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(now);
  const t = formatTimeWita(now.toISOString());
  return `${d}, ${t} WITA`;
}

function sanitizeFilenameSegment(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Export Service Logs to Official PDF Report (Landscape A4)
 */
export function exportServiceLogsToPdf(
  logs = [],
  { settings = {}, filterLabel = 'Semua Meja', dateLabel = 'Semua Periode' } = {}
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const stats = computeServiceStats(logs);

  const agency = settings?.agencyBadge || 'MAHKAMAH AGUNG REPUBLIK INDONESIA';
  const courtName = settings?.subTitle || 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA';
  const serviceTitle = settings?.mainTitle || 'PELAYANAN TERPADU SATU PINTU (PTSP)';

  // Kop Resmi Pengadilan
  doc.setFillColor(127, 29, 29);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 26, pageWidth, 1.4, 'F');

  doc.setTextColor(254, 240, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(agency.toUpperCase(), pageWidth / 2, 7.5, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13.5);
  doc.text(courtName.toUpperCase(), pageWidth / 2, 14, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`LAPORAN RIWAYAT & DURASI ${serviceTitle.toUpperCase()}`, pageWidth / 2, 20.5, { align: 'center' });

  // Metadata Filter & Ringkasan KPI
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Meja / Layanan: ${filterLabel}`, 14, 34);
  doc.text(`Periode: ${dateLabel}`, 14, 39);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Dicetak: ${getPrintTimestampWita()}`, pageWidth - 14, 34, { align: 'right' });

  // Kotak Ringkasan Statistik
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, 42.5, pageWidth - 28, 13, 2, 2, 'FD');

  const kpis = [
    { label: 'Total Dilayani', val: `${stats.count} Pengunjung` },
    { label: 'Rata-Rata Durasi', val: `${formatMinutesLabel(stats.avgSeconds)} (${formatDurationHuman(stats.avgSeconds)})` },
    { label: 'Total Waktu Layanan', val: `${formatMinutesLabel(stats.totalSeconds)} (${formatDurationHuman(stats.totalSeconds)})` },
    { label: 'Tercepat / Terlama', val: `${formatDurationHuman(stats.minSeconds)} / ${formatDurationHuman(stats.maxSeconds)}` }
  ];

  const colW = (pageWidth - 28) / kpis.length;
  kpis.forEach((kpi, idx) => {
    const x = 18 + idx * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x, 47.2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.val, x, 52.3);
  });

  // Tabel Data Pelayanan
  const bodyRows = logs.map((item, idx) => {
    const secs = Math.max(0, Number(item.durationSeconds) || 0);
    return [
      String(idx + 1),
      formatDateId(item.dateKey || item.endedAt),
      item.formattedNumber || '—',
      `${item.loketTitle || ''} ${item.subCategory ? `(${item.subCategory})` : ''}`.trim(),
      item.visitorName || '—',
      item.whatsapp || '—',
      formatTimeWita(item.startedAt),
      formatTimeWita(item.endedAt),
      formatMinutesLabel(secs),
      `${formatDurationHuman(secs)} (${formatDurationClock(secs)})`
    ];
  });

  autoTable(doc, {
    startY: 59,
    head: [[
      'No',
      'Tanggal',
      'Antrean',
      'Meja / Layanan',
      'Nama Pengunjung',
      'No. WhatsApp',
      'Mulai (WITA)',
      'Selesai (WITA)',
      'Durasi (Menit)',
      'Detail Durasi'
    ]],
    body: bodyRows.length > 0 ? bodyRows : [['—', '—', '—', 'Belum ada data pelayanan pada filter ini', '—', '—', '—', '—', '—', '—']],
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.3,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2
    },
    headStyles: {
      fillColor: [18, 49, 94],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 24 },
      2: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
      3: { cellWidth: 38 },
      4: { fontStyle: 'bold', cellWidth: 42 },
      5: { cellWidth: 28 },
      6: { halign: 'center', cellWidth: 22 },
      7: { halign: 'center', cellWidth: 22 },
      8: { halign: 'right', fontStyle: 'bold', cellWidth: 25 },
      9: { cellWidth: 'auto' }
    },
    margin: { left: 14, right: 14, bottom: 16 },
    didDrawPage: () => {
      const pageCount = doc.internal.getNumberOfPages();
      const currPage = doc.internal.getCurrentPageInfo().pageNumber;
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Dicetak otomatis oleh Sistem Informasi Videotron & Antrean PTSP',
        14,
        pageHeight - 7
      );
      doc.text(
        `Halaman ${currPage} dari ${pageCount}`,
        pageWidth - 14,
        pageHeight - 7,
        { align: 'right' }
      );
    }
  });

  const slugPart = sanitizeFilenameSegment(filterLabel) || 'semua';
  const fileName = `Laporan-Pelayanan-PTSP-${slugPart}-${getTodayWitaKey()}.pdf`;
  doc.save(fileName);
  return fileName;
}

/**
 * Export Service Logs to Microsoft Excel (.xls SpreadsheetML XML)
 * Preserves exact string formatting for WhatsApp numbers (leading zeros)
 * and real numeric values for Durasi (Menit) so SUM/AVERAGE work natively in Excel.
 */
export function exportServiceLogsToExcel(
  logs = [],
  { settings = {}, filterLabel = 'Semua Meja', dateLabel = 'Semua Periode' } = {}
) {
  const stats = computeServiceStats(logs);
  const courtName = settings?.subTitle || 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA';
  const serviceTitle = settings?.mainTitle || 'PELAYANAN TERPADU SATU PINTU (PTSP)';

  const dataRowsXml = logs
    .map((item, idx) => {
      const secs = Math.max(0, Number(item.durationSeconds) || 0);
      const minsNumeric = secondsToMinutesDecimal(secs);
      const zebraStyle = idx % 2 === 1 ? 'sRowAlt' : 'sRow';
      const zebraCenter = idx % 2 === 1 ? 'sRowCenterAlt' : 'sRowCenter';
      const zebraNum = idx % 2 === 1 ? 'sNumAlt' : 'sNum';
      const mejaLabel = `${item.loketTitle || ''} ${item.subCategory ? `- ${item.subCategory}` : ''}`.trim();

      return `
      <Row ss:Height="20">
        <Cell ss:StyleID="${zebraCenter}"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="${zebraCenter}"><Data ss:Type="String">${escapeXml(item.dateKey || '')}</Data></Cell>
        <Cell ss:StyleID="${zebraCenter}"><Data ss:Type="String">${escapeXml(item.formattedNumber || '-')}</Data></Cell>
        <Cell ss:StyleID="${zebraStyle}"><Data ss:Type="String">${escapeXml(mejaLabel)}</Data></Cell>
        <Cell ss:StyleID="${zebraStyle}"><Data ss:Type="String">${escapeXml(item.visitorName || '-')}</Data></Cell>
        <Cell ss:StyleID="${zebraStyle}"><Data ss:Type="String">${escapeXml(item.whatsapp || '-')}</Data></Cell>
        <Cell ss:StyleID="${zebraCenter}"><Data ss:Type="String">${escapeXml(formatTimeWita(item.startedAt))}</Data></Cell>
        <Cell ss:StyleID="${zebraCenter}"><Data ss:Type="String">${escapeXml(formatTimeWita(item.endedAt))}</Data></Cell>
        <Cell ss:StyleID="${zebraNum}"><Data ss:Type="Number">${minsNumeric.toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="${zebraCenter}"><Data ss:Type="Number">${secs}</Data></Cell>
        <Cell ss:StyleID="${zebraStyle}"><Data ss:Type="String">${escapeXml(formatDurationHuman(secs))}</Data></Cell>
      </Row>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="sTitle">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="13" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#7F1D1D" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="sSubTitle">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#450A0A"/>
      <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="sMeta">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="9.5" ss:Bold="1" ss:Color="#334155"/>
    </Style>
    <Style ss:ID="sHeader">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#12315E" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#0F172A"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#0F172A"/>
      </Borders>
    </Style>
    <Style ss:ID="sRow">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="sRowAlt">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="sRowCenter">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="sRowCenterAlt">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="sNum">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#047857"/>
      <NumberFormat ss:Format="0.00"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="sNumAlt">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#047857"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="0.00"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="sTotalLabel">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
      <Interior ss:Color="#EFF6FF" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1D4ED8"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1D4ED8"/>
      </Borders>
    </Style>
    <Style ss:ID="sTotalNum">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#1D4ED8"/>
      <Interior ss:Color="#EFF6FF" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="0.00"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1D4ED8"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1D4ED8"/>
      </Borders>
    </Style>
  </Styles>
  <Worksheet ss:Name="Laporan Pelayanan PTSP">
    <Table>
      <Column ss:Width="34"/>
      <Column ss:Width="82"/>
      <Column ss:Width="66"/>
      <Column ss:Width="138"/>
      <Column ss:Width="155"/>
      <Column ss:Width="112"/>
      <Column ss:Width="76"/>
      <Column ss:Width="76"/>
      <Column ss:Width="88"/>
      <Column ss:Width="78"/>
      <Column ss:Width="112"/>

      <Row ss:Height="26">
        <Cell ss:MergeAcross="10" ss:StyleID="sTitle"><Data ss:Type="String">${escapeXml(courtName.toUpperCase())}</Data></Cell>
      </Row>
      <Row ss:Height="20">
        <Cell ss:MergeAcross="10" ss:StyleID="sSubTitle"><Data ss:Type="String">LAPORAN RIWAYAT &amp; DURASI ${escapeXml(serviceTitle.toUpperCase())}</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:MergeAcross="5" ss:StyleID="sMeta"><Data ss:Type="String">Filter Meja: ${escapeXml(filterLabel)}  |  Periode: ${escapeXml(dateLabel)}</Data></Cell>
        <Cell ss:MergeAcross="4" ss:StyleID="sMeta"><Data ss:Type="String">Dicetak: ${escapeXml(getPrintTimestampWita())}</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:MergeAcross="10" ss:StyleID="sMeta"><Data ss:Type="String">Total Dilayani: ${stats.count} Pengunjung  |  Rata-Rata: ${escapeXml(formatMinutesLabel(stats.avgSeconds))}  |  Total Waktu: ${escapeXml(formatMinutesLabel(stats.totalSeconds))}</Data></Cell>
      </Row>
      <Row ss:Height="6"/>
      <Row ss:Height="24">
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Tanggal</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">No. Antrean</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Meja / Layanan</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Nama Pengunjung</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">No. WhatsApp</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Mulai (WITA)</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Selesai (WITA)</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Durasi (Menit)</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Durasi (Detik)</Data></Cell>
        <Cell ss:StyleID="sHeader"><Data ss:Type="String">Keterangan Durasi</Data></Cell>
      </Row>
      ${dataRowsXml}
      <Row ss:Height="22">
        <Cell ss:MergeAcross="7" ss:StyleID="sTotalLabel"><Data ss:Type="String">TOTAL (${stats.count} Pengunjung) / RATA-RATA ${escapeXml(formatMinutesLabel(stats.avgSeconds))}</Data></Cell>
        <Cell ss:StyleID="sTotalNum"><Data ss:Type="Number">${stats.totalMinutes.toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="sTotalLabel"><Data ss:Type="Number">${stats.totalSeconds}</Data></Cell>
        <Cell ss:StyleID="sTotalLabel"><Data ss:Type="String">${escapeXml(formatDurationHuman(stats.totalSeconds))}</Data></Cell>
      </Row>
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob(['\uFEFF', xml], {
    type: 'application/vnd.ms-excel;charset=utf-8;'
  });
  const url = URL.createObjectURL(blob);
  const slugPart = sanitizeFilenameSegment(filterLabel) || 'semua';
  const fileName = `Laporan-Pelayanan-PTSP-${slugPart}-${getTodayWitaKey()}.xls`;

  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return fileName;
}
