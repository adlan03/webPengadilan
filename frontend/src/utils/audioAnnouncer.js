/**
 * Audio Announcer untuk Panggilan Antrean PTSP
 * Pengadilan Negeri Sungguminasa Kelas IA
 *
 * Fitur:
 * 1. Harmonik Chime (Ding-Dong / Ting-Nung) via Web Audio API (zero latency, zero file download)
 * 2. Text-to-Speech Bahasa Indonesia (id-ID) via SpeechSynthesis API
 * 3. Konverter Terbilang Angka Cerdas Bahasa Indonesia (angka nol disebut 'kosong', belasan, puluhan, ratusan)
 * 4. Audio Queue Manager Anti-Freeze (Deadlock-Free, Garbage-Collection Safe, Auto-Timeout Safety)
 */

// Helper to unlock browser autoplay policy upon user gesture
export function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          try { ctx.close(); } catch {}
        }).catch(() => {});
      } else {
        try { ctx.close(); } catch {}
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      audioAnnouncer.initVoices();
    }
  } catch (e) {
    console.debug('[AudioAnnouncer] unlockAudio notice:', e);
  }
}

// --- 1. HARMONIC DING-DONG CHIME (Web Audio API) ---
export function playChime() {
  return new Promise((resolve) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        resolve();
        return;
      }
      const ctx = new AudioCtx();

      const runOscillators = () => {
        try {
          const now = ctx.currentTime;

          // Nada 1: 784 Hz (G5)
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(783.99, now);
          gain1.gain.setValueAtTime(0.32, now);
          gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(now);
          osc1.stop(now + 0.55);

          // Nada 2: 659.25 Hz (E5) sedikit berjarak
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(659.25, now + 0.38);
          gain2.gain.setValueAtTime(0.35, now + 0.38);
          gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(now + 0.38);
          osc2.stop(now + 1.1);

          setTimeout(() => {
            try {
              ctx.close();
            } catch {}
            resolve();
          }, 1150);
        } catch (innerErr) {
          console.debug('[AudioAnnouncer] Oscillator start error:', innerErr);
          resolve();
        }
      };

      if (ctx.state === 'suspended') {
        ctx.resume().then(runOscillators).catch(() => {
          resolve();
        });
      } else {
        runOscillators();
      }
    } catch (e) {
      console.debug('[AudioAnnouncer] Chime failed / autoplay policy:', e);
      resolve();
    }
  });
}

// --- 2. KONVERTER TERBILANG BAHASA INDONESIA ---
const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

export function terbilangAngka(n) {
  const num = parseInt(n, 10);
  if (isNaN(num) || num === 0) return 'kosong';
  if (num < 12) return SATUAN[num];
  if (num < 20) return `${SATUAN[num - 10]} belas`;
  if (num < 100) {
    const sisa = num % 10;
    return `${SATUAN[Math.floor(num / 10)]} puluh ${sisa > 0 ? SATUAN[sisa] : ''}`.trim();
  }
  if (num < 200) {
    return `seratus ${terbilangAngka(num - 100)}`.trim();
  }
  if (num < 1000) {
    const sisa = num % 100;
    return `${SATUAN[Math.floor(num / 100)]} ratus ${sisa > 0 ? terbilangAngka(sisa) : ''}`.trim();
  }
  return String(num);
}

/**
 * Format pengucapan nomor antrean dengan imbuhan 'kosong'
 * Contoh:
 * code='A', num=3, digits=2 -> "A, kosong tiga"
 * code='A', num=12, digits=2 -> "A, dua belas"
 * code='A', num=5, digits=3 -> "A, kosong kosong lima"
 * code='A', num=25, digits=3 -> "A, kosong dua puluh lima"
 */
export function formatSpokenQueueNumber(code = 'A', num = 0, digits = 2) {
  const d = parseInt(digits, 10) || 2;
  const n = parseInt(num, 10);
  const val = isNaN(n) ? 0 : n;
  const codeStr = String(code).toUpperCase();

  if (val === 0) {
    if (d === 3) return `${codeStr}, kosong kosong kosong`;
    return `${codeStr}, kosong kosong`;
  }

  if (d === 2) {
    if (val < 10) {
      return `${codeStr}, kosong ${terbilangAngka(val)}`;
    }
    return `${codeStr}, ${terbilangAngka(val)}`;
  }

  if (d === 3) {
    if (val < 10) {
      return `${codeStr}, kosong kosong ${terbilangAngka(val)}`;
    }
    if (val < 100) {
      return `${codeStr}, kosong ${terbilangAngka(val)}`;
    }
    return `${codeStr}, ${terbilangAngka(val)}`;
  }

  return `${codeStr}, ${terbilangAngka(val)}`;
}

// --- 3. SPEECH QUEUE & SYNTHESIS MANAGER ---
class AudioQueueManager {
  constructor() {
    this.queue = [];
    this.isProcessing = false;
    this.voice = null;
    this.audioEnabled = true;
    this._activeUtterance = null; // Prevent Chromium Garbage-Collection Bug

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.initVoices();
      window.speechSynthesis.onvoiceschanged = () => this.initVoices();
    }
  }

  initVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      if (!voices || voices.length === 0) return;

      // 1. Prioritas utama: Bahasa Indonesia (id-ID atau in-ID)
      let indonesianVoice = voices.find((v) =>
        (v.lang && (v.lang.toLowerCase().startsWith('id') || v.lang.toLowerCase().startsWith('in'))) ||
        (v.name && v.name.toLowerCase().includes('indonesia'))
      );

      // 2. Fallback: Suara default peramban jika suara id-ID khusus belum terpasang
      if (!indonesianVoice) {
        indonesianVoice = voices.find((v) => v.default) || voices[0];
      }

      this.voice = indonesianVoice;
    } catch (e) {
      console.debug('[AudioAnnouncer] initVoices error:', e);
    }
  }

  getIndonesianVoice() {
    if (!this.voice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.initVoices();
    }
    return this.voice;
  }

  setAudioEnabled(enabled) {
    this.audioEnabled = Boolean(enabled);
  }

  isAudioEnabled() {
    return this.audioEnabled;
  }

  /**
   * Main speech announcer method with safety timeout
   */
  async speak({ text, onStart = () => {}, onEnd = () => {} }) {
    if (!this.audioEnabled) {
      onEnd();
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.warn('[AudioAnnouncer] SpeechSynthesis tidak didukung di peramban ini.');
      await playChime();
      onEnd();
      return;
    }

    return new Promise((resolve) => {
      let isDone = false;
      const finish = () => {
        if (!isDone) {
          isDone = true;
          this._activeUtterance = null;
          onEnd();
          resolve();
        }
      };

      // Mainkan lonceng pembuka ding-dong
      playChime().then(() => {
        setTimeout(() => {
          try {
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }

            const utterance = new SpeechSynthesisUtterance(text);
            this._activeUtterance = utterance; // Simpan referensi agar tidak di-garbage-collect oleh Chrome

            utterance.lang = 'id-ID';
            utterance.rate = 0.92; // Kecepatan bicara pas, sopan, dan jelas
            utterance.pitch = 1.05; // Nada ramah pelayanan

            const selectedVoice = this.getIndonesianVoice();
            if (selectedVoice) {
              utterance.voice = selectedVoice;
            }

            utterance.onstart = () => {
              onStart();
            };

            utterance.onend = () => {
              finish();
            };

            utterance.onerror = (e) => {
              console.warn('[AudioAnnouncer] Speech notice/error:', e);
              finish();
            };

            // Jaring pengaman (Safety Timeout): Jika Chrome/OS TTS macet tidak memicu onend,
            // antrean tetap dipaksa selesai dalam 8 detik agar sistem panggilan tidak pernah mogok.
            setTimeout(() => {
              if (!isDone) {
                console.debug('[AudioAnnouncer] Speech safety timeout reached');
                finish();
              }
            }, 8000);

            window.speechSynthesis.speak(utterance);
          } catch (err) {
            console.error('[AudioAnnouncer] Speak execution error:', err);
            finish();
          }
        }, 120);
      }).catch(() => {
        finish();
      });
    });
  }

  /**
   * Format nama tujuan meja agar diucapkan alami oleh TTS Bahasa Indonesia
   * (menghindari ejaan huruf per huruf pada teks kapital penuh)
   */
  formatSpokenDestination(loketTitle = 'Meja 1', serviceName = '') {
    const spokenLoket = loketTitle
      ? String(loketTitle).replace(/(?:LOKET|MEJA)\s*(\d+)/i, 'Meja $1').trim()
      : 'Meja';

    let cleanService = serviceName
      ? String(serviceName).replace(/^(?:Layanan|Meja)\s+/i, '').trim()
      : '';

    if (cleanService) {
      const upper = cleanService.toUpperCase();
      if (upper === 'E-COURT') {
        cleanService = 'E-Court';
      } else if (upper === 'BANK BNI' || upper.includes('BNI')) {
        cleanService = 'Bank B N I';
      } else if (upper === 'POSBAKUM') {
        cleanService = 'Posbakum';
      } else if (cleanService === upper) {
        cleanService = cleanService
          .toLowerCase()
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
      }
    }

    return cleanService ? `${spokenLoket}, ${cleanService}` : spokenLoket;
  }

  /**
   * Enqueue a queue call announcement
   */
  enqueueCall({
    visitorName = '',
    code = 'A',
    num = 0,
    digits = 2,
    loketTitle = 'Meja 1',
    serviceName = 'E-Court',
    onStart,
    onEnd
  }) {
    const cleanVisitorName = String(visitorName || '').trim();
    const destination = this.formatSpokenDestination(loketTitle, serviceName);

    let sentence;
    if (cleanVisitorName) {
      // Format utama sesuai nama pengunjung pada antrean:
      // "Atas nama Adlan, silakan menuju Meja 1, E-Court."
      sentence = `Atas nama ${cleanVisitorName}, silakan menuju ${destination}.`;
    } else {
      // Fallback jika dipanggil manual tanpa nama pendaftar
      const spokenNumber = formatSpokenQueueNumber(code, num, digits);
      sentence = `Nomor antrean, ${spokenNumber}, silakan menuju ${destination}.`;
    }

    this.queue.push({ sentence, onStart, onEnd });
    this.processQueue();
  }

  async processQueue() {
    if (this.isProcessing || this.queue.length === 0) return;
    this.isProcessing = true;

    try {
      const current = this.queue.shift();
      if (current) {
        await this.speak({
          text: current.sentence,
          onStart: current.onStart,
          onEnd: current.onEnd
        });
      }
    } catch (err) {
      console.error('[AudioAnnouncer] Queue processing error:', err);
    } finally {
      this.isProcessing = false;
      if (this.queue.length > 0) {
        setTimeout(() => this.processQueue(), 300);
      }
    }
  }

  testVoice() {
    unlockAudio();
    this.enqueueCall({
      visitorName: 'Budi Santoso',
      code: 'A',
      num: 3,
      digits: 2,
      loketTitle: 'Meja 1',
      serviceName: 'E-Court'
    });
  }
}

export const audioAnnouncer = new AudioQueueManager();
