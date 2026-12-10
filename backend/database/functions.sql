-- =============================================
-- ShopTrack database functions
-- Run this in the Supabase SQL Editor.
-- =============================================

-- RECORD_SALE: records a whole sale in one transaction.
-- Either everything is saved, or nothing is.
--
-- p_user_id  the shop owner (taken from the login token by our backend)
-- p_items    a list like [{"product_id": 7, "quantity": 2}, ...]
-- p_note     an optional note
-- Returns the new sale's id.
create or replace function record_sale(
  p_user_id bigint,
  p_items   jsonb,
  p_note    text default null
)
returns bigint
language plpgsql
as $$
declare
  v_sale_id bigint;
  v_item    record;
  v_product products%rowtype;
begin
  -- 1. Create the sale
  insert into sales (user_id, note)
  values (p_user_id, p_note)
  returning id into v_sale_id;

  -- 2. Go through each product in the sale.
  --    The same product listed twice is added together.
  --    Products are handled in id order, so two sales never wait on each other forever.
  for v_item in
    select (elem->>'product_id')::bigint      as product_id,
           sum((elem->>'quantity')::int)::int as quantity
    from jsonb_array_elements(p_items) as elem
    group by 1
    order by 1
  loop
    -- Find the product and LOCK it until this sale finishes
    select * into v_product
    from products
    where id = v_item.product_id
      and user_id = p_user_id
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND:%', v_item.product_id;
    end if;

    if v_product.quantity < v_item.quantity then
      raise exception 'NOT_ENOUGH_STOCK:%:%', v_product.quantity, v_product.name;
    end if;

    -- Reduce the stock
    update products
    set quantity = quantity - v_item.quantity,
        updated_at = now()
    where id = v_product.id;

    -- Save the sale item
    insert into sale_items (sale_id, product_id, quantity)
    values (v_sale_id, v_product.id, v_item.quantity);

    -- Save the stock history (negative = stock going out)
    insert into stock_movements (product_id, user_id, type, quantity_change, note)
    values (v_product.id, p_user_id, 'sale', -v_item.quantity, 'Sale #' || v_sale_id);
  end loop;

  return v_sale_id;
end;
$$;

-- SECURITY: only our backend (the secret key) may run this function.
-- Without this, anyone with the public key could call it and pass any user id.
revoke execute on function record_sale(bigint, jsonb, text) from public, anon, authenticated;
grant  execute on function record_sale(bigint, jsonb, text) to service_role;

-- DASHBOARD_SUMMARY: everything the dashboard needs, calculated in one go.
-- Returns one JSON object.
create or replace function dashboard_summary(p_user_id bigint)
returns json
language sql
stable
as $$
  select json_build_object(

    -- Total quantity of items sold since midnight today
    'items_sold_today', (
      select coalesce(sum(si.quantity), 0)::int
      from sale_items si
      join sales s on s.id = si.sale_id
      where s.user_id = p_user_id
        and s.created_at >= date_trunc('day', now())
    ),

    -- Number of separate sales today
    'sales_today', (
      select count(*)::int
      from sales
      where user_id = p_user_id
        and created_at >= date_trunc('day', now())
    ),

    -- Product counts
    'total_products', (
      select count(*)::int from products where user_id = p_user_id
    ),
    'low_stock_count', (
      select count(*)::int from products
      where user_id = p_user_id and quantity <= low_stock_level
    ),
    'out_of_stock_count', (
      select count(*)::int from products
      where user_id = p_user_id and quantity = 0
    ),

    -- Up to 10 low-stock products, emptiest first
    'low_stock_items', (
      select coalesce(json_agg(item), '[]'::json)
      from (
        select id, name, quantity, low_stock_level
        from products
        where user_id = p_user_id and quantity <= low_stock_level
        order by quantity, name
        limit 10
      ) item
    ),

    -- Top 5 best sellers over the last 30 days
    'best_sellers', (
      select coalesce(json_agg(seller), '[]'::json)
      from (
        select p.id, p.name, sum(si.quantity)::int as quantity_sold
        from sale_items si
        join sales s    on s.id = si.sale_id
        join products p on p.id = si.product_id
        where s.user_id = p_user_id
          and s.created_at >= now() - interval '30 days'
        group by p.id, p.name
        order by quantity_sold desc, p.name
        limit 5
      ) seller
    ),

    -- Items sold on each of the last 7 days (0 for days with no sales)
    'sales_last_7_days', (
      select json_agg(
               json_build_object(
                 'date', to_char(d.day, 'YYYY-MM-DD'),
                 'items_sold', coalesce(t.items_sold, 0)
               )
               order by d.day
             )
      from generate_series(
             date_trunc('day', now()) - interval '6 days',
             date_trunc('day', now()),
             interval '1 day'
           ) as d(day)
      left join (
        select date_trunc('day', s.created_at) as day,
               sum(si.quantity)::int           as items_sold
        from sales s
        join sale_items si on si.sale_id = s.id
        where s.user_id = p_user_id
          and s.created_at >= date_trunc('day', now()) - interval '6 days'
        group by 1
      ) t on t.day = d.day
    )
  );
$$;

-- SECURITY: only our backend may run this function
revoke execute on function dashboard_summary(bigint) from public, anon, authenticated;
grant  execute on function dashboard_summary(bigint) to service_role;