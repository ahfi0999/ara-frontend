import { cleanup, render, screen } from '@testing-library/react';
import Logo from './Logo';
import account from '../lib/data/account';

afterEach(cleanup);

test.each([false, true])('uses the supplied ARA logo on dark=%s surfaces', (onDark) => {
  render(<Logo width={176} height={88} onDark={onDark} />);
  const logo = screen.getByRole('img', { name: 'ARA Solutions' });
  expect(logo.getAttribute('src')).toContain(encodeURIComponent('/ara-logo-transparent.png'));
  expect(logo).toHaveAttribute('width', '176');
  expect(logo).toHaveAttribute('height', '88');
  expect(logo).toHaveStyle({ objectFit: 'contain' });
  expect(logo).toHaveStyle({ filter: 'none' });
  expect(screen.getByRole('link', { name: 'ARA Solutions home' })).toHaveStyle({
    backgroundColor: 'transparent',
    boxShadow: 'none',
  });
  expect(screen.getByRole('link', { name: 'ARA Solutions home' })).toHaveAttribute(
    'href',
    '/dashboard'
  );
});

test('fits the collapsed rail without clipping a full-width image', () => {
  render(<Logo width={48} height={48} onDark />);
  const logo = screen.getByRole('img', { name: 'ARA Solutions' });
  expect(logo).toHaveAttribute('width', '48');
  expect(logo).toHaveStyle({ width: '48px', height: '48px', objectFit: 'contain' });
});

test('fits the existing 70px header and keeps the login logo on the public route', () => {
  expect(account.logo).toBe('/ara-logo-transparent.png');
  expect(account.logoDimensions).toEqual({ width: 120, height: 60 });
  render(<Logo href="/" />);
  expect(screen.getByRole('img', { name: 'ARA Solutions' })).toHaveAttribute('height', '60');
  expect(screen.getByRole('link', { name: 'ARA Solutions home' })).toHaveAttribute('href', '/');
});
