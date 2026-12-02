import photo0 from "@/assets/deporte-01.jpg.asset.json";
import photo1 from "@/assets/deporte-02.jpg.asset.json";
import photo2 from "@/assets/deporte-03.jpg.asset.json";
import photo3 from "@/assets/deporte-04.jpg.asset.json";
import photo4 from "@/assets/deporte-05.jpg.asset.json";
import photo5 from "@/assets/deporte-06.jpg.asset.json";
import photo6 from "@/assets/deporte-07.jpg.asset.json";
import photo7 from "@/assets/deporte-08.jpg.asset.json";
import photo8 from "@/assets/deporte-09.jpg.asset.json";
import photo9 from "@/assets/deporte-10.jpg.asset.json";
import photo10 from "@/assets/deporte-11.jpg.asset.json";
import photo11 from "@/assets/deporte-12.jpg.asset.json";
import photo12 from "@/assets/deporte-13.jpg.asset.json";
import photo13 from "@/assets/deporte-14.jpg.asset.json";
import photo14 from "@/assets/deporte-15.jpg.asset.json";
import photo15 from "@/assets/deporte-16.jpg.asset.json";
import photo16 from "@/assets/deporte-17.jpg.asset.json";
import photo17 from "@/assets/deporte-18.jpg.asset.json";
import photo18 from "@/assets/deporte-19.jpg.asset.json";
import photo19 from "@/assets/deporte-20.jpg.asset.json";
const PHOTO_ASSETS: Record<string,string> = {
"1574629810360-7efbbe195018":photo0.url,
"1546519638-68e109498ffc":photo1.url,
"1534438327276-14e5300c3a48":photo2.url,
"1431324155629-1a6deb1dec8d":photo3.url,
"1519861531473-9200262188bf":photo4.url,
"1517836357463-d25dfeac3438":photo5.url,
"1551958219-acbc608c6377":photo6.url,
"1529900748604-07564a03e7a6":photo7.url,
"1607962837359-5e7e89f86776":photo8.url,
"1575361204480-aadea25e6e68":photo9.url,
"1571019613454-1cb2f99b2d8b":photo10.url,
"1579952363873-27f3bade9f55":photo11.url,
"1608245449230-4ac19066d2d0":photo12.url,
"1518611012118-696072aa579a":photo13.url,
"1517649763962-0c623066013b":photo14.url,
"1521412644187-c49fa049e84d":photo15.url,
"1622279457486-62dcc4a431d6":photo16.url,
"1552674605-db6ffd4facb5":photo17.url,
"1541534741688-6078c6bfb5c5":photo18.url,
"1583454110551-21f2fa2afe61":photo19.url,
};

// Archivo central de contenido editable: contactos, fotos, videos, productos y patrocinadores.
// Reemplaza las fotos de Unsplash por fotos reales cambiando las URLs aquí.

export const u = (id: string, _w = 1200) => PHOTO_ASSETS[id] ?? "";

export const CONTACT = {
  whatsapp: "+56948425893",
  whatsappUrl: "https://wa.me/+56948425893",
  instagram: "@academiagedeones",
  instagramUrl: "https://www.instagram.com/academiagedeones",
  tiktokUrl: "https://www.tiktok.com/@academiagedeones",
  youtubeUrl: "https://www.youtube.com/@academiagedeones",
  address: "[DIRECCIÓN], [COMUNA], Chile",
  email: "[EMAIL]",
};

export const waLink = (text: string) =>
  `${CONTACT.whatsappUrl}?text=${encodeURIComponent(text)}`;

export type Rama = "Fútbol" | "Básquet Femenino" | "Gedeones Fit" | "Arqueros" | "Sábado familiar";

export const HERO_SLIDES = [
  { img: u("1574629810360-7efbbe195018", 1920), alt: "Niños jugando fútbol" },
  { img: u("1546519638-68e109498ffc", 1920), alt: "Jugadora de básquetbol" },
  { img: u("1534438327276-14e5300c3a48", 1920), alt: "Adultos en entrenamiento funcional" },
];

export const PHOTOS: { img: string; label: string; rama: Rama }[] = [
  { img: u("1431324155629-1a6deb1dec8d"), label: "Fútbol Sub 12", rama: "Fútbol" },
  { img: u("1519861531473-9200262188bf"), label: "Básquet Femenino", rama: "Básquet Femenino" },
  { img: u("1517836357463-d25dfeac3438"), label: "Gedeones Fit", rama: "Gedeones Fit" },
  { img: u("1551958219-acbc608c6377"), label: "Arqueros", rama: "Arqueros" },
  { img: u("1529900748604-07564a03e7a6"), label: "Sábado familiar", rama: "Sábado familiar" },
  { img: u("1607962837359-5e7e89f86776"), label: "Básquet Femenino", rama: "Básquet Femenino" },
  { img: u("1575361204480-aadea25e6e68"), label: "Fútbol Sub 10", rama: "Fútbol" },
  { img: u("1571019613454-1cb2f99b2d8b"), label: "Gedeones Fit", rama: "Gedeones Fit" },
  { img: u("1579952363873-27f3bade9f55"), label: "Fútbol Sub 14", rama: "Fútbol" },
  { img: u("1608245449230-4ac19066d2d0"), label: "Básquet Femenino", rama: "Básquet Femenino" },
  { img: u("1518611012118-696072aa579a"), label: "Gedeones Fit", rama: "Gedeones Fit" },
  { img: u("1517649763962-0c623066013b"), label: "Sábado familiar", rama: "Sábado familiar" },
];

export type LiveRama = "Fútbol" | "Básquet Femenino";
export const LIVE_FILTERS: ("Todas" | LiveRama)[] = ["Todas", "Fútbol", "Básquet Femenino"];

export type LiveVideo = {
  title: string;
  rama: LiveRama;
  thumb: string;
  date: string;
  youtubeId?: string;
  videoUrl?: string;
};

// GEDEONES LIVE: pega aquí youtubeId y videoUrl del video de YouTube.
// Si no tiene youtubeId, la tarjeta usa la imagen local y abre el canal.
export const VIDEOS: LiveVideo[] = [
  {
    youtubeId: "7wbw3bVNtJU",
    videoUrl: "https://www.youtube.com/watch?v=7wbw3bVNtJU",
    title: "Gedeones vs. E.F.F.C. · Mejores jugadas Sub 10",
    rama: "Fútbol",
    thumb: u("1574629810360-7efbbe195018", 1280),
    date: "[FECHA]",
  },
  {
    title: "Debut del Básquet Femenino · Partido amistoso",
    rama: "Básquet Femenino",
    thumb: u("1546519638-68e109498ffc", 640),
    date: "[FECHA]",
  },
  {
    youtubeId: "GD-QEhqM8VM",
    videoUrl: "https://www.youtube.com/watch?v=GD-QEhqM8VM",
    title: "Gedeones vs. E.F.F.C. · Mejores jugadas Sub 12",
    rama: "Fútbol",
    thumb: u("1431324155629-1a6deb1dec8d", 640),
    date: "[FECHA]",
  },
  {
    title: "Básquet Femenino · Fundamentos en acción",
    rama: "Básquet Femenino",
    thumb: u("1519861531473-9200262188bf", 640),
    date: "[FECHA]",
  },
];

export type Categoria = "Fútbol" | "Básquet" | "Fit" | "Accesorios";
export type Product = { id: string; name: string; desc: string; price: string; img: string; cat: Categoria; sizes: string[]; featured?: boolean };

export const PRODUCTS: Product[] = [
  { id: "camiseta-futbol", name: "Camiseta oficial de fútbol", desc: "Temporada 2027, tela respirable con escudo bordado.", price: "$[PRECIO]", img: u("1579952363873-27f3bade9f55", 800), cat: "Fútbol", sizes: ["6", "8", "10", "12", "14", "S", "M", "L", "XL"], featured: true },
  { id: "camiseta-basquet-fundadoras", name: "Camiseta Básquet Femenino · Edición Fundadoras", desc: "Edición limitada de la primera generación.", price: "$[PRECIO]", img: u("1607962837359-5e7e89f86776", 800), cat: "Básquet", sizes: ["10", "12", "14", "XS", "S", "M", "L"], featured: true },
  { id: "polera-fit", name: "Polera Gedeones Fit", desc: "Secado rápido para tus entrenamientos funcionales.", price: "$[PRECIO]", img: u("1571019613454-1cb2f99b2d8b", 800), cat: "Fit", sizes: ["S", "M", "L", "XL", "XXL"], featured: true },
  { id: "pack-poleron-botella", name: "Pack polerón + botella", desc: "Polerón de algodón y botella térmica del club.", price: "$[PRECIO]", img: u("1521412644187-c49fa049e84d", 800), cat: "Accesorios", sizes: ["S", "M", "L", "XL"], featured: true },
  { id: "short-futbol", name: "Short oficial de fútbol", desc: "Short azul marino de competencia.", price: "$[PRECIO]", img: u("1575361204480-aadea25e6e68", 800), cat: "Fútbol", sizes: ["6", "8", "10", "12", "14", "S", "M", "L"] },
  { id: "jockey", name: "Jockey Gedeones", desc: "Bordado naranjo, talla ajustable.", price: "$[PRECIO]", img: u("1622279457486-62dcc4a431d6", 800), cat: "Accesorios", sizes: ["Única"] },
];

export const SPONSORS_GOLD = ["[PATROCINADOR 1]", "[PATROCINADOR 2]", "[PATROCINADOR 3]"];
export const SPONSORS_COLLAB = ["[COLABORADOR 1]", "[COLABORADOR 2]", "[COLABORADOR 3]", "[COLABORADOR 4]", "[COLABORADOR 5]", "[COLABORADOR 6]"];

export type Discipline = {
  slug: "futbol" | "basquet-femenino" | "fit";
  to: "/futbol" | "/basquet-femenino" | "/fit";
  name: string; short: string; tagline: string; desc: string; long: string;
  days: string; place: string; img: string; isNew?: boolean;
  levels: { name: string; detail: string }[];
  schedule: { group: string; day: string; time: string }[];
  coaches: { name: string; role: string; img: string }[];
  rama: Rama[];
};

export const DISCIPLINES: Discipline[] = [
  {
    slug: "futbol", to: "/futbol", name: "Gedeones Fútbol", short: "Fútbol", tagline: "Sub 8 a Sub 14 · Femenino · Arqueros",
    desc: "Formación deportiva, competencia y torneos.",
    long: "Formamos futbolistas y personas. Trabajamos técnica, táctica y valores en un ambiente familiar, con participación en ligas y torneos durante toda la temporada.",
    days: "Lunes, miércoles y sábado", place: "Cancha sintética", img: u("1431324155629-1a6deb1dec8d", 1600),
    levels: [
      { name: "Sub 8 – Sub 10", detail: "Iniciación: coordinación, juego y amor por la pelota." },
      { name: "Sub 12 – Sub 14", detail: "Formación técnica y táctica, competencia en liga." },
      { name: "Fútbol femenino", detail: "Rama propia para niñas y jóvenes." },
      { name: "Arqueros", detail: "Entrenamiento específico de portería." },
    ],
    schedule: [
      { group: "Sub 8 – Sub 10", day: "Lunes y miércoles", time: "[HORA] – [HORA]" },
      { group: "Sub 12 – Sub 14", day: "Lunes y miércoles", time: "[HORA] – [HORA]" },
      { group: "Femenino", day: "Miércoles y sábado", time: "[HORA] – [HORA]" },
      { group: "Arqueros", day: "Sábado", time: "[HORA] – [HORA]" },
    ],
    coaches: [
      { name: "[NOMBRE ENTRENADOR]", role: "Director técnico", img: u("1552674605-db6ffd4facb5", 500) },
      { name: "[NOMBRE ENTRENADORA]", role: "Entrenadora fútbol femenino", img: u("1541534741688-6078c6bfb5c5", 500) },
      { name: "[NOMBRE ENTRENADOR]", role: "Preparador de arqueros", img: u("1583454110551-21f2fa2afe61", 500) },
    ],
    rama: ["Fútbol", "Arqueros"],
  },
  {
    slug: "basquet-femenino", to: "/basquet-femenino", name: "Gedeones Básquet Femenino", short: "Básquet Femenino", tagline: "Niñas y jóvenes de 10 a 18 años",
    desc: "Fundamentos técnicos, trabajo en equipo y proyección competitiva.",
    long: "Una rama nueva pensada para que niñas y jóvenes descubran el básquetbol, ganen confianza y compitan con identidad Gedeones.",
    days: "Martes y jueves", place: "Gimnasio techado", img: u("1546519638-68e109498ffc", 1600), isNew: true,
    levels: [
      { name: "Mini (10 – 12)", detail: "Fundamentos: bote, pase y lanzamiento." },
      { name: "Infantil (13 – 15)", detail: "Juego en equipo y lectura de partido." },
      { name: "Juvenil (16 – 18)", detail: "Proyección competitiva y torneos." },
    ],
    schedule: [
      { group: "Mini", day: "Martes y jueves", time: "[HORA] – [HORA]" },
      { group: "Infantil", day: "Martes y jueves", time: "[HORA] – [HORA]" },
      { group: "Juvenil", day: "Martes y jueves", time: "[HORA] – [HORA]" },
    ],
    coaches: [
      { name: "[NOMBRE ENTRENADORA]", role: "Head coach", img: u("1541534741688-6078c6bfb5c5", 500) },
      { name: "[NOMBRE ENTRENADOR]", role: "Asistente técnico", img: u("1583454110551-21f2fa2afe61", 500) },
    ],
    rama: ["Básquet Femenino"],
  },
  {
    slug: "fit", to: "/fit", name: "Gedeones Fit", short: "Gedeones Fit", tagline: "Funcional y HIIT para adultos",
    desc: "Funcional, HIIT, salud y resistencia para apoderados y público general, en paralelo al entrenamiento de los niños.",
    long: "Mientras tus hijos entrenan, tú también. Clases guiadas de funcional y HIIT para todos los niveles, con un sábado familiar para moverse juntos.",
    days: "Lunes a jueves + sábado familiar", place: "Zona funcional del club", img: u("1534438327276-14e5300c3a48", 1600), isNew: true,
    levels: [
      { name: "Inicial", detail: "Técnica básica y acondicionamiento." },
      { name: "Intermedio", detail: "Circuitos funcionales y fuerza." },
      { name: "HIIT", detail: "Alta intensidad para resistencia." },
      { name: "Sábado familiar", detail: "Padres, madres e hijos entrenando juntos." },
    ],
    schedule: [
      { group: "Funcional", day: "Lunes y miércoles", time: "[HORA] – [HORA]" },
      { group: "HIIT", day: "Martes y jueves", time: "[HORA] – [HORA]" },
      { group: "Sábado familiar", day: "Sábado", time: "[HORA] – [HORA]" },
    ],
    coaches: [
      { name: "[NOMBRE COACH]", role: "Coach funcional", img: u("1552674605-db6ffd4facb5", 500) },
      { name: "[NOMBRE COACH]", role: "Coach HIIT", img: u("1541534741688-6078c6bfb5c5", 500) },
    ],
    rama: ["Gedeones Fit", "Sábado familiar"],
  },
];
