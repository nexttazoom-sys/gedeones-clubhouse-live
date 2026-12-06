import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const submitMock = vi.fn();

beforeAll(() => {
  class MockIntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-router")>(
    "@tanstack/react-router",
  );
  return {
    ...actual,
    Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
      <a href={to} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return {
    ...actual,
    useServerFn: (fn: unknown) => {
      if (fn && typeof fn === "function" && String(fn).includes("facebook")) {
        return vi.fn().mockResolvedValue({ configured: false, albums: [] });
      }
      return submitMock;
    },
  };
});

import { DisciplinePage } from "@/components/site/DisciplinePage";
import { routeTree } from "@/routeTree.gen";
import { Route as BasquetRoute } from "@/routes/basquet-femenino";
import { Route as FitRoute } from "@/routes/fit";
import { Route as FutbolRoute } from "@/routes/futbol";

function renderWithQuery(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  submitMock.mockReset();
  submitMock.mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
});

describe("Prueba funcional: Básquet Femenino, Gedeones Fit y regresión Fútbol/Galería", () => {
  it("/basquet-femenino: oculta Entrenadores/Galería, mantiene orden/fondos/ancla y completa flujo de inscripción", async () => {
    const BasquetPage = BasquetRoute.options.component!;
    const { container, getByLabelText, getByRole, findByRole, queryByRole } =
      renderWithQuery(<BasquetPage />);
    const html = container.innerHTML;

    // 1. Ausencia total en DOM de secciones ocultas, marcadores y campo Plan Familia
    expect(html).not.toContain("Entrenadores");
    expect(html).not.toContain("Galería");
    expect(html).not.toContain("[NOMBRE ENTRENADORA]");
    expect(html).not.toContain("[NOMBRE ENTRENADOR]");
    expect(html).not.toContain("Head coach");
    expect(html).not.toContain("Asistente técnico");
    expect(html).not.toContain("Ver todo →");
    expect(html).not.toContain("¿Quieres el Plan Familia?");
    expect(container.querySelector("#planFamilia")).toBeNull();

    // 2. Orden exacto de secciones y alternancia de fondos entre Horarios e Inscripción
    const sections = Array.from(container.querySelectorAll("section"));
    const headings = sections.map((s) => s.querySelector("h1, h2")?.textContent?.trim());
    expect(headings).toEqual([
      "Gedeones Básquet Femenino",
      "Fundamentos técnicos, trabajo en equipo y proyección competitiva.",
      "Categorías y niveles",
      "Pronto a comenzar",
      "Déjanos tus datos y te avisamos",
    ]);

    const horarios = sections[3];
    const inscripcion = sections[4];
    expect(horarios?.id).toBe("horarios");
    expect(inscripcion?.id).toBe("inscripcion");
    expect(horarios?.className).not.toContain("bg-navy");
    expect(inscripcion?.className).toContain("bg-navy/40");

    // 3. Ancla del hero apunta a #inscripcion
    const heroCta = container.querySelector('a[href="#inscripcion"]');
    expect(heroCta).not.toBeNull();
    expect(container.querySelector("#inscripcion")).not.toBeNull();

    // 4. Validación de error: edad fuera de rango (8 años) no envía al servidor
    fireEvent.change(getByLabelText("Nombre del apoderado"), { target: { value: "Camila Soto" } });
    fireEvent.change(getByLabelText("Teléfono"), { target: { value: "+56987654321" } });
    fireEvent.change(getByLabelText("Email"), { target: { value: "camila@example.cl" } });
    fireEvent.change(getByLabelText("Nombre del hijo o hija"), { target: { value: "Antonia" } });
    fireEvent.change(getByLabelText("Edad del hijo o hija"), { target: { value: "8" } });
    fireEvent.click(getByRole("button", { name: "Enviar" }));

    expect(queryByRole("alert")).not.toBeNull();
    expect(submitMock).not.toHaveBeenCalled();

    // 5. Envío válido con edad dentro de rango (14 años)
    fireEvent.change(getByLabelText("Edad del hijo o hija"), { target: { value: "14" } });
    fireEvent.click(getByRole("button", { name: "Enviar" }));

    const status = await findByRole("status");
    expect(status.textContent).toContain("¡Inscripción recibida!");
    expect(status.textContent).toContain("Camila Soto");
    expect(status.textContent).toContain("Básquet Femenino");
    const waAnchor = status.querySelector("a");
    expect(waAnchor?.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/56948425893\?text=/);
    const waUrl = new URL(waAnchor!.getAttribute("href")!);
    expect(waUrl.pathname).toBe("/56948425893");
    expect(waUrl.searchParams.get("text")).toContain("Camila Soto");
    expect(waUrl.searchParams.get("text")).toContain("Básquet Femenino");
    expect(waUrl.searchParams.get("text")).toContain("+56987654321");
    expect(submitMock).toHaveBeenCalledTimes(1);
    expect(submitMock.mock.calls[0]?.[0]).toEqual({
      data: {
        kind: "enrollment",
        payload: expect.objectContaining({
          apoderado: "Camila Soto",
          disciplina: "Básquet Femenino",
          hijo: "Antonia",
          edad: "14",
        }),
      },
    });
  });

  it("/fit: oculta Entrenadores/Galería, mantiene categorías/orden/ancla y completa inscripción sin datos de hijos", async () => {
    const FitPage = FitRoute.options.component!;
    const { container, getByLabelText, getByRole, findByRole } = renderWithQuery(<FitPage />);
    const html = container.innerHTML;

    // 1. Ausencia total en DOM de secciones ocultas y marcadores
    expect(html).not.toContain("Entrenadores");
    expect(html).not.toContain("Galería");
    expect(html).not.toContain("[NOMBRE COACH]");
    expect(html).not.toContain("Coach funcional");
    expect(html).not.toContain("Coach HIIT");
    expect(html).not.toContain("Ver todo →");

    // 2. Categorías intactas + orden de secciones y alternancia de fondos
    expect(html).toContain("Inicial");
    expect(html).toContain("Intermedio");
    expect(html).toContain("HIIT");
    expect(html).toContain("Sábado familiar");

    const sections = Array.from(container.querySelectorAll("section"));
    const headings = sections.map((s) => s.querySelector("h1, h2")?.textContent?.trim());
    expect(headings).toEqual([
      "Gedeones Fit",
      "Funcional, HIIT, salud y resistencia para apoderados y público general, en paralelo al entrenamiento de los niños.",
      "Categorías y niveles",
      "Pronto a comenzar",
      "Déjanos tus datos y te avisamos",
    ]);

    const horarios = sections[3];
    const inscripcion = sections[4];
    expect(horarios?.id).toBe("horarios");
    expect(inscripcion?.id).toBe("inscripcion");
    expect(horarios?.className).not.toContain("bg-navy");
    expect(inscripcion?.className).toContain("bg-navy/40");
    expect(container.querySelector('a[href="#inscripcion"]')).not.toBeNull();

    // 3. Envío válido en Gedeones Fit sin nombre ni edad de hijo
    fireEvent.change(getByLabelText("Nombre del apoderado"), { target: { value: "Rodrigo Pérez" } });
    fireEvent.change(getByLabelText("Teléfono"), { target: { value: "+56911223344" } });
    fireEvent.change(getByLabelText("Email"), { target: { value: "rodrigo@example.cl" } });
    fireEvent.click(getByRole("button", { name: "Enviar" }));

    const status = await findByRole("status");
    expect(status.textContent).toContain("¡Inscripción recibida!");
    expect(status.textContent).toContain("Rodrigo Pérez");
    expect(status.textContent).toContain("Gedeones Fit");
    await waitFor(() => expect(submitMock).toHaveBeenCalledTimes(1));
    expect(submitMock.mock.calls[0]?.[0]).toEqual({
      data: {
        kind: "enrollment",
        payload: expect.objectContaining({
          apoderado: "Rodrigo Pérez",
          disciplina: "Gedeones Fit",
          hijo: "",
          edad: "",
        }),
      },
    });
  });

  it("/futbol oculta Entrenadores del DOM, mantiene Horarios de Fútbol y muestra álbumes de Facebook", () => {
    const searchSpy = vi.spyOn(FutbolRoute, "useSearch").mockReturnValue({});
    const navSpy = vi.spyOn(FutbolRoute, "useNavigate").mockReturnValue(vi.fn());
    try {
      const FutbolPage = FutbolRoute.options.component!;
      const { container } = renderWithQuery(<FutbolPage />);
      const html = container.innerHTML;

      expect(html).toContain("Horarios de Fútbol");
      expect(html).not.toContain("Entrenadores");
      expect(html).not.toContain("[NOMBRE ENTRENADOR]");
      expect(html).not.toContain("[NOMBRE ENTRENADORA]");
      expect(html).not.toContain("Director técnico");
      expect(html).not.toContain("Preparador de arqueros");
      expect(html).toContain("Galería");
      expect(container.querySelector("iframe")?.getAttribute("src")).toBe(
        "https://widgets.sociablekit.com/facebook-photo-album-single/iframe/25734071",
      );
      expect(container.querySelector('a[href="/galeria"]')).not.toBeNull();

      // Verifica orden: Horarios -> Galería -> Inscripción
      const sections = Array.from(container.querySelectorAll("section"));
      const horariosIdx = sections.findIndex((s) => s.id === "horarios");
      const inscripcionIdx = sections.findIndex((s) => s.id === "inscripcion");
      expect(horariosIdx).toBeGreaterThan(-1);
      expect(inscripcionIdx).toBe(horariosIdx + 2);
    } finally {
      searchSpy.mockRestore();
      navSpy.mockRestore();
    }
  });

  it("reversibilidad independiente: reactivar una sección en una disciplina no afecta la otra", () => {
    const { container: basquetCoaches } = renderWithQuery(
      <DisciplinePage slug="basquet-femenino" showCoaches showGallery={false} />,
    );
    expect(basquetCoaches.innerHTML).toContain("Entrenadores");
    expect(basquetCoaches.innerHTML).toContain("Head coach");
    expect(basquetCoaches.innerHTML).toContain("Asistente técnico");
    expect(basquetCoaches.innerHTML).not.toContain("Galería");
    expect(basquetCoaches.innerHTML).not.toContain("Ver todo →");
    cleanup();

    const { container: fitGallery } = renderWithQuery(
      <DisciplinePage slug="fit" showCoaches={false} showGallery />,
    );
    expect(fitGallery.innerHTML).not.toContain("Entrenadores");
    expect(fitGallery.innerHTML).not.toContain("Coach funcional");
    expect(fitGallery.innerHTML).toContain("Galería");
    expect(fitGallery.innerHTML).toContain("Ver todo →");
    const galleryImgs = fitGallery.querySelectorAll('img[alt="Gedeones Fit"], img[alt="Sábado familiar"]');
    expect(galleryImgs.length).toBe(5);
  });

  it("ruteo: /basquet-femenino, /fit, /futbol y /galeria resuelven sus rutas correctamente", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });
    for (const path of ["/basquet-femenino", "/fit", "/futbol", "/galeria", "/admin/galeria"]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).toBe(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("formularios: acepta teléfonos chilenos con guiones/paréntesis, rechaza cadenas sin dígitos y resetea disciplina al navegar", async () => {
    const { rerender, getByLabelText, getByRole, findByRole } = renderWithQuery(
      <DisciplinePage slug="futbol" />,
    );
    expect((getByLabelText("Disciplina") as HTMLSelectElement).value).toBe("Fútbol");

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <DisciplinePage slug="fit" showCoaches={false} showGallery={false} />
      </QueryClientProvider>,
    );
    expect((getByLabelText("Disciplina") as HTMLSelectElement).value).toBe("Gedeones Fit");

    fireEvent.change(getByLabelText("Nombre del apoderado"), { target: { value: "Paula Rojas" } });
    fireEvent.change(getByLabelText("Teléfono"), { target: { value: "--------" } });
    fireEvent.change(getByLabelText("Email"), { target: { value: "paula@example.cl" } });
    fireEvent.click(getByRole("button", { name: "Enviar" }));
    expect(submitMock).not.toHaveBeenCalled();

    fireEvent.change(getByLabelText("Teléfono"), { target: { value: "+56 9 1234-5678" } });
    fireEvent.click(getByRole("button", { name: "Enviar" }));

    const status = await findByRole("status");
    expect(status.textContent).toContain("¡Inscripción recibida!");
    expect(submitMock).toHaveBeenCalledTimes(1);
    expect(submitMock.mock.calls[0]?.[0]).toEqual({
      data: {
        kind: "enrollment",
        payload: expect.objectContaining({
          apoderado: "Paula Rojas",
          telefono: "+56 9 1234-5678",
          disciplina: "Gedeones Fit",
        }),
      },
    });
  });
});
