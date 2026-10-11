import { z } from 'zod';
import { accountSchema } from '../schemas/account';

const accounts = [
  {
    name: 'Fiona Solutions',
    supportEmail: 'support@fionasolutions.com',
    maxPasswordResetLinksADay: 3,
    contactPage: 'https://fionasolutions.com',
    connectLoginPage: 'https://connect.fionasolutions.com/auth/auth0',
    logo: '/brand-logo.svg',
    logoDimensions: {
      width: 190,
      height: 32,
    },
    landingPageImage: '/brand-logo-on-dark.svg',
  },
  {
    name: 'Fiona Solutions',
    supportEmail: 'hello@fionasolutions.com',
    maxPasswordResetLinksADay: 3,
    contactPage: 'https://fionasolutions.com',
    connectLoginPage: 'https://connect.fionasolutions.com/auth/auth0',
    logo: '/brand-logo.svg',
    logoDimensions: {
      width: 190,
      height: 32,
    },
    landingPageImage: '/brand-logo-on-dark.svg',
  },
];

const accountId = z.coerce.number().parse(process.env.NEXT_PUBLIC_ACCOUNT || 0);
const account = accountSchema.parse(accounts[accountId] || accounts[0]);

export default account;
