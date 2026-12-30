import { authResolvers } from './auth';
// Import d'autres resolvers ici plus tard (credit, orders...)

export const resolvers = {
  Query: {
    ...authResolvers.Query,
  },
  // Mutation: { ... }
};