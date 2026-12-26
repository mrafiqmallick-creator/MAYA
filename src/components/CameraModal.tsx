import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import type { Attachment } from '../types';
import { uid } from '../utils/id';

interface CameraModalProps {
  onClose: () => void;
  onCapture: (attachment: Attachment) => void;
}

export function CameraModal({ onClose, onCapture }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access is not supported in this browser.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setReady(true);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to open camera. Check permissions.');
      }
    };
    void start();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !ready) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    onCapture({
      id: uid('cam'),
      name: `camera-${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
      size: Math.round((dataUrl.length * 3) / 4),
      kind: 'image',
      dataUrl,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Capture photo">
      <div className="modal narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <Camera size={18} style={{ color: 'var(--text-accent)' }} />
            Camera Capture
          </h2>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          {error ? (
            <div className="status-banner warn">{error}</div>
          ) : (
            <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!ready || Boolean(error)} onClick={handleSnap}>
            <Camera size={15} /> Capture & Attach
          </button>
        </div>
      </div>
    </div>
  );
}
