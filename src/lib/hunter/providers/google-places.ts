import type { RawBusinessResult, SearchParams } from "./types";

interface GooglePlaceItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  internationalPhoneNumber?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  primaryTypeDisplayName?: { text?: string };
}

interface GooglePlacesSearchResponse {
  places?: GooglePlaceItem[];
  nextPageToken?: string;
}

const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.internationalPhoneNumber",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "places.googleMapsUri",
  "places.primaryTypeDisplayName",
].join(",");

export async function searchGooglePlaces(
  params: SearchParams,
  apiKey: string
): Promise<RawBusinessResult[]> {
  const maxResults = Math.min(Math.max(params.maxResults ?? 20, 1), 20);
  const textQuery = `${params.niche} en ${params.city}`;

  const response = await fetch(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        languageCode: "es",
        pageSize: maxResults,
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Google Places API error (${response.status}): ${errorText.slice(0, 300)}`
    );
  }

  const data = (await response.json()) as GooglePlacesSearchResponse;
  const places = data.places ?? [];

  return places
    .filter((p) => Boolean(p.id && p.displayName?.text))
    .map((place) => ({
      placeId: place.id!,
      businessName: place.displayName!.text!,
      niche: place.primaryTypeDisplayName?.text || params.niche,
      address: place.formattedAddress ?? null,
      city: params.city,
      phoneRaw: place.internationalPhoneNumber || place.nationalPhoneNumber || null,
      websiteUrl: place.websiteUri ?? null,
      googleRating: typeof place.rating === "number" ? place.rating : null,
      googleReviewsCount: place.userRatingCount ?? 0,
      googleMapsUrl: place.googleMapsUri ?? null,
    }));
}
