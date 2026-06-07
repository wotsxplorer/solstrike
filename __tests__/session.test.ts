import { createSession, readSession } from "@/lib/session";

describe("session secret compatibility", () => {
  const oldSession = process.env.SESSION_SECRET;
  const oldJwt = process.env.JWT_SECRET;

  afterEach(() => {
    if (oldSession === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = oldSession;
    if (oldJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldJwt;
  });

  it("uses JWT_SECRET when SESSION_SECRET is absent", async () => {
    delete process.env.SESSION_SECRET;
    process.env.JWT_SECRET = "test-jwt-secret-compatible-with-legacy-env";

    const token = await createSession("wallet-123");
    await expect(readSession(token)).resolves.toEqual({ wallet: "wallet-123" });
  });
});
