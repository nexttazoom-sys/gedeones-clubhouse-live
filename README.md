# Gedeones Clubhouse Live

Crea un sitio web moderno, rápido y 100% responsive (mobile-first) para el "Club Deportivo Gedeones", una academia deportiva familiar en Chile. Todo el texto en español de Chile. Usa el logo que adjunto (águila con escudo, texto "ACADEMIA GEDEONES") en el header, el hero (como marca de agua grande y semitransparente) y el footer.

IDENTIDAD VISUAL
- Colores exactos del logo:
  · Azul marino principal: #1B1E3A
  · Azul profundo (fondos): #10122A
  · Azul casi negro (footer): #0B0D20
  · Naranjo Gedeones (acento, botones): #D67830
  · Naranjo claro (textos de acento sobre fondo oscuro): #F2A65A
  · Blanco #FFFFFF y gris claro #D9DBEA para textos
- Sitio en modo oscuro (azul) con bloques de contraste en naranjo y blanco.
- Tipografía: títulos con "Big Shoulders Stencil Display" (peso 800-900, MAYÚSCULAS, tipo stencil igual que el logo); textos con "Inter". Ambas de Google Fonts.
- Botones tipo píldora (border-radius completo), en MAYÚSCULAS. Botón principal naranjo #D67830 con texto azul #10122A (nunca texto blanco sobre naranjo, por contraste).
- Estilo: deportivo premium, tipo club profesional (inspiración: FC Barcelona, Nike). Títulos enormes, mucho aire, fotos a sangre completa con degradado azul de abajo hacia arriba, tarjetas con esquinas redondeadas de 20px.
- Animaciones sutiles: aparición suave al hacer scroll, zoom leve de las fotos al pasar el mouse y header que se vuelve sólido al bajar. Sin efectos exagerados.
- Contraste accesible (WCAG AA), botones de al menos 44px de alto.

ESTRUCTURA DE LA PÁGINA PRINCIPAL (en este orden)
1. Cinta superior naranja: "NUEVO: BÁSQUET FEMENINO Y GEDEONES FIT · CLASE DE PRUEBA GRATIS →"
2. Header fijo: logo + "GEDEONES / CLUB DEPORTIVO". Menú: Fútbol, Básquet Femenino, Gedeones Fit, Galería, Gedeones LIVE (con punto rojo pulsante), Tienda, Patrocinadores. Botón "INSCRÍBETE". En móvil, menú hamburguesa a pantalla completa.
3. Hero a pantalla completa con slider de fotos (o video de fondo en loop) de niños jugando fútbol, niñas jugando básquetbol y adultos haciendo entrenamiento funcional. Etiqueta: "TEMPORADA 2027 · INSCRIPCIONES ABIERTAS". Título: "UN CLUB. TODA LA FAMILIA EN MOVIMIENTO." (con "TODA LA FAMILIA" en naranjo). Subtítulo: "Fútbol formativo, básquetbol femenino y entrenamiento funcional para adultos. Mientras tus hijos entrenan, tú también." Botones: "AGENDA TU CLASE GRATIS" y "VER GEDEONES LIVE".
4. Franja de 3 disciplinas bajo el hero (borde superior naranjo), cada una con flecha:
   - FÚTBOL: Sub 8 a Sub 14 · Femenino · Arqueros
   - BÁSQUET FEMENINO: niñas y jóvenes de 10 a 18 años
   - GEDEONES FIT: funcional y HIIT para adultos
5. Franja blanca "PRINCIPALES PATROCINADORES" con 3 logos en escala de grises que toman color al pasar el mouse.
6. "MOMENTOS DE LA SEMANA" (reemplaza los resultados de un club profesional): galería tipo mosaico (bento grid) con fotos de entrenamientos y partidos, cada una con etiqueta de rama (Fútbol Sub 12, Básquet Femenino, Gedeones Fit, Arqueros, Sábado familiar). Al hacer clic se abre un lightbox. Botón "Ver galería completa".
7. "TRES DISCIPLINAS, UNA MISMA CAMISETA": 3 tarjetas grandes con foto, nombre, descripción, días, lugar y botón "QUIERO INSCRIBIRME". Básquet y Fit con insignia "NUEVO".
   - Gedeones Fútbol: formación deportiva, competencia y torneos. Lunes, miércoles y sábado, cancha sintética.
   - Gedeones Básquet Femenino: fundamentos técnicos, trabajo en equipo y proyección competitiva. Martes y jueves, gimnasio techado.
   - Gedeones Fit: funcional, HIIT, salud y resistencia para apoderados y público general, en paralelo al entrenamiento de los niños. Lunes a jueves + sábado familiar.
8. "GEDEONES LIVE" (partidos en YouTube): un video destacado grande (embed de YouTube del último partido) y a su lado una lista de 3 videos recientes con miniatura, rama y título. Botones "SUSCRÍBETE AL CANAL" y "VER TODOS LOS PARTIDOS", que enlazan a https://www.youtube.com/@academiagedeones. Deja las URLs de los videos fáciles de editar en un solo archivo de configuración.
9. Bloque naranjo "PLAN FAMILIA GEDEONES": título "TU HIJO ENTRENA. TÚ TAMBIÉN.", texto sobre el descuento para apoderados en Gedeones Fit y botones "AGENDAR POR WHATSAPP" (enlace a https://wa.me/+56948425893) y "VER PLANES Y PRECIOS".
10. "TIENDA OFICIAL · VISTE LOS COLORES": 4 productos con foto, nombre, descripción, precio y botón "COMPRAR" (camiseta oficial de fútbol, camiseta de básquet femenino edición fundadoras, polera Gedeones Fit, pack polerón + botella).
11. "PATROCINADORES": fondo blanco, niveles Oro (3 logos grandes) y Colaboradores (6 logos), más un botón "QUIERO SER PATROCINADOR" que lleva a un formulario.
12. Footer azul oscuro: logo, lema "Un club, toda la familia en movimiento", columnas Disciplinas / Club / Contacto (dirección, WhatsApp, Instagram @academiagedeones), íconos de Instagram, TikTok, YouTube y WhatsApp, enlaces a Política de privacidad y Protección de la infancia.
13. Botón flotante de WhatsApp en la esquina inferior derecha, en todas las páginas.

PÁGINAS INTERNAS
- /futbol, /basquet-femenino, /fit: hero propio, descripción, categorías o niveles, horarios en tabla, entrenadores (foto + nombre + cargo), galería y formulario de inscripción.
- /galeria: todas las fotos con filtros por rama.
- /live: todos los videos de YouTube con filtros por rama.
- /tienda: catálogo con filtros (Fútbol, Básquet, Fit, Accesorios), página de producto con selector de talla y carrito. Pago preparado para integrar Mercado Pago o Flow.cl más adelante; por ahora el botón "Finalizar compra" envía el pedido por WhatsApp.
- /patrocinadores: beneficios de patrocinar (logo en camisetas, web, redes y torneos), planes y formulario de contacto.
- /inscripcion: formulario con nombre del apoderado, teléfono, email, disciplina (selector), nombre y edad del hijo o hija (si aplica), selector "¿Quieres el Plan Familia?" y botón "ENVIAR". Debe mostrar un mensaje de confirmación.

TÉCNICO
- React + Tailwind + componentes shadcn/ui. Imágenes optimizadas con carga diferida (lazy loading).
- SEO: título "Club Deportivo Gedeones | Fútbol, Básquet Femenino y Entrenamiento Funcional", meta description y etiquetas Open Graph con el logo.
- Por ahora usa fotos de stock de Unsplash (deporte juvenil, básquetbol femenino, entrenamiento funcional), fáciles de reemplazar por fotos reales.
- Los textos marcados como [PRECIO], [NUMERO], @academiagedeones y [X]% quedan como marcadores visibles para editarlos después.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://gedeones-clubhouse-live.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/cec3486c-413c-40d0-87da-af77d120e52d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
