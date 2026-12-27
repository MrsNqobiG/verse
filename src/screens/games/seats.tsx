// Who is at the table: a shape and a colour for each player, so nobody is told apart by colour alone (ACC-005).
export const SHAPES = ['●', '▲', '■', '◆', '★', '⬟'];
export const SHAPE_NAMES = ['circle', 'triangle', 'square', 'diamond', 'star', 'pentagon'];
export const COLOURS = ['#F7B267', '#7FB2FF', '#C79BFF', '#FF8A80', '#8CE0B0', '#F2E58C'];
/** Solo play fills the other seats with the computer. */
export const seats = (names: string[], bots = 1) => names.length === 1 ? ['You', ...['Barnabas', 'Lydia', 'Silas'].slice(0, bots)] : names;
export const BOT_MS = 1300;

export function Token({ p, small }: { p: number; small?: boolean }) {
  return <span className={`tok ${small ? 'sm' : ''}`} style={{ color: COLOURS[p] }} aria-hidden="true">{SHAPES[p]}</span>;
}
export function Seat({ names, turn, extra }: { names: string[]; turn: number; extra?: (i: number) => string }) {
  return <ul className="amen-seats" aria-label="Players">{names.map((n, i) => <li key={n} aria-current={i === turn ? 'true' : undefined}>
    <Token p={i} small /><span>{n}<span className="sr-only">, {SHAPE_NAMES[i]}</span></span>{extra && <b>{extra(i)}</b>}</li>)}</ul>;
}
