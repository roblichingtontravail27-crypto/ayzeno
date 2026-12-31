import { ApolloServer } from "@apollo/server";
import { AYZENO_GAMES, MERU_CREATE_FEE_GDS } from "@/lib/catalog";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";

const typeDefs = `#graphql
  type Profile {
    id: ID!
    email: String
    full_name: String
    phone: String
    role: String!
    wallet_balance_gds: Float!
    wallet_number: String
    created_at: String
  }

  type Product {
    id: ID!
    name: String!
    description: String
    category: String!
    image_url: String
    price_htg: Float!
    reseller_price_htg: Float!
    is_active: Boolean!
  }

  type Order {
    id: ID!
    reference: String
    service_type: String
    game: String
    package_label: String
    player_id: String
    player_nickname: String
    amount_gds: Float
    payment_method: String
    payment_status: String
    kobara_payment_id: String
    status: String
    created_at: String
  }

  type WalletTransaction {
    id: ID!
    type: String!
    amount_gds: Float!
    balance_before: Float
    balance_after: Float
    reference: String
    note: String
    created_at: String
  }

  type Query {
    me: Profile
    products(category: String): [Product!]!
    myOrders(limit: Int): [Order!]!
    myWalletTransactions(limit: Int): [WalletTransaction!]!
  }
`;

interface GraphqlContext {
  token: string;
  sbUrl: string;
  sbAnonKey: string;
  userId: string | null;
}

async function sbGet(ctx: GraphqlContext, path: string) {
  if (!ctx.token) return null;
  const res = await fetch(`${ctx.sbUrl}/rest/v1/${path}`, {
    method: "GET",
    headers: {
      apikey: ctx.sbAnonKey,
      Authorization: `Bearer ${ctx.token}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

const CATALOG_PRODUCTS = [
  ...AYZENO_GAMES.map((g) => ({
    id: g.slug,
    name: g.name,
    description: `${g.currencyLabel} — Recharge rapide AYZENO`,
    category: "games",
    image_url: g.image,
    price_htg: g.packs[0]?.priceGds || 155,
    reseller_price_htg: g.packs[0]?.resellerPriceGds || 150,
    is_active: true,
  })),
  {
    id: "meru-card",
    name: "Carte de Débit Meru",
    description: "Création de Carte Meru (2 000 GDS • Passeport requis)",
    category: "finance",
    image_url: "/assets/games/meru/meru-card.jpg",
    price_htg: MERU_CREATE_FEE_GDS,
    reseller_price_htg: MERU_CREATE_FEE_GDS,
    is_active: true,
  },
];

const resolvers = {
  Query: {
    me: async (_: unknown, __: unknown, ctx: GraphqlContext) => {
      if (!ctx.userId) return null;
      const rows = await sbGet(
        ctx,
        `profiles?id=eq.${encodeURIComponent(ctx.userId)}&select=id,email,full_name,phone,role,wallet_balance_gds,wallet_number,created_at&limit=1`
      );
      return Array.isArray(rows) && rows[0] ? rows[0] : null;
    },
    products: (_: unknown, args: { category?: string }) => {
      if (!args.category || args.category === "all") return CATALOG_PRODUCTS;
      return CATALOG_PRODUCTS.filter((p) => p.category === args.category);
    },
    myOrders: async (_: unknown, args: { limit?: number }, ctx: GraphqlContext) => {
      if (!ctx.userId) return [];
      const lim = Math.min(Math.max(Number(args.limit || 25), 1), 100);
      const rows = await sbGet(
        ctx,
        `ayzeno_requests?user_id=eq.${encodeURIComponent(ctx.userId)}&order=created_at.desc&limit=${lim}`
      );
      return Array.isArray(rows) ? rows : [];
    },
    myWalletTransactions: async (_: unknown, args: { limit?: number }, ctx: GraphqlContext) => {
      if (!ctx.userId) return [];
      const lim = Math.min(Math.max(Number(args.limit || 25), 1), 100);
      const rows = await sbGet(
        ctx,
        `wallet_transactions?user_id=eq.${encodeURIComponent(ctx.userId)}&order=created_at.desc&limit=${lim}`
      );
      return Array.isArray(rows) ? rows : [];
    },
  },
};

const apolloServer = new ApolloServer<GraphqlContext>({
  typeDefs,
  resolvers,
  introspection: process.env.NODE_ENV !== "production",
  includeStacktraceInErrorResponses: false,
});
const serverReady = apolloServer.start();

async function buildContext(request: Request): Promise<GraphqlContext> {
  const sbUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, "");
  const sbAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim();

  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";

  let userId: string | null = null;
  if (token) {
    try {
      const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
        method: "GET",
        headers: { apikey: sbAnonKey, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      });
      if (userRes.ok) {
        const u = await userRes.json().catch(() => null);
        if (u?.id) userId = String(u.id);
      }
    } catch {
      userId = null;
    }
  }

  return { token, sbUrl, sbAnonKey, userId };
}

export async function GET() {
  return Response.json(
    {
      ok: true,
      service: "AYZENO GraphQL API",
      endpoint: "/api/graphql",
      queries: ["me", "products", "myOrders", "myWalletTransactions"],
    },
    { status: 200 }
  );
}

export async function POST(request: Request) {
  await serverReady;
  const body = await request.json().catch(() => null);
  if (!body || typeof body.query !== "string" || body.query.length > 4096) {
    return Response.json({ errors: [{ message: "Requête GraphQL invalide." }] }, { status: 400 });
  }
  if (/__schema|__type\b/i.test(body.query) && process.env.NODE_ENV === "production") {
    return Response.json({ errors: [{ message: "Introspection désactivée." }] }, { status: 403 });
  }

  const ctx = await buildContext(request);
  const result = await apolloServer.executeOperation(
    {
      query: body.query,
      variables: body.variables,
      operationName: body.operationName,
    },
    { contextValue: ctx }
  );

  if (result.body.kind === "single") {
    return Response.json(result.body.singleResult, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return Response.json({ errors: [{ message: "Incremental delivery non supporté." }] }, { status: 400 });
}
