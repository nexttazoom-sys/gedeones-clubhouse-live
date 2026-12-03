import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { checkIsAdminUser } from "@/lib/store-api";

export function useAdminAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function syncSession(currentUser: User | null) {
      if (!active) return;
      setUser(currentUser);
      if (!currentUser) {
        setIsAdmin(false);
        setIsLoading(false);
        return;
      }
      try {
        const allowed = await checkIsAdminUser(currentUser.id);
        if (active) setIsAdmin(allowed);
      } catch {
        if (active) setIsAdmin(false);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void supabase.auth.getSession().then(({ data }) => {
      void syncSession(data.session?.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoading(true);
      void syncSession(session?.user ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      return { ok: false, error: "Correo o contraseña incorrectos" };
    }

    const allowed = await checkIsAdminUser(data.user.id);
    if (!allowed) {
      await supabase.auth.signOut();
      return { ok: false, error: "No tienes acceso" };
    }

    setUser(data.user);
    setIsAdmin(true);
    return { ok: true };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setIsAdmin(false);
  };

  return { user, isAdmin, isLoading, signIn, signOut };
}
