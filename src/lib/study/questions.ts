// The question log (STU-021): catch a question while it's warm. "Why" and "how does this connect" questions are the ones
// that open a passage up, so they rise to the top and feed the group's discussion.
export type Q = { id: string; ref: string; text: string; at: number; answer?: string };
export type Kind = 'why' | 'connect' | 'other';
export const kindOf = (text: string): Kind =>
  /\b(connect\w*|link\w*|relate\w*|same as|like the|remind\w*|echo\w*|compare\w*|have to do with)\b/i.test(text) ? 'connect' : /\b(why|how come|what for|what if|reason)\b/i.test(text) ? 'why' : 'other';
export const KIND_LABEL: Record<Kind, string> = { why: 'Why', connect: 'How it connects', other: 'Question' };
export const newQ = (text: string, ref: string, at: number): Q => ({ id: `q${at.toString(36)}`, text: text.trim().slice(0, 500), ref, at });
/** Open questions first, the why and connect ones on top, newest first within each. */
export const sortQs = (qs: Q[]) => [...qs].sort((a, b) => Number(!!a.answer) - Number(!!b.answer) || Number(kindOf(a.text) === 'other') - Number(kindOf(b.text) === 'other') || b.at - a.at);
/** The log as text to bring to a group. */
export const forGroup = (qs: Q[]) => sortQs(qs.filter((q) => !q.answer)).map((q) => `• ${q.text} (${q.ref})`).join('\n');
