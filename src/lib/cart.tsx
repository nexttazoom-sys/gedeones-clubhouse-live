import { z } from "zod";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { PRODUCTS, waLink } from "@/config/site";

export type CartItem = { id: string; size: string; qty: number };
type Ctx = { items: CartItem[]; count: number; add: (i: CartItem) => void; remove: (id: string, size: string) => void; setQty: (id: string, size: string, qty: number) => void; clear: () => void };

const CartContext = createContext<Ctx | null>(null);
const KEY = "gedeones-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setItems(z.array(z.object({id:z.string().max(100),size:z.string().max(20),qty:z.number().int().min(1).max(20)})).max(100).parse(JSON.parse(raw)).filter(i=>PRODUCTS.some(p=>p.id===i.id&&p.sizes.includes(i.size)))); } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(KEY, JSON.stringify(items)); }, [items, loaded]);

  const add = (i: CartItem) =>
    setItems((prev) => {
      const ex = prev.find((p) => p.id === i.id && p.size === i.size);
      return ex ? prev.map((p) => (p === ex ? { ...p, qty: p.qty + i.qty } : p)) : [...prev, i];
    });
  const remove = (id: string, size: string) => setItems((p) => p.filter((x) => !(x.id === id && x.size === size)));
  const setQty = (id: string, size: string, qty: number) =>
    setItems((p) => p.map((x) => (x.id === id && x.size === size ? { ...x, qty: Math.max(1, qty) } : x)));
  const count = items.reduce((a, b) => a + b.qty, 0);
  return <CartContext.Provider value={{ items, count, add, remove, setQty, clear: () => setItems([]) }}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart fuera de CartProvider");
  return c;
}

/** Mensaje de pedido para WhatsApp. Más adelante se reemplaza por Mercado Pago o Flow.cl. */
export function buildOrderMessage(items: CartItem[]) {
  const lines = items.map((i) => {
    const p = PRODUCTS.find((x) => x.id === i.id);
    return `• ${i.qty} x ${p?.name ?? i.id} (talla ${i.size}) – ${p?.price ?? ""}`;
  });
  return waLink(`¡Hola Gedeones! Quiero hacer este pedido de la tienda:\n${lines.join("\n")}`);
}
