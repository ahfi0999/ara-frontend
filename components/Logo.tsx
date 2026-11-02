import { UnstyledButton } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import account, { brandLogoAlt } from '../lib/data/account';

type LogoProps = {
  width?: number;
  height?: number;
  onDark?: boolean;
  href?: string;
};

function Logo(props: LogoProps) {
  const width = props.width || account.logoDimensions.width;
  const height = props.height || account.logoDimensions.height;
  return (
    <UnstyledButton
      component={Link}
      href={props.href || '/dashboard'}
      aria-label={`${brandLogoAlt} home`}
      sx={{
        display: 'inline-flex',
        maxWidth: '100%',
        borderRadius: 8,
        overflow: 'hidden',
        backgroundColor: 'transparent',
        boxShadow: 'none',
        '&:focus-visible': {
          outline: `3px solid ${props.onDark ? '#b0bfff' : 'var(--ui-focus)'}`,
          outlineOffset: 3,
        },
      }}
    >
      <Image
        height={height}
        width={width}
        src={account.logo}
        alt={brandLogoAlt}
        sizes={`${width}px`}
        priority
        style={{
          width,
          height,
          maxWidth: '100%',
          objectFit: 'contain',
          display: 'block',
          filter: 'none',
        }}
      />
    </UnstyledButton>
  );
}

export default Logo;
