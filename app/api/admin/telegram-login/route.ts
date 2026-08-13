import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { adminCookieOptions, createAdminSessionToken } from '@/src/lib/adminAuth';
import { ADMIN_COOKIE_NAME } from '@/src/lib/adminAuth';

const allowedTabs = new Set(['orders', 'products', 'promocodes']);

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.WEBAPP_URL || 'https://flower-shop-bloom-miniapp.vercel.app';
}

function loginSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET || process.env.ADMIN_PASSWORD || 'bloom-admin-login-secret';
}

function expectedSignature(tab: string, exp: string) {
  const adminChatId = String(process.env.ADMIN_CHAT_ID || '');
  return crypto.createHmac('sha256', loginSecret()).update(`${tab}.${exp}.${adminChatId}`).digest('base64url');
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const baseUrl = appUrl();
  const tab = url.searchParams.get('tab') || 'orders';
  const exp = url.searchParams.get('exp') || '';
  const sig = url.searchParams.get('sig') || '';
  const expMs = Number(exp);

  if (!allowedTabs.has(tab) || !Number.isFinite(expMs) || expMs < Date.now() || !sig) {
    return NextResponse.redirect(new URL('/admin/login', baseUrl));
  }

  if (!safeEqual(sig, expectedSignature(tab, exp))) {
    return NextResponse.redirect(new URL('/admin/login', baseUrl));
  }

  const response = NextResponse.redirect(new URL(`/admin/dashboard?tab=${tab}`, baseUrl));
  response.cookies.set(ADMIN_COOKIE_NAME, createAdminSessionToken(), adminCookieOptions());
  return response;
}
