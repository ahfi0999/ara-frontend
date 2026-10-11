import { render, screen, fireEvent } from '@testing-library/react';
import TrainingProgramSyllabus from './TrainingProgramSyllabus';
import type { TrainingProgram } from '../types/training-programs';

const program: TrainingProgram = {
  id: 1,
  title: 'Training',
  description: '',
  picture: '',
  liveLink: null,
  modules: [],
  modulesOrder: [],
  projectFiles: [],
  resourceFiles: [],
  archived: false,
  trainingTasks: [],
  resumeFiles: [],
  contentLink: null,
};

it('renders an empty syllabus without throwing', () => {
  render(
    <TrainingProgramSyllabus
      trainingProgram={program}
      openChapters={[]}
      selectedTopic={null}
      toggleChapter={jest.fn()}
      toggleTopic={jest.fn()}
    />
  );
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('allows selecting a video in an expanded chapter', () => {
  const topic = {
    id: 2,
    title: 'First video',
    videoLink: 'https://example.com/video.mp4',
    attachments: [],
  };
  const selectTopic = jest.fn();
  render(
    <TrainingProgramSyllabus
      trainingProgram={{ ...program, modules: [{ id: 1, title: 'Chapter', topics: [topic] }] }}
      openChapters={[1]}
      selectedTopic={null}
      toggleChapter={jest.fn()}
      toggleTopic={selectTopic}
    />
  );
  fireEvent.click(screen.getByText('First video'));
  expect(selectTopic).toHaveBeenCalledWith(topic);
});
