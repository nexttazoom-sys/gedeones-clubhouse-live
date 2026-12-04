import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { submissionSchema } from "./submission-schema";
import { sendSubmissionNotificationEmail } from "./submission-email";
import { submitToExternalEndpoint } from "./form-transport";
import type { Database } from "@/integrations/supabase/types";

export const submitClubForm = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => submissionSchema.parse(input))
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
    const key =
      process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) {
      throw new Error("No se pudo enviar. Intenta nuevamente o escríbenos por WhatsApp.");
    }

    const client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(
            typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
          );
          if (init?.headers) {
            new Headers(init.headers).forEach((value, headerKey) => headers.set(headerKey, value));
          }
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const payload: Record<string, string> = {};
    for (const [field, value] of Object.entries(data.payload)) {
      if (typeof value === "string") payload[field] = value;
    }

    const { error } = await client
      .from("club_submissions")
      .insert({ kind: data.kind, payload });

    if (error) {
      throw new Error("No se pudo guardar tu solicitud. Intenta nuevamente.");
    }

    const webhookUrl = process.env["SUBMISSIONS_WEBHOOK_URL"]?.trim();
    let webhookSent = false;
    if (webhookUrl) {
      try {
        const webhookToken = process.env["SUBMISSIONS_WEBHOOK_TOKEN"]?.trim();
        await submitToExternalEndpoint(
          webhookUrl,
          data,
          webhookToken ? { token: webhookToken } : undefined,
        );
        webhookSent = true;
      } catch {
        console.error("[submissions] No se pudo reenviar la solicitud al hosting externo.");
      }
    }

    const emailResult = await sendSubmissionNotificationEmail(data);
    return { success: true, emailSent: emailResult.sent, webhookSent };
  });
