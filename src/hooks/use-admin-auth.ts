export function useAdminAuth() {
  const signIn = async (
    _email: string,
    _password: string,
  ): Promise<{ ok: boolean; error?: string }> => ({
    ok: false,
    error:
      "El sitio corre en modo hosting independiente (sin base de datos externa). Edita productos y fotos en src/config/site.ts.",
  });

  const signOut = async () => {
    // Sin sesión externa en modo hosting estático
  };

  return {
    user: null as { email?: string } | null,
    isAdmin: false,
    isLoading: false,
    signIn,
    signOut,
  };
}
