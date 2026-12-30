import { MyContext } from '../types/context';

export const authResolvers = {
  Query: {
    // Resolver pour la requête 'me'
    me: async (_: any, __: any, context: MyContext) => {
      // L'utilisateur est déjà injecté dans le 'context' par le serveur Apollo (voir index.ts)
      // Si le token était invalide ou absent, context.user est null.
      if (!context.user) {
        return null;
      }
      
      // On renvoie simplement l'objet user de Supabase.
      // Les champs complexes comme 'wallet' seront résolus par creditResolvers.User (dans credit.ts)
      return context.user;
    },
  },
};