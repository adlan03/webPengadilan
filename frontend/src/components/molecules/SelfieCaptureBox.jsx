import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, RotateCcw, CheckCircle2, Upload, RefreshCw } from 'lucide-react';

export function SelfieCaptureBox({ previewUrl = '', onCapture, onClear }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [cameraState, setCameraState] = useState('starting'); // 'starting' | 'ready' | 'error'
  const [cameraError, setCameraError] = useState('');

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const initCamera = useCallback(async () => {
    stopTracks();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const isLanHttp =
        typeof window !== 'undefined' &&
        window.location.protocol === 'http:' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1';

      setCameraState('error');
      setCameraError(
        isLanHttp
          ? 'Browser membatasi webcam langsung pada IP LAN HTTP. Gunakan tombol kamera / pilih foto di bawah.'
          : 'Kamera perangkat tidak tersedia. Gunakan tombol ambil / pilih foto di bawah.'
      );
      return;
    }

    try {
      let mediaStream;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640, min: 320 },
            height: { ideal: 480, min: 240 }
          },
          audio: false
        });
      } catch {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
      }

      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.muted = true;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play().catch(() => {});
      }
      setCameraError('');
      setCameraState('ready');
    } catch (err) {
      setCameraState('error');
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError('Izin kamera ditolak. Izinkan kamera di browser atau gunakan tombol pilih foto di bawah.');
      } else {
        setCameraError('Kamera tidak terdeteksi. Gunakan tombol ambil / pilih foto di bawah.');
      }
    }
  }, [stopTracks]);

  useEffect(() => {
    if (previewUrl) {
      stopTracks();
      return () => stopTracks();
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) {
        initCamera();
      }
    }, 30);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      stopTracks();
    };
  }, [previewUrl, initCamera, stopTracks]);

  const handleSnapPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxW = 720;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const targetW = Math.round(video.videoWidth * scale);
    const targetH = Math.round(video.videoHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Mirror horizontally to match selfie preview
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, targetW, targetH);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `swafoto-antrean-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const objectUrl = URL.createObjectURL(blob);
        stopTracks();
        onCapture({ file, previewUrl: objectUrl });
      },
      'image/jpeg',
      0.86
    );
  };

  const handleFallbackFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    stopTracks();
    onCapture({ file, previewUrl: objectUrl });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRetake = () => {
    setCameraState('starting');
    setCameraError('');
    onClear();
  };

  return (
    <div className="selfie-capture-box">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span className="self-queue-label">
          <Camera size={17} color="#991B1B" />
          <span>Swafoto Pengunjung</span>
        </span>
        {previewUrl && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: '#ECFDF5',
              color: '#047857',
              border: '1px solid #10B981',
              borderRadius: 999,
              padding: '2px 10px',
              fontSize: '0.72rem',
              fontWeight: 800
            }}
          >
            <CheckCircle2 size={13} />
            <span>Swafoto Siap</span>
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleFallbackFileChange}
        style={{ display: 'none' }}
      />

      <div className="selfie-viewport">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Hasil Swafoto Pengunjung"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : cameraState === 'error' ? (
          <div
            style={{
              padding: '14px 16px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              color: '#CBD5E1',
              height: '100%'
            }}
          >
            <Camera size={30} color="#F59E0B" />
            <p style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.4, fontWeight: 600 }}>
              {cameraError}
            </p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scaleX(-1)',
                display: 'block'
              }}
            />
            {cameraState === 'starting' && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(15, 23, 42, 0.72)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.82rem',
                  fontWeight: 700
                }}
              >
                Menyalakan kamera...
              </div>
            )}
          </>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        {previewUrl ? (
          <button
            type="button"
            onClick={handleRetake}
            className="selfie-action-btn retake"
          >
            <RotateCcw size={18} />
            <span>Foto Ulang</span>
          </button>
        ) : cameraState === 'ready' ? (
          <button
            type="button"
            onClick={handleSnapPhoto}
            className="selfie-action-btn capture"
          >
            <Camera size={20} />
            <span>Ambil Swafoto</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="selfie-action-btn capture"
              style={{ flex: 1 }}
            >
              <Upload size={18} />
              <span>Buka Kamera / Pilih Foto</span>
            </button>
            {cameraState === 'error' && (
              <button
                type="button"
                onClick={() => {
                  setCameraState('starting');
                  initCamera();
                }}
                className="selfie-action-btn retake"
                style={{ flex: '0 0 auto', padding: '0 14px' }}
                title="Coba nyalakan webcam lagi"
              >
                <RefreshCw size={17} />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
