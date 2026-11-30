import { createFileRoute } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { VideoPlayer } from '@/components/site/Video';
import { VIDEOS, CONTACT } from '@/config/site';
import { container, eyebrow, btnPrimary } from '@/components/site/ui';
import { seo } from '@/lib/seo';
export const Route=createFileRoute('/live')({validateSearch:(s:Record<string,unknown>):{rama?:string}=>typeof s['rama']==='string'?{rama:s['rama']}:{},component:Page,head:()=>seo('Gedeones LIVE | Partidos y entrenamientos','Sigue los partidos de Gedeones, el básquet femenino y los entrenamientos en nuestro canal de YouTube.')});
function Page(){const {rama='Todas'}=Route.useSearch();const navigate=Route.useNavigate();return <section className={`${container} pt-44 pb-20`}><p className={eyebrow}>La emoción no termina en la cancha</p><h1 className="mt-3 flex items-center gap-4 text-6xl sm:text-8xl">Gedeones LIVE <span className="live-dot size-3 rounded-full bg-live"/></h1><div className="my-8 flex flex-wrap gap-2">{['Todas','Fútbol','Básquet Femenino','Gedeones Fit','Arqueros'].map(f=><Button key={f} variant={f===rama?'default':'outline'} onClick={()=>navigate({search:f==='Todas'?{}:{rama:f}})}>{f}</Button>)}</div><div className="grid gap-6 md:grid-cols-2">{VIDEOS.filter(v=>rama==='Todas'||v.rama===rama).map(v=><VideoPlayer video={v} key={v.title}/>)}</div><a href={CONTACT.youtubeUrl} target="_blank" rel="noreferrer" className={`${btnPrimary} mt-10`}>Suscríbete al canal →</a></section>}
