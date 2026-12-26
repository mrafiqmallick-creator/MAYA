import type { Attachment } from '../types';
import { uid } from './id';

const TEXT_EXTENSIONS = [
  '.txt', '.md', '.csv', '.json', '.js', '.ts', '.tsx', '.jsx', '.py',
  '.html', '.css', '.scss', '.java', '.go', '.rs', '.c', '.cpp', '.h',
  '.sql', '.yaml', '.yml', '.xml', '.sh', '.env', '.log', '.toml',
];

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.trim().length / 4));
}

function classifyKind(file: File): Attachment['kind'] {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) return 'pdf';
  const lower = file.name.toLowerCase();
  if (file.type.startsWith('text/') || TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'text';
  }
  return 'other';
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Failed to read text of ${file.name}`));
    reader.readAsText(file);
  });
}

export async function fileToAttachment(file: File): Promise<Attachment> {
  const maxBytes = 12 * 1024 * 1024; // 12 MB safety cap for browser memory
  if (file.size > maxBytes) {
    throw new Error(`${file.name} exceeds the 12 MB attachment limit.`);
  }

  const kind = classifyKind(file);
  const dataUrl = await readAsDataUrl(file);
  let textContent: string | undefined;

  if (kind === 'text') {
    const raw = await readAsText(file);
    textContent = raw.slice(0, 60_000); // keep prompt practical
  }

  return {
    id: uid('att'),
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    kind,
    dataUrl,
    textContent,
  };
}

export function extractBase64(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export function triggerDownload(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerDataUrlDownload(filename: string, dataUrl: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
