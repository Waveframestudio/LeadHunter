import { HunterWorkspace } from "@/components/HunterWorkspace";

export default function HomePage() {
  const hasGooglePlacesKey = Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim());
  const defaultCountryCode = process.env.DEFAULT_COUNTRY_CODE?.trim() || "54";
  const isDev = process.env.NODE_ENV !== "production";
  const agencyUrl =
    process.env.NEXT_PUBLIC_AGENCY_URL?.trim() || "https://waveframe.com.ar/";

  return (
    <HunterWorkspace
      hasGooglePlacesKey={hasGooglePlacesKey}
      defaultCountryCode={defaultCountryCode}
      isDev={isDev}
      agencyUrl={agencyUrl}
    />
  );
}
