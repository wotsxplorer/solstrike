import { getLocalWorldCupSnapshot, recordLocalWorldCupPrediction } from "@/lib/local-world-cup-store";

describe("local world cup predictions fallback", () => {
  const oldPath = process.env.SOL_STRIKER_WORLD_CUP_STORE_PATH;

  beforeEach(() => {
    process.env.SOL_STRIKER_WORLD_CUP_STORE_PATH = `/tmp/sol-striker-world-cup-${Date.now()}-${Math.random()}.json`;
  });

  afterEach(() => {
    if (oldPath === undefined) delete process.env.SOL_STRIKER_WORLD_CUP_STORE_PATH;
    else process.env.SOL_STRIKER_WORLD_CUP_STORE_PATH = oldPath;
  });

  it("returns persisted matches and wallet predictions without Supabase", async () => {
    const before = await getLocalWorldCupSnapshot("wallet-a", false);
    expect(before.degraded).toBe(false);
    expect(before.matches.length).toBeGreaterThan(0);

    const matchId = before.matches[0].id;
    await recordLocalWorldCupPrediction({ wallet: "wallet-a", matchId, market: "winner", outcome: "home" });

    const after = await getLocalWorldCupSnapshot("wallet-a", false);
    expect(after.predictions).toContainEqual({ matchId, prediction: "home" });
  });
});
