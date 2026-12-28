export type WebsiteStatus =
  | "PENDING"
  | "NO_WEBSITE"
  | "SOCIAL_ONLY"
  | "BROKEN_OR_OUTDATED"
  | "VALID_WEBSITE";

export type CrmStatus =
  | "NEW"
  | "QUALIFIED"
  | "CONTACTED"
  | "REPLIED"
  | "PROPOSAL"
  | "WON"
  | "DISCARDED";

export type OutreachChannel = "WHATSAPP" | "EMAIL" | "CALL" | "NOTE";

export interface Campaign {
  id: string;
  name: string;
  niche: string;
  city: string;
  country_code: string;
  radius_meters: number;
  source: "google_places" | "demo" | "manual";
  total_found: number;
  total_saved: number;
  created_at: string;
}

export interface Lead {
  id: string;
  campaign_id: string | null;
  place_id: string | null;
  business_name: string;
  niche: string | null;
  address: string | null;
  city: string | null;
  phone_raw: string | null;
  normalized_phone: string | null;
  has_whatsapp: boolean;
  email: string | null;
  email_source: string | null;
  website_url: string | null;
  website_status: WebsiteStatus;
  audit_notes: string | null;
  has_ssl: boolean | null;
  is_mobile_friendly: boolean | null;
  http_status: number | null;
  google_rating: number | null;
  google_reviews_count: number;
  google_maps_url: string | null;
  lead_score: number;
  crm_status: CrmStatus;
  notes: string | null;
  last_contacted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Template {
  id: string;
  name: string;
  channel: "WHATSAPP" | "EMAIL";
  subject: string | null;
  body: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface OutreachLog {
  id: string;
  lead_id: string;
  template_id: string | null;
  channel: OutreachChannel;
  message_sent: string | null;
  created_at: string;
}
