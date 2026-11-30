import { createFileRoute, Link } from '@tanstack/react-router';
import { ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductCard } from '@/components/site/ProductCard';
import { PRODUCTS } from '@/config/site';
import { useCart } from '@/lib/cart';
import { container, eyebrow, btnOutline } from '@/components/site/ui';
import { seo } from '@/lib/seo';
export const Route=createFileRoute('/tienda/')({validateSearch:(s:Record<string,unknown>):{categoria?:string}=>typeof s['categoria']==='string'?{categoria:s['categoria']}:{},component:Page,head:()=>seo('Tienda oficial | Gedeones','Viste los colores de Gedeones. Camisetas, poleras Fit y accesorios oficiales. Pedidos por WhatsApp.')});
function Page(){const {categoria='Todos'}=Route.useSearch();const navigate=Route.useNavigate();const {count}=useCart();return <section className={`${container} pt-44 pb-20`}><p className={eyebrow}>Tienda oficial</p><div className="mt-3 flex flex-wrap items-end justify-between gap-5"><h1 className="text-6xl sm:text-8xl">Viste los colores.</h1><Link to="/carrito" className={btnOutline}><ShoppingBag className="size-4"/>Carrito ({count})</Link></div><div className="my-8 flex flex-wrap gap-2">{['Todos','Fútbol','Básquet','Fit','Accesorios'].map(f=><Button key={f} variant={f===categoria?'default':'outline'} onClick={()=>navigate({search:f==='Todos'?{}:{categoria:f}})}>{f}</Button>)}</div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{PRODUCTS.filter(p=>categoria==='Todos'||p.cat===categoria).map(p=><ProductCard p={p} key={p.id}/>)}</div></section>}
