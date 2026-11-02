import React from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { Button, Tabs, ActionIcon, Menu } from '@mantine/core';
import { IconPlus, IconDotsVertical } from '@tabler/icons-react';
import { kebabMenuClassNames } from '../../../components/admin/kebab-menu';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { EmptyState, SearchField } from '../../../components/ui/Patterns';
import ListPager, { pageSlice } from '../../../components/ui/ListPager';
import CourseCard from '../../../components/admin/courses/CourseCard';
import styles from '../../../components/admin/courses/Courses.module.css';
import usePersistentState from '../../../lib/use-persistent-state';
import AdminLayout from '../../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import type { AdminTrainingProgram as TrainingProgram } from '../../../types/backend';
import { backendForPage } from '../../../lib/backend';

type Props = { trainingPrograms: TrainingProgram[] };

const PAGE_SIZE = 12;

function relativeTime(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export default function TrainingProgramManagementPage({ trainingPrograms }: Props) {
  const [activeTab, setActiveTab] = usePersistentState<string | null>('admin-courses:tab', 'all');
  const [search, setSearch] = usePersistentState('admin-courses:search', '');
  const [page, setPage] = usePersistentState('admin-courses:page', 1);

  const published = trainingPrograms.filter((c) => !c.archived);
  const archived = trainingPrograms.filter((c) => c.archived);

  const filtered = trainingPrograms.filter((c) => {
    const matchesTab =
      activeTab === 'all' ||
      (activeTab === 'published' && !c.archived) ||
      (activeTab === 'archived' && c.archived);
    const matchesSearch = c.title.toLowerCase().includes(search.toLowerCase());
    return matchesTab && matchesSearch;
  });
  const visible = pageSlice(filtered, page, PAGE_SIZE);

  const tab = (value: string, label: string, count: number) => (
    <Tabs.Tab value={value} aria-label={`${label} (${count})`}>
      {label}
      <span className={styles.count} aria-hidden="true">
        {count}
      </span>
    </Tabs.Tab>
  );

  return (
    <AdminLayout
      title="Courses"
      eyebrow="Course catalog"
      subtitle="Your learning catalog. Manage content, review engagement and preview the learner experience."
      actionButton={
        <Button
          component={Link}
          href="/admin/training-programs/new"
          size="md"
          radius="xl"
          rightIcon={<IconPlus size={16} />}
        >
          Create course
        </Button>
      }
    >
      <div className={styles.toolbar} role="group" aria-label="Course catalog filters">
        <Tabs
          value={activeTab}
          onTabChange={(value) => {
            setActiveTab(value);
            setPage(1);
          }}
        >
          <Tabs.List aria-label="Filter courses">
            {tab('all', 'All Training Programs', trainingPrograms.length)}
            {tab('published', 'Published', published.length)}
            {tab('archived', 'Archived', archived.length)}
          </Tabs.List>
        </Tabs>

        <SearchField
          aria-label="Search courses"
          placeholder="Search by training program title..."
          size="md"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className={styles.search}
        />
      </div>

      <section aria-label="Course catalog">
        {filtered.length === 0 ? (
          <div className={styles.emptyCard}>
            <EmptyState
              title={
                trainingPrograms.length === 0
                  ? 'Your course catalog starts here'
                  : 'No matching courses'
              }
              description={
                trainingPrograms.length === 0
                  ? 'Create a training program, then add its learning content.'
                  : 'Try another title or reset the catalog filters.'
              }
              action={
                trainingPrograms.length > 0 ? (
                  <Button
                    variant="light"
                    onClick={() => {
                      setSearch('');
                      setActiveTab('all');
                      setPage(1);
                    }}
                  >
                    Reset filters
                  </Button>
                ) : (
                  <Button component={Link} href="/admin/training-programs/new">
                    Create course
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className={styles.grid}>
              {visible.map((trainingProgram) => (
                <CourseCard
                  key={trainingProgram.id}
                  title={trainingProgram.title}
                  archived={trainingProgram.archived}
                  moduleCount={trainingProgram.moduleCount}
                  enrolled={trainingProgram.enrolled}
                  avgProgress={trainingProgram.avgProgress}
                  href={`/admin/training-programs/${trainingProgram.id}`}
                  updated={
                    <span suppressHydrationWarning>
                      Updated {relativeTime(trainingProgram.updatedAt)}
                    </span>
                  }
                  menu={
                    <Menu shadow="md" position="bottom-end" classNames={kebabMenuClassNames}>
                      <Menu.Target>
                        <ActionIcon
                          className={styles.menuButton}
                          aria-label={`Actions for ${trainingProgram.title}`}
                        >
                          <IconDotsVertical size={18} />
                        </ActionIcon>
                      </Menu.Target>

                      <Menu.Dropdown>
                        <Menu.Item
                          component={Link}
                          href={`/training-program/${trainingProgram.id}`}
                        >
                          Preview Training Program
                        </Menu.Item>
                        <Menu.Item
                          component={Link}
                          href={`/admin/training-programs/${trainingProgram.id}`}
                        >
                          Edit Details
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  }
                />
              ))}
            </div>
            <ListPager
              page={page}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onChange={setPage}
              label="training programs"
              labelOne="training program"
            />
          </>
        )}
      </section>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    const trainingPrograms = await backendForPage<TrainingProgram[]>(
      context,
      '/api/lms/admin/training-programs'
    );
    return { props: { trainingPrograms } };
  },
});
