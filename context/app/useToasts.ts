'use client';

import { useCallback, useState } from 'react';
import type { ToastItem } from '@/components/ui/Toast';

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      // Two toasts raised in the same millisecond used to share an id, so the
      // first timeout removed both.
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((previous) => [...previous, { id, message, type }]);
      setTimeout(() => {
        setToasts((previous) => previous.filter((item) => item.id !== id));
      }, 3500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((previous) => previous.filter((item) => item.id !== id));
  }, []);

  return { toasts, addToast, dismissToast };
}
