import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { container } from "@/components/site/ui";

/**
 * Guardia UX para rutas /admin/*: consulta el rol real en backend (`has_role`).
 * La seguridad efectiva siempre la imponen las políticas RLS de PostgreSQL y Storage.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, isLoading } = useAdminAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      void navigate({
        to: "/admin/login",
        search: { motivo: "acceso" },
        replace: true,
      });
    }
  }, [isAdmin, isLoading, navigate]);

  if (isLoading || !isAdmin) {
    return (
      <section className={`${container} pt-44 pb-20`}>
        <Skeleton className="h-12 w-64 bg-navy" />
        <Skeleton className="mt-6 h-64 w-full rounded-[20px] bg-navy" />
      </section>
    );
  }

  return <>{children}</>;
}
