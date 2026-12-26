import { useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  MessageSquarePlus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppSettings, GeneratedImageItem } from '../types';
import { ASPECT_RATIOS, IMAGE_STYLES } from '../data/presets';
import { generateGeminiImage } from '../services/geminiApi';
import { generateDemoArtDataUrl } from '../services/demoEngine';
import { triggerDataUrlDownload } from '../utils/files';
import { uid } from '../utils/id';

interface ImageStudioModalProps {
  settings: AppSettings;
  images: GeneratedImageItem[];
  onClose: () => void;
  onAddImage: (item: GeneratedImageItem) => void;
  onDeleteImage: (id: string) => void;
  onSendToChat: (item: GeneratedImageItem) => void;
  onBeforeGenerate?: () => boolean;
  onNotify: (msg: string) => void;
}

export function ImageStudioModal({
  settings,
  images,
  onClose,
  onAddImage,
  onDeleteImage,
  onSendToChat,
  onBeforeGenerate,
  onNotify,
}: ImageStudioModalProps) {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState(IMAGE_STYLES[0]);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isLive = Boolean(settings.apiKey.trim());

  const handleGenerate = async () => {
    const clean = prompt.trim();
    if (!clean) return;
    if (onBeforeGenerate && !onBeforeGenerate()) return;
    setLoading(true);
    setError('');

    try {
      if (isLive) {
        const res = await generateGeminiImage({ prompt: clean, style, aspectRatio, settings });
        onAddImage({
          id: uid('img'),
          prompt: clean,
          style,
          aspectRatio,
          dataUrl: res.dataUrl,
          isDemo: false,
          createdAt: Date.now(),
        });
        onNotify('Image generated with Imagen 3');
      } else {
        await new Promise((r) => setTimeout(r, 450));
        const dataUrl = generateDemoArtDataUrl(clean, style, aspectRatio);
        onAddImage({
          id: uid('img'),
          prompt: clean,
          style,
          aspectRatio,
          dataUrl,
          isDemo: true,
          createdAt: Date.now(),
        });
        onNotify('Created Demo preview (add Gemini API key for live Imagen 3)');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image generation failed.';
      setError(`${msg} — You can also preview locally below.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Image Studio">
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <ImageIcon size={19} style={{ color: 'var(--text-accent)' }} />
            Image Studio
          </h2>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {!isLive && (
            <div className="status-banner warn">
              <span>
                <strong>Demo Preview Mode:</strong> Enter your Gemini API key in <strong>Settings → API</strong> to generate real photorealistic visuals with <strong>Imagen 3</strong>.
              </span>
            </div>
          )}

          {error && (
            <div className="status-banner error">
              <span>{error}</span>
            </div>
          )}

          <div className="studio-controls">
            <input
              id="studio-prompt-input"
              className="input"
              placeholder="Describe the image you want to create…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleGenerate();
              }}
            />
            <select className="select" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} aria-label="Aspect ratio">
              {ASPECT_RATIOS.map((r) => (
                <option key={r} value={r}>
                  Ratio {r}
                </option>
              ))}
            </select>
            <select className="select" value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Image style">
              {IMAGE_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button
              id="btn-studio-generate"
              type="button"
              className="btn btn-primary"
              disabled={!prompt.trim() || loading}
              onClick={() => void handleGenerate()}
            >
              <Sparkles size={15} />
              {loading ? 'Generating…' : 'Generate Image'}
            </button>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {images.length} saved in gallery
            </span>
          </div>

          {images.length > 0 ? (
            <div className="studio-gallery">
              {images.map((item) => (
                <div key={item.id} className="studio-item">
                  <img src={item.dataUrl} alt={item.prompt} />
                  <div className="studio-item-body">
                    <div className="studio-item-prompt" title={item.prompt}>
                      {item.prompt}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {item.style} · {item.aspectRatio} {item.isDemo ? '· Demo' : ''}
                    </div>
                    <div className="studio-item-actions">
                      <button
                        type="button"
                        className="btn btn-secondary sm"
                        style={{ flex: 1 }}
                        onClick={() => {
                          onSendToChat(item);
                          onClose();
                        }}
                      >
                        <MessageSquarePlus size={13} /> Insert
                      </button>
                      <button
                        type="button"
                        className="icon-btn sm"
                        title="Download"
                        onClick={() =>
                          triggerDataUrlDownload(
                            `maya-image-${item.id}.${item.isDemo ? 'svg' : 'png'}`,
                            item.dataUrl,
                          )
                        }
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn sm"
                        title="Delete"
                        onClick={() => onDeleteImage(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '36px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
              Try: “Minimalist sunrise desk setup with warm sunlight and plants”
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
