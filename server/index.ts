import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { readFileSync } from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Import des Types & Utils
import { MyContext } from './types/context';
import { supabaseAdmin } from './services/supabase';
import { getUserFromToken } from './utils/auth';

// Import des Resolvers
import { authResolvers } from './resolvers/auth';
import { productsResolvers } from './resolvers/products';
import { creditResolvers } from './resolvers/credit';

dotenv.config();

// 1. Chargement du Schéma GraphQL
const typeDefs = readFileSync(path.resolve(__dirname, './schema.graphql'), {
  encoding: 'utf-8',
});

// 2. Agrégation (Fusion) des Resolvers
const resolvers = {
  Query: {
    ...authResolvers.Query,
    ...productsResolvers.Query,
    // ...creditResolvers.Query (s'il y en a plus tard)
  },
  
  Mutation: {
    ...creditResolvers.Mutation,
    // ...ordersResolvers.Mutation (plus tard)
  },

  // Résolveurs de Types (Champs imbriqués / Relations)
  User: {
    ...creditResolvers.User, // Ajoute la logique pour récupérer le 'wallet' d'un User
  },
  
  Wallet: {
    ...creditResolvers.Wallet, // Ajoute la logique pour récupérer les 'transactions' d'un Wallet
  },
};

// 3. Initialisation du Serveur Apollo
const server = new ApolloServer<MyContext>({
  typeDefs,
  resolvers,
});

const startServer = async () => {
  const { url } = await startStandaloneServer(server, {
    listen: { port: 4000 },

    // 4. Injection du Contexte (Sécurité à chaque requête)
    context: async ({ req }) => {
      // On récupère le token "Bearer eyJhb..."
      const token = req.headers.authorization || '';
      
      // On vérifie qui est l'utilisateur via Supabase Auth
      const user = await getUserFromToken(token);

      return {
        user,                  // L'utilisateur authentifié (ou null)
        supabase: supabaseAdmin, // Le client Admin pour les resolvers (Bypass RLS si besoin)
      };
    },
  });

  console.log(`🚀 Serveur AYZENO prêt sur ${url}`);
  console.log(`🎮 Dashboard API: ${url}`);
};

startServer();