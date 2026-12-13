export const normalizeSize = (value: string) => value.trim().toLocaleLowerCase();
export function validSize(name: string, price: number, stock: number) {
  return name.trim().length > 0 && Number.isFinite(price) && price > 0 && Number.isInteger(stock) && stock >= 0;
}
export function effectivePrice(product: { price: number; is_offer?: boolean | null; offer_price?: number | null; offer_expires_at?: string | null }, now = Date.now()) {
  const active = product.is_offer && product.offer_price != null && (!product.offer_expires_at || Date.parse(product.offer_expires_at) > now);
  return active ? Number(product.offer_price) : Number(product.price);
}
export function quantityPrice(base: number, quantity: number, discount = 0) {
  return Math.max(0, base * quantity - discount) / quantity;
}
export const validEgyptianPhone = (value: string) => /^01[0125]\d{8}$/.test(value);
