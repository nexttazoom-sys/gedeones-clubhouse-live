import { z } from "zod";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { waLink } from "@/config/site";
import { SEED_STORE_PRODUCTS, formatClp } from "@/lib/store";
import type { StoreProduct } from "@/types/store";

export type CartItem = { id: string; size: string; qty: number };
type Ctx = {
  items: CartItem[];
  count: number;
  add: (i: CartItem) => void;
  remove: (id: string, size: string) => void;
  setQty: (id: string, size: string, qty: number) => void;
  clear: () => void;
};

const CartContext = createContext<Ctx | null>(null);
const KEY = "gedeones-cart";

const cartItemSchema = z.object({
  id: z.string().min(1).max(100),
  size: z.string().min(1).max(20),
  qty: z.number().int().min(1).max(20),
});

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        setItems(z.array(cartItemSchema).max(100).parse(JSON.parse(raw)));
      }
    } catch {
      /* ignore invalid local draft */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify(items));
  }, [items, loaded]);

  const add = (i: CartItem) =>
    setItems((prev) => {
      const ex = prev.find((p) => p.id === i.id && p.size === i.size);
      return ex
        ? prev.map((p) => (p === ex ? { ...p, qty: Math.min(20, p.qty + i.qty) } : p))
        : [...prev, i];
    });
  const remove = (id: string, size: string) =>
    setItems((p) => p.filter((x) => !(x.id === id && x.size === size)));
  const setQty = (id: string, size: string, qty: number) =>
    setItems((p) =>
      p.map((x) =>
        x.id === id && x.size === size ? { ...x, qty: Math.min(20, Math.max(1, qty)) } : x,
      ),
    );
  const count = items.reduce((a, b) => a + b.qty, 0);

  return (
    <CartContext.Provider
      value={{ items, count, add, remove, setQty, clear: () => setItems([]) }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart fuera de CartProvider");
  return c;
}

export function findCartProduct(
  itemId: string,
  catalog: readonly StoreProduct[],
): StoreProduct | undefined {
  return catalog.find((p) => p.slug === itemId || p.id === itemId);
}

/**
 * Construye el mensaje de pedido para WhatsApp calculando los precios siempre desde
 * los productos de la base de datos (nunca desde el cliente/localStorage).
 */
export function buildOrderMessage(
  items: CartItem[],
  catalog: readonly StoreProduct[] = SEED_STORE_PRODUCTS,
) {
  let total = 0;
  let allPriced = true;

  const lines = items.map((i) => {
    const p = findCartProduct(i.id, catalog);
    const unit = p?.price_clp ?? null;
    if (unit !== null) {
      total += unit * i.qty;
    } else {
      allPriced = false;
    }
    const priceText = unit !== null ? (formatClp(unit * i.qty) ?? "") : "Consultar precio";
    return `• ${i.qty} x ${p?.name ?? i.id} (talla ${i.size}) – ${priceText}`;
  });

  const totalLine =
    allPriced && total > 0 ? `\nTotal estimado: ${formatClp(total)}` : "";

  return waLink(
    `¡Hola Gedeones! Quiero hacer este pedido de la tienda:\n${lines.join("\n")}${totalLine}`,
  );
}
