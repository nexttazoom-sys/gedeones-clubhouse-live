import { createFileRoute } from '@tanstack/react-router';
import { PhotoGrid } from '@/components/site/PhotoGrid';
import { Button } from '@/components/ui/button';
import { PHOTOS } from '@/config/site';
import { container, eyebrow } from '@/components/site/ui';
import { seo } from '@/lib/seo';
export const Route=createFileRoute('/galeria')({validateSearch:(s:Record<string,unknown>):{rama?:string}=>typeof s['rama']==='string'?{rama:s['rama']}:{},component:Page,head:()=>seo('Galería | Gedeones','Entrenamientos, partidos y sábados en familia del Club Deportivo Gedeones.')});
function Page(){const {rama='Todas'}=Route.useSearch();const navigate=Route.useNavigate();const filters=['Todas','Fútbol','Básquet Femenino','Gedeones Fit','Arqueros','Sábado familiar'];return <section className={`${container} pt-44 pb-20`}><p className={eyebrow}>Nuestra familia, en acción</p><h1 className="mt-3 text-6xl sm:text-8xl">Galería</h1><div className="my-8 flex flex-wrap gap-2">{filters.map(f=><Button key={f} variant={f===rama?'default':'outline'} onClick={()=>navigate({search:f==='Todas'?{}:{rama:f}})}>{f}</Button>)}</div><PhotoGrid photos={PHOTOS.filter(p=>rama==='Todas'||p.rama===rama)} bento={false}/></section>}
