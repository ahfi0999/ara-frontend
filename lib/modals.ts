import UploadAttachmentModal from '../components/UploadAttachmentModal';

const modals = {
  uploadAttachment: UploadAttachmentModal,
};

// Mantine 6 exports MantineModalsOverride as a type alias, and an interface
// cannot be merged into an alias - TypeScript 4.8 ignored the clash, 5.x
// reports it as a duplicate identifier. The augmentation only supplied
// autocomplete for modal ids, so dropping it costs nothing at runtime.

export default modals;
