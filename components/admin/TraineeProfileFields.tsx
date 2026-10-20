import { Select, SimpleGrid, TextInput } from '@mantine/core';
import { FormSection } from '../ui/Patterns';

export type TraineeProfile = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  country: string;
};
export const emptyProfile: TraineeProfile = {
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  nationality: '',
  country: '',
};

export default function TraineeProfileFields({
  value,
  onChange,
}: {
  value: TraineeProfile;
  onChange: (value: TraineeProfile) => void;
}) {
  const update = (field: keyof TraineeProfile, next: string) =>
    onChange({ ...value, [field]: next });
  return (
    <FormSection title="Personal details">
      <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'xs', cols: 1 }]}>
        <TextInput
          required
          label="First Name"
          maxLength={100}
          value={value.firstName}
          onChange={(e) => update('firstName', e.currentTarget.value)}
        />
        <TextInput
          required
          label="Last Name"
          maxLength={100}
          value={value.lastName}
          onChange={(e) => update('lastName', e.currentTarget.value)}
        />
        <TextInput
          required
          label="Date of Birth"
          type="date"
          min="1900-01-01"
          max={new Date(Date.now() - 86400000).toISOString().slice(0, 10)}
          value={value.dateOfBirth}
          onChange={(e) => update('dateOfBirth', e.currentTarget.value)}
        />
        <Select
          required
          label="Gender"
          data={['Female', 'Male', 'Non-binary', 'Other', 'Prefer not to say']}
          value={value.gender || null}
          onChange={(v) => update('gender', v || '')}
        />
        <TextInput
          required
          label="Nationality"
          maxLength={100}
          value={value.nationality}
          onChange={(e) => update('nationality', e.currentTarget.value)}
        />
        <Select
          required
          label="Country"
          data={[
            { value: 'India', label: 'India' },
            { value: 'US', label: 'United States' },
          ]}
          value={value.country || null}
          onChange={(v) => update('country', v || '')}
        />
      </SimpleGrid>
    </FormSection>
  );
}
