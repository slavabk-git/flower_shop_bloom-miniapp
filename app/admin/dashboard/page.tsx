import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/src/lib/adminAuth';
import { getAdminOrders } from '@/src/lib/adminOrders';
import { getAdminProducts, getAdminPromocodes } from '@/src/lib/adminCatalog';
import { AdminDashboard } from './AdminDashboard';

export const dynamic = 'force-dynamic';

type AdminTab = 'orders' | 'products' | 'promocodes';

type AdminDashboardPageProps = {
  searchParams?: Promise<{ tab?: string }>;
};

function resolveTab(value?: string): AdminTab {
  return value === 'products' || value === 'promocodes' ? value : 'orders';
}

export default async function AdminDashboardPage({ searchParams }: AdminDashboardPageProps) {
  const params = await searchParams;
  const initialTab = resolveTab(params?.tab);
  const cookieStore = await cookies();
  if (!verifyAdminSessionToken(cookieStore.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect(`/admin/login?tab=${initialTab}`);
  }

  try {
    const [orders, products, promocodes] = await Promise.all([
      getAdminOrders(),
      getAdminProducts(),
      getAdminPromocodes()
    ]);
    return <AdminDashboard initialOrders={orders} initialProducts={products} initialPromocodes={promocodes} initialTab={initialTab} />;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось загрузить CRM';
    return <AdminDashboard initialOrders={[]} initialProducts={[]} initialPromocodes={[]} initialTab={initialTab} loadError={message} />;
  }
}
