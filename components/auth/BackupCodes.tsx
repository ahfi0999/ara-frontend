import { Button, CopyButton } from '@mantine/core';
import { IconCheck, IconCopy, IconDownload } from '@tabler/icons-react';
import styles from '../../styles/two-step.module.css';

/** One-time backup codes, shown once right after they are made, with copy and download. */
export function BackupCodeList({ codes }: { codes: string[] }) {
  function download() {
    const text = [
      'ARA Solutions learning portal: 2-step login backup codes',
      'Each code signs you in once, in place of the code from your authenticator app.',
      '',
      ...codes,
      '',
    ].join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ara-solutions-backup-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <ul className={styles.codes} aria-label="Backup codes">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className={styles.codeActions}>
        <CopyButton value={codes.join('\n')}>
          {({ copied, copy }) => (
            <Button
              variant="default"
              size="sm"
              onClick={copy}
              leftIcon={copied ? <IconCheck size={15} aria-hidden /> : <IconCopy size={15} aria-hidden />}
            >
              {copied ? 'Copied' : 'Copy all'}
            </Button>
          )}
        </CopyButton>
        <Button variant="default" size="sm" onClick={download} leftIcon={<IconDownload size={15} aria-hidden />}>
          Download
        </Button>
      </div>
    </div>
  );
}

/** The authenticator secret as a QR code, with the key for typing in by hand. */
export function AuthenticatorQr({ qr, secret }: { qr: string; secret: string }) {
  return (
    <div className={styles.qrRow}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.qr} src={qr} alt="QR code for your authenticator app" width={168} height={168} />
      <div className={styles.keyBlock}>
        Can&apos;t scan it? Add the account by hand with this key:
        <div className={styles.key}>
          <code>{secret}</code>
          <CopyButton value={secret.replace(/\s/g, '')}>
            {({ copied, copy }) => (
              <Button variant="subtle" size="xs" px={6} onClick={copy} aria-label={copied ? 'Key copied' : 'Copy key'}>
                {copied ? <IconCheck size={15} aria-hidden /> : <IconCopy size={15} aria-hidden />}
              </Button>
            )}
          </CopyButton>
        </div>
      </div>
    </div>
  );
}

/** Keeps only what a code can contain: digits for the app, letters and a dash for backup codes. */
export function cleanCode(value: string, backup: boolean) {
  return backup ? value.replace(/[^A-Za-z0-9-]/g, '').slice(0, 11) : value.replace(/\D/g, '').slice(0, 6);
}
