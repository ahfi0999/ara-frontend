import { useEffect, useRef, useState } from 'react';
import ReactPlayer from 'react-player';
import { Alert } from '@mantine/core';
import queryClient from '../lib/query-client';
import css from '../styles/learner-course.module.css';

type Saved = { lastPositionSec: number; secondsWatched: number; status: string; sessionId?: string };
type Packet = { sessionId: string; sequence: number; position: number; duration: number; watchedSeconds: number; ranges: number[][] };
type Props = { topicId: number; url: string; playing: boolean; tracking: boolean; onPlaying: (value: boolean) => void; onError: () => void };

/** Mount with key=topicId: each lesson owns its pending save and resume position. */
export default function TrackedLessonPlayer({ topicId, url, playing, tracking, onPlaying, onError }: Props) {
  const player = useRef<ReactPlayer>(null);
  const controls = useRef({ onPlaying, onError, playing });
  controls.current = { onPlaying, onError, playing };
  const [saved, setSaved] = useState<Saved | null>(null);
  const [loaded, setLoaded] = useState(!tracking);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const state = useRef({ alive: true, running: false, session: '', sequence: 0, duration: 0,
    position: 0, seconds: 0, ranges: [] as number[][], sample: null as null | { position: number; time: number },
    pending: null as Packet | null, saving: false, starting: false, restored: false });
  const base = `/api/learner/lessons/${topicId}/playback`;

  async function load() {
    setError('');
    try {
      const response = await fetch(base, { cache: 'no-store' });
      if (!response.ok) throw Error('Your saved progress could not load. Retry before playing.');
      const value: Saved = await response.json();
      if (state.current.alive) { setSaved(value); state.current.position = value.lastPositionSec; setLoaded(true); }
    } catch (e) { if (state.current.alive) setError((e as Error).message); }
  }

  async function flush() {
    const s = state.current;
    if (!tracking || !s.session || !s.duration || s.saving) return;
    if (!s.pending) {
      s.pending = { sessionId: s.session, sequence: ++s.sequence, position: s.position,
        duration: s.duration, watchedSeconds: s.seconds, ranges: s.ranges };
      s.seconds = 0; s.ranges = [];
    }
    const packet = s.pending;
    s.saving = true;
    try {
      const response = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(packet), keepalive: true });
      if (response.status === 409 || response.status === 403) {
        const data = await response.json();
        s.running = false; s.session = ''; s.pending = null; s.seconds = 0; s.ranges = []; s.sample = null;
        if (s.alive) { controls.current.onPlaying(false); setError(data.message || 'Progress saving stopped. Please reload this lesson.'); }
        return;
      }
      if (!response.ok) throw Error('Progress has not saved. Keep this page open; we will retry.');
      s.pending = null;
      const value: Saved = await response.json();
      if (s.alive) { setSaved(value); setError(''); }
      void queryClient.invalidateQueries({ queryKey: ['learner-training-notifications'] });
    } catch (e) { if (s.alive) setError((e as Error).message); }
    finally { s.saving = false; if (!s.alive && !s.pending && s.seconds > 0) void flush(); }
  }

  async function start() {
    const s = state.current;
    controls.current.onPlaying(true);
    if (!tracking) return;
    s.running = true; s.sample = { position: player.current?.getCurrentTime() ?? s.position, time: performance.now() };
    if (s.session || s.starting) return;
    s.starting = true;
    s.running = false;
    controls.current.onPlaying(false);
    try {
      const response = await fetch(`${base}/session`, { method: 'POST' });
      if (!response.ok) throw Error('Could not start progress tracking. Please try playing again.');
      const value: Saved = await response.json();
      s.session = value.sessionId!; s.sequence = 0; s.sample = null;
      if (s.alive) { s.running = true; s.sample = { position: player.current?.getCurrentTime() ?? s.position, time: performance.now() }; setError(''); controls.current.onPlaying(true); }
    } catch (e) {
      s.running = false;
      if (s.alive) { controls.current.onPlaying(false); setError((e as Error).message); }
    } finally { s.starting = false; }
  }

  function sample(position: number) {
    const s = state.current;
    const now = performance.now();
    if (s.running && s.session && s.sample) {
      const wall = (now - s.sample.time) / 1000;
      const delta = position - s.sample.position;
      // Ignore seeks, stalled playback and long gaps from a suspended browser.
      if (wall > 0 && wall < 3 && delta > 0 && delta <= wall * 2.1 + 0.1 && s.seconds + wall <= 60 && s.ranges.length < 120) {
        s.seconds += wall;
        s.ranges.push([s.sample.position, position]);
      }
    }
    s.position = position;
    s.sample = { position, time: now };
  }

  useEffect(() => {
    const s = state.current;
    s.alive = true;
    if (tracking) void load();
    const interval = setInterval(() => { if (s.running || s.pending || s.seconds > 0) void flush(); }, 15000);
    const hide = () => { if (document.visibilityState === 'hidden') { s.running = false; s.sample = null; controls.current.onPlaying(false); void flush(); } };
    const leave = () => { s.running = false; void flush(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => { s.alive = false; s.running = false; void flush(); clearInterval(interval);
      document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', leave); };
  }, [topicId, tracking]);

  return <div className={css.trackedPlayer}>
    {error && <Alert color="orange" role="alert" mb="sm">{error}{!loaded && <button type="button" className={css.playerAction} onClick={() => void load()}>Retry progress</button>}</Alert>}
    {loaded && tracking && <div className={css.playbackStatus}>
      <span role="status">{saved?.status === 'COMPLETED' ? 'Lesson completed' : notice || (saved?.lastPositionSec ? `Resume from ${Math.floor(saved.lastPositionSec / 60)}:${String(saved.lastPositionSec % 60).padStart(2, '0')}` : 'Progress saves automatically while you watch')}</span>
      <button type="button" className={css.playerAction} onClick={() => { player.current?.seekTo(0, 'seconds'); state.current.position = 0; state.current.sample = null; setNotice('Starting from the beginning'); void flush(); }}>Start over</button>
    </div>}
    {!loaded ? <p role="status" className={css.playerLoading}>Loading your saved progress…</p> : <div className={css.player}>
      <ReactPlayer ref={player} width="100%" height="100%" url={url} playing={playing} controls progressInterval={1000}
        onReady={() => {
          const s = state.current;
          if (s.restored) return;
          s.restored = true;
          // A replaced video can be shorter than the saved resume point: start it from the beginning.
          const length = player.current?.getDuration() || 0;
          if (s.position > 0 && (!length || s.position < length - 2)) player.current?.seekTo(s.position, 'seconds');
          else s.position = 0;
        }}
        onDuration={(duration) => { state.current.duration = duration; }}
        onProgress={({ playedSeconds }) => sample(playedSeconds)}
        onSeek={(seconds) => { state.current.position = seconds; state.current.sample = null; }}
        onPlaybackRateChange={() => { state.current.sample = null; }}
        onPlay={() => void start()}
        onPause={() => { sample(player.current?.getCurrentTime() ?? state.current.position); state.current.running = false; state.current.sample = null; controls.current.onPlaying(false); void flush(); }}
        onBuffer={() => { state.current.running = false; state.current.sample = null; }}
        onBufferEnd={() => { state.current.running = controls.current.playing; state.current.sample = null; }}
        onEnded={() => { sample(player.current?.getCurrentTime() ?? state.current.duration); state.current.running = false; controls.current.onPlaying(false); void flush(); }}
        onError={() => { state.current.running = false; controls.current.onPlaying(false); controls.current.onError(); void flush(); }}
      />
    </div>}
  </div>;
}
