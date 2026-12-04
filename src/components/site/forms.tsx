import { Button } from "@/components/ui/button";
import { useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { submitClubForm } from "@/lib/submissions.functions";
import { getExternalFormEndpoint, submitToExternalEndpoint } from "@/lib/form-transport";
import type { ClubSubmission } from "@/lib/submission-email";
import { enrollSchema, sponsorSchema, DISCIPLINAS } from "@/lib/submission-schema";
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

export { DISCIPLINAS, enrollSchema } from '@/lib/submission-schema';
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

  const save = useServerFn(submitClubForm);
  const externalEndpoint = getExternalFormEndpoint();
  const mutation = useMutation({
    mutationFn: (input: { data: ClubSubmission }) =>
      externalEndpoint
        ? submitToExternalEndpoint(externalEndpoint, input.data)
        : save(input),
  });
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
    mutation.mutate({data:{kind:"enrollment",payload:r.data}},{onSuccess:()=>setDone(r.data)});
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
      <Field id="telefono" label="Teléfono" error={errors["telefono"]}><input id="telefono" name="telefono" type="tel" placeholder="+56 9 1234 5678" className={field} autoComplete="tel" /></Field>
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
      <div className="flex items-end"><Button variant="unstyled" size="unstyled" type="submit" disabled={mutation.isPending} className={`${btnPrimary} w-full`}>{mutation.isPending?"Enviando…":"Enviar"}</Button></div>
      {mutation.isError&&<p role="alert" className="text-orange-light sm:col-span-2">No pudimos enviar tu solicitud. Intenta nuevamente o contáctanos por WhatsApp.</p>}
      <p className="text-xs text-mist sm:col-span-2">Al enviar autorizas al club a contactarte para gestionar esta solicitud. Tus datos no se publican.</p>
    </form>
  );
}

export function SponsorForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<z.infer<typeof sponsorSchema> | null>(null);
  const save = useServerFn(submitClubForm);
  const externalEndpoint = getExternalFormEndpoint();
  const mutation = useMutation({
    mutationFn: (input: { data: ClubSubmission }) =>
      externalEndpoint
        ? submitToExternalEndpoint(externalEndpoint, input.data)
        : save(input),
  });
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
    mutation.mutate({data:{kind:"sponsor",payload:r.data}},{onSuccess:()=>setDone(r.data)});
  };
  if (done)
    return <Success title="¡Gracias por tu interés!" text={`Te escribiremos a ${done.email} con la propuesta para ${done.empresa}.`} wa={waLink(`¡Hola Gedeones! Soy ${done.contacto} de ${done.empresa} y me interesa ser patrocinador del club.`)} />;
  return (
    <form onSubmit={submit} noValidate className="grid gap-5 rounded-[20px] bg-navy p-6 sm:grid-cols-2 sm:p-8">
      <Field id="empresa" label="Empresa" error={errors["empresa"]}><input id="empresa" name="empresa" className={field} /></Field>
      <Field id="s-contacto" label="Nombre de contacto" error={errors["contacto"]}><input id="s-contacto" name="contacto" className={field} /></Field>
      <Field id="s-email" label="Email" error={errors["email"]}><input id="s-email" name="email" type="email" className={field} /></Field>
      <Field id="s-tel" label="Teléfono" error={errors["telefono"]}><input id="s-tel" name="telefono" type="tel" placeholder="+56 9 1234 5678" autoComplete="tel" className={field} /></Field>
      <div className="sm:col-span-2"><Field id="mensaje" label="Mensaje" error={errors["mensaje"]}><textarea id="mensaje" name="mensaje" rows={4} className={field} /></Field></div>
      <div className="sm:col-span-2"><Button variant="unstyled" size="unstyled" type="submit" disabled={mutation.isPending} className={btnPrimary}>{mutation.isPending?"Enviando…":"Enviar"}</Button></div>
      {mutation.isError&&<p role="alert" className="text-orange-light sm:col-span-2">No pudimos enviar tu solicitud. Intenta nuevamente o contáctanos por WhatsApp.</p>}
      <p className="text-xs text-mist sm:col-span-2">Al enviar autorizas al club a contactarte para gestionar esta solicitud. Tus datos no se publican.</p>
    </form>
  );
}
