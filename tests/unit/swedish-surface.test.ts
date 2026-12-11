import { describe, expect, it } from 'vitest';
import { englishProseReason } from '../e2e/support/swedish-surface';

describe('Swedish surface language guard', () => {
  it.each([
    'Your report was sent to the safety team.',
    "We couldn't load this event.",
    'Something went wrong.',
    'Harmless extra sentence.',
    'Report received by the safety team.',
    'This member has hidden their profile.',
    'Please try again later.',
    'Your account has no conversations yet.',
    'We could not send your report.',
    'The safety team will review your report.',
    'This event is not available right now.',
    'Something went wrong while sending the message.',
    'The host has left the room.',
    'No conversations yet.',
    'Saved',
    'Retry',
    'Attending',
    'Warning',
  ])('flags English prose: %s', (value) => {
    expect(englishProseReason(value, [])).not.toBeNull();
  });

  it.each([
    'Dina anmälningar har skickats.',
    'Vi kunde inte ladda det här evenemanget.',
    'Något gick fel.',
    'Försök igen senare.',
    'Den här medlemmen har dolt sin profil.',
    'Värden har ställt in evenemanget.',
    'Kontrollerar inloggning...',
    'Inga samtal än. Skicka en inbjudan eller acceptera en för att chatta.',
    'Trakasserier eller hot',
    'Spam eller reklam',
    'Mer information (valfritt)',
    'Lägg till i kalendern (ICS)',
    'Blockera den här medlemmen? Meddelanden stängs av åt båda hållen.',
    'Du har blockerat den här medlemmen. Häv blockeringen för att fortsätta.',
    'Anmälan mottagen. Säkerhetsteamet granskar den.',
    'Evenemanget kunde inte öppnas. Försök igen.',
    'Värd: Värd Säkerhet',
    'Drop Coffee, Stockholm',
    'lör 12 dec. 23:41',
    'FIKA',
    '1 deltagare',
    'Godkända gäster',
    'Värd: 3 evenemang',
    'Svensk säkerhetsfixture.',
    'Deltagare',
    'Gratis',
    'Värd',
    'Språk',
    'FIKA',
    'Chatt',
    'Profil',
    'Anmäl',
    'Stäng',
    'Avbryt',
    'Intressen',
    'Säkerhetsrisk',
    'Verifierad',
    'Stockholm',
  ])('accepts Swedish copy and data: %s', (value) => {
    expect(englishProseReason(value, [])).toBeNull();
  });

  it('removes fixture-owned English data before judging the rest', () => {
    const dynamic = ['Säkerhetskväll 123', 'Värd Säkerhet', 'Drop Coffee, Stockholm'];
    expect(
      englishProseReason('Värd: Värd Säkerhet · Drop Coffee, Stockholm · Säkerhetskväll 123', dynamic)
    ).toBeNull();
    expect(englishProseReason('Your report was sent.', dynamic)).not.toBeNull();
  });
});
