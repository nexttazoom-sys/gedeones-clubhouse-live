import { CONTACT, FORM_CONFIG } from "@/config/site";
import type { ClubSubmission } from "./submission-email";

export type ExternalSubmissionBody = {
  kind: ClubSubmission["kind"];
  to: string;
  subject: string;
  replyTo: string;
  payload: ClubSubmission["payload"];
};

export function getExternalFormEndpoint(): string {
  const fromEnv =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env["VITE_FORM_ENDPOINT_URL"] as string | undefined)
      : undefined;
  return (fromEnv || FORM_CONFIG.externalEndpointUrl || "").trim();
}

export function buildExternalSubmissionBody(submission: ClubSubmission): ExternalSubmissionBody {
  const subject =
    submission.kind === "enrollment"
      ? `Nueva inscripción · ${submission.payload.disciplina} — ${submission.payload.apoderado}`
      : `Nuevo patrocinador · ${submission.payload.empresa} — ${submission.payload.contacto}`;

  return {
    kind: submission.kind,
    to: CONTACT.email,
    subject,
    replyTo: submission.payload.email,
    payload: submission.payload,
  };
}

export async function submitToExternalEndpoint(
  endpointUrl: string,
  submission: ClubSubmission,
  options?: { fetchImpl?: typeof fetch; token?: string },
): Promise<{ success: true }> {
  const doFetch = options?.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (options?.token) {
    headers["X-Gedeones-Token"] = options.token;
  }

  const response = await doFetch(endpointUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(buildExternalSubmissionBody(submission)),
  });

  if (!response.ok) {
    throw new Error(`No se pudo enviar al hosting externo (HTTP ${response.status}).`);
  }

  return { success: true };
}
