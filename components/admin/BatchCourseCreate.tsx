import { useState } from 'react';
import { Alert, Button, Group, Stack, Text, TextInput, Textarea } from '@mantine/core';
import FileField from '../FileField';
import drop from './PictureDrop.module.css';
import http from '../../lib/http-client';

export default function BatchCourseCreate({
  onCreated,
  onCancel,
  onBusyChange,
}: {
  onCreated: (course: { id: number; title: string }) => void;
  onCancel: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [picture, setPicture] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!title.trim() || !description.trim() || !picture) {
          setError('Add a title, description and picture.');
          return;
        }
        setBusy(true);
        onBusyChange(true);
        setError('');
        try {
          const body = new FormData();
          body.append('title', title.trim());
          body.append('description', description.trim());
          body.append('picture', picture);
          const response = await http.post('/api/training-programs', body);
          onCreated({ id: response.data.id, title: title.trim() });
        } catch (e: any) {
          setError(e?.response?.data?.message || 'Course could not be created. Please retry.');
        } finally {
          setBusy(false);
          onBusyChange(false);
        }
      }}
    >
      <Stack>
        <Text
          style={{
            padding: '18px 22px',
            borderRadius: 18,
            fontSize: 14.5,
            background: 'var(--ui-primary-soft)',
            color: 'var(--ui-primary)',
          }}
        >
          Your batch details are kept while you create this course. Add modules and lessons from
          Courses afterwards.
        </Text>
        {error && <Alert color="red">{error}</Alert>}
        <TextInput
          label="Course title"
          required
          value={title}
          onChange={(e) => setTitle(e.currentTarget.value)}
        />
        <Textarea
          label="Course description"
          required
          minRows={4}
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
        />
        <FileField
          label="Course picture"
          accept="image/*"
          placeholder="Choose a picture"
          classNames={{ input: drop.drop }}
          value={picture}
          onChange={setPicture}
        />
        <Group position="right" spacing="sm" mt={16}>
          <Button variant="default" disabled={busy} onClick={onCancel}>
            Back to batch
          </Button>
          <Button type="submit" loading={busy}>
            Create and select course
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
