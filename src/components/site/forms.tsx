import { useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { waLink } from "@/config/site";
import { btnPrimary, btnOutline } from "./ui";

export const field = "min-h-11 w-full rounded-xl border border-input bg-deep px-4 py-3 text-foreground placeholder:text-mist/60 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

export function Field({ label, error, children, id }: { label: string; error?: string | undefined; children: ReactNode; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-xs font-bold uppercase tracking-wider text-mist">{label}</label>
      {children}
      {error && <p className="mt-1 text-sm text-orange-light" role="alert">{error}</p>}
    </div>
  );
}

export const DISCIPLINAS = ["Fútbol", "Básquet Femenino", "Gedeones Fit"] as const;

export const enrollSchema = z.object({
  apoderado: z.string().trim().min(2, "Ingresa tu nombre").max(100),
  telefono: z.string().trim().regex(/^\+?[0-9\s]{8,15}$/, "Ingresa un teléfono válido"),
  email: z.string().trim().email("Ingresa un email válido").max(255),
  disciplina: z.enum(DISCIPLINAS, { message: "Elige una disciplina" }),
  hijo: z.string().trim().max(100).optional(),
  edad: z.string().trim().max(3).optional(),
  planFamilia: z.enum(["Sí", "No"]),
});

type Errors = Partial<Record<string, string>>;

function collect(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
}

function Success({ title, text, wa }: { title: string; text: string; wa: string }) {
  return (
    <div className="rounded-[20px] border-t-4 border-orange bg-navy p-8 text-center" role="status">
      <CheckCircle2 className="mx-auto size-14 text-orange-light" />
      <h3 className="mt-4 text-4xl">{title}</h3>
      <p className="mx-auto mt-3 max-w-md text-mist">{text}</p>
      <a href={wa} target="_blank" rel="noreferrer" className={`${btnOutline} mt-6`}>Confirmar también por WhatsApp</a>
    </div>
  );
}

export function EnrollForm({ defaultDisciplina }: { defaultDisciplina?: (typeof DISCIPLINAS)[number] }) {
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<z.infer<typeof enrollSchema> | null>(null);
  const [disc, setDisc] = useState<string>(defaultDisciplina ?? "");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const r = enrollSchema.safeParse(collect(e.currentTarget));
    if (!r.success) {
      const errs: Errors = {};
      for (const i of r.error.issues) errs[String(i.path[0])] = i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setDone(r.data);
  };

  if (done)
    return (
      <Success
        title="¡Inscripción recibida!"
        text={`Gracias, ${done.apoderado}. Te contactaremos al ${done.telefono} para coordinar tu clase de prueba gratis de ${done.disciplina}.`}
        wa={waLink(`¡Hola Gedeones! Soy ${done.apoderado}. Quiero inscribirme en ${done.disciplina}${done.hijo ? ` (hijo/a: ${done.hijo}, ${done.edad ?? ""} años)` : ""}. Plan Familia: ${done.planFamilia}.`)}
      />
    );

  const kids = disc !== "Gedeones Fit";
  return (
    <form onSubmit={submit} noValidate className="grid gap-5 rounded-[20px] bg-navy p-6 sm:grid-cols-2 sm:p-8">
      <Field id="apoderado" label="Nombre del apoderado" error={errors["apoderado"]}><input id="apoderado" name="apoderado" className={field} autoComplete="name" /></Field>
      <Field id="telefono" label="Teléfono" error={errors["telefono"]}><input id="telefono" name="telefono" type="tel" placeholder="+56 9 [NUMERO]" className={field} autoComplete="tel" /></Field>
      <Field id="email" label="Email" error={errors["email"]}><input id="email" name="email" type="email" className={field} autoComplete="email" /></Field>
      <Field id="disciplina" label="Disciplina" error={errors["disciplina"]}>
        <select id="disciplina" name="disciplina" className={field} value={disc} onChange={(e) => setDisc(e.target.value)}>
          <option value="">Selecciona…</option>
          {DISCIPLINAS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </Field>
      <Field id="hijo" label={kids ? "Nombre del hijo o hija" : "Nombre del hijo o hija (si aplica)"} error={errors["hijo"]}><input id="hijo" name="hijo" className={field} /></Field>
      <Field id="edad" label="Edad del hijo o hija" error={errors["edad"]}><input id="edad" name="edad" inputMode="numeric" className={field} /></Field>
      <Field id="planFamilia" label="¿Quieres el Plan Familia?" error={errors["planFamilia"]}>
        <select id="planFamilia" name="planFamilia" className={field} defaultValue="Sí"><option>Sí</option><option>No</option></select>
      </Field>
      <div className="flex items-end"><button type="submit" className={`${btnPrimary} w-full`}>Enviar</button></div>
    </form>
  );
}

const sponsorSchema = z.object({
  empresa: z.string().trim().min(2, "Ingresa el nombre de la empresa").max(100),
  contacto: z.string().trim().min(2, "Ingresa tu nombre").max(100),
  email: z.string().trim().email("Ingresa un email válido").max(255),
  telefono: z.string().trim().regex(/^\+?[0-9\s]{8,15}$/, "Ingresa un teléfono válido"),
  plan: z.string().max(40),
  mensaje: z.string().trim().max(1000).optional(),
});

export function SponsorForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<z.infer<typeof sponsorSchema> | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const r = sponsorSchema.safeParse(collect(e.currentTarget));
    if (!r.success) {
      const errs: Errors = {};
      for (const i of r.error.issues) errs[String(i.path[0])] = i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setDone(r.data);
  };
  if (done)
    return <Success title="¡Gracias por tu interés!" text={`Te escribiremos a ${done.email} con la propuesta para ${done.empresa}.`} wa={waLink(`¡Hola Gedeones! Soy ${done.contacto} de ${done.empresa} y me interesa el plan ${done.plan} de patrocinio.`)} />;
  return (
    <form onSubmit={submit} noValidate className="grid gap-5 rounded-[20px] bg-navy p-6 sm:grid-cols-2 sm:p-8">
      <Field id="empresa" label="Empresa" error={errors["empresa"]}><input id="empresa" name="empresa" className={field} /></Field>
      <Field id="contacto" label="Nombre de contacto" error={errors["contacto"]}><input id="contacto" name="contacto" className={field} /></Field>
      <Field id="s-email" label="Email" error={errors["email"]}><input id="s-email" name="email" type="email" className={field} /></Field>
      <Field id="s-tel" label="Teléfono" error={errors["telefono"]}><input id="s-tel" name="telefono" type="tel" className={field} /></Field>
      <Field id="plan" label="Plan de interés">
        <select id="plan" name="plan" className={field}><option>Oro</option><option>Colaborador</option><option>Torneo</option><option>No lo sé aún</option></select>
      </Field>
      <div className="sm:col-span-2"><Field id="mensaje" label="Mensaje" error={errors["mensaje"]}><textarea id="mensaje" name="mensaje" rows={4} className={field} /></Field></div>
      <div className="sm:col-span-2"><button type="submit" className={btnPrimary}>Enviar</button></div>
    </form>
  );
}
