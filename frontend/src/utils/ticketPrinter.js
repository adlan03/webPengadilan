function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildThermalTicketHtml(ticket, settings = {}) {
  const courtTitle = escapeHtml(settings?.subTitle || 'PENGADILAN NEGERI SUNGGUMINASA KELAS IA');
  const serviceTitle = escapeHtml(settings?.mainTitle || 'PELAYANAN TERPADU SATU PINTU (PTSP)');
  const formattedNumber = escapeHtml(ticket?.formattedNumber || `${ticket?.code || 'A'}-01`);
  const loketTitle = escapeHtml(ticket?.loketTitle || 'MEJA');
  const subCategory = escapeHtml(ticket?.subCategory || '');
  const visitorName = escapeHtml(ticket?.visitorName || '-');
  const whatsapp = escapeHtml(ticket?.whatsapp || '-');
  const dateFormatted = escapeHtml(ticket?.dateFormatted || '');
  const timeWita = escapeHtml(ticket?.timeWita || '');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Struk Antrean ${formattedNumber}</title>
  <style>
    @page {
      margin: 0;
      size: 58mm auto;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 58mm;
      max-width: 80mm;
      margin: 0 auto;
      background: #FFFFFF;
      color: #000000;
      font-family: 'Courier New', Courier, monospace;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt {
      padding: 4mm 3mm 6mm 3mm;
      text-align: center;
    }
    .header-sub {
      font-size: 9pt;
      font-weight: 700;
      line-height: 1.25;
      text-transform: uppercase;
    }
    .header-main {
      font-size: 8pt;
      font-weight: 700;
      margin-top: 2px;
      line-height: 1.25;
    }
    .divider {
      border-top: 1px dashed #000000;
      margin: 7px 0;
    }
    .label-antrean {
      font-size: 9pt;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .queue-num {
      font-size: 32pt;
      font-weight: 900;
      letter-spacing: 2px;
      line-height: 1.1;
      margin: 6px 0;
      font-family: Arial, Helvetica, sans-serif;
    }
    .loket-box {
      border: 1.5px solid #000000;
      padding: 4px 6px;
      font-size: 10pt;
      font-weight: 900;
      text-transform: uppercase;
      margin: 4px 0 6px 0;
      font-family: Arial, Helvetica, sans-serif;
    }
    .details {
      text-align: left;
      font-size: 8.5pt;
      line-height: 1.45;
      margin-top: 4px;
    }
    .details-row {
      display: flex;
      justify-content: space-between;
      gap: 6px;
    }
    .details-key {
      font-weight: 700;
      white-space: nowrap;
    }
    .details-val {
      text-align: right;
      word-break: break-word;
    }
    .timestamp {
      font-size: 8pt;
      margin-top: 6px;
      line-height: 1.3;
    }
    .footer-note {
      font-size: 7.8pt;
      line-height: 1.35;
      margin-top: 6px;
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header-sub">${courtTitle}</div>
    <div class="header-main">${serviceTitle}</div>

    <div class="divider"></div>

    <div class="label-antrean">NOMOR ANTREAN</div>
    <div class="queue-num">${formattedNumber}</div>
    <div class="loket-box">${loketTitle}${subCategory ? ` - ${subCategory}` : ''}</div>

    <div class="divider"></div>

    <div class="details">
      <div class="details-row">
        <span class="details-key">Nama</span>
        <span class="details-val">${visitorName}</span>
      </div>
      <div class="details-row">
        <span class="details-key">No. WA</span>
        <span class="details-val">${whatsapp}</span>
      </div>
    </div>

    <div class="divider"></div>

    <div class="timestamp">
      ${dateFormatted ? `<div>${dateFormatted}</div>` : ''}
      ${timeWita ? `<div><strong>${timeWita}</strong></div>` : ''}
    </div>

    <div class="footer-note">
      Terima kasih telah mendaftar.<br />
      Mohon menunggu hingga nomor Anda dipanggil pada layar Videotron PTSP.
    </div>
  </div>
</body>
</html>`;
}

export function printThermalTicket(ticket, settings = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const html = buildThermalTicketHtml(ticket, settings);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  iframe.setAttribute('aria-hidden', 'true');

  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      cleanup();
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const win = iframe.contentWindow;
    if (win) {
      win.onafterprint = cleanup;
      setTimeout(() => {
        try {
          win.focus();
          win.print();
        } catch (err) {
          console.error('[ticketPrinter] Print error:', err);
        } finally {
          setTimeout(cleanup, 30000);
        }
      }, 150);
    } else {
      cleanup();
    }
    return true;
  } catch (err) {
    console.error('[ticketPrinter] Failed to prepare print iframe:', err);
    cleanup();
    return false;
  }
}
