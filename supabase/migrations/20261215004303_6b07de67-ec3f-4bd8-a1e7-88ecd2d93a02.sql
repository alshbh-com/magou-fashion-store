ALTER TABLE public.product_colors ADD COLUMN stock_quantity integer;
CREATE FUNCTION public.place_store_order(p_customer jsonb,p_items jsonb,p_coupon text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v_product public.products%ROWTYPE; v_size public.product_sizes%ROWTYPE; v_color public.product_colors%ROWTYPE; v_governorate public.governorates%ROWTYPE; v_coupon public.coupons%ROWTYPE; v_item jsonb; v_group record; v_selected record; v_package record; v_qty integer; v_base numeric; v_unit numeric; v_tier_discount numeric; v_tier_free boolean; v_subtotal numeric:=0; v_shipping numeric; v_discount numeric:=0; v_all_free boolean:=true; v_any_tier_free boolean:=false; v_lines jsonb:='[]'::jsonb; v_customer_id text; v_order_id text:=gen_random_uuid()::text; v_number bigint; v_total numeric; v_color_text text;
BEGIN
IF jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)=0 OR jsonb_array_length(p_items)>100 THEN RAISE EXCEPTION 'السلة فارغة أو غير صالحة'; END IF;
IF length(btrim(COALESCE(p_customer->>'name','')))<2 OR length(p_customer->>'name')>100 OR COALESCE(p_customer->>'phone','') !~ '^01[0125][0-9]{8}$' OR length(btrim(COALESCE(p_customer->>'address','')))<8 OR length(p_customer->>'address')>500 OR length(COALESCE(p_customer->>'notes',''))>2000 THEN RAISE EXCEPTION 'تحقق من الاسم والموبايل والعنوان'; END IF;
SELECT * INTO v_governorate FROM public.governorates WHERE id=(p_customer->>'governorate')::uuid AND is_active=true;
IF NOT FOUND THEN RAISE EXCEPTION 'المحافظة غير متاحة'; END IF;
FOR v_group IN SELECT value->>'id' product_id,sum((value->>'quantity')::integer) quantity FROM jsonb_array_elements(p_items) GROUP BY value->>'id' ORDER BY value->>'id' LOOP
IF v_group.quantity<1 OR v_group.quantity>24 THEN RAISE EXCEPTION 'الحد الأقصى 24 قطعة لكل منتج'; END IF;
SELECT * INTO v_product FROM public.products WHERE id=v_group.product_id FOR UPDATE;
IF NOT FOUND OR COALESCE(v_product.stock_quantity,0)<v_group.quantity THEN RAISE EXCEPTION 'مخزون المنتج غير كافٍ'; END IF;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'id',value->>'size' LOOP
v_qty:=(v_item->>'quantity')::integer;
IF v_qty<1 THEN RAISE EXCEPTION 'الكمية غير صالحة'; END IF;
SELECT * INTO v_product FROM public.products WHERE id=v_item->>'id';
v_base:=CASE WHEN v_product.is_offer AND v_product.offer_price IS NOT NULL AND (v_product.offer_expires_at IS NULL OR v_product.offer_expires_at>now()) THEN v_product.offer_price ELSE v_product.price END;
IF EXISTS(SELECT 1 FROM public.product_sizes WHERE product_id=v_product.id) THEN
SELECT * INTO v_size FROM public.product_sizes WHERE product_id=v_product.id AND size_name=v_item->>'size' FOR UPDATE;
IF NOT FOUND OR COALESCE(v_size.stock_quantity,0)<v_qty THEN RAISE EXCEPTION 'المقاس غير متاح أو مخزونه غير كافٍ'; END IF;
IF v_size.price>0 THEN v_base:=v_size.price; END IF;
UPDATE public.product_sizes SET stock_quantity=stock_quantity-v_qty WHERE id=v_size.id;
END IF;
v_unit:=v_base; v_tier_free:=false; v_tier_discount:=0;
IF NULLIF(v_item->>'package_id','') IS NOT NULL THEN
SELECT p.price,pp.quantity INTO v_package FROM public.packages p JOIN public.package_products pp ON pp.package_id=p.id WHERE p.id=v_item->>'package_id' AND pp.product_id=v_product.id;
IF NOT FOUND OR v_package.quantity<1 OR v_qty % v_package.quantity<>0 THEN RAISE EXCEPTION 'الباقة غير صالحة'; END IF;
v_unit:=v_package.price::numeric/v_package.quantity;
ELSE
SELECT offer_price,free_shipping INTO v_tier_discount,v_tier_free FROM public.product_offers WHERE product_id=v_product.id AND min_quantity<=v_qty AND (max_quantity IS NULL OR max_quantity>=v_qty) ORDER BY min_quantity DESC LIMIT 1;
v_unit:=greatest(0,v_base*v_qty-COALESCE(v_tier_discount,0))/v_qty;
END IF;
v_color_text:=NULLIF(v_item->>'color','');
IF jsonb_typeof(v_item->'color_options')='array' AND jsonb_array_length(v_item->'color_options')>0 THEN
IF jsonb_array_length(v_item->'color_options')<>v_qty THEN RAISE EXCEPTION 'عدد الألوان لا يطابق الكمية'; END IF;
SELECT string_agg(value,', ') INTO v_color_text FROM jsonb_array_elements_text(v_item->'color_options');
FOR v_selected IN SELECT value color,count(*) quantity FROM jsonb_array_elements_text(v_item->'color_options') GROUP BY value ORDER BY value LOOP
SELECT * INTO v_color FROM public.product_colors WHERE product_id=v_product.id AND color_name_ar=v_selected.color LIMIT 1 FOR UPDATE;
IF NOT FOUND OR (v_color.stock_quantity IS NOT NULL AND v_color.stock_quantity<v_selected.quantity) THEN RAISE EXCEPTION 'اللون غير متاح أو مخزونه غير كافٍ'; END IF;
IF v_color.stock_quantity IS NOT NULL THEN UPDATE public.product_colors SET stock_quantity=stock_quantity-v_selected.quantity WHERE id=v_color.id; END IF;
END LOOP;
ELSIF EXISTS(SELECT 1 FROM public.product_colors WHERE product_id=v_product.id) THEN
SELECT * INTO v_color FROM public.product_colors WHERE product_id=v_product.id AND color_name_ar=v_color_text LIMIT 1 FOR UPDATE;
IF NOT FOUND OR (v_color.stock_quantity IS NOT NULL AND v_color.stock_quantity<v_qty) THEN RAISE EXCEPTION 'اختر لوناً متاحاً'; END IF;
IF v_color.stock_quantity IS NOT NULL THEN UPDATE public.product_colors SET stock_quantity=stock_quantity-v_qty WHERE id=v_color.id; END IF;
END IF;
v_subtotal:=v_subtotal+v_unit*v_qty;
v_all_free:=v_all_free AND COALESCE(v_product.free_shipping,false); v_any_tier_free:=v_any_tier_free OR COALESCE(v_tier_free,false);
v_lines:=v_lines||jsonb_build_array(jsonb_build_object('product_id',v_product.id,'product_name',v_product.name,'quantity',v_qty,'price',v_unit,'size_name',NULLIF(v_item->>'size',''),'color_name',v_color_text));
END LOOP;
IF NULLIF(btrim(p_coupon),'') IS NOT NULL THEN
SELECT * INTO v_coupon FROM public.coupons WHERE code=upper(btrim(p_coupon)) FOR UPDATE;
IF NOT FOUND OR NOT v_coupon.is_active OR (v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at<=now()) OR (v_coupon.max_uses IS NOT NULL AND v_coupon.used_count>=v_coupon.max_uses) OR v_subtotal<COALESCE(v_coupon.min_order_amount,0) THEN RAISE EXCEPTION 'الكوبون غير صالح لهذا الطلب'; END IF;
v_discount:=least(v_subtotal,CASE WHEN v_coupon.discount_type='percent' THEN v_subtotal*v_coupon.discount_value/100 ELSE v_coupon.discount_value END);
END IF;
v_shipping:=CASE WHEN v_all_free OR v_any_tier_free THEN 0 ELSE v_governorate.shipping_cost END;
v_total:=greatest(0,v_subtotal-v_discount)+v_shipping;
v_customer_id:=gen_random_uuid()::text;
INSERT INTO public.customers(id,name,phone,address,city,governorate_id,created_at) VALUES(v_customer_id,btrim(p_customer->>'name'),p_customer->>'phone',btrim(p_customer->>'address'),v_governorate.name_ar,v_governorate.id::text,now());
INSERT INTO public.orders(id,customer_id,customer_name,customer_phone,customer_address,customer_city,governorate_id,customer_notes,subtotal,discount,shipping_cost,total,status,coupon_code) VALUES(v_order_id,v_customer_id,btrim(p_customer->>'name'),p_customer->>'phone',btrim(p_customer->>'address'),v_governorate.name_ar,v_governorate.id::text,NULLIF(p_customer->>'notes',''),v_subtotal,v_discount,v_shipping,v_total,'pending',v_coupon.code) RETURNING order_number INTO v_number;
INSERT INTO public.order_items(id,order_id,product_id,product_name,quantity,price,size_name,color_name) SELECT gen_random_uuid()::text,v_order_id,value->>'product_id',value->>'product_name',(value->>'quantity')::integer,(value->>'price')::numeric,value->>'size_name',value->>'color_name' FROM jsonb_array_elements(v_lines);
FOR v_group IN SELECT value->>'id' product_id,sum((value->>'quantity')::integer) quantity FROM jsonb_array_elements(p_items) GROUP BY value->>'id' LOOP UPDATE public.products SET stock_quantity=stock_quantity-v_group.quantity WHERE id=v_group.product_id; END LOOP;
IF v_coupon.id IS NOT NULL THEN INSERT INTO public.coupon_usages(coupon_id,order_id,customer_name,customer_phone,discount_amount) VALUES(v_coupon.id,v_order_id,p_customer->>'name',p_customer->>'phone',v_discount); END IF;
RETURN jsonb_build_object('id',v_order_id,'order_number',v_number,'total',v_total,'subtotal',v_subtotal,'shipping_cost',v_shipping,'discount',v_discount);
END $$;
REVOKE EXECUTE ON FUNCTION public.place_store_order(jsonb,jsonb,text) FROM public;
GRANT EXECUTE ON FUNCTION public.place_store_order(jsonb,jsonb,text) TO anon,authenticated,service_role;