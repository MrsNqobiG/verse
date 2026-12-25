// The one way the app talks to a player (MED-020): play, pause, seek and where it is now. Watch and listen parties
// (MED-060, MED-061) will sync through this and nothing else, so the player behind it can change without them noticing.
// Behind it today: YouTube's IFrame Player API, attached to an iframe we draw ourselves. If its script can't load, the
// iframe still plays; only the controls here are missing. YouTube's own controls, branding and ads are left alone.

export type PlayState = 'loading' | 'playing' | 'paused' | 'ended';
/** Why it can't play: the owner has embedding off, it's gone or private, or something passing. */
export type PlayFault = 'embed-off' | 'gone' | 'other';
export interface MediaPlayer {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  /** Swap to another video in the same player, so phones that need a tap before sound don't need another one. */
  load(videoId: string, seconds: number): void;
  /** The same, but it waits there for a tap or a play. */
  cue(videoId: string, seconds: number): void;
  /** Seconds in. */
  position(): number;
  /** Total seconds, or 0 while unknown or for a live stream. */
  duration(): number;
}
export type PlayerEvents = { onReady?: (p: MediaPlayer) => void; onState?: (s: PlayState) => void; onFault?: (f: PlayFault) => void;
  /** The video may play, but nothing here can move it or hear from it. */ onDeaf?: () => void };

type YTPlayer = { playVideo(): void; pauseVideo(): void; seekTo(s: number, ahead: boolean): void; loadVideoById(o: { videoId: string; startSeconds: number }): void; cueVideoById(o: { videoId: string; startSeconds: number }): void; getCurrentTime?(): number; getDuration?(): number; getPlayerState?(): number };
type YTApi = { Player: new (el: HTMLIFrameElement, o: { events: Record<string, (e: { data: number }) => void> }) => YTPlayer };
type YTWindow = Window & { YT?: Partial<YTApi>; onYouTubeIframeAPIReady?: () => void };

let api: Promise<YTApi> | null = null;
/** YouTube's script, fetched the first time something plays and never before. */
function youtubeApi(): Promise<YTApi> {
  const w = window as YTWindow;
  if (w.YT?.Player) return Promise.resolve(w.YT as YTApi);
  return api ??= new Promise<YTApi>((ok, no) => {
    const fail = () => { api = null; s.remove(); no(new Error('YouTube player script did not load')); };
    const s = document.createElement('script'), t = window.setTimeout(fail, 15_000);
    w.onYouTubeIframeAPIReady = () => { window.clearTimeout(t); ok(w.YT as YTApi); };
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { window.clearTimeout(t); fail(); };
    document.head.append(s);
  });
}

/** YouTube's documented codes: 0 ended, 1 playing, 2 paused, and -1, 3, 5 on the way to playing. */
export const stateOf = (code: number): PlayState => code === 1 ? 'playing' : code === 2 ? 'paused' : code === 0 ? 'ended' : 'loading';
/** 101 and 150: the owner doesn't allow embedding. 2 and 100: no such video, removed or private. */
export const faultOf = (code: number): PlayFault => code === 101 || code === 150 ? 'embed-off' : code === 100 || code === 2 ? 'gone' : 'other';
export const FAULT_TEXT: Record<PlayFault, string> = {
  'embed-off': 'This one can\'t play in other apps, or it has been taken down.',
  gone: 'This one has been taken down or made private.',
  other: 'This one didn\'t load. Check your connection and try again.',
};

/** Attaches to a YouTube iframe already on the page. Returns a function that stops listening. */
export function attachYouTube(frame: HTMLIFrameElement, on: PlayerEvents): () => void {
  let live = true, heard = false, timer = 0;
  const tell = (code: number) => { heard = true; on.onState?.(stateOf(code)); };
  youtubeApi().then((yt) => {
    if (!live) return;
    const p = new yt.Player(frame, { events: {
      onReady: () => {
        if (!live) return;
        on.onReady?.({
          play: () => p.playVideo(), pause: () => p.pauseVideo(), seek: (s) => p.seekTo(Math.max(0, s), true),
          load: (videoId, startSeconds) => p.loadVideoById({ videoId, startSeconds: Math.max(0, startSeconds) }),
          cue: (videoId, startSeconds) => p.cueVideoById({ videoId, startSeconds: Math.max(0, startSeconds) }),
          position: () => p.getCurrentTime?.() ?? 0, duration: () => p.getDuration?.() ?? 0,
        });
        // On a slow phone the video can start before the script arrives, and that change is never announced: ask instead.
        let tries = 0;
        timer = window.setInterval(() => {
          const code = p.getPlayerState?.();
          if (heard || ++tries > 20) window.clearInterval(timer);
          else if (code === 1 || code === 2 || code === 0) { window.clearInterval(timer); tell(code); }
        }, 500);
      },
      onStateChange: (e) => { if (live) tell(e.data); },
      onError: (e) => { if (live) on.onFault?.(faultOf(e.data)); },
    } });
  }).catch(() => { if (live) on.onDeaf?.(); }); // the iframe plays without it
  return () => { live = false; window.clearInterval(timer); };
}
