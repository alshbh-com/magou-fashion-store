UPDATE public.product_sizes SET id = gen_random_uuid()::text WHERE id IS NULL OR btrim(id)='';
UPDATE public.product_colors SET id = gen_random_uuid()::text WHERE id IS NULL OR btrim(id)='';
UPDATE public.reviews SET id = gen_random_uuid()::text WHERE id IS NULL OR btrim(id)='';
ALTER TABLE public.product_sizes ALTER COLUMN id SET DEFAULT gen_random_uuid()::text, ALTER COLUMN id SET NOT NULL, ALTER COLUMN created_at SET DEFAULT now(), ALTER COLUMN price TYPE numeric USING price::numeric;
ALTER TABLE public.product_colors ALTER COLUMN id SET DEFAULT gen_random_uuid()::text, ALTER COLUMN id SET NOT NULL, ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.reviews ALTER COLUMN id SET DEFAULT gen_random_uuid()::text, ALTER COLUMN id SET NOT NULL, ALTER COLUMN created_at SET DEFAULT now(), ALTER COLUMN is_approved SET DEFAULT false, ALTER COLUMN rating SET DEFAULT 5;
CREATE UNIQUE INDEX IF NOT EXISTS product_sizes_identity ON public.product_sizes(id);
CREATE UNIQUE INDEX IF NOT EXISTS product_colors_identity ON public.product_colors(id);
CREATE UNIQUE INDEX IF NOT EXISTS reviews_identity ON public.reviews(id);
UPDATE public.reviews SET created_at=now() WHERE created_at IS NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS show_in_daily_offers boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS offer_expires_at timestamptz;
INSERT INTO public.product_sizes(product_id,size_name,price,stock_quantity)
SELECT p.id, btrim(s->>'size'), (s->>'price')::numeric, COALESCE(p.stock_quantity,0)
FROM public.products p CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(p.size_pricing)='array' THEN p.size_pricing ELSE '[]'::jsonb END) s
WHERE btrim(COALESCE(s->>'size',''))<>'' AND (s->>'price') ~ '^\d+(\.\d+)?$'
AND NOT EXISTS(SELECT 1 FROM public.product_sizes ps WHERE ps.product_id=p.id AND lower(btrim(ps.size_name))=lower(btrim(s->>'size')));
CREATE OR REPLACE FUNCTION public.validate_product_size_values() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF btrim(COALESCE(NEW.size_name,''))='' OR NEW.price IS NULL OR NEW.price<=0 OR NEW.stock_quantity IS NULL OR NEW.stock_quantity<0 THEN RAISE EXCEPTION 'Size name, positive price and nonnegative stock are required'; END IF;
IF EXISTS(SELECT 1 FROM public.product_sizes s WHERE s.product_id=NEW.product_id AND s.id<>NEW.id AND lower(btrim(s.size_name))=lower(btrim(NEW.size_name))) THEN RAISE EXCEPTION 'This size already exists; edit the existing size'; END IF;
NEW.size_name=btrim(NEW.size_name); RETURN NEW; END $$;
CREATE TRIGGER validate_product_size_values BEFORE INSERT OR UPDATE ON public.product_sizes FOR EACH ROW EXECUTE FUNCTION public.validate_product_size_values();
CREATE OR REPLACE FUNCTION public.validate_review_values() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF NEW.rating IS NULL OR NEW.rating<1 OR NEW.rating>5 THEN RAISE EXCEPTION 'Rating must be between 1 and 5'; END IF;
IF length(COALESCE(NEW.customer_name,''))>100 OR length(COALESCE(NEW.comment,''))>2000 THEN RAISE EXCEPTION 'Review text exceeds allowed length'; END IF;
IF btrim(COALESCE(NEW.comment,''))='' AND btrim(COALESCE(NEW.image_url,''))='' THEN RAISE EXCEPTION 'Review text or photo is required'; END IF;
RETURN NEW; END $$;
CREATE TRIGGER validate_review_values BEFORE INSERT ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.validate_review_values();