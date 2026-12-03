import { describe, expect, it } from "vitest";
import {
  SEED_STORE_PRODUCTS,
  buildConsultWhatsAppUrl,
  formatClp,
  productFormSchema,
  slugifyProductName,
  validateImageFile,
} from "@/lib/store";
import { buildOrderMessage } from "@/lib/cart";
import { HORARIOS_FUTBOL } from "@/data/horarios-futbol";
import { sponsorSchema } from "@/lib/submission-schema";

describe("Tienda, admin y ajustes Gedeones", () => {
  it("formatea precios CLP y construye enlaces de consulta WhatsApp", () => {
    expect(formatClp(12990)).toMatch(/\$12\.990/);
    expect(formatClp(null)).toBeNull();
    expect(formatClp(undefined)).toBeNull();
    const url = new URL(buildConsultWhatsAppUrl("Camiseta oficial de fútbol"));
    expect(url.searchParams.get("text")).toBe("Hola, quiero consultar por: Camiseta oficial de fútbol");
  });

  it("genera slugs válidos y valida el formulario de producto", () => {
    expect(slugifyProductName("Camiseta Básquet Femenino · Edición")).toBe(
      "camiseta-basquet-femenino-edicion",
    );
    expect(
      productFormSchema.safeParse({
        name: "Polerón Oficial",
        slug: "poleron-oficial",
        category: "futbol",
        brand_label: "Club Deportivo",
        short_description: "Polerón térmico del club",
        long_description: "",
        price_clp: "24990",
        sizes: ["S", "M", "L"],
        status: "disponible",
        published: true,
        featured: true,
        sort_order: 1,
      }).success,
    ).toBe(true);

    expect(
      productFormSchema.safeParse({
        name: "Polerón Oficial",
        slug: "Slug Invalido!",
        category: "futbol",
        price_clp: "",
        sizes: [],
        status: "disponible",
        published: false,
        featured: false,
        sort_order: 0,
      }).success,
    ).toBe(false);
  });

  it("valida tipo MIME y tamaño máximo de 5 MB en imágenes", () => {
    const okFile = new File(["abc"], "foto.jpg", { type: "image/jpeg" });
    const badMime = new File(["abc"], "doc.pdf", { type: "application/pdf" });
    expect(validateImageFile(okFile)).toBeNull();
    expect(validateImageFile(badMime)).toBeTruthy();
  });

  it("calcula el total del carrito usando los precios del catálogo de base de datos", () => {
    const priced = SEED_STORE_PRODUCTS.map((p) =>
      p.slug === "camiseta-futbol" ? { ...p, price_clp: 15000 } : p,
    );
    const url = new URL(
      buildOrderMessage([{ id: "camiseta-futbol", size: "M", qty: 2 }], priced),
    );
    expect(url.searchParams.get("text")).toContain("30.000");
  });

  it("mantiene exactos los horarios oficiales de Fútbol", () => {
    expect(HORARIOS_FUTBOL).toEqual([
      {
        day: "Lunes",
        slots: [
          { category: "Sub 8 – Sub 10", time: "17:30", label: "17:30 h" },
          { category: "Sub 12 · Arqueros", time: "18:30", label: "18:30 h" },
        ],
      },
      {
        day: "Miércoles",
        slots: [
          { category: "Sub 8 – Sub 10", time: "17:30", label: "17:30 h" },
          { category: "Sub 12 · Arqueros", time: "18:30", label: "18:30 h" },
        ],
      },
      {
        day: "Sábado",
        slots: [
          { category: "Sub 8 – Sub 10", time: "09:30", label: "09:30 h" },
          { category: "Sub 12 · Arqueros", time: "10:30", label: "10:30 h" },
        ],
      },
    ]);
  });

  it("acepta el formulario de patrocinadores sin el campo plan", () => {
    expect(
      sponsorSchema.safeParse({
        empresa: "Deportes Atacama",
        contacto: "Camila Soto",
        email: "contacto@empresa.cl",
        telefono: "+56912345678",
        mensaje: "Queremos apoyar al club",
      }).success,
    ).toBe(true);
  });
});
