export interface HorarioFutbolSlot {
  category: string;
  time: string;
  label: string;
}

export interface HorarioFutbolDia {
  day: string;
  slots: HorarioFutbolSlot[];
}

export const HORARIOS_FUTBOL_LUGAR = "Cancha sintética";
export const HORARIOS_FUTBOL_NOTA = "Sub 14 y Fútbol Femenino: horarios por confirmar.";

export const HORARIOS_FUTBOL: HorarioFutbolDia[] = [
  {
    day: "Lunes",
    slots: [
      { category: "Sub 8 – Sub 10", time: "17:30", label: "17:30 h" },
      { category: "Sub 12 · Arqueros", time: "18:30", label: "18:30 h" },
    ],
  },
  {
    day: "Miércoles",
    slots: [
      { category: "Sub 8 – Sub 10", time: "17:30", label: "17:30 h" },
      { category: "Sub 12 · Arqueros", time: "18:30", label: "18:30 h" },
    ],
  },
  {
    day: "Sábado",
    slots: [
      { category: "Sub 8 – Sub 10", time: "09:30", label: "09:30 h" },
      { category: "Sub 12 · Arqueros", time: "10:30", label: "10:30 h" },
    ],
  },
];
