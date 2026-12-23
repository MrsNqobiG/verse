import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAMES } from './index';
import { FRAMES, frameOf, pictureOf } from './art';

describe('game pictures', () => {
  it('shows only pictures that are there, and every picture that is there', () => {
    for (const g of GAMES) { const p = pictureOf(g.id); if (p) expect(existsSync(`public${p}`), g.id).toBe(true); }
    const ids = [...GAMES.map((g) => g.id), 'churches', 'prayer-room', 'needs', 'network'];
    for (const f of existsSync('public/img/games') ? readdirSync('public/img/games') : []) { const id = f.replace('.webp', ''); expect(ids).toContain(id); expect(pictureOf(id), `${id} is not in DRAWN`).toBeTruthy(); }
  });
  it('uses every frame, so neighbours do not all look alike', () => {
    expect(new Set(GAMES.map((g) => frameOf(g.id) % FRAMES.length)).size).toBe(FRAMES.length);
  });
});
