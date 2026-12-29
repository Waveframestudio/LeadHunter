export interface RawBusinessResult {
  placeId: string;
  businessName: string;
  niche: string;
  address: string | null;
  city: string;
  phoneRaw: string | null;
  websiteUrl: string | null;
  googleRating: number | null;
  googleReviewsCount: number;
  googleMapsUrl: string | null;
}

export interface SearchParams {
  niche: string;
  city: string;
  countryCode: string;
  radiusMeters?: number;
  maxResults?: number;
}
