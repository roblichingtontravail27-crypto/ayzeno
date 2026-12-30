import { MyContext } from '../types/context';

// Données simulées (Miroir du Frontend pour l'instant)
// Plus tard, ces données viendront de la table 'products' dans Supabase
const MOCK_PRODUCTS = [
  { 
    id: "1", 
    name: "Free Fire", 
    description: "Diamants & Weekly Pass", 
    category: "games", 
    image_url: "/products/freefire.jpg", 
    price_htg: 150.0, 
    price_usd: 1.2, 
    is_active: true 
  },
  { 
    id: "2", 
    name: "PUBG Mobile", 
    description: "UC & Royale Pass", 
    category: "games", 
    image_url: "/products/pubg.jpg", 
    price_htg: 580.0, 
    price_usd: 4.5, 
    is_active: true 
  },
  { 
    id: "3", 
    name: "Call of Duty", 
    description: "CP Points", 
    category: "games", 
    image_url: "/products/cod.jpg", 
    price_htg: 300.0, 
    price_usd: 2.5, 
    is_active: true 
  },
  { 
    id: "4", 
    name: "Digicel Haïti", 
    description: "Recharge & Plans", 
    category: "mobile", 
    image_url: "/products/digicel.jpg", 
    price_htg: 100.0, 
    price_usd: 0.8, 
    is_active: true 
  },
  { 
    id: "5", 
    name: "Natcom", 
    description: "Data & Minutes", 
    category: "mobile", 
    image_url: "/products/natcom.jpg", 
    price_htg: 100.0, 
    price_usd: 0.8, 
    is_active: true 
  },
  { 
    id: "6", 
    name: "Netflix", 
    description: "Abonnement Premium", 
    category: "cards", 
    image_url: "/products/netflix.jpg", 
    price_htg: 1500.0, 
    price_usd: 12.0, 
    is_active: true 
  },
  { 
    id: "7", 
    name: "PlayStation", 
    description: "Store Wallet", 
    category: "cards", 
    image_url: "/products/psn.jpg", 
    price_htg: 1300.0, 
    price_usd: 10.0, 
    is_active: true 
  },
  { 
    id: "8", 
    name: "Genshin Impact", 
    description: "Genesis Crystals", 
    category: "games", 
    image_url: "/products/genshin.jpg", 
    price_htg: 600.0, 
    price_usd: 5.0, 
    is_active: true 
  },
];

export const productsResolvers = {
  Query: {
    // Récupérer tous les produits (avec filtre optionnel par catégorie)
    products: async (_: any, args: { category?: string }, context: MyContext) => {
      const { category } = args;

      /* * --- MODE PRODUCTION (SUPABASE) ---
       * Une fois la table 'products' créée, décommentez ceci :
       * * let query = context.supabase.from('products').select('*').eq('is_active', true);
       * if (category && category !== 'all') {
       * query = query.eq('category', category);
       * }
       * const { data, error } = await query;
       * if (error) throw new Error(error.message);
       * return data;
       */

      // --- MODE DEV (MOCK DATA) ---
      if (category && category !== 'all') {
        return MOCK_PRODUCTS.filter((p) => p.category === category);
      }
      return MOCK_PRODUCTS;
    },

    // Récupérer un seul produit par son ID
    product: async (_: any, args: { id: string }, context: MyContext) => {
      const { id } = args;

      /*
       * --- MODE PRODUCTION (SUPABASE) ---
       * const { data, error } = await context.supabase
       * .from('products')
       * .select('*')
       * .eq('id', id)
       * .single();
       * if (error) throw new Error(error.message);
       * return data;
       */

      // --- MODE DEV (MOCK DATA) ---
      const product = MOCK_PRODUCTS.find((p) => p.id === id);
      if (!product) {
        throw new Error("Produit introuvable");
      }
      return product;
    },
  },
};