import { afterEach, describe, expect, it, vi } from 'vitest';
import { speakVerses, voiceFor } from './a11y';

const voice = (lang: string, localService: boolean) => ({ lang, localService, name: lang }) as SpeechSynthesisVoice;
afterEach(() => vi.unstubAllGlobals());

describe('a voice for each language (BIB-013)', () => {
  it('matches the language whatever the region, and prefers one on the phone', () => {
    const list = [voice('en-GB', true), voice('es-ES', false), voice('es_MX', true)];
    expect(voiceFor('es', list)?.lang).toBe('es_MX');
    expect(voiceFor('tn', list)).toBeNull();
  });
  it('says no rather than reading Setswana in an English voice', () => {
    const speak = vi.fn(); const speechSynthesis = { cancel: vi.fn(), speak, getVoices: () => [voice('en-GB', true)] };
    vi.stubGlobal('window', { speechSynthesis }); vi.stubGlobal('speechSynthesis', speechSynthesis);
    expect(speakVerses(['Kwa tshimologong'], 0, () => undefined, () => undefined, 'tn')).toBe(false);
    expect(speak).not.toHaveBeenCalled();
  });
});
