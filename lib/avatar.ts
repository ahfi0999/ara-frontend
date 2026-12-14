/**
 * Accounts carried over from the old sign-in provider (Auth0) kept its generated
 * picture: a coloured circle with the user's initials (cdn.auth0.com/avatars,
 * directly or as the Gravatar fallback). Treat that as "no picture" so the app
 * shows its own navy initials instead. Real uploaded photos are returned unchanged.
 */
const GENERATED_AVATAR = /cdn\.auth0\.com(\/|%2F)avatars/i;

export function profilePicture(url?: string | null): string | null {
  if (!url || GENERATED_AVATAR.test(url)) return null;
  return url;
}
