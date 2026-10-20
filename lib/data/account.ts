import { z } from 'zod';
import { accountSchema } from '../schemas/account';

export const brandLogoAlt = 'ARA Solutions';

const accounts = [
  {
    name: 'Fiona Solutions',
    supportEmail: 'support@fionasolutions.com',
    maxPasswordResetLinksADay: 3,
    contactPage: 'https://fionasolutions.com',
    connectLoginPage: 'https://connect.fionasolutions.com/auth/auth0',
    logo: '/ara-logo-transparent.png',
    logoDimensions: {
      width: 120,
      height: 60,
    },
    landingPageImage: '/ara-logo-transparent.png',
  },
  {
    name: 'Fiona Solutions',
    supportEmail: 'hello@fionasolutions.com',
    maxPasswordResetLinksADay: 3,
    contactPage: 'https://fionasolutions.com',
    connectLoginPage: 'https://connect.fionasolutions.com/auth/auth0',
    logo: '/ara-logo-transparent.png',
    logoDimensions: {
      width: 120,
      height: 60,
    },
    landingPageImage: '/ara-logo-transparent.png',
  },
];

const accountId = z.coerce.number().parse(process.env.NEXT_PUBLIC_ACCOUNT || 0);
const account = accountSchema.parse(accounts[accountId] || accounts[0]);

export default account;
