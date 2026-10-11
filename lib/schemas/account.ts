import { z } from 'zod';

export const accountSchema = z.object({
  name: z.string().nonempty(),
  supportEmail: z.string().email(),
  maxPasswordResetLinksADay: z.number().min(1).max(100),
  logo: z.string().nonempty(),
  contactPage: z.string().url(),
  connectLoginPage: z.string().url().optional(),
  logoDimensions: z.object({
    width: z.number().min(1),
    height: z.number().min(1),
  }),
  /**
   * Either an absolute URL or a root-relative path served from `public/`.
   *
   * This is rendered as a CSS `url(...)` background in the public layout, which
   * resolves a local path perfectly well. Requiring a fully qualified URL, as
   * this previously did, meant that pointing the brand at an asset in `public/`
   * threw a ZodError at import time and took down every page that touches the
   * account config. The old default was a Vercel Blob URL left over from before
   * the move to S3 - an external host this project no longer uses.
   */
  landingPageImage: z
    .string()
    .nonempty()
    .refine((value) => value.startsWith('/') || /^https?:\/\//.test(value), {
      message: 'Must be an absolute http(s) URL or a root-relative path such as /img/hero.png',
    })
    .default('/img/hero-illustration.png'),
});
