'use client';

import { useMemo, useState } from 'react';
import { ORDER_STATUSES, type OrderStatus } from '@/src/lib/orderStatus';
import type { AdminOrder } from '@/src/lib/adminOrders';
import type { AdminProduct, AdminPromocode } from '@/src/lib/adminCatalog';
import { formatMoney } from '@/src/lib/orders';
import type { ProductCategory } from '@/src/types/shop';

type AdminTab = 'orders' | 'products' | 'promocodes';

type AdminDashboardProps = {
  initialOrders: AdminOrder[];
  initialProducts: AdminProduct[];
  initialPromocodes: AdminPromocode[];
  loadError?: string;
  initialTab?: AdminTab;
};

const statusClass: Record<OrderStatus, string> = {
  new: 'tone-blue',
  accepted: 'tone-violet',
  assembling: 'tone-amber',
  courier: 'tone-brown',
  delivered: 'tone-green',
  cancelled: 'tone-muted'
};

const categoryLabels: Record<ProductCategory, string> = {
  signature: 'Авторские',
  seasonal: 'Сезонные',
  roses: 'Розы',
  gifts: 'Подарки'
};

const emptyProduct: AdminProduct = {
  id: '',
  name: '',
  category: 'signature',
  price: 0,
  description: '',
  image: '',
  badge: '',
  active: true,
  popular: false,
  sortOrder: 100
};

const emptyPromocode: AdminPromocode = {
  id: 0,
  code: '',
  discountPercent: 10,
  active: true
};

function formatDate(value: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value));
}

function formatDateTime(value: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));
}

function statusLabel(status: OrderStatus) {
  return ORDER_STATUSES.find((item) => item.value === status)?.label || status;
}

function normalizeProduct(product: AdminProduct): AdminProduct {
  return {
    ...product,
    badge: product.badge || '',
    price: Number(product.price || 0),
    sortOrder: Number(product.sortOrder || 100),
    active: product.active !== false,
    popular: Boolean(product.popular)
  };
}

export function AdminDashboard({ initialOrders, initialProducts, initialPromocodes, loadError, initialTab = 'orders' }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [orders, setOrders] = useState(initialOrders);
  const [products, setProducts] = useState(initialProducts.map(normalizeProduct));
  const [promocodes, setPromocodes] = useState(initialPromocodes);
  const [selectedId, setSelectedId] = useState(initialOrders[0]?.id || 0);
  const [productDraft, setProductDraft] = useState<AdminProduct | null>(products[0] || null);
  const [promocodeDraft, setPromocodeDraft] = useState<AdminPromocode | null>(promocodes[0] || null);
  const [savingId, setSavingId] = useState<number | string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState(loadError || '');
  const [notice, setNotice] = useState('');

  const selectedOrder = orders.find((order) => order.id === selectedId) || orders[0] || null;

  const stats = useMemo(() => {
    const activeOrders = orders.filter((order) => order.status !== 'cancelled');
    return {
      total: orders.length,
      newOrders: orders.filter((order) => order.status === 'new').length,
      inWork: orders.filter((order) => ['accepted', 'assembling', 'courier'].includes(order.status)).length,
      revenue: activeOrders.reduce((sum, order) => sum + order.totalAmount, 0)
    };
  }, [orders]);

  async function changeStatus(orderId: number, status: OrderStatus) {
    setSavingId(orderId);
    setError('');
    setNotice('');
    const response = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.order) {
      setError(data?.error || 'Не удалось обновить статус');
      setSavingId(null);
      return;
    }

    setOrders((current) => current.map((order) => order.id === orderId ? data.order : order));
    setSavingId(null);
  }

  async function uploadProductImage(file?: File) {
    if (!file || !productDraft) return;
    setUploadingImage(true);
    setError('');
    setNotice('');

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/admin/upload', {
      method: 'POST',
      body: formData
    });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.url) {
      setError(data?.error || 'Не удалось загрузить фото');
      setUploadingImage(false);
      return;
    }

    setProductDraft((draft) => draft ? { ...draft, image: data.url } : draft);
    setNotice('Фото загружено. Нажмите «Сохранить букет», чтобы применить его на витрине.');
    setUploadingImage(false);
  }

  async function saveProduct() {
    if (!productDraft) return;
    setSavingId(productDraft.id || 'new-product');
    setError('');
    setNotice('');

    const isNew = !productDraft.id;
    const response = await fetch(isNew ? '/api/admin/products' : `/api/admin/products/${encodeURIComponent(productDraft.id)}`, {
      method: isNew ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productDraft)
    });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.product) {
      setError(data?.error || 'Не удалось сохранить букет');
      setSavingId(null);
      return;
    }

    const saved = normalizeProduct(data.product);
    setProducts((current) => {
      const exists = current.some((product) => product.id === saved.id);
      return exists
        ? current.map((product) => product.id === saved.id ? saved : product)
        : [...current, saved].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    });
    setProductDraft(saved);
    setNotice('Букет сохранен. Витрина обновится при следующем открытии каталога.');
    setSavingId(null);
  }

  async function savePromocode() {
    if (!promocodeDraft) return;
    setSavingId(promocodeDraft.id || 'new-promocode');
    setError('');
    setNotice('');

    const isNew = !promocodeDraft.id;
    const response = await fetch(isNew ? '/api/admin/promocodes' : `/api/admin/promocodes/${promocodeDraft.id}`, {
      method: isNew ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(promocodeDraft)
    });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.promocode) {
      setError(data?.error || 'Не удалось сохранить промокод');
      setSavingId(null);
      return;
    }

    const saved = data.promocode as AdminPromocode;
    setPromocodes((current) => {
      const exists = current.some((promo) => promo.id === saved.id);
      return exists
        ? current.map((promo) => promo.id === saved.id ? saved : promo)
        : [...current, saved].sort((a, b) => Number(b.active) - Number(a.active) || a.code.localeCompare(b.code));
    });
    setPromocodeDraft(saved);
    setNotice('Промокод сохранен.');
    setSavingId(null);
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.href = '/admin/login';
  }

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <span>Bloom CRM</span>
          <h1>{tab === 'orders' ? 'Панель заказов' : tab === 'products' ? 'Букеты' : 'Промокоды'}</h1>
        </div>
        <button className="admin-ghost" type="button" onClick={logout}>Выйти</button>
      </header>

      <section className="admin-tabs" aria-label="Разделы CRM">
        <button className={tab === 'orders' ? 'active' : ''} type="button" onClick={() => setTab('orders')}>Заказы</button>
        <button className={tab === 'products' ? 'active' : ''} type="button" onClick={() => setTab('products')}>Букеты</button>
        <button className={tab === 'promocodes' ? 'active' : ''} type="button" onClick={() => setTab('promocodes')}>Промокоды</button>
      </section>

      <section className="admin-stats">
        <article><span>Всего заказов</span><strong>{stats.total}</strong></article>
        <article><span>Букеты</span><strong>{products.length}</strong></article>
        <article><span>Активные</span><strong>{products.filter((product) => product.active).length}</strong></article>
        <article><span>Промокоды</span><strong>{promocodes.filter((promo) => promo.active).length}</strong></article>
      </section>

      {error && <p className="admin-error wide-error">{error}</p>}
      {notice && <p className="admin-notice wide-error">{notice}</p>}

      {tab === 'orders' && (
        <section className="admin-grid">
          <div className="orders-panel">
            <div className="panel-heading">
              <h2>Заказы</h2>
              <span>{orders.length} записей</span>
            </div>
            {orders.length === 0 ? (
              <div className="admin-empty">Пока нет заказов.</div>
            ) : (
              <div className="orders-table">
                <div className="orders-row head">
                  <span>№</span><span>Клиент</span><span>Дата</span><span>Статус</span><span>Сумма</span>
                </div>
                {orders.map((order) => (
                  <button
                    className={selectedOrder?.id === order.id ? 'orders-row selected' : 'orders-row'}
                    type="button"
                    key={order.id}
                    data-order-row
                    onClick={() => setSelectedId(order.id)}
                  >
                    <span>#{order.id}</span>
                    <span>{order.customerName}<small>{order.phone}</small></span>
                    <span>{formatDateTime(order.createdAt)}</span>
                    <span className={`status-pill ${statusClass[order.status]}`}>{statusLabel(order.status)}</span>
                    <span>{formatMoney(order.totalAmount)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <aside className="order-details">
            {selectedOrder ? (
              <>
                <div className="panel-heading">
                  <h2>Заказ #{selectedOrder.id}</h2>
                  <span>{formatDateTime(selectedOrder.createdAt)}</span>
                </div>
                <label className="status-select">
                  <span>Статус</span>
                  <select
                    value={selectedOrder.status}
                    onChange={(event) => changeStatus(selectedOrder.id, event.target.value as OrderStatus)}
                    disabled={savingId === selectedOrder.id}
                  >
                    {ORDER_STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>{status.label}</option>
                    ))}
                  </select>
                </label>
                <div className="details-list">
                  <p><span>Клиент</span><strong>{selectedOrder.customerName}</strong></p>
                  <p><span>Телефон</span><strong>{selectedOrder.phone}</strong></p>
                  <p><span>Адрес</span><strong>{selectedOrder.deliveryAddress}</strong></p>
                  <p><span>Доставка</span><strong>{formatDate(selectedOrder.deliveryDate)} · {selectedOrder.deliveryWindow}</strong></p>
                </div>
                <div className="items-list">
                  <h3>Состав заказа</h3>
                  {selectedOrder.items.map((item) => (
                    <p key={`${item.id}-${item.name}`}>
                      <span>{item.name} × {item.quantity}</span>
                      <strong>{formatMoney(item.price * item.quantity)}</strong>
                    </p>
                  ))}
                </div>
                {selectedOrder.discountAmount > 0 && (
                  <div className="discount-summary">
                    <p><span>До скидки</span><strong>{formatMoney(selectedOrder.subtotalAmount || selectedOrder.totalAmount + selectedOrder.discountAmount)}</strong></p>
                    <p><span>Промокод {selectedOrder.promoCode}</span><strong>-{formatMoney(selectedOrder.discountAmount)}</strong></p>
                  </div>
                )}
                <div className="details-total">
                  <span>Итого</span>
                  <strong>{formatMoney(selectedOrder.totalAmount)}</strong>
                </div>
              </>
            ) : (
              <div className="admin-empty">Выберите заказ.</div>
            )}
          </aside>
        </section>
      )}

      {tab === 'products' && (
        <section className="admin-grid catalog-admin-grid">
          <div className="orders-panel">
            <div className="panel-heading">
              <h2>Букеты</h2>
              <button className="admin-primary compact" type="button" onClick={() => setProductDraft({ ...emptyProduct })}>Добавить букет</button>
            </div>
            <div className="admin-cards-list">
              {products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  className={productDraft?.id === product.id ? 'admin-product-row selected' : 'admin-product-row'}
                  onClick={() => setProductDraft(normalizeProduct(product))}
                >
                  <img src={product.image} alt={product.name} />
                  <span>
                    <strong>{product.name}</strong>
                    <small>{categoryLabels[product.category]} · {formatMoney(product.price)}</small>
                  </span>
                  <em>{product.active ? 'Активен' : 'Скрыт'}</em>
                </button>
              ))}
            </div>
          </div>

          <aside className="order-details editor-panel">
            {productDraft ? (
              <>
                <div className="panel-heading">
                  <h2>{productDraft.id ? 'Редактирование' : 'Новый букет'}</h2>
                  {productDraft.id && <span>{productDraft.id}</span>}
                </div>
                <div className="admin-form-grid">
                  <label className="wide"><span>Название</span><input value={productDraft.name} onChange={(event) => setProductDraft({ ...productDraft, name: event.target.value })} /></label>
                  <label><span>Категория</span><select value={productDraft.category} onChange={(event) => setProductDraft({ ...productDraft, category: event.target.value as ProductCategory })}>{Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  <label><span>Цена</span><input type="number" min="1" value={productDraft.price || ''} onChange={(event) => setProductDraft({ ...productDraft, price: Number(event.target.value) })} /></label>
                  <label className="wide"><span>Описание</span><textarea value={productDraft.description} onChange={(event) => setProductDraft({ ...productDraft, description: event.target.value })} /></label>
                  <label className="wide"><span>Фото URL</span><input value={productDraft.image} onChange={(event) => setProductDraft({ ...productDraft, image: event.target.value })} /></label>
                  <div className="admin-upload-box wide">
                    <div>
                      <strong>Загрузить фото</strong>
                      <span>JPG, PNG или WebP до 6 МБ. После загрузки сохраните букет.</span>
                    </div>
                    <label className={uploadingImage ? 'admin-upload-button disabled' : 'admin-upload-button'}>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingImage}
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          void uploadProductImage(file);
                          event.currentTarget.value = '';
                        }}
                      />
                      {uploadingImage ? 'Загрузка...' : 'Выбрать фото'}
                    </label>
                  </div>
                  <label><span>Бейдж</span><input value={productDraft.badge || ''} onChange={(event) => setProductDraft({ ...productDraft, badge: event.target.value })} placeholder="хит, подарок" /></label>
                  <label><span>Порядок</span><input type="number" value={productDraft.sortOrder || 100} onChange={(event) => setProductDraft({ ...productDraft, sortOrder: Number(event.target.value) })} /><small className="field-hint">Меньше число - выше в каталоге</small></label>
                  <label className="switch-row"><input type="checkbox" checked={productDraft.active} onChange={(event) => setProductDraft({ ...productDraft, active: event.target.checked })} /><span>Активен на витрине</span></label>
                  <label className="switch-row"><input type="checkbox" checked={productDraft.popular} onChange={(event) => setProductDraft({ ...productDraft, popular: event.target.checked })} /><span>Популярный</span></label>
                </div>
                {productDraft.image && <img className="admin-preview-image" src={productDraft.image} alt="Превью букета" />}
                <button className="admin-primary full" type="button" onClick={saveProduct} disabled={savingId === (productDraft.id || 'new-product')}>Сохранить букет</button>
              </>
            ) : (
              <div className="admin-empty">Выберите букет.</div>
            )}
          </aside>
        </section>
      )}

      {tab === 'promocodes' && (
        <section className="admin-grid catalog-admin-grid">
          <div className="orders-panel">
            <div className="panel-heading">
              <h2>Промокоды</h2>
              <button className="admin-primary compact" type="button" onClick={() => setPromocodeDraft({ ...emptyPromocode })}>Добавить промокод</button>
            </div>
            <div className="promocode-list">
              {promocodes.map((promo) => (
                <button
                  key={promo.id}
                  type="button"
                  className={promocodeDraft?.id === promo.id ? 'promocode-row selected' : 'promocode-row'}
                  onClick={() => setPromocodeDraft(promo)}
                >
                  <strong>{promo.code}</strong>
                  <span>{promo.discountPercent}%</span>
                  <em>{promo.active ? 'Включен' : 'Выключен'}</em>
                </button>
              ))}
            </div>
          </div>

          <aside className="order-details editor-panel">
            {promocodeDraft ? (
              <>
                <div className="panel-heading">
                  <h2>{promocodeDraft.id ? 'Редактирование' : 'Новый промокод'}</h2>
                </div>
                <div className="admin-form-grid">
                  <label><span>Код</span><input value={promocodeDraft.code} onChange={(event) => setPromocodeDraft({ ...promocodeDraft, code: event.target.value.toUpperCase() })} placeholder="BLOOM10" /></label>
                  <label><span>Скидка, %</span><input type="number" min="1" max="90" value={promocodeDraft.discountPercent || ''} onChange={(event) => setPromocodeDraft({ ...promocodeDraft, discountPercent: Number(event.target.value) })} /></label>
                  <label className="switch-row wide"><input type="checkbox" checked={promocodeDraft.active} onChange={(event) => setPromocodeDraft({ ...promocodeDraft, active: event.target.checked })} /><span>Промокод включен</span></label>
                </div>
                <button className="admin-primary full" type="button" onClick={savePromocode} disabled={savingId === (promocodeDraft.id || 'new-promocode')}>Сохранить промокод</button>
              </>
            ) : (
              <div className="admin-empty">Выберите промокод.</div>
            )}
          </aside>
        </section>
      )}
    </main>
  );
}
