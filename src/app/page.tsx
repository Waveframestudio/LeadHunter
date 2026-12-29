import { HunterWorkspace } from "@/components/HunterWorkspace";

export default function HomePage() {
  const hasGooglePlacesKey = Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim());
  const defaultCountryCode = process.env.DEFAULT_COUNTRY_CODE?.trim() || "54";

  return (
    <HunterWorkspace
      hasGooglePlacesKey={hasGooglePlacesKey}
      defaultCountryCode={defaultCountryCode}
    />
  );
}
