import { createClient } from "@supabase/supabase-js";

// Keep the provided project URL as a safe fallback to reduce setup friction.
const fallbackSupabaseUrl = "https://hihcudmedvkfndgtbxba.supabase.co";
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || fallbackSupabaseUrl;
// Supabase supports anon key and publishable key naming in different dashboard versions.
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "";

export const contactTable = import.meta.env.VITE_SUPABASE_CONTACT_TABLE || "contact_requests";
export const productsTable = import.meta.env.VITE_SUPABASE_PRODUCTS_TABLE || "products";
export const ordersTable = import.meta.env.VITE_SUPABASE_ORDERS_TABLE || "orders";
export const complaintsTable = import.meta.env.VITE_SUPABASE_COMPLAINTS_TABLE || "complaints";
export const activitiesTable = import.meta.env.VITE_SUPABASE_ACTIVITIES_TABLE || "activity_logs";
export const adminEmail = (import.meta.env.VITE_ADMIN_EMAIL || "ryadzoro@gmail.com").toLowerCase();

const missingConfigParts = [
  !supabaseUrl ? "VITE_SUPABASE_URL" : null,
  !supabaseAnonKey ? "VITE_SUPABASE_ANON_KEY ou VITE_SUPABASE_PUBLISHABLE_KEY" : null,
].filter(Boolean);

export const supabaseConfigMessage = missingConfigParts.length
  ? `Configuration Supabase manquante: ${missingConfigParts.join(" + ")}.`
  : "";

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;
