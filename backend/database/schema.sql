-- =============================================
-- ShopTrack database schema
-- Run this once in the Supabase SQL Editor.
-- =============================================

-- 1. USERS: shop owner accounts
create table users (
  id            bigint generated always as identity primary key,
  full_name     text not null,
  shop_name     text not null,
  email         text not null unique,
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- 2. CATEGORIES: product groups, such as Drinks or Toiletries
create table categories (
  id         bigint generated always as identity primary key,
  user_id    bigint not null references users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 3. PRODUCTS: items in the shop and how many are in stock
create table products (
  id              bigint generated always as identity primary key,
  user_id         bigint not null references users(id) on delete cascade,
  category_id     bigint references categories(id) on delete set null,
  name            text not null,
  description     text,
  quantity        integer not null default 0 check (quantity >= 0),
  low_stock_level integer not null default 5 check (low_stock_level >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- 4. SALES: one record each time the owner sells something
create table sales (
  id         bigint generated always as identity primary key,
  user_id    bigint not null references users(id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);

-- 5. SALE_ITEMS: the products and quantities in each sale
create table sale_items (
  id         bigint generated always as identity primary key,
  sale_id    bigint not null references sales(id) on delete cascade,
  product_id bigint not null references products(id) on delete restrict,
  quantity   integer not null check (quantity > 0)
);

-- 6. STOCK_MOVEMENTS: the full stock history of every product
create table stock_movements (
  id              bigint generated always as identity primary key,
  product_id      bigint not null references products(id) on delete cascade,
  user_id         bigint not null references users(id) on delete cascade,
  type            text not null check (type in ('restock', 'sale', 'adjustment')),
  quantity_change integer not null,
  note            text,
  created_at      timestamptz not null default now()
);

-- INDEXES: make common searches fast
create index idx_categories_user   on categories(user_id);
create index idx_products_user     on products(user_id);
create index idx_sales_user_date   on sales(user_id, created_at);
create index idx_sale_items_sale   on sale_items(sale_id);
create index idx_sale_items_prod   on sale_items(product_id);
create index idx_movements_product on stock_movements(product_id);

-- SECURITY: block direct access from browsers.
-- Our backend uses the secret key, which still works.
alter table users           enable row level security;
alter table categories      enable row level security;
alter table products        enable row level security;
alter table sales           enable row level security;
alter table sale_items      enable row level security;
alter table stock_movements enable row level security;