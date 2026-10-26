import { forwardRef } from 'react';
import { FileInput, FileInputProps } from '@mantine/core';

/**
 * Mantine 6's FileInput extends button props, so `placeholder` was never part
 * of its type - TypeScript 4.8 let it through, 5.x does not. Call sites also
 * pass react-hook-form's onChange, whose signature is wider than Mantine's.
 *
 * This wrapper keeps the incompatibility in one file. Delete it together with
 * the Mantine dependency once the UI has moved to shadcn/ui.
 */
type FileFieldProps = Omit<FileInputProps<false>, 'value' | 'onChange'> & {
  value?: File | null;
  /** Widened: react-hook-form passes a handler that also accepts change events. */
  onChange?: (file: any) => void;
  placeholder?: string;
};

const FileField = forwardRef<HTMLButtonElement, FileFieldProps>(function FileField(
  { value, onChange, ...props }, ref
) {
  const Input = FileInput as unknown as React.ComponentType<Record<string, unknown>>;
  return <Input {...props} ref={ref} value={value ?? null} onChange={onChange} />;
});

export default FileField;
