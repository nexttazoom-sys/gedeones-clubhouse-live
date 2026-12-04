import { describe, expect, it, vi } from "vitest";
import {
  buildSubmissionEmail,
  escapeHtml,
  sendSubmissionNotificationEmail,
} from "@/lib/submission-email";
import {
  buildExternalSubmissionBody,
  submitToExternalEndpoint,
} from "@/lib/form-transport";

describe("Notificación por correo (Resend) de formularios", () => {
  it("escapa HTML malicioso correctamente", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'ok'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;ok&#39;",
    );
  });

  it("construye correo de inscripción apuntando a academiagedeonescl@gmail.com con reply_to al apoderado", () => {
    const email = buildSubmissionEmail(
      {
        kind: "enrollment",
        payload: {
          apoderado: "Camila Soto",
          telefono: "+56 9 1234-5678",
          email: "camila@example.cl",
          disciplina: "Básquet Femenino",
          hijo: "Antonia",
          edad: "14",
          planFamilia: "Sí",
        },
      },
      { now: new Date("2026-12-03T23:45:00.000Z") },
    );

    expect(email.to).toEqual(["academiagedeonescl@gmail.com"]);
    expect(email.reply_to).toBe("camila@example.cl");
    expect(email.subject).toBe("Nueva inscripción · Básquet Femenino — Camila Soto");
    expect(email.text).toContain("Básquet Femenino");
    expect(email.text).toContain("Antonia");
    expect(email.text).toContain("14 años");
    expect(email.html).toContain("Camila Soto");
    expect(email.html).toContain("+56 9 1234-5678");
  });

  it("construye correo de patrocinador escapando HTML", () => {
    const email = buildSubmissionEmail({
      kind: "sponsor",
      payload: {
        empresa: "Deportes <Chile>",
        contacto: "Juan Pérez",
        email: "juan@deportes.cl",
        telefono: "+56987654321",
        mensaje: "Queremos apoyar al club",
      },
    });

    expect(email.to).toEqual(["academiagedeonescl@gmail.com"]);
    expect(email.reply_to).toBe("juan@deportes.cl");
    expect(email.subject).toBe("Nuevo patrocinador · Deportes <Chile> — Juan Pérez");
    expect(email.html).toContain("Deportes &lt;Chile&gt;");
    expect(email.html).not.toContain("Deportes <Chile>");
  });

  it("omite el envío sin lanzar error si falta RESEND_API_KEY", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn();

    const result = await sendSubmissionNotificationEmail(
      {
        kind: "enrollment",
        payload: {
          apoderado: "Rodrigo Pérez",
          telefono: "+56911223344",
          email: "rodrigo@example.cl",
          disciplina: "Gedeones Fit",
          hijo: "",
          edad: "",
          planFamilia: "No",
        },
      },
      { apiKey: "", fetchImpl: fetchMock as unknown as typeof fetch },
    );

    expect(result).toEqual({ sent: false, reason: "missing_api_key" });
    expect(fetchMock).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("envía POST a Resend con Bearer token y retorna { sent: true, id }", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "email_test_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const result = await sendSubmissionNotificationEmail(
      {
        kind: "enrollment",
        payload: {
          apoderado: "Elías Varas",
          telefono: "+56 9 4842-5893",
          email: "academiagedeonescl@gmail.com",
          disciplina: "Fútbol",
          hijo: "Mateo",
          edad: "10",
          planFamilia: "Sí",
        },
      },
      { apiKey: "re_test_key", fetchImpl: fetchMock as unknown as typeof fetch },
    );

    expect(result).toEqual({ sent: true, id: "email_test_123" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer re_test_key");
    const parsedBody = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    expect(parsedBody.to).toEqual(["academiagedeonescl@gmail.com"]);
    expect(parsedBody.subject).toContain("Fútbol");
  });

  it("maneja errores HTTP de Resend sin botar la solicitud principal", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(new Response("Unauthorized", { status: 401 }));

    const result = await sendSubmissionNotificationEmail(
      {
        kind: "sponsor",
        payload: {
          empresa: "Empresa Test",
          contacto: "Ana",
          email: "ana@empresa.cl",
          telefono: "+56912345678",
          mensaje: "",
        },
      },
      { apiKey: "re_invalid", fetchImpl: fetchMock as unknown as typeof fetch },
    );

    expect(result).toEqual({ sent: false, reason: "http_error", status: 401 });
    errSpy.mockRestore();
  });

  it("envía JSON estándar a un endpoint en otro hosting con token opcional", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    );
    const submission = {
      kind: "enrollment" as const,
      payload: {
        apoderado: "Camila Soto",
        telefono: "+56 9 1234-5678",
        email: "camila@example.cl",
        disciplina: "Básquet Femenino" as const,
        hijo: "Antonia",
        edad: "14",
        planFamilia: "Sí" as const,
      },
    };

    const body = buildExternalSubmissionBody(submission);
    expect(body.to).toBe("academiagedeonescl@gmail.com");
    expect(body.replyTo).toBe("camila@example.cl");
    expect(body.subject).toBe("Nueva inscripción · Básquet Femenino — Camila Soto");

    const res = await submitToExternalEndpoint(
      "https://mi-otro-hosting.cl/api/enviar-formulario.php",
      submission,
      { fetchImpl: fetchMock as unknown as typeof fetch, token: "secreto-123" },
    );

    expect(res).toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://mi-otro-hosting.cl/api/enviar-formulario.php");
    expect((init.headers as Record<string, string>)["X-Gedeones-Token"]).toBe("secreto-123");
    expect(JSON.parse(String(init.body))).toEqual(body);
  });

  it("lanza error claro cuando el hosting externo responde HTTP 500", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Error", { status: 500 }));
    await expect(
      submitToExternalEndpoint(
        "https://mi-otro-hosting.cl/api/enviar-formulario.php",
        {
          kind: "sponsor",
          payload: {
            empresa: "Empresa Test",
            contacto: "Ana",
            email: "ana@empresa.cl",
            telefono: "+56912345678",
            mensaje: "Hola",
          },
        },
        { fetchImpl: fetchMock as unknown as typeof fetch },
      ),
    ).rejects.toThrow("HTTP 500");
  });
});
