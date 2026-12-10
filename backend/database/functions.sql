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