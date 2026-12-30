import { supabaseAdmin } from '../services/supabase';
import { User } from '@supabase/supabase-js';

/**
 * Vérifie le token Bearer envoyé par le frontend via Supabase Auth.
 */
export const getUserFromToken = async (token: string): Promise<User | null> => {
  if (!token) return null;

  try {
    // On nettoie le prefix "Bearer " si présent
    const jwt = token.replace('Bearer ', '');

    const { data: { user }, error } = await supabaseAdmin.auth.getUser(jwt);

    if (error || !user) {
      return null;
    }

    return user;
  } catch (error) {
    console.error('Erreur vérification token:', error);
    return null;
  }
};