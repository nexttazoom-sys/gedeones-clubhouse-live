import { CONTACT } from "@/config/site";
import type { z } from "zod";
import type { submissionSchema } from "./submission-schema";

export type ClubSubmission = z.infer<typeof submissionSchema>;

const DEFAULT_FROM_EMAIL = "Club Deportivo Gedeones <onboarding@resend.dev>";
const RESEND_ENDPOINT = "https://api.resend.com/emails";

export type ResendEmailPayload = {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
  html: string;
};

export type EmailSendResult =
  | { sent: true; id: string }
  | { sent: false; reason: "missing_api_key" | "http_error" | "network_error"; status?: number };

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatChileTimestamp(date: Date): string {
  try {
    return new Intl.DateTimeFormat("es-CL", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "America/Santiago",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function buildRows(submission: ClubSubmission): Array<[string, string]> {
  if (submission.kind === "enrollment") {
    const p = submission.payload;
    const rows: Array<[string, string]> = [
      ["Disciplina", p.disciplina],
      ["Apoderado / Participante", p.apoderado],
      ["Teléfono", p.telefono],
      ["Email", p.email],
    ];
    if (p.hijo) rows.push(["Hijo o hija", p.hijo]);
    if (p.edad) rows.push(["Edad", `${p.edad} años`]);
    rows.push(["Plan Familia", p.planFamilia]);
    return rows;
  }

  const p = submission.payload;
  const rows: Array<[string, string]> = [
    ["Empresa", p.empresa],
    ["Nombre de contacto", p.contacto],
    ["Email", p.email],
    ["Teléfono", p.telefono],
  ];
  if (p.mensaje) rows.push(["Mensaje", p.mensaje]);
  return rows;
}

export function buildSubmissionEmail(
  submission: ClubSubmission,
  options?: { to?: string | undefined; from?: string | undefined; now?: Date | undefined },
): ResendEmailPayload {
  const to = (options?.to ?? CONTACT.email).trim();
  const from = (options?.from ?? DEFAULT_FROM_EMAIL).trim();
  const timestamp = formatChileTimestamp(options?.now ?? new Date());
  const rows = buildRows(submission);

  const isEnrollment = submission.kind === "enrollment";
  const subject = isEnrollment
    ? `Nueva inscripción · ${submission.payload.disciplina} — ${submission.payload.apoderado}`
    : `Nuevo patrocinador · ${submission.payload.empresa} — ${submission.payload.contacto}`;

  const heading = isEnrollment
    ? "Nueva inscripción desde la web"
    : "Nueva solicitud de patrocinio desde la web";

  const textLines = [
    heading,
    `Recibido: ${timestamp} (Chile)`,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "Puedes responder directamente a este correo para contactar al remitente.",
  ];

  const htmlRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-weight:700;color:#0f172a;width:190px;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;color:#1e293b;white-space:pre-line;">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <div style="background:#0a1628;padding:20px 24px;border-bottom:4px solid #f97316;">
        <p style="margin:0;color:#fb923c;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">Club Deportivo Gedeones</p>
        <h1 style="margin:6px 0 0;color:#ffffff;font-size:22px;line-height:1.25;">${escapeHtml(heading)}</h1>
        <p style="margin:6px 0 0;color:#cbd5e1;font-size:13px;">Recibido: ${escapeHtml(timestamp)} (hora de Chile)</p>
      </div>
      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tbody>${htmlRows}</tbody>
        </table>
        <p style="margin:20px 0 0;font-size:13px;color:#475569;">
          Responde directamente a este correo para escribir a <strong>${escapeHtml(submission.payload.email)}</strong>.
        </p>
      </div>
    </div>
  </body>
</html>`;

  return {
    from,
    to: [to],
    reply_to: submission.payload.email,
    subject,
    text: textLines.join("\n"),
    html,
  };
}

export async function sendSubmissionNotificationEmail(
  submission: ClubSubmission,
  options?: {
    apiKey?: string;
    to?: string;
    from?: string;
    fetchImpl?: typeof fetch;
    now?: Date;
  },
): Promise<EmailSendResult> {
  const apiKey = options?.apiKey ?? process.env["RESEND_API_KEY"];
  if (!apiKey) {
    console.warn("[submissions] RESEND_API_KEY no configurada; solicitud guardada solo en Supabase.");
    return { sent: false, reason: "missing_api_key" };
  }

  const email = buildSubmissionEmail(submission, {
    to: options?.to ?? process.env["SUBMISSIONS_TO_EMAIL"] ?? CONTACT.email,
    from: options?.from ?? process.env["RESEND_FROM_EMAIL"] ?? DEFAULT_FROM_EMAIL,
    now: options?.now,
  });

  const doFetch = options?.fetchImpl ?? fetch;

  try {
    const response = await doFetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(email),
    });

    if (!response.ok) {
      console.error(`[submissions] Resend respondió HTTP ${response.status} al notificar formulario.`);
      return { sent: false, reason: "http_error", status: response.status };
    }

    const body = (await response.json().catch(() => ({}))) as { id?: string };
    return { sent: true, id: body.id ?? "ok" };
  } catch {
    console.error("[submissions] Error de red al enviar notificación por Resend.");
    return { sent: false, reason: "network_error" };
  }
}
