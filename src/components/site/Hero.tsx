import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Play, Pause, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HERO_SLIDES } from '@/config/site';
import { Logo } from './Logo';
import { container, btnPrimary, btnOutline } from './ui';
export function Hero() {
 const [index,setIndex]=useState(0); const [auto,setAuto]=useState(false);
 useEffect(()=>{setAuto(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)},[]);
 useEffect(()=>{if(!auto)return;const timer=setInterval(()=>setIndex(i=>(i+1)%HERO_SLIDES.length),7000);return()=>clearInterval(timer)},[auto]);
 return <section className="club-hero relative flex items-center overflow-hidden">
 {HERO_SLIDES.map((s,i)=><img key={s.img} src={s.img} alt={s.alt} fetchPriority={i===0?'high':'auto'} className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ${i===index?'opacity-100':'opacity-0'}`} />)}
 <div className="hero-shade absolute inset-0" />
 <Logo className="pointer-events-none absolute right-8 top-1/2 hidden w-[36%] -translate-y-1/2 opacity-15 lg:block" />
 <div className={`${container} relative pt-32 pb-20`}>
 <p className="mb-6 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-orange-light"><span className="h-px w-10 bg-orange"/>Temporada 2027 · Inscripciones abiertas</p>
 <h1 className="hero-title max-w-4xl">Un club.<br/><span className="text-orange-light">Toda la familia</span><br/>en movimiento.</h1>
 <p className="mt-7 max-w-lg text-sm leading-relaxed text-mist sm:text-base">Fútbol formativo, básquetbol femenino y entrenamiento funcional para adultos. Mientras tus hijos entrenan, tú también.</p>
 <div className="mt-8 flex flex-wrap gap-3"><Link to="/inscripcion" className={btnPrimary}>Agenda tu clase gratis <ArrowRight className="size-4"/></Link><Link to="/live" className={btnOutline}><Play className="size-4"/>Ver Gedeones LIVE</Link></div>
 </div>
 <div className="absolute bottom-6 right-8 flex items-center gap-3"><Button variant="ghost" size="icon" aria-label="Foto anterior" onClick={()=>setIndex(i=>(i+2)%3)}><ChevronLeft/></Button><span className="text-xs font-bold">0{index+1} / 03</span><Button variant="ghost" size="icon" aria-label="Foto siguiente" onClick={()=>setIndex(i=>(i+1)%3)}><ChevronRight/></Button><Button variant="ghost" size="icon" aria-label={auto?'Pausar fotos':'Reanudar fotos'} onClick={()=>setAuto(!auto)}>{auto?<Pause/>:<Play/>}</Button></div>
 </section>
}
