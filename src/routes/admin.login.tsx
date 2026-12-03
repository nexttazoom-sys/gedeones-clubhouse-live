import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { field } from "@/components/site/forms";
import { btnPrimary, container, eyebrow } from "@/components/site/ui";
import { useAdminAuth } from "@/hooks/use-admin-auth";

export const Route = createFileRoute("/admin/login")({
  validateSearch: (s: Record<string, unknown>): { motivo?: string } =>
    typeof s["motivo"] === "string" ? { motivo: s["motivo"] } : {},
  head: () => ({
    meta: [
      { title: "Acceso administración | Gedeones" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { motivo } = Route.useSearch();
  const navigate = useNavigate();
  const { isAdmin, isLoading, signIn } = useAdminAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    motivo === "acceso" ? "No tienes acceso" : null,
  );

  useEffect(() => {
    if (!isLoading && isAdmin) {
      void navigate({ to: "/admin/tienda", replace: true });
    }
  }, [isAdmin, isLoading, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg("Correo o contraseña incorrectos");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Correo o contraseña incorrectos");
      return;
    }
    void navigate({ to: "/admin/tienda", replace: true });
  };

  return (
    <section className={`${container} flex min-h-[75svh] items-center justify-center pt-40 pb-20`}>
      <div className="w-full max-w-md rounded-[20px] border border-border bg-navy p-8">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-deep text-orange-light">
            <Lock className="size-5" aria-hidden />
          </span>
          <div>
            <p className={eyebrow}>Acceso restringido</p>
            <h1 className="mt-1 text-3xl sm:text-4xl">Administración</h1>
          </div>
        </div>

        <p className="mt-4 text-sm text-mist">
          Inicia sesión con tu cuenta autorizada del Club Deportivo Gedeones para gestionar la
          tienda.
        </p>

        {errorMsg && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-orange/40 bg-deep px-4 py-3 text-sm text-orange-light"
          >
            {errorMsg}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist"
            >
              Correo electrónico
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist"
            >
              Contraseña
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
          </div>

          <Button
            type="submit"
            variant="unstyled"
            size="unstyled"
            disabled={submitting}
            className={`${btnPrimary} mt-2 w-full`}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Ingresando…
              </>
            ) : (
              "Ingresar"
            )}
          </Button>
        </form>
      </div>
    </section>
  );
}
