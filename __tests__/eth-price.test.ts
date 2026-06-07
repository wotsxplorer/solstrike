test("fixed Solana entry economics", () => {
  const entryLamports = 100_000_000n;
  const treasury = (entryLamports * 1000n) / 10_000n;
  const pot = entryLamports - treasury;
  expect(treasury.toString()).toBe("10000000");
  expect(pot.toString()).toBe("90000000");
});
