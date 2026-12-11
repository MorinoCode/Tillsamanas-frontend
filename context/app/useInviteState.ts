'use client';

import { useCallback, useState } from 'react';
import type { InviteItem } from '@/lib/types';

export function useInviteState() {
  const [invites, setInvites] = useState<{ received: InviteItem[]; sent: InviteItem[] }>({
    received: [],
    sent: [],
  });

  const resetInvites = useCallback(() => {
    setInvites({ received: [], sent: [] });
  }, []);

  return { invites, setInvites, resetInvites };
}
