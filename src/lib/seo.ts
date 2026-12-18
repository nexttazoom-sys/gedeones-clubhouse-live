import { LOGO_URL } from "@/components/site/Logo";
import { SITE_URL } from "@/config/site";

export function seo(title: string, description: string) {
  const ogImage = `${SITE_URL}${LOGO_URL}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: ogImage },
      { name: "twitter:image", content: ogImage },
    ],
  };
}
