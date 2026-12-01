import { LOGO_URL } from "@/components/site/Logo";
export function seo(title: string, description: string) {
 return { meta: [{title}, {name:'description',content:description}, {property:'og:title',content:title}, {property:'og:description',content:description}, {property:'og:type',content:'website'}, {name:'twitter:card',content:'summary_large_image'}, {property:'og:image',content:`https://id-preview--cec3486c-413c-40d0-87da-af77d120e52d.lovable.app${LOGO_URL}`}, {name:'twitter:image',content:`https://id-preview--cec3486c-413c-40d0-87da-af77d120e52d.lovable.app${LOGO_URL}`}] };
}
