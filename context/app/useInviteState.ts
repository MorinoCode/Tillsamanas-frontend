'use client';

import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { InviteItem } from '@/lib/types';

type InviteBox = { received: InviteItem[]; sent: InviteItem[] };
type InviteDecision = 'ACCEPTED' | 'DECLINED';

function applyDecisions(
  invites: InviteBox,
  decisions: Partial<Record<string, InviteDecision>>
): InviteBox {
  const withDecision = (invite: InviteItem): InviteItem => {
    const status = decisions[invite.id];
    return status ? { ...invite, status } : invite;
  };
  return {
    received: invites.received.map(withDecision),
    sent: invites.sent.map(withDecision),
  };
}

export function useInviteState() {
  const [invites, setInviteBox] = useState<InviteBox>({ received: [], sent: [] });
  const [invitesError, setInvitesError] = useState(false);
  // A successful decision outlives the tab that sent it. Invite snapshots can
  // arrive late with the old PENDING row; the server has already committed the
  // new status, so every later snapshot must be reconciled with this record.
  const decisionsRef = useRef<Partial<Record<string, InviteDecision>>>({});

  const setInvites = useCallback<Dispatch<SetStateAction<InviteBox>>>((action) => {
    setInviteBox((previous) => {
      const next = typeof action === 'function' ? action(previous) : action;
      return applyDecisions(next, decisionsRef.current);
    });
  }, []);

  const recordInviteDecision = useCallback((inviteId: string, status: InviteDecision) => {
    decisionsRef.current = { ...decisionsRef.current, [inviteId]: status };
    setInviteBox((previous) => applyDecisions(previous, decisionsRef.current));
  }, []);

  const resetInvites = useCallback(() => {
    decisionsRef.current = {};
    setInviteBox({ received: [], sent: [] });
    setInvitesError(false);
  }, []);

  return {
    invites,
    invitesError,
    setInvites,
    recordInviteDecision,
    resetInvites,
    setInvitesError,
  };
}
