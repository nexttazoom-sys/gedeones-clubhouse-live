import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, cleanup } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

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
    useServerFn: () => vi.fn(),
  };
});

import { DisciplinePage } from "@/components/site/DisciplinePage";
import { Route as BasquetRoute } from "@/routes/basquet-femenino";
import { Route as FitRoute } from "@/routes/fit";
import { Route as FutbolRoute } from "@/routes/futbol";

function renderWithQuery(ui: ReactNode) {
  const queryClient = new QueryClient();
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

afterEach(() => {
  cleanup();
});

describe("Visibilidad reversible de Entrenadores y Galería", () => {
  it("/basquet-femenino oculta Entrenadores y Galería del DOM y mantiene el orden y ancla #inscripcion", () => {
    const BasquetPage = BasquetRoute.options.component!;
    const { container } = renderWithQuery(<BasquetPage />);
    const html = container.innerHTML;

    expect(html).not.toContain("Entrenadores");
    expect(html).not.toContain("Galería");
    expect(html).not.toContain("[NOMBRE ENTRENADORA]");
    expect(html).not.toContain("[NOMBRE ENTRENADOR]");
    expect(html).not.toContain("Head coach");
    expect(html).not.toContain("Asistente técnico");
    expect(html).not.toContain("Ver todo →");

    const sections = Array.from(container.querySelectorAll("section"));
    const horariosIdx = sections.findIndex((s) => s.id === "horarios");
    const inscripcionIdx = sections.findIndex((s) => s.id === "inscripcion");
    expect(horariosIdx).toBeGreaterThan(-1);
    expect(inscripcionIdx).toBe(horariosIdx + 1);
    expect(container.querySelector('a[href="#inscripcion"]')).not.toBeNull();
  });

  it("/fit oculta Entrenadores y Galería del DOM y mantiene el orden y ancla #inscripcion", () => {
    const FitPage = FitRoute.options.component!;
    const { container } = renderWithQuery(<FitPage />);
    const html = container.innerHTML;

    expect(html).not.toContain("Entrenadores");
    expect(html).not.toContain("Galería");
    expect(html).not.toContain("[NOMBRE COACH]");
    expect(html).not.toContain("Coach funcional");
    expect(html).not.toContain("Coach HIIT");
    expect(html).not.toContain("Ver todo →");

    const sections = Array.from(container.querySelectorAll("section"));
    const horariosIdx = sections.findIndex((s) => s.id === "horarios");
    const inscripcionIdx = sections.findIndex((s) => s.id === "inscripcion");
    expect(horariosIdx).toBeGreaterThan(-1);
    expect(inscripcionIdx).toBe(horariosIdx + 1);
    expect(container.querySelector('a[href="#inscripcion"]')).not.toBeNull();
  });

  it("/futbol mantiene Entrenadores y Galería intactas", () => {
    const FutbolPage = FutbolRoute.options.component!;
    const { container } = renderWithQuery(<FutbolPage />);
    const html = container.innerHTML;

    expect(html).toContain("Entrenadores");
    expect(html).toContain("Galería");
    expect(html).toContain("Ver todo →");
  });

  it("permite reactivar Entrenadores o Galería de forma independiente por props", () => {
    const { container: onlyCoaches } = renderWithQuery(
      <DisciplinePage slug="basquet-femenino" showCoaches showGallery={false} />,
    );
    expect(onlyCoaches.innerHTML).toContain("Entrenadores");
    expect(onlyCoaches.innerHTML).toContain("Head coach");
    expect(onlyCoaches.innerHTML).not.toContain("Galería");
    expect(onlyCoaches.innerHTML).not.toContain("Ver todo →");
    cleanup();

    const { container: onlyGallery } = renderWithQuery(
      <DisciplinePage slug="fit" showCoaches={false} showGallery />,
    );
    expect(onlyGallery.innerHTML).not.toContain("Entrenadores");
    expect(onlyGallery.innerHTML).not.toContain("Coach funcional");
    expect(onlyGallery.innerHTML).toContain("Galería");
    expect(onlyGallery.innerHTML).toContain("Ver todo →");
  });
});
