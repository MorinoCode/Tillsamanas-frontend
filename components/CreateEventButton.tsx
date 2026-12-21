'use client';

import React from 'react';
import { Plus } from 'lucide-react';

interface CreateEventButtonProps {
  lang: 'fa' | 'sv' | 'en';
  t: (typeof import('@/lib/i18n').DICTIONARY)['fa'];
  onClick: () => void;
}

export const CreateEventButton: React.FC<CreateEventButtonProps> = ({
  t,
  onClick,
}) => (
  <button
    onClick={onClick}
    className="hidden items-center gap-1.5 rounded-full border border-[#c8101a]/30 bg-[#c8101a]/10 px-4 py-2 text-[12px] font-bold text-[#a90c15] transition-colors duration-200 hover:border-[#c8101a] hover:bg-[#c8101a] hover:text-white lg:inline-flex"
  >
    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
    <span>{t.hostEvent}</span>
  </button>
);
