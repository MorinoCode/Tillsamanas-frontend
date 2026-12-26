'use client';

import React, { useEffect, useState } from 'react';
import { X, Coffee, Send, Drink, Walk, Dinner } from '@/components/icons';
import type { IconComponent } from '@/components/icons';
import { User, InvitePlan } from '@/lib/types';
import { Language } from '@/lib/i18n';
import { Modal } from '@/components/ui/Modal';

// The option values are the contract with the API and stay English; only the
// visible labels are localized.
const PLAN_TYPES: ReadonlyArray<{
  id: string;
  icon: IconComponent;
  fa: string;
  sv: string;
  en: string;
}> = [
  { id: 'Coffee / Fika', icon: Coffee, fa: 'فیکا و قهوه', sv: 'Fika och kaffe', en: 'Coffee / Fika' },
  { id: 'Drink / Mingle', icon: Drink, fa: 'نوشیدنی و گپ', sv: 'Drink och mingel', en: 'Drink / Mingle' },
  { id: 'Walk / Outdoors', icon: Walk, fa: 'پیاده‌روی در طبیعت', sv: 'Promenad utomhus', en: 'Walk / Outdoors' },
  { id: 'Dinner / Food', icon: Dinner, fa: 'شام در رستوران', sv: 'Middag ute', en: 'Dinner / Food' },
];

const PLAN_WHENS = [
  { id: 'This weekend', fa: 'همین آخر هفته', sv: 'I helgen', en: 'This weekend' },
  { id: 'Next week', fa: 'هفته آینده', sv: 'Nästa vecka', en: 'Next week' },
  { id: 'Today / Tomorrow', fa: 'امروز یا فردا', sv: 'Idag eller imorgon', en: 'Today / Tomorrow' },
] as const;

const COPY: Record<
  Language,
  {
    title: string;
    heading: (name: string) => string;
    planType: string;
    when: string;
    location: string;
    locationPlaceholder: string;
    note: string;
    notePlaceholder: string;
    send: string;
    close: string;
  }
> = {
  fa: {
    title: 'پیشنهاد قرار',
    heading: (name) => `پیشنهاد قرار با ${name}`,
    planType: 'نوع برنامه',
    when: 'زمان پیشنهادی',
    location: 'محل قرار',
    locationPlaceholder: 'مثلاً کافه یا محله',
    note: 'پیام کوتاه دوستانه (اختیاری)',
    notePlaceholder: 'مثال: سلام! دیدم تو هم به شعر و فیکا علاقه داری، خوشحال می‌شم گپ بزنیم.',
    send: 'ارسال پیشنهاد قرار',
    close: 'بستن',
  },
  sv: {
    title: 'Föreslå en plan',
    heading: (name) => `Föreslå en plan med ${name}`,
    planType: 'Typ av plan',
    when: 'Föreslagen tid',
    location: 'Plats',
    locationPlaceholder: 't.ex. kafé eller stadsdel',
    note: 'Kort personligt meddelande (valfritt)',
    notePlaceholder: 'Hej! Jag såg att du också gillar fika – vill du ta en kaffe?',
    send: 'Skicka planförslaget',
    close: 'Stäng',
  },
  en: {
    title: 'Suggest a plan',
    heading: (name) => `Suggest a plan to ${name}`,
    planType: 'Plan type',
    when: 'Preferred time',
    location: 'Location',
    locationPlaceholder: 'e.g. a café or neighbourhood',
    note: 'Short personal note (optional)',
    notePlaceholder: 'Hi! I saw you like fika too — want to grab a coffee?',
    send: 'Send plan suggestion',
    close: 'Close',
  },
};

interface SuggestPlanModalProps {
  user: User | null;
  onClose: () => void;
  onSendPlan: (userId: string, plan: InvitePlan) => void;
  lang: Language;
}

export const SuggestPlanModal: React.FC<SuggestPlanModalProps> = ({
  user,
  onClose,
  onSendPlan,
  lang,
}) => {
  const [planType, setPlanType] = useState('Coffee / Fika');
  const [planWhen, setPlanWhen] = useState('This weekend');
  const [planLocation, setPlanLocation] = useState('');
  const [planNote, setPlanNote] = useState('');

  // The modal stays mounted. A draft typed for one member must not be sent to
  // the next member opened from the nearby list.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    setPlanType('Coffee / Fika');
    setPlanWhen('This weekend');
    setPlanLocation('');
    setPlanNote('');
  }, [userId]);

  if (!user) return null;
  const copy = COPY[lang];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const location = planLocation.trim();
    // `required` accepts spaces; a blank place is not a plan.
    if (!location) return;
    onSendPlan(user.id, {
      type: planType,
      when: planWhen,
      location,
      note: planNote.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      open={!!user}
      onClose={onClose}
      label={copy.title}
      panelClassName="max-w-md max-h-[90vh] overflow-y-auto animate-scale-up"
    >
      <div className="flex items-center justify-between p-5 border-b border-line">
        <div className="flex items-center gap-2">
          <Coffee className="w-5 h-5" />
          <h3 className="text-base font-bold text-ink">{copy.heading(user.name)}</h3>
        </div>
        <button
          onClick={onClose}
          aria-label={copy.close}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/5 text-ink/75 transition hover:bg-ink/10 hover:text-ink"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
        <div>
          <p id="suggest-plan-type-label" className="mb-1.5 block text-xs font-semibold text-ink/75">
            {copy.planType}
          </p>
          <div
            role="group"
            aria-labelledby="suggest-plan-type-label"
            className="grid grid-cols-2 gap-2"
          >
            {PLAN_TYPES.map((item) => {
              const PlanIcon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPlanType(item.id)}
                  className={`flex min-h-11 items-center gap-2 rounded-xl border p-2.5 text-start text-xs font-medium transition ${
                    planType === item.id
                      ? 'bg-saffron/15 border-saffron text-ink'
                      : 'bg-raised border-line text-ink/75 hover:border-ink/25'
                  }`}
                >
                  <PlanIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{item[lang]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p id="suggest-plan-when-label" className="mb-1.5 block text-xs font-semibold text-ink/75">
            {copy.when}
          </p>
          <div
            role="group"
            aria-labelledby="suggest-plan-when-label"
            className="grid grid-cols-3 gap-2"
          >
            {PLAN_WHENS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPlanWhen(item.id)}
                className={`min-h-11 rounded-xl border p-2 text-center text-[11px] font-medium transition ${
                  planWhen === item.id
                    ? 'bg-saffron/15 border-saffron text-ink'
                    : 'bg-raised border-line text-ink/75 hover:border-ink/25'
                }`}
              >
                {item[lang]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="suggest-plan-location" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {copy.location}
          </label>
          <input
            id="suggest-plan-location"
            type="text"
            required
            maxLength={160}
            value={planLocation}
            onChange={(e) => setPlanLocation(e.target.value)}
            placeholder={copy.locationPlaceholder}
            className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-xs text-ink focus:outline-none focus:border-saffron transition"
          />
        </div>

        <div>
          <label htmlFor="suggest-plan-note" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {copy.note}
          </label>
          <textarea
            id="suggest-plan-note"
            rows={2}
            maxLength={1000}
            value={planNote}
            onChange={(e) => setPlanNote(e.target.value)}
            placeholder={copy.notePlaceholder}
            className="w-full bg-raised border border-line rounded-xl px-4 py-2 text-xs text-ink focus:outline-none focus:border-saffron transition resize-none"
          />
        </div>

        <button
          type="submit"
          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl btn-primary py-3 text-xs font-bold text-ink shadow-md shadow-ink/10 transition"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{copy.send}</span>
        </button>
      </form>
    </Modal>
  );
};
