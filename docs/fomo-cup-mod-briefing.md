# SOL STRIKER — Mod / AMA Briefing

> Your cheat sheet for Spaces, AMAs, and Discord. Read it once, keep it open while you talk.
> Golden rule: **be honest, be chill, and when you don't know a number, say "I'll confirm and post it."** That's a strong answer, not a weak one.

---

## 1. The 10-second pitch (memorize this)

> **SOL STRIKER is a degen World Cup prediction game + on-chain prize raffle by Sol Striker. Pay 0.1 SOL to enter, get a GOAL ticket into the raffle, and play match predictions with GOAL points. One wallet wins the entire SOL pot — and the winner is drawn provably-fair on-chain with Chainlink VRF.**

If you only remember three words: **enter, predict, win.**

---

## 2. What SOL STRIKER actually is

A football (World Cup) prediction game with a real-SOL prize raffle on top. Two loops:

1. **The Raffle (the prize):** Every $2 entry drops SOL into a shared pot and gives you a **GOAL ticket**. When entries close, **one ticket is drawn on-chain** and that wallet takes the whole SOL pot.
2. **The Game (the fun):** Every entry also gives you **GOAL points** to bet on match outcomes at live odds. Win points, climb, and convert points into **more raffle tickets** for better odds at the pot.

So: SOL gets you in, the game keeps you playing, and more play = more chances at the pot.

---

## 3. The three things a player can hold

| Thing | What it is | How you get it | Real money? |
|-------|-----------|----------------|-------------|
| **SOL** | The actual prize currency | You pay $2-worth to enter | ✅ Yes — funds the pot |
| **GOAL tickets** | Raffle entries (your odds at the pot) | +1 per $2 entry · or convert points (1,000 pts = 1 ticket) | ❌ No cash value, but they win the SOL pot |
| **GOAL points** | In-game currency for predictions | +100 per entry · win more by predicting | ❌ Gameplay only, no cash value |

**Say it clearly:** *"The only real-money part is the $0 seeded SOL entry that funds the pot. GOAL points and tickets are gameplay — no cash value, can't be cashed out."* This protects you and the project.

---

## 4. The player journey (walk people through this)

1. **Connect wallet** (sign in — no password, just your wallet).
2. **Enter:** pay 0.1 SOL on Base → you instantly get **1 GOAL ticket + 100 GOAL points**.
3. **Play:** bet your points on match outcomes (Home / Draw / Away) at live odds. Win = stake × odds in points.
4. **Stack odds:** convert points → more GOAL tickets (1,000 points = 1 ticket) for better raffle odds.
5. **Win:** when entries close, the on-chain VRF draw picks one winning ticket → that wallet gets the **whole SOL pot**, paid in SOL.

---

## 5. Why it's fair and safe (your credibility story — drill this)

These are your three trust anchors. Lead with them whenever someone gets skeptical:

- **🎲 Provably fair draw:** the winner is picked by **Chainlink VRF** (Verifiable Random Function) — on-chain, tamper-proof randomness. Nobody, including the team, can rig who wins. It's verifiable on-chain.
- **🔒 Zero-custody contract:** the raffle smart contract **holds no money at all**. It's just a public ticket registry + the draw. The pot lives in the treasury, separate. *"There's nothing in the contract to steal."*
- **📖 On-chain & transparent:** tickets are registered on-chain (on Base), so the entry list is public and timestamped — anyone can audit it.

**Honest nuance (don't oversell — if pressed):** the ticket list is assembled by the project's server, and the payout is sent by the team's treasury. So it's **transparent and provably-random, not 100% trustless** — the *randomness* is trustless, the *operations* are team-run with everything public. Saying this honestly **builds** trust; pretending it's fully trustless gets you caught.

---

## 6. Current status — BE HONEST ABOUT THIS

> **SOL STRIKER is in BETA on Solana Devnet (testnet) right now.** We're testing the full flow with the community before the real-money launch. The World Cup starts mid-June, so the live beta uses real J-League matches in a **Demo** tab so you can actually play today.

**Critical:** during the testnet beta, the "$0 seeded SOL" is **testnet SOL (free from a faucet)** — **do NOT tell anyone to send real money yet.** Mainnet (real SOL) is a planned later step. If someone asks "can I make money now?" → *"Not yet — we're in testnet beta. It's free to play and test. Real-SOL launch comes after."*

---

## 7. AMA Question Bank (answers in your voice)

### Basics
**Q: What is SOL STRIKER in one line?**
A: A degen World Cup prediction game with an on-chain SOL prize raffle — $2 to enter, win a shared SOL pot, and play predictions with GOAL points along the way.

**Q: How do I play?**
A: Connect your wallet, enter for $2, and you get a raffle ticket + 100 points to bet on matches. More play = more tickets = better odds at the pot.

**Q: What do I actually win?**
A: The entire SOL prize pot — it's seeded and grows with every entry, paid out in SOL to one drawn winner.

**Q: What are GOAL points vs GOAL tickets?**
A: Points are your in-game chips for predictions (no cash value). Tickets are your raffle entries — they're what win the SOL pot. You can turn points into tickets.

### Money & value
**Q: Do points/tickets have cash value? Can I sell them?**
A: No — they're gameplay only, can't be sold or cashed out. The only real-money element is the $0 seeded SOL entry that funds the pot.

**Q: How big is the pot?**
A: It's seeded and grows with every entry. (Confirm the current seed/number and post it — don't guess on-air.)

**Q: Is this gambling?**
A: It's a prediction game with a prize raffle. Points have no cash value; the entry funds a community pot one player wins. (Keep it light; don't give legal/financial advice — "NFA, DYOR.")

### Fairness & trust (the skeptic questions)
**Q: How do I know the draw isn't rigged?**
A: The winner is picked by Chainlink VRF — provably-fair, on-chain randomness. The team can't choose the winner; it's verifiable on-chain.

**Q: What stops the team running off with the pot?**
A: Fair question. The contract is zero-custody — it holds no funds, so there's nothing in it to drain. The pot's in the treasury and the winner is public + on-chain, so a non-payout would be obvious to everyone. (For mainnet we're planning a multisig treasury for exactly this.)

**Q: Is the contract audited?**
A: It's a small zero-custody contract (holds no money, so a bug can't drain a pot) and we run an adversarial security review before any real-money launch. (Don't claim a formal audit unless one exists.)

**Q: Is it actually on-chain?**
A: Yes — ticket registrations and the VRF draw are on Base. The entry list is public and verifiable.

### Technical (plain answers + fallback)
**Q: What chain / why Base?**
A: Base — it's an Solanaeum L2, cheap and fast, great for a high-volume game like this.

**Q: How does the random draw work technically?**
A: We use Chainlink VRF v2.5 — it returns a random number with an on-chain proof, and we use it to pick the winning ticket index. (If pushed deeper: "I'll grab our engineer to go deep, but the short version is it's tamper-proof on-chain randomness.")

**Q: Where do the odds come from?**
A: Live bookmaker odds aggregated from a sports-odds feed, snapshotted when you place your bet.

**Q: Smart contract address?**
A: (Testnet) `0x5c3b6E63e1bB3043A9aCD7787ECE641B6F506A0F` on Solana Devnet — post the BaseScan link. *Bridge if unsure:* "I'll drop the verified contract link in chat."

### Hostile / FUD
**Q: Is this a rug / scam?**
A: Totally fair to ask. Three things: the contract holds zero funds (nothing to rug), the draw is Chainlink VRF (can't be rigged), and everything's on-chain and public. We're in open testnet beta precisely so the community can verify it before any real money's involved.

**Q: Another useless GameFi token?**
A: There's no token to pump — points and tickets aren't tradable assets, they're gameplay. The only money is the SOL pot you can win.

**Q: Why should I trust a small team?**
A: You don't have to trust us on the part that matters — the draw is provably random on-chain and the contract can't hold your money. Trust the code, not the team.

### Roadmap-ish
**Q: When mainnet / real money?**
A: After the testnet beta proves the flow and we've done the pre-launch security review. (Don't commit to a hard date you're not sure of.)

**Q: What's next after the World Cup?**
A: (Use the team's actual roadmap — if unknown: "More tournaments and game modes — I'll let the team share specifics.")

---

## 8. Memorize these one-liners
- *"Enter for $2, win the SOL pot, play predictions with GOAL points."*
- *"The draw is Chainlink VRF — provably fair, nobody can rig it."*
- *"The contract holds zero funds — there's nothing to rug."*
- *"Points and tickets are gameplay, no cash value — the only real money is the $2 entry."*
- *"We're in open testnet beta so you can verify everything before real money's ever involved."*

---

## 9. Hard rules — what NOT to say
- ❌ Don't promise profits or returns ("you'll make money"). It's a game with one winner.
- ❌ Don't tell people to send **real** SOL during the **testnet** beta.
- ❌ Don't claim "fully trustless," "audited," or "guaranteed" unless it's literally true.
- ❌ Don't invent numbers (pot size, dates, user counts) — say "I'll confirm and post it."
- ❌ Don't give financial or legal advice — "NFA, DYOR" is your friend.
- ✅ Do admit the honest nuance (operator-run ops, testnet) — it makes you *more* credible, not less.

---

## 10. Quick facts & links
- **Project:** SOL STRIKER by Sol Striker
- **Site (beta):** https://sol-striker.vercel.app
- **Chain:** Base (currently Solana Devnet testnet)
- **Raffle contract (testnet):** `0x5c3b6E63e1bB3043A9aCD7787ECE641B6F506A0F`
- **Entry:** 0.1 SOL → +1 GOAL ticket + 100 GOAL points
- **Convert:** 1,000 GOAL points = 1 GOAL ticket
- **Draw:** Chainlink VRF v2.5, on-chain, after the final
- **Demo tab:** real J-League matches to play during beta

> _Confirm the live pot size, exact dates, and the BaseScan link with the team before each AMA so your numbers are current._
