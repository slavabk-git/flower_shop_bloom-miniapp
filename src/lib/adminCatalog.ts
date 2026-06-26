import { products as seedProducts } from '@/src/data/products';
import { withDb } from '@/src/lib/db';
import type { Product, ProductCategory } from '@/src/types/shop';

const allowedCategories: ProductCategory[] = ['signature', 'seasonal', 'roses', 'gifts'];

export type AdminProduct = Product & {
  active: boolean;
  popular: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string | null;
};

export type AdminPromocode = {
  id: number;
  code: string;
  discountPercent: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string | null;
};

export type ProductInput = {
  id?: string;
  name?: string;
  category?: string;
  price?: number;
  description?: string;
  image?: string;
  badge?: string;
  active?: boolean;
  popular?: boolean;
  sortOrder?: number;
};

export type PromocodeInput = {
  code?: string;
  discountPercent?: number;
  active?: boolean;
};

function normalizeCategory(value?: string): ProductCategory {
  return allowedCategories.includes(value as ProductCategory) ? value as ProductCategory : 'signature';
}

function slugify(value: string) {
  const latin = value
    .toLowerCase()
    .replace(/ё/g, 'e')
    .replace(/ж/g, 'zh')
    .replace(/х/g, 'h')
    .replace(/ц/g, 'c')
    .replace(/ч/g, 'ch')
    .replace(/ш/g, 'sh')
    .replace(/щ/g, 'sch')
    .replace(/ю/g, 'yu')
    .replace(/я/g, 'ya')
    .replace(/а/g, 'a')
    .replace(/б/g, 'b')
    .replace(/в/g, 'v')
    .replace(/г/g, 'g')
    .replace(/д/g, 'd')
    .replace(/е/g, 'e')
    .replace(/з/g, 'z')
    .replace(/и/g, 'i')
    .replace(/й/g, 'y')
    .replace(/к/g, 'k')
    .replace(/л/g, 'l')
    .replace(/м/g, 'm')
    .replace(/н/g, 'n')
    .replace(/о/g, 'o')
    .replace(/п/g, 'p')
    .replace(/р/g, 'r')
    .replace(/с/g, 's')
    .replace(/т/g, 't')
    .replace(/у/g, 'u')
    .replace(/ф/g, 'f')
    .replace(/ы/g, 'y')
    .replace(/э/g, 'e')
    .replace(/ъ|ь/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return latin || `product-${Date.now()}`;
}

function mapProduct(row: Record<string, unknown>): AdminProduct {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    category: normalizeCategory(String(row.category || 'signature')),
    price: Number(row.price || 0),
    description: String(row.description || ''),
    image: String(row.image || ''),
    badge: row.badge ? String(row.badge) : undefined,
    active: Boolean(row.active),
    popular: Boolean(row.popular),
    sortOrder: Number(row.sort_order || 100),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at ? String(row.updated_at) : null
  };
}

function mapPromocode(row: Record<string, unknown>): AdminPromocode {
  return {
    id: Number(row.id),
    code: String(row.code || ''),
    discountPercent: Number(row.discount_percent || 0),
    active: Boolean(row.active),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at ? String(row.updated_at) : null
  };
}

export async function ensureCatalogAdminSchema() {
  await withDb(async (client) => {
    await client.query(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL,
      description TEXT NOT NULL,
      image TEXT NOT NULL,
      badge TEXT,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      popular BOOLEAN NOT NULL DEFAULT FALSE,
      sort_order INTEGER NOT NULL DEFAULT 100,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ
    )`);
    await client.query('CREATE INDEX IF NOT EXISTS idx_products_active_sort ON products (active, sort_order, name)');
    await client.query(`CREATE TABLE IF NOT EXISTS promocodes (
      id BIGSERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      discount_percent INTEGER NOT NULL,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ
    )`);
    await client.query('CREATE INDEX IF NOT EXISTS idx_promocodes_active ON promocodes (active, code)');

    const count = await client.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM products');
    if (Number(count.rows[0]?.count || 0) === 0) {
      for (const [index, product] of seedProducts.entries()) {
        await client.query(
          `INSERT INTO products (id, name, category, price, description, image, badge, active, popular, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, $9)
           ON CONFLICT (id) DO NOTHING`,
          [product.id, product.name, product.category, product.price, product.description, product.image, product.badge || null, Boolean(product.popular), (index + 1) * 10]
        );
      }
    }

    const promoCount = await client.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM promocodes');
    if (Number(promoCount.rows[0]?.count || 0) === 0) {
      await client.query(
        `INSERT INTO promocodes (code, discount_percent, active)
         VALUES ('BLOOM10', 10, TRUE)
         ON CONFLICT (code) DO NOTHING`
      );
    }
  });
}

export async function getPublicProducts() {
  await ensureCatalogAdminSchema();
  return withDb(async (client) => {
    const result = await client.query(
      `SELECT id, name, category, price, description, image, badge, active, popular, sort_order, created_at, updated_at
       FROM products
       WHERE active = TRUE
       ORDER BY sort_order ASC, name ASC`
    );
    return result.rows.map(mapProduct);
  });
}

export async function getAdminProducts() {
  await ensureCatalogAdminSchema();
  return withDb(async (client) => {
    const result = await client.query(
      `SELECT id, name, category, price, description, image, badge, active, popular, sort_order, created_at, updated_at
       FROM products
       ORDER BY sort_order ASC, name ASC`
    );
    return result.rows.map(mapProduct);
  });
}

export async function upsertProduct(input: ProductInput) {
  await ensureCatalogAdminSchema();
  const name = String(input.name || '').trim();
  const image = String(input.image || '').trim();
  const description = String(input.description || '').trim();
  const price = Math.round(Number(input.price || 0));
  if (!name) throw new Error('Введите название букета');
  if (!image) throw new Error('Добавьте ссылку на фото');
  if (!description) throw new Error('Добавьте описание');
  if (!Number.isFinite(price) || price <= 0) throw new Error('Укажите корректную цену');

  const id = String(input.id || `bloom-${slugify(name)}`).trim();
  const category = normalizeCategory(input.category);
  const badge = String(input.badge || '').trim() || null;
  const active = input.active !== false;
  const popular = Boolean(input.popular);
  const sortOrder = Math.round(Number(input.sortOrder || 100));

  return withDb(async (client) => {
    const result = await client.query(
      `INSERT INTO products (id, name, category, price, description, image, badge, active, popular, sort_order, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         category = EXCLUDED.category,
         price = EXCLUDED.price,
         description = EXCLUDED.description,
         image = EXCLUDED.image,
         badge = EXCLUDED.badge,
         active = EXCLUDED.active,
         popular = EXCLUDED.popular,
         sort_order = EXCLUDED.sort_order,
         updated_at = NOW()
       RETURNING id, name, category, price, description, image, badge, active, popular, sort_order, created_at, updated_at`,
      [id, name, category, price, description, image, badge, active, popular, Number.isFinite(sortOrder) ? sortOrder : 100]
    );
    return mapProduct(result.rows[0]);
  });
}

export async function getAdminPromocodes() {
  await ensureCatalogAdminSchema();
  return withDb(async (client) => {
    const result = await client.query(
      `SELECT id, code, discount_percent, active, created_at, updated_at
       FROM promocodes
       ORDER BY active DESC, code ASC`
    );
    return result.rows.map(mapPromocode);
  });
}

export async function upsertPromocode(input: PromocodeInput & { id?: number }) {
  await ensureCatalogAdminSchema();
  const code = String(input.code || '').trim().toUpperCase().replace(/\s+/g, '');
  const discountPercent = Math.round(Number(input.discountPercent || 0));
  if (!code) throw new Error('Введите промокод');
  if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 90) {
    throw new Error('Скидка должна быть от 1 до 90%');
  }
  const active = input.active !== false;
  const id = Number(input.id || 0);

  return withDb(async (client) => {
    const result = id > 0
      ? await client.query(
        `UPDATE promocodes
         SET code = $1, discount_percent = $2, active = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING id, code, discount_percent, active, created_at, updated_at`,
        [code, discountPercent, active, id]
      )
      : await client.query(
        `INSERT INTO promocodes (code, discount_percent, active, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (code) DO UPDATE SET
           discount_percent = EXCLUDED.discount_percent,
           active = EXCLUDED.active,
           updated_at = NOW()
         RETURNING id, code, discount_percent, active, created_at, updated_at`,
        [code, discountPercent, active]
      );
    if (result.rowCount === 0) throw new Error('Промокод не найден');
    return mapPromocode(result.rows[0]);
  });
}


export async function validatePromocode(code: string) {
  await ensureCatalogAdminSchema();
  const normalized = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) return null;

  return withDb(async (client) => {
    const result = await client.query(
      `SELECT id, code, discount_percent, active, created_at, updated_at
       FROM promocodes
       WHERE code = $1 AND active = TRUE
       LIMIT 1`,
      [normalized]
    );
    if (result.rowCount === 0) return null;
    return mapPromocode(result.rows[0]);
  });
}
