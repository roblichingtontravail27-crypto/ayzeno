import { SupabaseClient, User } from '@supabase/supabase-js';

export interface MyContext {
  user: User | null;         // L'utilisateur authentifié (ou null si public)
  supabase: SupabaseClient;  // Client Admin pour les opérations privilégiées
}