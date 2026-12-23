import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Group, Modal, PasswordInput, Text, TextInput } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IconBrandVimeo,
  IconBrandZoom,
  IconClockHour4,
  IconDatabase,
  IconFolder,
  IconFolders,
  IconLink,
  IconMovie,
  IconPlayerPlayFilled,
  IconRefresh,
  IconUsersGroup,
  IconWorld,
} from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { EmptyState, StatusBadge } from '../../components/ui/Patterns';
import ModuleLoading from '../../components/ui/ModuleLoading';
import ui from '../../components/admin/comms/workspace.module.css';
import player from '../../components/admin/zoom/ZoomRecordings.module.css';
import css from '../../components/admin/vimeo/VimeoPage.module.css';

type Status = {
  connected: boolean;
  editable: boolean;
  source?: 'admin' | 'settings file' | null;
  account?: string;
  link?: string;
  plan?: string;
  scopes?: string[];
  missingScopes?: string[];
  freeBytes?: number;
  maxBytes?: number;
  domains: string[];
  error?: string;
  /** Test sites keep at most this many videos in Vimeo; 0 or missing means no limit. */
  maxVideos?: number;
};
type Meeting = { name: string; videos: number; minutes: number; lastRecorded: string; batches: string[]; internal: boolean };
type Video = {
  id: string;
  topic: string;
  recordedAt: string;
  durationMinutes: number | null;
  status: string;
  error?: string | null;
  playerUrl: string | null;
  batchName: string | null;
  account: string;
  thumbnail: string | null;
};
type Library = {
  available: boolean;
  totals: { ready?: number; copying?: number; waiting?: number; ignored?: number; failed?: number; deleted?: number; minutes?: number; batches?: number };
  folders: { account: string; videos: number; minutes: number; meetings: Meeting[] }[];
  recent: Video[];
  sync: { everyMinutes: number; last: null | { at: string; accounts: number; found: number; started: number; ready: number; failed: number; errors: string[] } };
};

const gb = (bytes?: number) => (bytes ? `${(bytes / 1e9).toFixed(bytes > 1e11 ? 0 : 1)} GB` : '—');
const hours = (minutes = 0) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`);
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const ago = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return min < 1 ? 'just now' : min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`;
};
const reason = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Please try again.';

/** Setup -> Vimeo: where class recordings live, what is in there, and the account behind it. */
export default function VimeoPage() {
  const client = useQueryClient();
  const status = useQuery({ queryKey: ['vimeo-settings'], queryFn: async () => (await http.get<Status>('/api/vimeo')).data });
  const library = useQuery({
    queryKey: ['vimeo-library'],
    queryFn: async () => (await http.get<Library>('/api/vimeo/library')).data,
    refetchInterval: 60000,
  });
  const zoom = useQuery({
    queryKey: ['zoom-overview'],
    queryFn: async () => (await http.get<{ accounts: { id: string; status: string }[] }>('/api/zoom/overview')).data,
  });
  const [token, setToken] = useState('');
  const [switching, setSwitching] = useState(false);
  const [editingDomains, setEditingDomains] = useState(false);
  const [domains, setDomains] = useState('');
  const [watch, setWatch] = useState<Video | null>(null);
  useEffect(() => setDomains((status.data?.domains ?? []).join(', ')), [status.data?.domains]);

  const save = useMutation({
    mutationFn: async (body: { token?: string; domains?: string[] }) => (await http.put('/api/vimeo', body)).data,
    onSuccess: () => {
      setToken('');
      setSwitching(false);
      setEditingDomains(false);
      notify({ message: 'Vimeo settings saved', type: 'success' });
      client.invalidateQueries({ queryKey: ['vimeo-settings'] });
    },
    onError: (error) => notify({ title: 'Could not save', message: reason(error), type: 'error' }),
  });
  const sync = useMutation({
    mutationFn: async () =>
      (await http.post<{ found: number; started: number; ready: number }>('/api/zoom/recordings/sync')).data,
    onSuccess: (r) => {
      notify({
        title: 'Checked Zoom',
        message: `${r.found} recordings found · ${r.started} new copies started · ${r.ready} finished`,
        type: 'success',
      });
      client.invalidateQueries({ queryKey: ['vimeo-library'] });
    },
    onError: (error) => notify({ title: 'Check failed', message: reason(error), type: 'error' }),
  });

  const s = status.data;
  const lib = library.data;
  if (status.isLoading || library.isLoading || !s) {
    return (
      <AdminLayout eyebrow="Setup" title="Vimeo" subtitle="Where Zoom class recordings are stored and played from.">
        <ModuleLoading name="Vimeo" />
      </AdminLayout>
    );
  }
  const t = lib?.totals ?? {};
  const zoomAccounts = (zoom.data?.accounts ?? []).filter((a) => a.status === 'CONNECTED').length;
  const used = s.maxBytes && s.freeBytes != null ? s.maxBytes - s.freeBytes : 0;
  const usedPct = s.maxBytes ? Math.min(100, (used / s.maxBytes) * 100) : 0;
  const every = lib?.sync.everyMinutes ?? 0;
  const last = lib?.sync.last;

  return (
    <AdminLayout eyebrow="Setup" title="Vimeo" subtitle="Where Zoom class recordings are stored and played from.">
      <div className={css.page}>
        {/* How recordings flow, live */}
        <section className={css.hero} aria-labelledby="flow-title">
          <div className={css.heroTop}>
            <div>
              <h2 id="flow-title" className={css.heroTitle}>
                Class recordings run on their own
              </h2>
              <p className={css.heroSub}>
                Zoom records to the cloud, the LMS copies every recording to Vimeo, and you add it to a course from the topic’s Add link.
              </p>
            </div>
            <div className={css.heroActions}>
              <span className={css.live}>
                <span className={css.liveDot} data-off={every > 0 ? undefined : ''} aria-hidden="true" />
                {every > 0 ? `Auto-check every ${every} min` : 'Auto-check is off'}
              </span>
              <Button
                leftIcon={<IconRefresh size={16} />}
                radius="xl"
                color="gray"
                variant="white"
                loading={sync.isPending}
                onClick={() => sync.mutate()}
              >
                Check now
              </Button>
            </div>
          </div>
          <div className={css.flow}>
            <div className={css.step}>
              <span className={css.stepIcon}><IconBrandZoom size={20} /></span>
              <strong className={css.stepValue}>{zoomAccounts}</strong>
              <span className={css.stepLabel}>Zoom {zoomAccounts === 1 ? 'account' : 'accounts'} watched</span>
            </div>
            <div className={css.step}>
              <span className={css.stepIcon}><IconLink size={20} /></span>
              <strong className={css.stepValue}>
                {(t.ready ?? 0) + (t.copying ?? 0) + (t.waiting ?? 0) + (t.failed ?? 0)}
              </strong>
              <span className={css.stepLabel}>Recordings found</span>
            </div>
            <div className={css.step}>
              <span className={css.stepIcon}><IconBrandVimeo size={20} /></span>
              <strong className={css.stepValue}>{t.ready ?? 0}</strong>
              <span className={css.stepLabel}>
                Ready in Vimeo{t.copying ? ` · ${t.copying} copying` : ''}
              </span>
            </div>
            <div className={css.step}>
              <span className={css.stepIcon}><IconUsersGroup size={20} /></span>
              <strong className={css.stepValue}>{t.batches ?? 0}</strong>
              <span className={css.stepLabel}>{t.batches === 1 ? 'Batch' : 'Batches'} watching</span>
            </div>
          </div>
          <p className={css.lastRun}>
            {last
              ? `Last check ${ago(last.at)}: ${last.found} recordings seen, ${last.started} new copies, ${last.ready} finished${
                  last.errors?.length ? ` · ${last.errors[0]}` : ''
                }`
              : 'No check since the server started. The first automatic check runs shortly, or press Check now.'}
          </p>
        </section>

        {!!t.deleted && (
          <div className={css.alertCard} role="alert">
            <div>
              <strong>
                {t.deleted} class {t.deleted === 1 ? 'video was' : 'videos were'} deleted in Vimeo
              </strong>
              <span>
                Trainees no longer see {t.deleted === 1 ? 'it' : 'them'}. Restore from Vimeo → Library → Trash within 30 days
                and {t.deleted === 1 ? 'it comes' : 'they come'} back here automatically at the next check.
              </span>
            </div>
            <Button component="a" href="https://vimeo.com/library" target="_blank" rel="noreferrer" color="red" variant="light" radius="xl">
              Open Vimeo
            </Button>
          </div>
        )}

        {/* Numbers */}
        <div className={css.stats}>
          <div className={css.stat}>
            <span className={css.statLabel}><IconMovie size={16} /> Class videos</span>
            <strong className={css.statValue}>{t.ready ?? 0}</strong>
            <span className={css.statHint}>private, play only inside the LMS</span>
          </div>
          <div className={css.stat}>
            <span className={css.statLabel}><IconClockHour4 size={16} /> Hours of classes</span>
            <strong className={css.statValue}>{hours(t.minutes)}</strong>
            <span className={css.statHint}>recorded and stored</span>
          </div>
          <div className={`${css.stat} ${t.failed ? css.warn : ''}`}>
            <span className={css.statLabel}><IconFolders size={16} /> Waiting to copy</span>
            <strong className={css.statValue}>{t.waiting ?? 0}</strong>
            <span className={css.statHint}>
              {s.maxVideos
                ? `test site: keeps at most ${s.maxVideos} videos in Vimeo`
                : t.waiting ? 'copied at the next check' : 'nothing waiting'}
              {t.failed ? ` · ${t.failed} failed` : ''}
              {t.ignored ? ` · ${t.ignored} not a class` : ''}
            </span>
          </div>
          <div className={css.stat}>
            <span className={css.statLabel}><IconDatabase size={16} /> Storage</span>
            <strong className={css.statValue}>{gb(s.freeBytes)}</strong>
            <span className={css.statHint}>free of {gb(s.maxBytes)} · {gb(used)} used</span>
            <div className={css.bar} role="img" aria-label={`${usedPct.toFixed(1)}% of storage used`}>
              <span style={{ width: `${usedPct}%` }} />
            </div>
          </div>
        </div>

        <div className={css.columns}>
          {/* Folders */}
          <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="folders-title">
            <div className={ui.cardHead}>
              <div>
                <h2 id="folders-title" className={ui.cardTitle}>Folders in Vimeo</h2>
                <p className={ui.cardSub}>One folder per Zoom account, one inside it per recurring class.</p>
              </div>
            </div>
            {!lib?.folders.length ? (
              <EmptyState title="No videos yet" description="Folders appear when the first class is copied." />
            ) : (
              <ul className={css.tree}>
                {lib.folders.map((acc) => (
                  <li key={acc.account} className={css.account}>
                    <div className={css.accountHead}>
                      <IconFolder size={18} color="#1ab7ea" aria-hidden="true" />
                      {acc.account}
                      <small>{acc.videos} videos · {hours(acc.minutes)}</small>
                    </div>
                    <ul className={css.meetings}>
                      {acc.meetings.map((m) => (
                        <li key={m.name} className={css.meeting}>
                          <IconFolder size={16} color="#8a93b2" aria-hidden="true" style={{ marginTop: 2 }} />
                          <div>
                            <div className={css.meetingName}>{m.name}</div>
                            <div className={css.meetingMeta}>
                              {m.internal ? (
                                <span className={`${css.chip} ${css.chipMuted}`}>Not a class · hidden from trainees</span>
                              ) : (
                                m.batches.map((b) => <span key={b} className={css.chip}>{b}</span>)
                              )}
                              <span>last {day(m.lastRecorded)}</span>
                            </div>
                          </div>
                          <span className={css.count}>{m.videos} {m.videos === 1 ? 'video' : 'videos'}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Latest videos */}
          <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="latest-title">
            <div className={ui.cardHead}>
              <div>
                <h2 id="latest-title" className={ui.cardTitle}>Latest class videos</h2>
                <p className={ui.cardSub}>Click a video to play it as trainees see it.</p>
              </div>
              <Button component={Link} href="/admin/zoom?tab=recordings" variant="default" radius="xl" size="sm">
                All recordings
              </Button>
            </div>
            {!lib?.recent.length ? (
              <EmptyState title="No class videos yet" description="Recordings appear here after the next class." />
            ) : (
              <div className={css.videos}>
                {lib.recent.map((v) => {
                  const gone = v.error === 'Deleted in Vimeo';
                  return (
                  <button
                    key={v.id}
                    type="button"
                    className={`${css.video} ${gone ? css.gone : ''}`}
                    disabled={gone}
                    onClick={() => v.playerUrl && !gone && setWatch(v)}
                    aria-label={`Play ${v.topic}, ${day(v.recordedAt)}`}
                  >
                    <div
                      className={css.thumb}
                      style={v.thumbnail ? { backgroundImage: `url(${v.thumbnail})` } : undefined}
                    >
                      <span className={css.play}>
                        <span><IconPlayerPlayFilled size={20} /></span>
                      </span>
                      {v.durationMinutes ? <span className={css.duration}>{hours(v.durationMinutes)}</span> : null}
                    </div>
                    <div className={css.videoBody}>
                      <span className={css.videoTitle}>{v.topic}</span>
                      <div className={css.videoMeta}>
                        <span>{day(v.recordedAt)}{v.batchName ? ` · ${v.batchName}` : ''}</span>
                        {gone ? (
                          <StatusBadge status="Deleted in Vimeo" />
                        ) : (
                          v.status !== 'READY' && (
                            <StatusBadge status={v.status === 'PROCESSING' ? 'Vimeo processing' : v.status === 'FAILED' ? 'Failed' : 'Copying to Vimeo'} />
                          )
                        )}
                      </div>
                    </div>
                  </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Account and privacy */}
        <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="account-title">
          <div className={ui.cardHead}>
            <Group spacing={14} noWrap>
              <span className={ui.iconCircle} aria-hidden="true"><IconBrandVimeo size={22} /></span>
              <div>
                <h2 id="account-title" className={ui.cardTitle}>{s.connected ? s.account : 'Vimeo not connected'}</h2>
                <p className={ui.cardSub}>
                  {s.connected ? `Vimeo ${s.plan} plan` : s.error || 'Connect a Vimeo account to copy class recordings.'}
                </p>
              </div>
            </Group>
            <Group spacing={10}>
              <StatusBadge status={s.connected ? 'Connected' : 'Not connected'} />
              {s.editable && !switching && (
                <Button variant="default" radius="xl" size="sm" onClick={() => setSwitching(true)}>
                  {s.connected ? 'Change account' : 'Connect'}
                </Button>
              )}
            </Group>
          </div>
          {s.connected && !!s.missingScopes?.length && (
            <Alert color="yellow" mb="md">
              This token is missing permissions: {s.missingScopes.join(', ')}. Generate a new token with them.
            </Alert>
          )}
          {switching && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (token.trim()) save.mutate({ token: token.trim() });
              }}
              style={{ marginBottom: 24 }}
            >
              <Group align="flex-end" spacing="sm">
                <PasswordInput
                  label="New Vimeo access token"
                  description="developer.vimeo.com → My Apps → your app → Generate access token with Private, Create, Edit, Interact, Upload, Video Files"
                  placeholder="Paste access token"
                  value={token}
                  onChange={(e) => setToken(e.currentTarget.value)}
                  autoComplete="new-password"
                  style={{ flex: 1, minWidth: 280 }}
                />
                <Button type="submit" loading={save.isPending} disabled={token.trim().length < 20}>Save</Button>
                <Button variant="subtle" color="gray" onClick={() => setSwitching(false)}>Cancel</Button>
              </Group>
            </form>
          )}
          <div className={css.settings}>
            <div>
              <p className={css.sectionLabel}>What the LMS can do in Vimeo</p>
              <div className={css.scopes}>
                {['upload', 'create', 'edit', 'interact', 'private', 'video_files', 'delete'].map((x) => (
                  <span key={x} className={`${css.scope} ${s.scopes?.includes(x) ? '' : css.scopeOff}`}>
                    {s.scopes?.includes(x) ? '✓' : '✕'} {x.replace('_', ' ')}
                  </span>
                ))}
              </div>
              <p className={css.note}>
                {s.scopes?.includes('delete')
                  ? 'Delete is on: recordings not used in any course can be deleted from Zoom → Recordings.'
                  : 'Delete is off: to delete unused recordings from the LMS, generate a Vimeo token with Delete ticked and paste it here.'}
                {s.source === 'settings file' && ' Connected through the backend settings file.'}
              </p>
            </div>
            <div>
              <Group position="apart" spacing={8}>
                <p className={css.sectionLabel}>Where videos can play</p>
                {s.editable && !editingDomains && (
                  <Button variant="subtle" size="xs" onClick={() => setEditingDomains(true)}>Edit</Button>
                )}
              </Group>
              {editingDomains ? (
                <Group align="flex-end" spacing="sm" mt={8}>
                  <TextInput
                    aria-label="Allowed domains"
                    description="Separate with commas"
                    value={domains}
                    onChange={(e) => setDomains(e.currentTarget.value)}
                    placeholder="localhost, lms.arasolutions.com"
                    style={{ flex: 1, minWidth: 220 }}
                  />
                  <Button
                    loading={save.isPending}
                    onClick={() => save.mutate({ domains: domains.split(',').map((d) => d.trim()).filter(Boolean) })}
                  >
                    Save
                  </Button>
                </Group>
              ) : (
                <div className={css.domains}>
                  {s.domains.map((d) => (
                    <span key={d} className={css.domain}><IconWorld size={14} /> {d}</span>
                  ))}
                </div>
              )}
              <p className={css.note}>
                Videos are hidden on vimeo.com and only play on these sites. Add the live LMS domain before launch.
              </p>
            </div>
          </div>
          {!s.editable && (
            <Text size="xs" color="dimmed" mt="lg">
              Changing the account or domains from this page needs one settings table in the database. Until then they come
              from the backend settings file.
            </Text>
          )}
        </section>
      </div>

      <Modal opened={!!watch} onClose={() => setWatch(null)} title={watch?.topic} size="xl" centered>
        {watch?.playerUrl && (
          <div className={player.player}>
            <iframe src={watch.playerUrl} title={watch.topic} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, ['admin:dashboards']);
    return { props: {} };
  },
});
