import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const PRODUCT_IMAGES_BUCKET = "product-images";
const SIGNED_URL_TTL_SECONDS = 3600;
const SAFE_STORAGE_PATH = /^products\/[a-zA-Z0-9._-]+\.(webp|jpg|jpeg|png)$/;

const signPathsSchema = z.object({
  paths: z.array(z.string().max(200)).max(100),
});

/**
 * Genera URLs firmadas temporales en el servidor para el bucket privado `product-images`.
 * Solo firma rutas con formato seguro `products/<archivo>.<ext>` (sin listar el bucket).
 */
export const signProductImagePaths = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => signPathsSchema.parse(input))
  .handler(async ({ data }): Promise<Record<string, string>> => {
    const validPaths = Array.from(
      new Set(data.paths.filter((p) => SAFE_STORAGE_PATH.test(p))),
    );
    if (validPaths.length === 0) return {};

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed, error } = await supabaseAdmin.storage
        .from(PRODUCT_IMAGES_BUCKET)
        .createSignedUrls(validPaths, SIGNED_URL_TTL_SECONDS);

      if (error || !signed) return {};

      const map: Record<string, string> = {};
      for (const item of signed) {
        if (item.path && item.signedUrl) {
          map[item.path] = item.signedUrl;
        }
      }
      return map;
    } catch {
      return {};
    }
  });
