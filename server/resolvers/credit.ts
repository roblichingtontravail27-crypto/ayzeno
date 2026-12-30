import { MyContext } from '../types/context';

export const creditResolvers = {
  // 1. Récupérer le Wallet depuis l'utilisateur
  User: {
    wallet: async (parent: any, __: any, context: MyContext) => {
      // 'parent' est l'objet User renvoyé par authResolvers
      if (!parent.id) return null;

      const { data, error } = await context.supabase
        .from('wallets')
        .select('*')
        .eq('user_id', parent.id)
        .single();

      if (error) {
        console.error("Erreur récupération wallet:", error.message);
        return null;
      }
      return data;
    },
  },

  // 2. Récupérer les transactions depuis le Wallet
  Wallet: {
    transactions: async (parent: any, args: { limit?: number }, context: MyContext) => {
      // 'parent' est ici l'objet Wallet récupéré juste au-dessus
      const limit = args.limit || 10;

      const { data, error } = await context.supabase
        .from('transactions')
        .select('*')
        .eq('wallet_id', parent.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error("Erreur historique transactions:", error.message);
        return [];
      }
      return data;
    },
  },

  // 3. Actions (Mutations)
  Mutation: {
    // Initialiser un dépôt (ex: Avant redirection MonCash)
    initiateDeposit: async (_: any, args: { amount: number, currency: string, method: string }, context: MyContext) => {
      if (!context.user) throw new Error("Non authentifié");

      // 1. Récupérer l'ID du wallet de l'utilisateur
      const { data: wallet } = await context.supabase
        .from('wallets')
        .select('id')
        .eq('user_id', context.user.id)
        .single();

      if (!wallet) throw new Error("Wallet introuvable");

      // 2. Créer la transaction "PENDING"
      const { data: transaction, error } = await context.supabase
        .from('transactions')
        .insert({
          wallet_id: wallet.id,
          amount: args.amount,
          currency: args.currency,
          type: 'DEPOSIT',
          status: 'PENDING', // En attente de paiement
          method: args.method
        })
        .select()
        .single();

      if (error) throw new Error(error.message);

      return transaction;
    },
  },
};