import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/src/lib/adminAuth';

export function getAdminSessionFromCookieHeader(cookieHeader: string | null) {
  const cookie = cookieHeader || '';
  return cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE_NAME}=`))
    ?.split('=')[1];
}

export function isAdminRequest(request: Request) {
  return verifyAdminSessionToken(getAdminSessionFromCookieHeader(request.headers.get('cookie')));
}
