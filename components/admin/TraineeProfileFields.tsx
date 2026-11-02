import { Select, SimpleGrid, TextInput } from '@mantine/core';
import { ChevronDown } from 'lucide-react';
import styles from './People.module.css';

/** Design select: "Select" placeholder and a single down chevron. */
const selectLook = {
  placeholder: 'Select',
  rightSection: <ChevronDown size={16} aria-hidden />,
  styles: { rightSection: { pointerEvents: 'none' as const, color: 'var(--ui-muted)' } },
};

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
  hideLegend = false,
}: {
  value: TraineeProfile;
  onChange: (value: TraineeProfile) => void;
  /** Keep the legend for screen readers only, when the card already has a visible title. */
  hideLegend?: boolean;
}) {
  const update = (field: keyof TraineeProfile, next: string) =>
    onChange({ ...value, [field]: next });
  return (
    <fieldset className={styles.fieldset}>
      <legend className={hideLegend ? styles.srOnly : styles.formSectionTitle}>
        Personal details
      </legend>
      <SimpleGrid
        cols={3}
        spacing={18}
        breakpoints={[
          { maxWidth: 1100, cols: 2 },
          { maxWidth: 640, cols: 1 },
        ]}
      >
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
          {...selectLook}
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
          {...selectLook}
          data={[
            { value: 'India', label: 'India' },
            { value: 'US', label: 'United States' },
          ]}
          value={value.country || null}
          onChange={(v) => update('country', v || '')}
        />
      </SimpleGrid>
    </fieldset>
  );
}
