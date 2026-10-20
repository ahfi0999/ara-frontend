import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Group, Progress, Skeleton, Stack, Text } from '@mantine/core';
import { ArrowUpRight, ListChecks, Flame, LifeBuoy, RefreshCw, Users } from 'lucide-react';
import type { Stage, SummaryResponse } from '../../features/lead-management/lib/types';
import { workspacePath } from '../../features/lead-management/lib/base-path';
import { metricCount, metricText } from '../ui/MetricCard';
import styles from './DashboardOverview.module.css';

const stages: { key: Stage; label: string; color: string }[] = [
  { key: 'new', label: 'New', color: '#6375db' },
  { key: 'qual', label: 'Qualified', color: '#8b6bb5' },
  { key: 'demo', label: 'Demo', color: '#b57c2c' },
  { key: 'neg', label: 'Negotiation', color: '#3f8c9a' },
  { key: 'won', label: 'Won', color: '#208565' },
];

async function loadSummary(signal: AbortSignal): Promise<SummaryResponse> {
  const response = await fetch(workspacePath('/api/summary'), {
    signal,
    cache: 'no-store',
    credentials: 'same-origin',
  });
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your session has expired. Sign in again to view CRM data.');
    }
    if (response.status === 403) throw new Error('Your account does not have access to CRM data.');
    throw new Error('CRM data is temporarily unavailable. Please try again.');
  }
  return response.json();
}

function TemperatureChart({ overall }: { overall: SummaryResponse['overall'] | undefined }) {
  const segments = [
    { label: 'Hot', value: metricCount(overall?.hot), color: '#bd5166' },
    { label: 'Warm', value: metricCount(overall?.warm), color: '#b57c2c' },
    { label: 'Cold', value: metricCount(overall?.cold), color: '#6375db' },
  ];
  const available = segments.every((segment) => segment.value !== null);
  const total = available ? segments.reduce((sum, segment) => sum + (segment.value ?? 0), 0) : null;
  const drawable = total !== null && Number.isFinite(total);
  // The ring describes temperature counts, not a conversion rate or historical trend.
  let offset = 0;
  return (
    <section className={styles.chart} aria-labelledby="lead-temperature-title">
      <h3 id="lead-temperature-title">Lead temperature</h3>
      <p className={styles.chartNote}>Interest across classified leads</p>
      {drawable ? (
        <figure
          className={styles.donut}
          role="img"
          aria-label={`Lead temperature: ${segments
            .map((s) => `${s.label} ${metricText(s.value)}`)
            .join(', ')}. Classified total ${metricText(total)}.`}
        >
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="48" fill="none" stroke="#edf0f6" strokeWidth="12" />
            {segments.map((segment) => {
              const share = total ? (segment.value! / total) * 100 : 0;
              const start = offset;
              offset += share;
              return (
                <circle
                  key={segment.label}
                  cx="60"
                  cy="60"
                  r="48"
                  pathLength="100"
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="12"
                  strokeDasharray={`${share} ${100 - share}`}
                  strokeDashoffset={-start}
                >
                  <title>
                    {segment.label}: {metricText(segment.value)} leads
                  </title>
                </circle>
              );
            })}
          </svg>
          <div className={styles.donutCenter}>
            <strong>{metricText(total)}</strong>
            <small>classified leads</small>
          </div>
        </figure>
      ) : (
        <p className={styles.chartNote}>Temperature distribution unavailable.</p>
      )}
      {metricCount(overall?.total) === 0 && (
        <p className={styles.chartNote}>No leads recorded yet. Open CRM to add your first lead.</p>
      )}
      <dl className={styles.legend}>
        {segments.map((segment) => (
          <div key={segment.label}>
            <dt>
              <span
                className={styles.swatch}
                style={{ background: segment.color }}
                aria-hidden="true"
              />
              {segment.label}
            </dt>
            <dd>{metricText(segment.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function CrmDashboard() {
  const query = useQuery({
    queryKey: ['admin-crm-summary'],
    queryFn: ({ signal }) => loadSummary(signal),
    staleTime: 30000,
    retry: false,
  });
  const { data } = query;
  const validStages =
    Array.isArray(data?.byStage) &&
    data.byStage.every((stage) => stage && metricCount(stage.count) !== null);
  const sum = validStages
    ? data!.byStage.reduce((total, stage) => total + metricCount(stage.count)!, 0)
    : null;
  const stageTotal = sum !== null && Number.isFinite(sum) ? sum : null;
  const metrics = [
    { label: 'Total leads', value: data?.overall?.total, icon: Users, href: '/leads' },
    { label: 'Hot leads', value: data?.overall?.hot, icon: Flame, href: '/leads' },
    {
      label: 'Pending approvals',
      value: data?.overall?.pendingApprovals,
      icon: ListChecks,
      href: '/',
    },
    { label: 'Open cases', value: data?.cases?.open, icon: LifeBuoy, href: '/cases' },
  ];

  return (
    <section aria-labelledby="crm-dashboard-title" className={styles.panel}>
      <header className={styles.panelHeader}>
        <div>
          <span className={styles.panelEyebrow}>ADMISSIONS & RELATIONSHIPS</span>
          <h2 id="crm-dashboard-title">CRM dashboard</h2>
          <p>From first conversation to the next learning opportunity.</p>
        </div>
        <Group spacing="xs">
          <Button
            variant="subtle"
            color="gray"
            leftIcon={<RefreshCw size={15} aria-hidden="true" />}
            loading={query.isFetching}
            onClick={() => query.refetch()}
          >
            Refresh
          </Button>
          <Button
            component={Link}
            href={workspacePath('/')}
            styles={{ root: { background: '#4255c9', '&:hover': { background: '#3344ab' } } }}
            rightIcon={<ArrowUpRight size={15} aria-hidden="true" />}
          >
            Open CRM
          </Button>
        </Group>
      </header>

      {query.isError && (
        <Alert
          color="red"
          title={data ? 'Could not refresh CRM data' : 'Unable to load CRM dashboard'}
          mb="md"
          role="alert"
        >
          {query.error instanceof Error ? query.error.message : 'Please try again.'}
          {data && (
            <Text size="sm" mt={4}>
              Showing the last successfully loaded figures.
            </Text>
          )}
          <Button
            variant="light"
            color="red"
            size="xs"
            mt="sm"
            onClick={() => query.refetch()}
            loading={query.isFetching}
          >
            Try again
          </Button>
        </Alert>
      )}

      {query.isPending && (
        <div role="status" aria-label="Loading CRM dashboard" aria-busy="true">
          <Text size="sm" color="dimmed" mb="md">
            Loading CRM dashboard…
          </Text>
          <div className={styles.crmMetrics}>
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} height={94} radius={0} />
            ))}
          </div>
          <div className={styles.charts}>
            <Stack>
              {[0, 1, 2, 3, 4].map((key) => (
                <Skeleton key={key} height={38} radius="sm" />
              ))}
            </Stack>
            <Skeleton height={250} radius="md" />
          </div>
        </div>
      )}

      {data && (
        <>
          <div className={styles.crmMetrics}>
            {metrics.map(({ label, value, icon: Icon, href }) => (
              <Link key={label} href={workspacePath(href)} className={styles.crmMetric}>
                <span>
                  <Icon size={15} aria-hidden="true" />
                  {label}
                </span>
                <strong data-unavailable={metricCount(value) === null || undefined}>
                  {metricText(value)}
                </strong>
              </Link>
            ))}
          </div>
          <div className={styles.charts}>
            <section className={styles.chart} aria-labelledby="lead-pipeline-title">
              <div className={styles.chartHeader}>
                <h3 id="lead-pipeline-title">Lead pipeline</h3>
                <Link className={styles.manage} href={workspacePath('/pipeline')}>
                  View pipeline
                </Link>
              </div>
              <p className={styles.chartNote}>
                Current stage distribution · {metricText(stageTotal)} leads
              </p>
              {stageTotal === 0 && (
                <p className={styles.chartNote}>No leads in the pipeline yet.</p>
              )}
              {stageTotal === null ? (
                <p className={styles.chartNote}>Pipeline distribution unavailable.</p>
              ) : (
                stages.map(({ key, label, color }) => {
                  // A missing bucket in a valid aggregate is zero; a missing aggregate is unavailable.
                  const count = metricCount(
                    data.byStage.find((stage) => stage.stage === key)?.count ?? 0
                  )!;
                  return (
                    <div className={styles.stage} key={key}>
                      <div className={styles.stageLabel}>
                        <span>{label}</span>
                        <strong>{metricText(count)}</strong>
                      </div>
                      <Progress
                        value={stageTotal ? (count / stageTotal) * 100 : 0}
                        color={color}
                        size={7}
                        radius="xl"
                        aria-label={`${label}: ${metricText(count)} leads`}
                      />
                    </div>
                  );
                })
              )}
            </section>
            <TemperatureChart overall={data.overall} />
          </div>
          <div className={styles.caseFooter}>
            <span>
              <strong>{metricText(data.cases?.overdue)}</strong> overdue support cases
              <br />
              Open cases past their due date
            </span>
            <Button
              component={Link}
              href={workspacePath('/cases')}
              variant="subtle"
              color="gray"
              rightIcon={<ArrowUpRight size={15} aria-hidden="true" />}
            >
              Review cases
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
