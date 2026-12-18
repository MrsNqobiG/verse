import { haptic, play, type SoundName } from './sound';

/** Which sound a click on this element should make (null = silent). Controls that play their own sound opt out with data-sound="none". */
export function classify(target: Element | null): SoundName | null {
  const c = target?.closest('button,a[href],[role=tab],[role=button],[role=radio],[role=switch],select,input[type=checkbox],input[type=radio]');
  if (!c || c.closest('[data-sound="none"]')) return null;
  if ((c as HTMLButtonElement).disabled || c.getAttribute('aria-disabled') === 'true') return null;
  if (c.getAttribute('role') === 'tab' || (c.matches('a[href]') && c.closest('nav'))) return 'nav';
  const pressed = c.getAttribute('aria-pressed') ?? c.getAttribute('aria-checked');
  if (pressed === 'true') return 'toggleOff';
  if (pressed === 'false') return 'toggleOn';
  return 'tap';
}

/** One capture-phase listener for the whole app. Returns an uninstall function. */
export function installSoundWiring(): () => void {
  const onClick = (e: MouseEvent) => {
    const s = classify(e.target as Element);
    if (s && play(s)) haptic(s === 'tap' ? 6 : 10);
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
