import { describe, expect, it } from 'vitest';
import { bestVoice } from './a11y';

const v = (name: string, lang = 'en-US', localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

describe('bestVoice', () => {
  it('prefers natural or neural English voices over the default', () => {
    expect(bestVoice([v('Microsoft David'), v('Microsoft Aria Online (Natural)', 'en-US', false), v('Google Deutsch', 'de-DE')])?.name).toBe('Microsoft Aria Online (Natural)');
  });
  it('pushes robotic engines to the bottom', () => {
    expect(bestVoice([v('eSpeak English'), v('Fred')])?.name).toBe('Fred');
  });
  it('returns null when there is no English voice', () => {
    expect(bestVoice([v('Google Deutsch', 'de-DE')])).toBeNull();
  });
});
