import { MAX_IMAGE_BYTES } from '../types';

// Hold JWT strictly in JS memory (never localStorage or sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (authToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  let data: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  }

  if (!res.ok) {
    const payload = (data && typeof data === 'object' ? data : {}) as {
      error?: string;
    };
    throw new ApiError(
      payload.error || `Request failed (${res.status}).`,
      res.status
    );
  }

  return data as T;
}

export interface CompressedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  contentType: string;
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

export async function compressImageToLimit(
  file: File,
  maxBytes = MAX_IMAGE_BYTES
): Promise<CompressedImageResult> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please select a JPEG, PNG, or WebP image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 15 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = bitmapUrl;
    });

    const maxEdge = 1080;
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    if (width > maxEdge || height > maxEdge) {
      if (width >= height) {
        height = Math.round((height * maxEdge) / width);
        width = maxEdge;
      } else {
        width = Math.round((width * maxEdge) / height);
        height = maxEdge;
      }
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image compression is not supported in this browser.');

    let currentScale = 1;
    let bestDataUrl = '';
    let bestBytes = Infinity;

    for (let attempt = 0; attempt < 4; attempt++) {
      const targetW = Math.max(320, Math.round(width * currentScale));
      const targetH = Math.max(320, Math.round(height * currentScale));
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const quality of [0.84, 0.72, 0.6, 0.48, 0.36]) {
        const candidate = canvas.toDataURL('image/jpeg', quality);
        const bytes = estimateBase64Bytes(candidate);
        if (bytes < bestBytes) {
          bestDataUrl = candidate;
          bestBytes = bytes;
        }
        if (bytes <= maxBytes) {
          return {
            dataUrl: candidate,
            originalBytes: file.size,
            compressedBytes: bytes,
            contentType: 'image/jpeg',
          };
        }
      }
      currentScale *= 0.75;
    }

    if (bestBytes > maxBytes) {
      throw new Error('Image could not be compressed under 500 KB. Try a smaller photo.');
    }

    return {
      dataUrl: bestDataUrl,
      originalBytes: file.size,
      compressedBytes: bestBytes,
      contentType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
