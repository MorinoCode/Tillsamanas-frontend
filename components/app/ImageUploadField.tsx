'use client';

import React, { useRef, useState } from 'react';
import { RefreshCw } from '@/components/icons';
import { api } from '@/lib/api';
import { Language } from '@/lib/i18n';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXT_RE = /\.(?:jpe?g|png|webp)$/i;

function isAllowedImageFile(file: File): boolean {
  if (file.type) return ALLOWED_TYPES.has(file.type);
  // Some Android WebView camera captures report an empty MIME string.
  return ALLOWED_EXT_RE.test(file.name);
}

interface ImageUploadFieldProps {
  kind: 'avatar' | 'event';
  lang: Language;
  currentUrl?: string;
  onUploaded: (url: string) => void;
  compact?: boolean;
}

const COPY: Record<
  Language,
  {
    upload: string;
    uploading: string;
    hint: string;
    badType: string;
    tooLarge: string;
    failed: string;
  }
> = {
  fa: {
    upload: 'آپلود مستقیم عکس (WebP)',
    uploading: 'در حال بهینه‌سازی و آپلود…',
    hint: 'JPEG، PNG یا WebP تا ۵ مگابایت — اطلاعات EXIF خودکار حذف می‌شود.',
    badType: 'فقط فرمت‌های JPEG، PNG و WebP پشتیبانی می‌شوند.',
    tooLarge: 'حجم تصویر نباید بیشتر از ۵ مگابایت باشد.',
    failed: 'آپلود تصویر ناموفق بود. دوباره تلاش کنید.',
  },
  sv: {
    upload: 'Ladda upp bild (WebP)',
    uploading: 'Optimerar och laddar upp…',
    hint: 'JPEG, PNG eller WebP upp till 5 MB — EXIF-data rensas automatiskt.',
    badType: 'Endast JPEG, PNG och WebP stöds.',
    tooLarge: 'Bilden får vara högst 5 MB.',
    failed: 'Kunde inte ladda upp bilden. Försök igen.',
  },
  en: {
    upload: 'Upload image (WebP)',
    uploading: 'Optimizing & uploading…',
    hint: 'JPEG, PNG or WebP up to 5 MB — EXIF metadata is stripped automatically.',
    badType: 'Only JPEG, PNG, and WebP images are supported.',
    tooLarge: 'Image must be 5 MB or smaller.',
    failed: 'Could not upload image. Please try again.',
  },
};

export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  kind,
  lang,
  onUploaded,
  compact = false,
}) => {
  const copy = COPY[lang];
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isAllowedImageFile(file)) {
      setError(copy.badType);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(copy.tooLarge);
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const result = await api.uploadImage(file, kind);
      if (result.success && result.url) {
        onUploaded(result.url);
      } else {
        setError(result.error || copy.failed);
      }
    } catch {
      setError(copy.failed);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="sr-only"
        aria-label={copy.upload}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="btn-ghost inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 text-[11px] disabled:opacity-50"
      >
        {uploading && <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        <span>{uploading ? copy.uploading : copy.upload}</span>
      </button>
      {!compact && <p className="text-[10px] text-ink/60">{copy.hint}</p>}
      {error && (
        <p role="alert" className="text-[10px] text-berry">
          {error}
        </p>
      )}
    </div>
  );
};
