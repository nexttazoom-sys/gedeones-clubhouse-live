import { describe,it,expect } from 'vitest';
import { enrollSchema } from '@/lib/submission-schema';
import { DISCIPLINES, CONTACT } from '@/config/site';
import { buildOrderMessage } from '@/lib/cart';
const base={apoderado:'Apoderada Prueba',telefono:'+56912345678',email:'prueba@example.com',disciplina:'Básquet Femenino',hijo:'Alumna Prueba',edad:'10',planFamilia:'Sí'};
describe('Reglas Gedeones',()=>{
 it('acepta el límite de 10 años en básquet femenino',()=>expect(enrollSchema.safeParse({...base,edad:'10'}).success).toBe(true));
 it('acepta el límite de 18 años en básquet femenino',()=>expect(enrollSchema.safeParse({...base,edad:'18'}).success).toBe(true));
 it('rechaza menores de 10 en básquet femenino',()=>expect(enrollSchema.safeParse({...base,edad:'9'}).success).toBe(false));
 it('rechaza mayores de 18 en básquet femenino',()=>expect(enrollSchema.safeParse({...base,edad:'19'}).success).toBe(false));
 it('permite Fit sin datos de hijos',()=>expect(enrollSchema.safeParse({...base,disciplina:'Gedeones Fit',hijo:'',edad:''}).success).toBe(true));
 it('fútbol mantiene lunes miércoles sábado',()=>expect(DISCIPLINES.find(d=>d.slug==='futbol')?.days).toBe('Lunes, miércoles y sábado'));
 it('básquet mantiene martes y jueves',()=>expect(DISCIPLINES.find(d=>d.slug==='basquet-femenino')?.days).toBe('Martes y jueves'));
 it('Fit mantiene lunes a jueves más sábado familiar',()=>expect(DISCIPLINES.find(d=>d.slug==='fit')?.days).toBe('Lunes a jueves + sábado familiar'));
 it('pedido WhatsApp usa el teléfono del club y talla/cantidad',()=>{const url=new URL(buildOrderMessage([{id:'camiseta-futbol',size:'M',qty:2}]));expect(url.pathname).toBe('/+56948425893');expect(url.searchParams.get('text')).toContain('2 x Camiseta oficial de fútbol (talla M)');expect(CONTACT.youtubeUrl).toBe('https://www.youtube.com/@academiagedeones')});
});
