export const PORTAL_ADMIN_EMAIL = 'bicarakapital2026@gmail.com';

export function isPortalAdminEmail(email: string | null | undefined): boolean {
  return (email || '').trim().toLowerCase() === PORTAL_ADMIN_EMAIL;
}
