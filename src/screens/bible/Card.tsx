// Verse cards (BIB-040, SHR-001, SHR-003): choose a look, then share the picture with its words and a link back.
import { useEffect, useRef, useState } from 'react';
import { Copy, Download, ImageIcon, Share2 } from 'lucide-react';
import { refLabel, type Ref, type VersionId } from '../../lib/bible';
import { cardAlt, drawCard, SHAPES, STYLES, verseLink, type Shape } from '../../lib/scripture/card';
import { usePersist } from '../../lib/store';
import { notify, Seg, Sheet, tap } from '../../ui/kit';

export function CardSheet({ open, onClose, text, std, label, version }: { open: boolean; onClose: () => void; text: string; std: Ref; label: string; version: VersionId }) {
  const [style, setStyle] = usePersist('card-style', STYLES[0].id), [shape, setShape] = usePersist<Shape>('card-shape', 'square');
  const [src, setSrc] = useState(''); const canvas = useRef<HTMLCanvasElement | null>(null);
  const link = verseLink(location.origin, std, version), alt = cardAlt(text, std, version), look = STYLES.find((s) => s.id === style) ?? STYLES[0];
  useEffect(() => {
    if (!open || !text) return; let live = true;
    // The app's own lettering must be loaded before it can be drawn.
    void document.fonts.ready.then(() => { if (!live) return; const c = (canvas.current ??= document.createElement('canvas')); drawCard(c, { text, label, version, style: look, shape, link }); setSrc(c.toDataURL('image/png')); });
    return () => { live = false; };
  }, [open, text, label, version, look, shape, link]);
  const file = () => new Promise<File | null>((ok) => { if (!canvas.current) ok(null); else canvas.current.toBlob((b) => ok(b && new File([b], `${refLabel(std).replace(/[^A-Za-z0-9]+/g, '-')}.png`, { type: 'image/png' })), 'image/png'); });
  const save = async () => { const f = await file(); if (!f) return; const url = URL.createObjectURL(f), a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); notify('Saved to your photos or downloads.'); };
  const share = async () => {
    tap(); const f = await file(); if (!f) return;
    // Pictures carry no words for a screen reader, so the verse always goes along with them as text.
    const data = { files: [f], text: `${alt}\n${link}` };
    try { if (navigator.canShare?.(data)) await navigator.share(data); else await save(); } catch { /* share sheet closed */ }
  };
  const words = async () => { try { await navigator.clipboard.writeText(`${alt} ${link}`); notify('Copied, ready to paste as the picture’s description.'); } catch { notify('This browser won’t let us copy.'); } };
  return <Sheet open={open} onClose={onClose} title="Make a card" icon={ImageIcon} tall><div className="card-make">
    <div className={`card-view ${shape}`}>{src && <img src={src} alt={alt} />}</div>
    <Seg label="Shape" value={shape} onChange={setShape} options={SHAPES.map(([id, l]) => ({ id, label: l }))} />
    <div className="card-styles" role="radiogroup" aria-label="Background">{STYLES.map((s) => <button key={s.id} role="radio" aria-checked={look.id === s.id} onClick={() => { tap(); setStyle(s.id); }}><span aria-hidden="true" style={{ background: `linear-gradient(160deg, ${s.stops.join(', ')})` }} />{s.name}</button>)}</div>
    <button className="btn-sunset" onClick={share}><Share2 size={18} aria-hidden="true" /> Share card</button>
    <div className="btn-pair"><button className="pace" onClick={save}><Download size={16} aria-hidden="true" /> Save picture</button><button className="pace" onClick={words}><Copy size={16} aria-hidden="true" /> Copy description</button></div>
  </div></Sheet>;
}
