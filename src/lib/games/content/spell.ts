// Spell or Sink (user request, 20 Dec 2026): Peter walks on the water; each wrong letter sinks him a step.
// The story beats are cited and checked against the KJV like every other game line (GAM-007).
import type { Cite } from './facts';

export const WATER: Record<'walk' | 'sink' | 'caught', Cite> = {
  walk: { ref: 'Matthew 14:29', quote: 'he walked on the water, to go to Jesus' },
  sink: { ref: 'Matthew 14:30', quote: 'beginning to sink, he cried, saying, Lord, save me' },
  caught: { ref: 'Matthew 14:31', quote: 'Jesus stretched forth his hand, and caught him' },
};
