# Architecture rules
- Use product_sizes as the canonical source for size price and inventory; legacy size_pricing is imported once so independent editors cannot disagree.
- Read homepage product sections through React Query with bounded requests and retries; the shared cache must survive navigation.
- Daily-offer membership is an explicit product flag managed by the product editor, independent of general promotions.
- Keep price/size/phone business validation in storeRules with concrete tests so customer and admin paths agree.
- Admin review reads must not assume a product foreign key exists; resolve product labels from a separate catalog read.
