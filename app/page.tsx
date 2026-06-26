'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { products as fallbackProducts } from '@/src/data/products';
import { getTelegramWebApp } from '@/src/lib/telegram';
import { formatMoney } from '@/src/lib/orders';
import type { CartItem, CheckoutForm, Product, ProductCategory } from '@/src/types/shop';

type View = 'home' | 'catalog' | 'product' | 'favorites' | 'cart' | 'checkout' | 'success';
type IconName = 'bouquet' | 'flower' | 'truck' | 'percent' | 'home' | 'heart' | 'cart' | 'user' | 'close' | 'chevron' | 'menu';

type AppliedPromo = {
  code: string;
  discountPercent: number;
};

const categoryLabels: Record<ProductCategory | 'all', string> = {
  all: 'Все',
  signature: 'Авторские',
  seasonal: 'Сезонные',
  roses: 'Розы',
  gifts: 'Подарки'
};

const deliveryWindows = ['10:00-13:00', '13:00-16:00', '16:00-19:00', '19:00-22:00'];

const initialForm: CheckoutForm = {
  name: '',
  phone: '',
  address: '',
  deliveryDate: '',
  deliveryWindow: deliveryWindows[1]
};

export default function BloomMiniApp() {
  const [view, setView] = useState<View>('home');
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [form, setForm] = useState<CheckoutForm>(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<{ id: string; message: string } | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(fallbackProducts.filter((product) => product.active !== false));
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [promoMessage, setPromoMessage] = useState('');
  const [isPromoChecking, setIsPromoChecking] = useState(false);

  useEffect(() => {
    const tg = getTelegramWebApp();
    tg?.ready();
    tg?.expand();

    fetch('/api/products')
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (Array.isArray(data?.products) && data.products.length) setCatalogProducts(data.products);
      })
      .catch(() => undefined);

    const storedFavorites = window.localStorage.getItem('bloom:favorites');
    if (storedFavorites) {
      try {
        const parsed = JSON.parse(storedFavorites);
        if (Array.isArray(parsed)) setFavorites(parsed.filter((item) => typeof item === 'string'));
      } catch {
        window.localStorage.removeItem('bloom:favorites');
      }
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem('bloom:favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    if (cart.length === 0) {
      setAppliedPromo(null);
      setPromoMessage('');
      setPromoInput('');
    }
  }, [cart.length]);

  const filteredProducts = useMemo(() => {
    if (category === 'all') return catalogProducts;
    return catalogProducts.filter((product) => product.category === category);
  }, [catalogProducts, category]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(
    () => appliedPromo ? Math.round(subtotal * appliedPromo.discountPercent / 100) : 0,
    [appliedPromo, subtotal]
  );

  const total = Math.max(0, subtotal - discountAmount);

  const totalQuantity = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const favoriteProducts = useMemo(
    () => catalogProducts.filter((product) => favorites.includes(product.id)),
    [catalogProducts, favorites]
  );

  const popularProducts = useMemo(() => {
    const marked = catalogProducts.filter((product) => product.popular);
    return (marked.length ? marked : catalogProducts).slice(0, 3);
  }, [catalogProducts]);

  function navigate(nextView: View) {
    setView(nextView);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeApp() {
    const tg = getTelegramWebApp();
    if (tg?.close) {
      tg.close();
      return;
    }
    tg?.showPopup?.({
      title: 'Bloom',
      message: 'В Telegram эта кнопка закрывает мини-приложение.',
      buttons: [{ type: 'ok' }]
    });
  }

  function collapseToHome() {
    if (view === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setMenuOpen(false);
      return;
    }
    navigate('home');
  }

  function toggleFavorite(product: Product) {
    setFavorites((current) => {
      const exists = current.includes(product.id);
      getTelegramWebApp()?.HapticFeedback?.impactOccurred?.(exists ? 'light' : 'medium');
      return exists ? current.filter((id) => id !== product.id) : [...current, product.id];
    });
  }

  function openCatalog(nextCategory: ProductCategory | 'all' = 'all') {
    setCategory(nextCategory);
    navigate('catalog');
  }

  function openProduct(product: Product) {
    setSelectedProduct(product);
    navigate('product');
  }

  function addToCart(product: Product) {
    setCart((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...current, { product, quantity: 1 }];
    });
    getTelegramWebApp()?.HapticFeedback?.impactOccurred?.('light');
  }

  function updateQuantity(productId: string, delta: number) {
    setCart((current) =>
      current
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  async function applyPromocode() {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoMessage('Введите промокод');
      return;
    }
    if (subtotal <= 0 || isPromoChecking) return;

    setIsPromoChecking(true);
    setPromoMessage('');
    try {
      const response = await fetch('/api/promocodes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.code) throw new Error(data?.error || 'Промокод не применен');
      setAppliedPromo({ code: data.code, discountPercent: Number(data.discountPercent || 0) });
      setPromoInput(data.code);
      setPromoMessage(`Промокод применен: скидка ${data.discountPercent}%`);
      getTelegramWebApp()?.HapticFeedback?.notificationOccurred?.('success');
    } catch (error) {
      setAppliedPromo(null);
      const message = error instanceof Error ? error.message : 'Промокод не применен';
      setPromoMessage(message);
      getTelegramWebApp()?.HapticFeedback?.notificationOccurred?.('error');
    } finally {
      setIsPromoChecking(false);
    }
  }

  function removePromocode() {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoMessage('');
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart.length || isSubmitting) return;
    setIsSubmitting(true);

    const tg = getTelegramWebApp();
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          items: cart,
          subtotal,
          discountAmount,
          promoCode: appliedPromo?.code || null,
          promoDiscountPercent: appliedPromo?.discountPercent || null,
          total,
          telegramUserId: tg?.initDataUnsafe?.user?.id ? String(tg.initDataUnsafe.user.id) : null
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Не удалось оформить заказ');
      setOrderResult({ id: String(data.orderId), message: data.message || 'Заказ принят' });
      setCart([]);
      setForm(initialForm);
      removePromocode();
      tg?.HapticFeedback?.notificationOccurred?.('success');
      tg?.showPopup?.({
        title: 'Заказ оформлен',
        message: `Bloom получил заказ #${data.orderId}. Администратор свяжется для подтверждения.`,
        buttons: [{ type: 'ok' }]
      });
      navigate('success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Ошибка оформления';
      tg?.HapticFeedback?.notificationOccurred?.('error');
      setOrderResult({ id: '', message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="telegram-topbar">
        <button className="icon-button" type="button" aria-label="Закрыть" onClick={closeApp}><Icon name="close" /></button>
        <button className="telegram-title" type="button" onClick={() => navigate('home')}>
          <strong>Bloom</strong>
          <span>бот</span>
        </button>
        <div className="header-actions">
          <button className="icon-button" type="button" aria-label="На главную" onClick={collapseToHome}><Icon name="chevron" /></button>
          <button className="icon-button" type="button" aria-label="Меню" onClick={() => setMenuOpen((open) => !open)}><Icon name="menu" /></button>
        </div>
        {menuOpen && (
          <div className="topbar-menu">
            <button type="button" onClick={() => openCatalog('all')}>Каталог</button>
            <button type="button" onClick={() => navigate('favorites')}>Избранное</button>
            <button type="button" onClick={() => navigate('cart')}>Корзина</button>
            <button type="button" onClick={() => navigate('checkout')}>Доставка</button>
          </div>
        )}
      </header>

      {view === 'home' && (
        <section className="home-screen">
          <section className="hero-banner">
            <div className="hero-copy">
              <h1>Bloom</h1>
              <p>Свежие цветы<br />с любовью</p>
            </div>
          </section>

          <nav className="menu-grid" aria-label="Разделы Bloom">
            <MenuTile icon="bouquet" label="Каталог" onClick={() => openCatalog('all')} />
            <MenuTile icon="flower" label="Собрать букет" onClick={() => openCatalog('signature')} />
            <MenuTile icon="truck" label="Доставка" onClick={() => navigate('checkout')} />
            <MenuTile icon="percent" label="Акции" onClick={() => openCatalog('seasonal')} />
          </nav>

          <SectionTitle title="Популярные букеты" action="Смотреть все" onAction={() => openCatalog('all')} />
          <div className="popular-grid">
            {popularProducts.map((product) => (
              <PopularCard key={product.id} product={product} onOpen={openProduct} />
            ))}
          </div>

          <button className="promo-banner" type="button" onClick={() => openCatalog('seasonal')}>
            <span>Скидка 10%</span>
            <strong>на первый заказ</strong>
            <em>по промокоду</em>
            <b>BLOOM10</b>
          </button>

          {catalogProducts[0] && (
            <section className="orders-preview">
              <h2>Мои заказы</h2>
              <article className="order-card">
                <img src={catalogProducts[0].image} alt={catalogProducts[0].name} />
                <div>
                  <h3>Заказ №1258</h3>
                  <p>Букет «{catalogProducts[0].name}»</p>
                  <span>Доставка сегодня в 14:00</span>
                </div>
                <strong>{formatMoney(catalogProducts[0].price)}</strong>
              </article>
            </section>
          )}
        </section>
      )}

      {view === 'catalog' && (
        <section className="screen-block with-bottom-nav">
          <SectionTitle title="Каталог" action={`${filteredProducts.length} букетов`} />
          <div className="category-tabs">
            {(Object.keys(categoryLabels) as Array<ProductCategory | 'all'>).map((key) => (
              <button
                key={key}
                type="button"
                className={category === key ? 'active' : ''}
                onClick={() => setCategory(key)}
              >
                {categoryLabels[key]}
              </button>
            ))}
          </div>
          <div className="catalog-grid">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                favorite={favorites.includes(product.id)}
                onOpen={openProduct}
                onAdd={addToCart}
                onFavorite={toggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {view === 'product' && selectedProduct && (
        <section className="product-view with-bottom-nav">
          <button className="text-button" type="button" onClick={() => navigate('catalog')}>Назад в каталог</button>
          <img className="product-hero" src={selectedProduct.image} alt={selectedProduct.name} />
          <div className="product-panel">
            {selectedProduct.badge && <span className="badge">{selectedProduct.badge}</span>}
            <h2>{selectedProduct.name}</h2>
            <p>{selectedProduct.description}</p>
            <div className="product-detail-actions">
              <button
                className={favorites.includes(selectedProduct.id) ? 'favorite-detail active' : 'favorite-detail'}
                type="button"
                onClick={() => toggleFavorite(selectedProduct)}
              >
                <Icon name="heart" />
                <span>{favorites.includes(selectedProduct.id) ? 'В избранном' : 'В избранное'}</span>
              </button>
            </div>
            <div className="product-footer">
              <strong>{formatMoney(selectedProduct.price)}</strong>
              <button className="primary-button" type="button" onClick={() => addToCart(selectedProduct)}>
                В корзину
              </button>
            </div>
          </div>
        </section>
      )}


      {view === 'favorites' && (
        <section className="screen-block with-bottom-nav">
          <SectionTitle title="Избранное" action={favoriteProducts.length ? `${favoriteProducts.length} букетов` : 'пока пусто'} />
          {favoriteProducts.length === 0 ? (
            <EmptyState title="Избранное пусто" action="Открыть каталог" onAction={() => openCatalog('all')} />
          ) : (
            <div className="catalog-grid">
              {favoriteProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  favorite
                  onOpen={openProduct}
                  onAdd={addToCart}
                  onFavorite={toggleFavorite}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {view === 'cart' && (
        <section className="screen-block with-bottom-nav">
          <SectionTitle title="Корзина" action={cart.length ? `${totalQuantity} шт.` : 'пока пусто'} />
          {cart.length === 0 ? (
            <EmptyState title="Корзина пуста" action="Перейти в каталог" onAction={() => openCatalog('all')} />
          ) : (
            <>
              <div className="cart-list">
                {cart.map((item) => (
                  <article className="cart-item" key={item.product.id}>
                    <img src={item.product.image} alt={item.product.name} />
                    <div>
                      <h3>{item.product.name}</h3>
                      <span>{formatMoney(item.product.price)}</span>
                    </div>
                    <div className="stepper">
                      <button type="button" onClick={() => updateQuantity(item.product.id, -1)}>−</button>
                      <strong>{item.quantity}</strong>
                      <button type="button" onClick={() => updateQuantity(item.product.id, 1)}>+</button>
                    </div>
                  </article>
                ))}
              </div>
              <PromoBox
                promoInput={promoInput}
                appliedPromo={appliedPromo}
                promoMessage={promoMessage}
                isChecking={isPromoChecking}
                onInput={setPromoInput}
                onApply={applyPromocode}
                onRemove={removePromocode}
              />
              <OrderSummary subtotal={subtotal} discountAmount={discountAmount} total={total} onCheckout={() => navigate('checkout')} />
            </>
          )}
        </section>
      )}

      {view === 'checkout' && (
        <section className="screen-block with-bottom-nav">
          <SectionTitle title="Оформление" action="доставка Bloom" />
          {cart.length === 0 ? (
            <EmptyState title="Добавьте букет перед оформлением" action="Открыть каталог" onAction={() => openCatalog('all')} />
          ) : (
            <form className="checkout-form" onSubmit={submitOrder}>
              <label>
                <span>Имя</span>
                <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required placeholder="Как к вам обращаться" />
              </label>
              <label>
                <span>Телефон</span>
                <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required placeholder="+7" inputMode="tel" />
              </label>
              <label className="wide">
                <span>Адрес доставки</span>
                <input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} required placeholder="Улица, дом, квартира" />
              </label>
              <label>
                <span>Дата доставки</span>
                <input type="date" value={form.deliveryDate} onChange={(event) => setForm({ ...form, deliveryDate: event.target.value })} required />
              </label>
              <label>
                <span>Интервал</span>
                <select value={form.deliveryWindow} onChange={(event) => setForm({ ...form, deliveryWindow: event.target.value })}>
                  {deliveryWindows.map((window) => <option key={window}>{window}</option>)}
                </select>
              </label>
              <PromoBox
                promoInput={promoInput}
                appliedPromo={appliedPromo}
                promoMessage={promoMessage}
                isChecking={isPromoChecking}
                onInput={setPromoInput}
                onApply={applyPromocode}
                onRemove={removePromocode}
              />
              <div className="checkout-total">
                <span>Сумма</span>
                <strong>{formatMoney(subtotal)}</strong>
                {discountAmount > 0 && (
                  <>
                    <span>Скидка {appliedPromo?.code}</span>
                    <strong>-{formatMoney(discountAmount)}</strong>
                  </>
                )}
                <span>Итого</span>
                <strong>{formatMoney(total)}</strong>
              </div>
              {orderResult?.message && view === 'checkout' && <p className="form-note">{orderResult.message}</p>}
              <button className="primary-button wide" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Оформляем...' : 'Оформить заказ'}
              </button>
            </form>
          )}
        </section>
      )}

      {view === 'success' && orderResult && (
        <section className="success-screen with-bottom-nav">
          <div className="success-mark">✓</div>
          <h2>Заказ принят</h2>
          <p>Номер заказа #{orderResult.id}. Администратор Bloom получил уведомление в Telegram.</p>
          <button className="primary-button" type="button" onClick={() => openCatalog('all')}>Вернуться в каталог</button>
        </section>
      )}

      <BottomNav view={view} totalQuantity={totalQuantity} totalFavorites={favorites.length} onNavigate={navigate} onCatalog={() => openCatalog('all')} />
    </main>
  );
}

function SectionTitle({ title, action, onAction }: { title: string; action: string; onAction?: () => void }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {onAction ? <button type="button" onClick={onAction}>{action}</button> : <span>{action}</span>}
    </div>
  );
}

function MenuTile({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button className="menu-tile" type="button" onClick={onClick}>
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  );
}

function PopularCard({ product, onOpen }: { product: Product; onOpen: (product: Product) => void }) {
  return (
    <button className="popular-card" type="button" onClick={() => onOpen(product)}>
      <img src={product.image} alt={product.name} />
      <span>{product.name}</span>
      <strong>от {formatMoney(product.price)}</strong>
    </button>
  );
}

function ProductCard({ product, favorite, onOpen, onAdd, onFavorite }: { product: Product; favorite: boolean; onOpen: (product: Product) => void; onAdd: (product: Product) => void; onFavorite: (product: Product) => void }) {
  return (
    <article className="product-card">
      <div className="image-wrap">
        <button type="button" className="image-button" onClick={() => onOpen(product)} aria-label={product.name}>
          <img src={product.image} alt={product.name} />
          {product.badge && <span className="badge">{product.badge}</span>}
        </button>
        <button
          className={favorite ? 'favorite-toggle active' : 'favorite-toggle'}
          type="button"
          aria-label={favorite ? `Убрать ${product.name} из избранного` : `Добавить ${product.name} в избранное`}
          onClick={() => onFavorite(product)}
        >
          <Icon name="heart" />
        </button>
      </div>
      <div className="card-body">
        <button type="button" className="product-name" onClick={() => onOpen(product)}>{product.name}</button>
        <p>{product.description}</p>
        <div>
          <strong>{formatMoney(product.price)}</strong>
          <button type="button" onClick={() => onAdd(product)} aria-label={`Добавить ${product.name}`}>+</button>
        </div>
      </div>
    </article>
  );
}

function PromoBox({ promoInput, appliedPromo, promoMessage, isChecking, onInput, onApply, onRemove }: { promoInput: string; appliedPromo: AppliedPromo | null; promoMessage: string; isChecking: boolean; onInput: (value: string) => void; onApply: () => void; onRemove: () => void }) {
  return (
    <div className="promo-box">
      <label>
        <span>Промокод</span>
        <div className="promo-control">
          <input value={promoInput} onChange={(event) => onInput(event.target.value.toUpperCase())} placeholder="BLOOM10" />
          {appliedPromo ? (
            <button type="button" onClick={onRemove}>Убрать</button>
          ) : (
            <button type="button" onClick={onApply} disabled={isChecking}>{isChecking ? '...' : 'Применить'}</button>
          )}
        </div>
      </label>
      {promoMessage && <p className={appliedPromo ? 'promo-message success' : 'promo-message'}>{promoMessage}</p>}
    </div>
  );
}

function OrderSummary({ subtotal, discountAmount, total, onCheckout }: { subtotal: number; discountAmount: number; total: number; onCheckout: () => void }) {
  return (
    <div className="order-summary">
      <span>Сумма</span>
      <strong>{formatMoney(subtotal)}</strong>
      {discountAmount > 0 && (
        <>
          <span>Скидка</span>
          <strong>-{formatMoney(discountAmount)}</strong>
        </>
      )}
      <span>Итого</span>
      <strong>{formatMoney(total)}</strong>
      <button className="primary-button" type="button" onClick={onCheckout}>Оформить</button>
    </div>
  );
}

function EmptyState({ title, action, onAction }: { title: string; action: string; onAction: () => void }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      <button className="primary-button" type="button" onClick={onAction}>{action}</button>
    </div>
  );
}

function BottomNav({ view, totalQuantity, totalFavorites, onNavigate }: { view: View; totalQuantity: number; totalFavorites: number; onNavigate: (view: View) => void; onCatalog: () => void }) {
  return (
    <nav className="bottom-nav" aria-label="Нижнее меню">
      <button className={view === 'home' ? 'active' : ''} type="button" onClick={() => onNavigate('home')}>
        <Icon name="home" />
        <span>Главная</span>
      </button>
      <button className={view === 'favorites' ? 'active' : ''} type="button" onClick={() => onNavigate('favorites')}>
        <span className="nav-icon-wrap">
          <Icon name="heart" />
          {totalFavorites > 0 && <b>{totalFavorites}</b>}
        </span>
        <span>Избранное</span>
      </button>
      <button className={view === 'cart' ? 'active' : ''} type="button" onClick={() => onNavigate('cart')}>
        <span className="nav-icon-wrap">
          <Icon name="cart" />
          {totalQuantity > 0 && <b>{totalQuantity}</b>}
        </span>
        <span>Корзина</span>
      </button>
      <button type="button" onClick={() => onNavigate('checkout')}>
        <Icon name="user" />
        <span>Профиль</span>
      </button>
    </nav>
  );
}

function Icon({ name }: { name: IconName }) {
  if (name === 'close') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
  }
  if (name === 'chevron') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
  }
  if (name === 'menu') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5h.01M12 12h.01M12 19h.01" /></svg>;
  }
  if (name === 'bouquet') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1.7 2.2 3.7 2.2 5.8 1.3-.1 2.2-.9 3.8-2.4 4.8M12 3C10.3 5.2 8.3 5.2 6.2 4.3c.1 2.2.9 3.8 2.4 4.8M8 9h8l-2 12h-4L8 9zM9 13h6" /></svg>;
  }
  if (name === 'flower') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9a3 3 0 100 6 3 3 0 000-6zM12 3c2 0 3 2 1.7 4.2M12 3c-2 0-3 2-1.7 4.2M21 12c0 2-2 3-4.2 1.7M21 12c0-2-2-3-4.2-1.7M12 21c-2 0-3-2-1.7-4.2M12 21c2 0 3-2 1.7-4.2M3 12c0-2 2-3 4.2-1.7M3 12c0 2 2 3 4.2 1.7" /></svg>;
  }
  if (name === 'truck') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 100-4 2 2 0 000 4zM18 19a2 2 0 100-4 2 2 0 000 4z" /></svg>;
  }
  if (name === 'percent') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5L5 19M7.5 8.5a2 2 0 100-4 2 2 0 000 4zM16.5 19.5a2 2 0 100-4 2 2 0 000 4zM12 2l2 2 3-.5 1 2.8 2.5 1.7-1 3 1 3-2.5 1.7-1 2.8-3-.5-2 2-2-2-3 .5-1-2.8L4 14l1-3-1-3 2.5-1.7 1-2.8 3 .5 1.5-2z" /></svg>;
  }
  if (name === 'home') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4zM9 20v-6h6v6" /></svg>;
  }
  if (name === 'heart') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 8.5c0 5-8.5 10.5-8.5 10.5S3.5 13.5 3.5 8.5A4.5 4.5 0 0112 6a4.5 4.5 0 018.5 2.5z" /></svg>;
  }
  if (name === 'cart') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h2l2 10h8l2-7H8M10 20a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17 20a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" /></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" /></svg>;
}
