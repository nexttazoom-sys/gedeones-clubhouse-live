import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAllAdminProducts,
  fetchPublishedProductBySlug,
  fetchPublishedProducts,
} from "@/lib/store-api";

export const STORE_QUERY_KEY = ["store-products"] as const;

export function usePublishedProducts() {
  return useQuery({
    queryKey: [...STORE_QUERY_KEY, "published"],
    queryFn: fetchPublishedProducts,
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function usePublishedProduct(slug: string) {
  return useQuery({
    queryKey: [...STORE_QUERY_KEY, "detail", slug],
    queryFn: () => fetchPublishedProductBySlug(slug),
    enabled: Boolean(slug),
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useAdminProducts(enabled = true) {
  return useQuery({
    queryKey: [...STORE_QUERY_KEY, "admin"],
    queryFn: fetchAllAdminProducts,
    enabled,
    staleTime: 15 * 1000,
    retry: 0,
  });
}

export function useInvalidateStore() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: STORE_QUERY_KEY });
}
