import { useState } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import { GetServerSidePropsContext } from 'next';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import AdminLayout from '../../layouts/admin-layout';
import BulkEnrollment from '../../components/BulkEnrollment';
import {
  Box,
  Title,
  Text,
  Group,
  Button,
  Select,
  Paper,
  Badge,
  Modal,
  Table,
  Avatar,
  createStyles,
  rem,
  Divider,
} from '@mantine/core';
import { IconUserPlus, IconBook2, IconUsers, IconChevronRight } from '@tabler/icons-react';

type TrainingProgram = {
  id: number;
  title: string;
  enrolledCount: number;
};

type Props = {
  trainingPrograms: TrainingProgram[];
};

const useStyles = createStyles((theme) => ({
  trainingProgramRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: `${theme.spacing.md} ${theme.spacing.lg}`,
    borderBottom: `${rem(1)} solid ${theme.colors.gray[1]}`,
    '&:last-child': { borderBottom: 'none' },
    '&:hover': { backgroundColor: theme.colors.gray[0] },
  },
  card: {
    backgroundColor: theme.white,
    border: `${rem(1)} solid ${theme.colors.gray[2]}`,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
  },
  cardHeader: {
    padding: `${theme.spacing.md} ${theme.spacing.lg}`,
    borderBottom: `${rem(1)} solid ${theme.colors.gray[2]}`,
  },
  modalSelect: {
    marginBottom: theme.spacing.lg,
  },
}));

export default function EnrollmentsPage({ trainingPrograms }: Props) {
  const { classes } = useStyles();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTrainingProgramId, setSelectedTrainingProgramId] = useState<string | null>(null);

  const selectedTrainingProgram = trainingPrograms.find(
    (c) => c.id === Number(selectedTrainingProgramId)
  );

  const openEnrollModal = (trainingProgramId?: number) => {
    if (trainingProgramId) setSelectedTrainingProgramId(String(trainingProgramId));
    setModalOpen(true);
  };

  const trainingProgramOptions = trainingPrograms.map((c) => ({
    value: String(c.id),
    label: c.title,
  }));

  return (
    <AdminLayout>
      {/* Page header */}
      <Group position="apart" mb="xl">
        <Box>
          <Title order={3} weight={700}>
            Enrollments
          </Title>
          <Text size="sm" color="dimmed" mt={4}>
            Manage training program enrollments — add trainees to any training program.
          </Text>
        </Box>
        <Button leftIcon={<IconUserPlus size={16} />} onClick={() => openEnrollModal()}>
          Add Users
        </Button>
      </Group>

      {/* Courses list */}
      <Box className={classes.card}>
        <Box className={classes.cardHeader}>
          <Group>
            <IconBook2 size={18} color="#868e96" />
            <Text weight={600} size="sm">
              Training Programs ({trainingPrograms.length})
            </Text>
          </Group>
        </Box>

        {trainingPrograms.length === 0 ? (
          <Box p="xl" sx={{ textAlign: 'center' }}>
            <Text color="dimmed" size="sm">
              No training programs found.
            </Text>
          </Box>
        ) : (
          trainingPrograms.map((trainingProgram) => (
            <Box key={trainingProgram.id} className={classes.trainingProgramRow}>
              <Group spacing="md">
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 8,
                    backgroundColor: '#e3f2fd',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconBook2 size={20} color="#1976d2" stroke={1.8} />
                </Box>
                <Box>
                  <Text size="sm" weight={600}>
                    {trainingProgram.title}
                  </Text>
                  <Group spacing={4} mt={2}>
                    <IconUsers size={12} color="#868e96" />
                    <Text size={11} color="dimmed">
                      {trainingProgram.enrolledCount} enrolled
                    </Text>
                  </Group>
                </Box>
              </Group>

              <Button
                size="xs"
                variant="light"
                color="blue"
                leftIcon={<IconUserPlus size={13} />}
                onClick={() => openEnrollModal(trainingProgram.id)}
              >
                Add Users
              </Button>
            </Box>
          ))
        )}
      </Box>

      {/* Enroll modal */}
      <Modal
        opened={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedTrainingProgramId(null);
        }}
        title={
          <Group spacing="xs">
            <IconUserPlus size={18} color="#1971c2" />
            <Text weight={600}>Enroll Users</Text>
          </Group>
        }
        size="lg"
        centered
      >
        <Select
          label="Select Training Program"
          placeholder="Pick a training program..."
          data={trainingProgramOptions}
          value={selectedTrainingProgramId}
          onChange={setSelectedTrainingProgramId}
          searchable
          className={classes.modalSelect}
          icon={<IconBook2 size={14} />}
        />

        {selectedTrainingProgram && (
          <Box
            sx={{
              padding: '8px 12px',
              backgroundColor: '#e3f2fd',
              borderRadius: 8,
              marginBottom: 16,
            }}
          >
            <Text size="sm" weight={500} color="blue">
              Enrolling into: {selectedTrainingProgram.title}
            </Text>
            <Text size={11} color="dimmed">
              {selectedTrainingProgram.enrolledCount} trainees already enrolled
            </Text>
          </Box>
        )}

        {selectedTrainingProgramId ? (
          <BulkEnrollment trainingProgramId={Number(selectedTrainingProgramId)} />
        ) : (
          <Text size="sm" color="dimmed" align="center" py="md">
            Select a training program above to start enrolling users.
          </Text>
        )}
      </Modal>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');

    const trainingPrograms = await backendForPage<{ id: number; title: string; enrolledCount: number }[]>(context, '/api/lms/training-programs/batch-management');

    return {
      props: {
        trainingPrograms,
      },
    };
  },
});
