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

import { API_BASE } from '../services/apiClient.js';

let sharedAudioCtx = null;
let audioUnlockedFlag = false;

function getSharedAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

// Helper to unlock browser autoplay policy upon user gesture (critical for LAN clients)
export function unlockAudio({ playConfirmBeep = false } = {}) {
  try {
    const ctx = getSharedAudioContext();
    if (ctx) {
      const playConfirm = () => {
        if (!playConfirmBeep) return;
        try {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, now);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.24);
        } catch {}
      };

      if (ctx.state === 'suspended') {
        ctx.resume().then(playConfirm).catch(() => {});
      } else {
        playConfirm();
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      audioAnnouncer.initVoices();

      // Speak a silent utterance during user gesture so Chrome/Edge on LAN HTTP unlocks TTS
      if (!audioUnlockedFlag) {
        try {
          const primer = new SpeechSynthesisUtterance(' ');
          primer.volume = 0;
          primer.rate = 10;
          primer.lang = 'id-ID';
          window.speechSynthesis.speak(primer);
        } catch {}
      }
    }
    audioUnlockedFlag = true;
  } catch (e) {
    console.debug('[AudioAnnouncer] unlockAudio notice:', e);
  }
}

// --- 1. HARMONIC DING-DONG CHIME (Web Audio API) ---
export function playChime() {
  return new Promise((resolve) => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) {
        resolve();
        return;
      }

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

  async playServerTts(text, onStart = () => {}) {
    try {
      const res = await fetch(`${API_BASE}/api/tts?text=${encodeURIComponent(text)}`, {
        signal: AbortSignal.timeout(5000)
      });
      if (!res.ok) return false;

      const arrayBuf = await res.arrayBuffer();
      const ctx = getSharedAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        if (ctx.state === 'running') {
          const audioBuffer = await ctx.decodeAudioData(arrayBuf.slice(0));
          return await new Promise((resolve) => {
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            let settled = false;
            const done = (ok) => {
              if (!settled) {
                settled = true;
                resolve(ok);
              }
            };
            source.onended = () => done(true);
            setTimeout(() => done(true), Math.ceil(audioBuffer.duration * 1000) + 600);
            onStart();
            source.start(0);
          });
        }
      }

      // Fallback via HTMLAudioElement if AudioContext is unavailable/suspended
      if (typeof Audio !== 'undefined') {
        const blobUrl = URL.createObjectURL(new Blob([arrayBuf], { type: 'audio/mpeg' }));
        return await new Promise((resolve) => {
          const audio = new Audio(blobUrl);
          let settled = false;
          const done = (ok) => {
            if (!settled) {
              settled = true;
              URL.revokeObjectURL(blobUrl);
              resolve(ok);
            }
          };
          audio.onended = () => done(true);
          audio.onerror = () => done(false);
          setTimeout(() => done(false), 10000);
          onStart();
          audio.play().catch(() => done(false));
        });
      }
      return false;
    } catch {
      return false;
    }
  }

  speakWithBrowserSynthesis(text, onStart = () => {}) {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve(false);
        return;
      }

      let settled = false;
      const finish = (ok) => {
        if (!settled) {
          settled = true;
          this._activeUtterance = null;
          resolve(ok);
        }
      };

      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }

        const utterance = new SpeechSynthesisUtterance(text);
        this._activeUtterance = utterance;
        utterance.lang = 'id-ID';
        utterance.rate = 0.92;
        utterance.pitch = 1.05;

        const selectedVoice = this.getIndonesianVoice();
        if (selectedVoice) {
          utterance.voice = selectedVoice;
        }

        let started = false;
        utterance.onstart = () => {
          started = true;
          onStart();
        };
        utterance.onend = () => finish(true);
        utterance.onerror = () => finish(false);

        // If browser TTS hangs silently without starting within 2s, abort so queue doesn't stall
        setTimeout(() => {
          if (!started && !settled) {
            try {
              window.speechSynthesis.cancel();
            } catch {}
            finish(false);
          }
        }, 2000);

        setTimeout(() => finish(true), 9000);
        window.speechSynthesis.speak(utterance);
      } catch {
        finish(false);
      }
    });
  }

  /**
   * Main speech announcer method:
   * 1. Play harmonic ding-dong chime via persistent AudioContext
   * 2. Prefer server Indonesian TTS via unlocked AudioContext (consistent across all LAN devices)
   * 3. Fallback automatically to browser SpeechSynthesis if offline
   */
  async speak({ text, onStart = () => {}, onEnd = () => {} }) {
    if (!this.audioEnabled) {
      onEnd();
      return;
    }

    try {
      await playChime();
      const serverOk = await this.playServerTts(text, onStart);
      if (!serverOk) {
        await this.speakWithBrowserSynthesis(text, onStart);
      }
    } catch (err) {
      console.error('[AudioAnnouncer] Speak execution error:', err);
    } finally {
      onEnd();
    }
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
      } else if (upper === 'BANK BTN' || upper.includes('BTN')) {
        cleanService = 'Bank B T N';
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
