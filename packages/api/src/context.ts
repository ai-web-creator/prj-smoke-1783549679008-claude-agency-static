import { createAuth } from "@template-cloudflare/auth";

export async function createContext({ req }: { req: Request }) {
  const session = await createAuth(req).api.getSession({
    headers: req.headers,
  });
  return {
    auth: null,
    session,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
