import type { RawBusinessResult, SearchParams } from "./types";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Proveedor Demo realista para probar todo el circuito (captación, deduplicación,
 * clasificación de web, scoring, CRM y outreach) sin necesidad de API Key de Google.
 */
export async function searchDemoBusinesses(
  params: SearchParams
): Promise<RawBusinessResult[]> {
  const { niche, city, countryCode } = params;
  const maxResults = Math.min(Math.max(params.maxResults ?? 10, 1), 15);
  const citySlug = slugify(city);
  const nicheSlug = slugify(niche);
  const cc = countryCode.replace(/\D/g, "") || "54";
  const prefix = cc === "54" ? "+54 9 11" : `+${cc} 55`;

  const templates: Array<{
    suffix: string;
    street: string;
    phoneEnding: string;
    website: (slug: string) => string | null;
    rating: number;
    reviews: number;
  }> = [
    {
      suffix: "Centro",
      street: "Av. Principal 450",
      phoneEnding: "4821-3301",
      website: () => null,
      rating: 4.8,
      reviews: 64,
    },
    {
      suffix: "Studio",
      street: "Calle Belgrano 1280",
      phoneEnding: "5932-1140",
      website: (s) => `https://www.instagram.com/${s.replace(/-/g, "")}/`,
      rating: 4.6,
      reviews: 42,
    },
    {
      suffix: "Integral",
      street: "Av. San Martín 890",
      phoneEnding: "6104-7722",
      website: () => null,
      rating: 4.9,
      reviews: 118,
    },
    {
      suffix: "Norte",
      street: "Bv. Sarmiento 210",
      phoneEnding: "4450-9812",
      website: (s) => `https://linktr.ee/${s}`,
      rating: 4.3,
      reviews: 27,
    },
    {
      suffix: "Express",
      street: "Calle Mitre 635",
      phoneEnding: "3891-2045",
      website: () => null,
      rating: 4.1,
      reviews: 19,
    },
    {
      suffix: "Pro",
      street: "Av. Libertad 1540",
      phoneEnding: "5210-6634",
      website: (s) => `https://www.facebook.com/${s}`,
      rating: 4.5,
      reviews: 35,
    },
    {
      suffix: "Sur",
      street: "Calle Rivadavia 312",
      phoneEnding: "4902-8871",
      website: () => "http://neverssl.com",
      rating: 4.4,
      reviews: 51,
    },
    {
      suffix: "Premium",
      street: "Av. Colón 990",
      phoneEnding: "6780-1290",
      website: () => "https://example.com",
      rating: 4.7,
      reviews: 89,
    },
    {
      suffix: "Del Parque",
      street: "Pasaje Las Flores 78",
      phoneEnding: "5341-9023",
      website: () => null,
      rating: 3.9,
      reviews: 11,
    },
    {
      suffix: "Plus",
      street: "Av. Pellegrini 1120",
      phoneEnding: "4123-5567",
      website: (s) => `https://wa.me/${cc}91141235567?text=${s}`,
      rating: 4.7,
      reviews: 73,
    },
  ];

  return templates.slice(0, maxResults).map((tpl, idx) => {
    const businessName = `${niche} ${tpl.suffix}`;
    const slug = `${nicheSlug}-${slugify(tpl.suffix)}-${citySlug}`;
    return {
      placeId: `demo_${slug}_${idx + 1}`,
      businessName,
      niche,
      address: `${tpl.street}, ${city}`,
      city,
      phoneRaw: `${prefix} ${tpl.phoneEnding}`,
      websiteUrl: tpl.website(slug),
      googleRating: tpl.rating,
      googleReviewsCount: tpl.reviews,
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${businessName} ${city}`
      )}`,
    };
  });
}
