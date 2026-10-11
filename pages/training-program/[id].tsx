import { useState } from 'react';
import {
  Alert,
  AspectRatio,
  Burger,
  Center,
  Drawer,
  Grid,
  Group,
  Paper,
  ScrollArea,
  Space,
  Stack,
  Tabs,
  Text,
  Title,
  Tooltip,
  useMantineTheme,
} from '@mantine/core';
import {
  IconBook,
  IconBulb,
  IconFiles,
  IconGift,
  IconHandClick,
  IconPaperclip,
  IconReportAnalytics,
  IconVideo,
} from '@tabler/icons-react';
import { useDisclosure, useDocumentTitle, useMediaQuery } from '@mantine/hooks';
import { GetServerSidePropsContext, InferGetServerSidePropsType } from 'next';
import { Topic } from '../../types/training-programs';
import RootLayout from '../../layouts/root';
import { idSchema } from '../../lib/schemas/zod-schemas';
import AskAI from '../../components/AskAI';
import TrainingProgramSyllabus from '../../components/TrainingProgramSyllabus';
import noVideoSelectedImgSrc from '../../assets/undraw_playlist.svg';
import Image from 'next/image';
import { backendForPage } from '../../lib/backend';
import type { TrainingProgram } from '../../types/training-programs';
import ReactPlayer from 'react-player';
import { useWindowReady } from '../../hooks/useWindowReady';
import Resources from '../../components/Resources';
import ProjectFiles from '../../components/ProjectFiles';
import { withPageAuthRequired } from '../../lib/page-auth';
import { getSessionOrThrow } from '../../lib/auth-utils';
import useRABC from '../../hooks/useRABC';
import account from '../../lib/data/account';

type TrainingProgramPageProps = InferGetServerSidePropsType<typeof getServerSideProps>;
function TrainingProgramPage(props: TrainingProgramPageProps) {
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [openChapters, setOpenChapters] = useState<number[]>(() => {
    const lastModule = props.trainingProgram.modules.at(-1);
    return lastModule ? [lastModule.id] : [];
  });
  const [opened, { open, close }] = useDisclosure(false);
  const rabc = useRABC();

  const theme = useMantineTheme();
  const alternateLayout = useMediaQuery('(max-width: 1270px)');
  const isWindowReady = useWindowReady();
  const toggleChapter = (chapterIds: number[]) => {
    setOpenChapters(chapterIds);
  };

  const toggleTopic = (topic: Topic) => {
    setSelectedTopic(topic.id === selectedTopic?.id ? null : topic);
  };

  useDocumentTitle(`${props.trainingProgram.title} | ${account.name}`);

  return (
    <RootLayout>
      <Stack spacing="xl">
        <Grid columns={12} h={alternateLayout ? undefined : '80vh'}>
          {alternateLayout ? (
            <Grid.Col span={12}>
              <Paper p="md">
                <Group>
                  <Tooltip label="Syllabus">
                    <Burger opened={opened} onClick={open} />
                  </Tooltip>
                  <Drawer
                    opened={opened}
                    padding={0}
                    onClose={close}
                    closeButtonProps={{
                      size: 'lg',
                      pr: 'md',
                    }}
                    title={
                      <Title size="h4" p="md">
                        Syllabus
                      </Title>
                    }
                  >
                    <TrainingProgramSyllabus
                      toggleChapter={toggleChapter}
                      toggleTopic={toggleTopic}
                      trainingProgram={props.trainingProgram}
                      openChapters={openChapters}
                      selectedTopic={selectedTopic}
                      closeSyllabusDrawer={close}
                    />
                  </Drawer>
                  <Title size="h2" order={1} truncate title={props.trainingProgram.title}>
                    {props.trainingProgram.title}
                  </Title>
                </Group>
              </Paper>
            </Grid.Col>
          ) : (
            <Grid.Col span={3}>
              <Paper component={ScrollArea} h="86vh" p="md" scrollbarSize={10} type="hover">
                <Title pb="md" size="h2" order={1} truncate title={props.trainingProgram.title}>
                  {props.trainingProgram.title}
                </Title>
                <TrainingProgramSyllabus
                  toggleChapter={toggleChapter}
                  toggleTopic={toggleTopic}
                  trainingProgram={props.trainingProgram}
                  openChapters={openChapters}
                  selectedTopic={selectedTopic}
                />
              </Paper>
            </Grid.Col>
          )}
          <Grid.Col span="auto">
            {selectedTopic?.videoLink && isWindowReady ? (
              <Tabs defaultValue="video">
                <Tabs.List>
                  <Tabs.Tab value="video" icon={<IconVideo size="0.8rem" />}>
                    Video
                  </Tabs.Tab>
                  <Tabs.Tab value="notes" icon={<IconBook size="0.8rem" />}>
                    Notes
                  </Tabs.Tab>
                  <Tabs.Tab value="resources" icon={<IconBook size="0.8rem" />}>
                    Resources
                  </Tabs.Tab>
                </Tabs.List>

                <Tabs.Panel value="video" pt="xs">
                  <AspectRatio ratio={16 / 9}>
                    <ReactPlayer
                      width="100%"
                      height="100%"
                      playing={true}
                      url={selectedTopic?.videoLink}
                      controls={true}
                    />
                  </AspectRatio>
                </Tabs.Panel>

                <Tabs.Panel value="notes" pt="xs">
                  <Alert>
                    <Text size="sm" color="gray">
                      Coming soon!
                    </Text>
                  </Alert>
                </Tabs.Panel>

                <Tabs.Panel value="resources" pt="xs">
                  <Resources
                    permissions={rabc.permissions}
                    resourceFiles={selectedTopic.attachments}
                  />
                </Tabs.Panel>
              </Tabs>
            ) : (
              <Center h="100%">
                <Stack>
                  <Image
                    src={noVideoSelectedImgSrc}
                    alt="No video selected"
                    width={400}
                    height={400}
                  />
                  <Alert icon={<IconHandClick />} color="blue">
                    {props.trainingProgram.modules.length === 0
                      ? 'No lessons are available in this training program yet. Please contact your trainer.'
                      : 'Select a topic to view the video.'}
                  </Alert>
                </Stack>
              </Center>
            )}
          </Grid.Col>
        </Grid>
        <Space h="lg" />
        <Tabs defaultValue="Training Program" bg="white" p="md">
          <Tabs.List>
            <Tabs.Tab value="TrainingProgram" icon={<IconBook size="0.8rem" />}>
              Training Program
            </Tabs.Tab>
            <Tabs.Tab value="Ask AI" icon={<IconBulb size="0.8rem" />}>
              Ask AI
            </Tabs.Tab>
            <Tabs.Tab value="Resources" icon={<IconPaperclip size="0.8rem" />}>
              Resources
            </Tabs.Tab>
            <Tabs.Tab value="Projects" icon={<IconFiles size="0.8rem" />}>
              Projects
            </Tabs.Tab>
            <Tabs.Tab value="Resume" icon={<IconReportAnalytics size="0.8rem" />}>
              Resume
            </Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel mih={200} value="TrainingProgram" pt="md">
            <Stack spacing="md">
              <Title order={2} size="h3">
                {props.trainingProgram.title}
              </Title>
              <Text color="gray">{props.trainingProgram.description}</Text>
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel mih={200} value="Resources" pt="md">
            <Resources
              permissions={rabc.permissions}
              resourceFiles={props.trainingProgram.resourceFiles}
            />
          </Tabs.Panel>

          <Tabs.Panel mih={200} value="Projects" pt="md">
            <ProjectFiles
              permissions={rabc.permissions}
              projectFiles={props.trainingProgram.projectFiles}
            />
          </Tabs.Panel>

          <Tabs.Panel mih={200} value="Resume" pt="md">
            <Alert icon={<IconGift />}>Coming soon!</Alert>
          </Tabs.Panel>

          <Tabs.Panel mih={200} value="Ask AI" pt="md">
            <AskAI />
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </RootLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    const { user } = await getSessionOrThrow(context.req, context.res);
    const trainingProgramId = idSchema.parse(context.params?.id);

    const trainingProgram = await backendForPage<TrainingProgram | null>(
      context, `/api/lms/training-programs/${trainingProgramId}/content`
    );

    if (!trainingProgram) {
      return { notFound: true };
    }

    return {
      props: {
        trainingProgram,
        user,
      },
    };
  },
});

export default TrainingProgramPage;
