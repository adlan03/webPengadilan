/**
 * Format nomor antrean fleksibel (2 digit: A-01, 3 digit: A-001, 1 digit: A-1, atau kustom)
 * @param {string} code - Kode huruf antrean (cth: 'A')
 * @param {number|string} num - Nomor antrean (cth: 0, 1, 15)
 * @param {number|string} digits - Jumlah digit (2 untuk A-01, 3 untuk A-001, 1 untuk A-1)
 * @param {string} customFormat - Format kustom opsional (cth: '{code}-{num}' atau 'A-{num}')
 * @returns {string} - String nomor antrean terformat
 */
export function formatQueueNumber(code = 'A', num = 0, digits = 3, customFormat = '') {
  const d = parseInt(digits, 10) || 3;
  const n = parseInt(num, 10);
  const val = isNaN(n) ? 0 : n;

  const paddedNum = d > 1 ? String(val).padStart(d, '0') : String(val);

  if (customFormat && typeof customFormat === 'string' && customFormat.trim()) {
    return customFormat
      .replace(/{code}/g, code)
      .replace(/{num}/g, paddedNum)
      .replace(/{rawNum}/g, String(val));
  }

  if (d === 1 || d === 0) {
    return `${code}-${val}`;
  }

  return `${code}-${paddedNum}`;
}
