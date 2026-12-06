import { useEffect, useState } from "react";

/**
 * Mantiene estable el elemento abierto en un visor/modal aunque la lista se actualice
 * en segundo plano o el elemento salga de la nueva lista. Solo cambia al cerrar o abrir otro id.
 */
export function usePinnedItem<T extends { id: string }>(
  activeId: string | undefined,
  items: readonly T[],
): T | null {
  const [pinned, setPinned] = useState<T | null>(null);

  useEffect(() => {
    if (!activeId) {
      setPinned(null);
      return;
    }
    setPinned((current) => {
      if (current && current.id === activeId) return current;
      return items.find((item) => item.id === activeId) ?? null;
    });
  }, [activeId, items]);

  if (!activeId) return null;
  if (pinned && pinned.id === activeId) return pinned;
  return items.find((item) => item.id === activeId) ?? null;
}
