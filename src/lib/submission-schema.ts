import { z } from "zod";

export const DISCIPLINAS = ["Fútbol", "Básquet Femenino", "Gedeones Fit"] as const;

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s()-]{8,20}$/, "Ingresa un teléfono válido")
  .refine((v) => {
    const digits = v.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }, "Ingresa un teléfono válido");

export const enrollSchema = z
  .object({
    apoderado: z.string().trim().min(2, "Ingresa tu nombre").max(100),
    telefono: phone,
    email: z.string().trim().email("Ingresa un email válido").max(255),
    disciplina: z.enum(DISCIPLINAS, { message: "Elige una disciplina" }),
    hijo: z.string().trim().max(100).optional(),
    edad: z.string().trim().max(3).optional(),
    planFamilia: z.enum(["Sí", "No"]),
  })
  .superRefine((d, ctx) => {
    if (d.disciplina !== "Gedeones Fit") {
      if (!d.hijo || d.hijo.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["hijo"],
          message: "Ingresa el nombre del hijo o hija",
        });
      }
      const n = Number(d.edad);
      if (!d.edad || !Number.isInteger(n) || n < 1 || n > 18) {
        ctx.addIssue({
          code: "custom",
          path: ["edad"],
          message: "Ingresa una edad válida (1 a 18 años)",
        });
      } else if (d.disciplina === "Básquet Femenino" && (n < 10 || n > 18)) {
        ctx.addIssue({
          code: "custom",
          path: ["edad"],
          message: "Básquet Femenino es para niñas y jóvenes de 10 a 18 años",
        });
      }
    }
  });

export const sponsorSchema = z.object({
  empresa: z.string().trim().min(2, "Ingresa el nombre de la empresa").max(100),
  contacto: z.string().trim().min(2, "Ingresa tu nombre").max(100),
  email: z.string().trim().email("Ingresa un email válido").max(255),
  telefono: phone,
  mensaje: z.string().trim().max(1000).optional(),
});

export const submissionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("enrollment"), payload: enrollSchema }),
  z.object({ kind: z.literal("sponsor"), payload: sponsorSchema }),
]);
