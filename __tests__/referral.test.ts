import { evalSolPayment } from "@/lib/sol-payment-core";
import {
  FIRST_ASSIST_LAMPORTS,
  normalizeReferralCode,
  makeReferralLink,
  resolveReferralAttribution,
} from "@/lib/referral";

describe("referral attribution", () => {
  it("normalizes Scout codes for /?ref= links", () => {
    expect(normalizeReferralCode(" Scout_ABC-123!! ")).toBe("SCOUTABC123");
    expect(makeReferralLink("https://solstriker.test/world-cup", "abc123")).toBe("https://solstriker.test/world-cup?ref=ABC123");
  });

  it("credits a valid first-level referrer and blocks self-referral", () => {
    expect(
      resolveReferralAttribution({
        buyerWallet: "Buyer111111111111111111111111111111111111",
        code: "scout1",
        lookup: { code: "SCOUT1", walletAddress: "Referrer111111111111111111111111111111" },
      }),
    ).toEqual({ ok: true, code: "SCOUT1", referrerWallet: "Referrer111111111111111111111111111111" });

    expect(
      resolveReferralAttribution({
        buyerWallet: "SameWallet11111111111111111111111111111111",
        code: "mine",
        lookup: { code: "MINE", walletAddress: "samewallet11111111111111111111111111111111" },
      }),
    ).toEqual({ ok: false, reason: "self-referral blocked" });
  });
});

describe("referral-aware SOL payment verification", () => {
  it("accepts 0.09 SOL to Trophy Vault + 0.009 SOL to Club + 0.001 SOL to referrer", () => {
    const buyer = "Buyer111111111111111111111111111111111111";
    const treasury = "Club1111111111111111111111111111111111111";
    const vault = "Vault1111111111111111111111111111111111111";
    const referrer = "Ref11111111111111111111111111111111111111";

    const result = evalSolPayment({
      status: "success",
      from: buyer,
      treasury,
      prizeVault: vault,
      entryLamports: 100_000_000n,
      treasuryLamports: 10_000_000n,
      potLamports: 90_000_000n,
      referral: { referrer, lamports: FIRST_ASSIST_LAMPORTS },
      transfers: [
        { from: buyer, to: vault, lamports: 90_000_000n },
        { from: buyer, to: treasury, lamports: 9_000_000n },
        { from: buyer, to: referrer, lamports: FIRST_ASSIST_LAMPORTS },
      ],
    });

    expect(result).toMatchObject({
      ok: true,
      from: buyer,
      valueLamports: "100000000",
      treasuryLamports: "9000000",
      potLamports: "90000000",
      referralLamports: "1000000",
      referrer,
    });
  });
});
