import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/src/lib/adminAuth';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';

type AdminLoginPageProps = {
  searchParams?: Promise<{ tab?: string }>;
};

function dashboardPath(tab?: string) {
  return ['orders', 'products', 'promocodes'].includes(String(tab))
    ? `/admin/dashboard?tab=${tab}`
    : '/admin/dashboard';
}

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const params = await searchParams;
  const nextPath = dashboardPath(params?.tab);
  const cookieStore = await cookies();
  if (verifyAdminSessionToken(cookieStore.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect(nextPath);
  }

  return (
    <main className="admin-shell login-shell">
      <LoginForm nextPath={nextPath} />
    </main>
  );
}
