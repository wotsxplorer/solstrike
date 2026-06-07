# M6 On-Chain Raffle (Design B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. The Solidity tasks also pair well with the `foundry-solidity` skill.

**Goal:** Build a zero-custody, provably-fair raffle: a small Base contract (`SolStrikerRaffleRegistry`) records every ticket and draws the winner via Chainlink VRF v2.5, while the prize pot stays in the treasury, which pays the on-chain-selected winner.

**Architecture:** A Foundry contract holds **no funds** — only an `address[] entries` ticket array, an idempotent registration entrypoint (`onlyOperator`), and a one-shot VRF draw that sets a public `winner`. The Next.js server registers tickets on-chain (operator key) right after the existing off-chain entry-grant / coin-conversion succeeds. `/prize` reads draw state from the contract. Coins, betting, and the SOL payment path are unchanged.

**Tech Stack:** Solidity ^0.8.19 + Foundry (forge), Chainlink VRF v2.5 (`@chainlink/contracts`), viem (write client), Next.js 14 App Router, Supabase.

**Spec:** `docs/superpowers/specs/2026-06-05-m6-onchain-raffle-design.md`

---

## File Structure

**New (contract — Foundry project under `contracts/`):**
- `contracts/foundry.toml` — Foundry config + remappings
- `contracts/src/SolStrikerRaffleRegistry.sol` — the contract (registry + VRF draw, no funds)
- `contracts/test/SolStrikerRaffleRegistry.t.sol` — Foundry tests (uses `VRFCoordinatorV2_5Mock`)
- `contracts/script/DeployRaffle.s.sol` — Solana Devnet deploy script
- `contracts/.gitignore` — ignore `out/`, `cache/`, `lib/`, `broadcast/`

**New (off-chain):**
- `lib/raffle-registry.ts` — server-only viem **write** client (register tickets, draw, read state)
- `app/api/campaign/raffle/route.ts` — `GET` raffle state (phase, winner, totalTickets) for `/prize`
- `app/api/admin/raffle-draw/route.ts` — `POST` admin draw trigger (`x-admin-secret`)

**Modified (off-chain):**
- `lib/economy-db.ts` — `convertCoinsToTickets` returns its `convId` (needed as the on-chain `ref`)
- `app/api/campaign/enter/route.ts` — after grant, register purchased tickets on-chain
- `app/api/campaign/convert/route.ts` — after convert, register converted tickets on-chain
- `app/prize/PrizePool.tsx` — show draw status (Open → Drawing → Drawn + winner)
- `.env.local` — add `RAFFLE_CONTRACT_ADDRESS`, `OPERATOR_PRIVATE_KEY`, `NEXT_PUBLIC_OPERATOR_ADDRESS`

---

# Phase 1 — Smart contract (Foundry, all on Solana Devnet)

### Task 1: Scaffold the Foundry project + Chainlink dependency

**Files:**
- Create: `contracts/foundry.toml`
- Create: `contracts/.gitignore`

- [ ] **Step 1: Init Foundry in a `contracts/` subdir**

Run from repo root:
```bash
forge init contracts --no-commit --no-git
```
This creates `contracts/src`, `contracts/test`, `contracts/script`, `contracts/lib/forge-std`.

- [ ] **Step 2: Remove the sample files forge generated**

```bash
rm contracts/src/Counter.sol contracts/test/Counter.t.sol contracts/script/Counter.s.sol
```

- [ ] **Step 3: Install Chainlink contracts (VRF v2.5) + OpenZeppelin**

```bash
cd contracts && forge install smartcontractkit/chainlink-brownie-contracts --no-commit && cd ..
```

- [ ] **Step 4: Write `contracts/foundry.toml` with remappings**

```toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc = "0.8.19"
optimizer = true
optimizer_runs = 200
remappings = [
  "@chainlink/contracts/=lib/chainlink-brownie-contracts/contracts/",
  "forge-std/=lib/forge-std/src/",
]
```

- [ ] **Step 5: Write `contracts/.gitignore`**

```gitignore
out/
cache/
lib/
broadcast/
```

- [ ] **Step 6: Verify the VRF v2.5 import paths actually exist in the installed lib**

The exact path can vary by Chainlink release. Confirm the two files this plan imports exist:
```bash
ls contracts/lib/chainlink-brownie-contracts/contracts/src/v0.8/vrf/dev/VRFConsumerBaseV2Plus.sol
ls contracts/lib/chainlink-brownie-contracts/contracts/src/v0.8/vrf/dev/libraries/VRFV2PlusClient.sol
ls contracts/lib/chainlink-brownie-contracts/contracts/src/v0.8/vrf/mocks/VRFCoordinatorV2_5Mock.sol
```
Expected: all three paths print (no "No such file"). If a path differs, note the real path and adjust the `import` lines in Tasks 2 & 3 to match before continuing.

- [ ] **Step 7: Confirm it builds**

Run:
```bash
cd contracts && forge build && cd ..
```
Expected: `Compiling ... Compiler run successful!` (only forge-std + libs compile; no contract yet).

- [ ] **Step 8: Commit**

```bash
git add contracts/foundry.toml contracts/.gitignore
git commit -m "chore(M6): scaffold Foundry project + Chainlink VRF dependency"
```

---

### Task 2: `SolStrikerRaffleRegistry` — skeleton, state, constructor, registration

**Files:**
- Create: `contracts/src/SolStrikerRaffleRegistry.sol`
- Test: `contracts/test/SolStrikerRaffleRegistry.t.sol`

- [ ] **Step 1: Write the failing test for registration + idempotency**

Create `contracts/test/SolStrikerRaffleRegistry.t.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Test} from "forge-std/Test.sol";
import {SolStrikerRaffleRegistry} from "../src/SolStrikerRaffleRegistry.sol";
import {VRFCoordinatorV2_5Mock} from "@chainlink/contracts/src/v0.8/vrf/mocks/VRFCoordinatorV2_5Mock.sol";

contract SolStrikerRaffleRegistryTest is Test {
    SolStrikerRaffleRegistry raffle;
    VRFCoordinatorV2_5Mock coordinator;
    uint256 subId;
    bytes32 constant KEY_HASH = bytes32(uint256(1));
    address owner = address(this);
    address operator = address(0xBEEF);
    address alice = address(0xA11CE);
    address bob = address(0xB0B);
    uint64 closeTime = uint64(block.timestamp + 1 days);

    function setUp() public {
        // base fee, gas price link, weiPerUnitLink (v2.5 mock ctor)
        coordinator = new VRFCoordinatorV2_5Mock(0.1 soler, 1e9, 4e15);
        subId = coordinator.createSubscription();
        coordinator.fundSubscription(subId, 100 soler);
        raffle = new SolStrikerRaffleRegistry(
            address(coordinator), subId, KEY_HASH, 500000, 3, closeTime, operator
        );
        coordinator.addConsumer(subId, address(raffle));
    }

    function test_registerTickets_appendsSlots() public {
        vm.prank(operator);
        raffle.registerTickets(alice, 3, keccak256("entry-1"));
        assertEq(raffle.totalTickets(), 3);
        assertEq(raffle.entries(0), alice);
        assertEq(raffle.entries(2), alice);
    }

    function test_registerTickets_rejectsNonOperator() public {
        vm.prank(bob);
        vm.expectRevert(SolStrikerRaffleRegistry.NotOperator.selector);
        raffle.registerTickets(alice, 1, keccak256("entry-x"));
    }

    function test_registerTickets_rejectsDuplicateRef() public {
        vm.startPrank(operator);
        raffle.registerTickets(alice, 1, keccak256("dup"));
        vm.expectRevert(
            abi.encodeWithSelector(SolStrikerRaffleRegistry.RefAlreadyProcessed.selector, keccak256("dup"))
        );
        raffle.registerTickets(alice, 1, keccak256("dup"));
        vm.stopPrank();
    }

    function test_registerTickets_rejectsZeroCount() public {
        vm.prank(operator);
        vm.expectRevert(SolStrikerRaffleRegistry.ZeroCount.selector);
        raffle.registerTickets(alice, 0, keccak256("zero"));
    }
}
```

- [ ] **Step 2: Run the test to verify it fails (no contract yet)**

Run:
```bash
cd contracts && forge test --match-contract SolStrikerRaffleRegistryTest && cd ..
```
Expected: FAIL — `SolStrikerRaffleRegistry` source not found / does not compile.

- [ ] **Step 3: Write the contract with state, constructor, and registration**

Create `contracts/src/SolStrikerRaffleRegistry.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {VRFConsumerBaseV2Plus} from "@chainlink/contracts/src/v0.8/vrf/dev/VRFConsumerBaseV2Plus.sol";
import {VRFV2PlusClient} from "@chainlink/contracts/src/v0.8/vrf/dev/libraries/VRFV2PlusClient.sol";

/// @title SolStrikerRaffleRegistry — zero-custody, provably-fair raffle.
/// @notice Holds NO funds. Records tickets and draws a winner via Chainlink VRF.
///         The prize pot lives in the treasury, which pays the on-chain winner.
contract SolStrikerRaffleRegistry is VRFConsumerBaseV2Plus {
    enum Phase { Open, Drawing, Drawn }

    // raffle state
    address[] public entries;                 // one slot per ticket
    mapping(bytes32 => bool) public processedRefs; // idempotent registration
    uint64 public closeTime;                  // draw not allowed before this
    address public operator;                  // may register + draw (not the treasury)
    Phase public phase;
    address public winner;
    uint256 public randomWord;
    uint256 public vrfRequestId;

    // VRF config
    uint256 public subscriptionId;
    bytes32 public keyHash;
    uint32 public callbackGasLimit;
    uint16 public requestConfirmations;

    event TicketsRegistered(address indexed wallet, uint256 count, bytes32 indexed ref);
    event DrawRequested(uint256 requestId);
    event WinnerDrawn(address indexed winner, uint256 randomWord);
    event OperatorUpdated(address indexed operator);
    event CloseTimeUpdated(uint64 closeTime);

    error NotOperator();
    error WrongPhase();
    error RefAlreadyProcessed(bytes32 ref);
    error LengthMismatch();
    error NoEntries();
    error TooEarly();
    error ZeroCount();
    error BadRequestId();

    modifier onlyOperator() {
        if (msg.sender != operator) revert NotOperator();
        _;
    }

    constructor(
        address _vrfCoordinator,
        uint256 _subscriptionId,
        bytes32 _keyHash,
        uint32 _callbackGasLimit,
        uint16 _requestConfirmations,
        uint64 _closeTime,
        address _operator
    ) VRFConsumerBaseV2Plus(_vrfCoordinator) {
        subscriptionId = _subscriptionId;
        keyHash = _keyHash;
        callbackGasLimit = _callbackGasLimit;
        requestConfirmations = _requestConfirmations;
        closeTime = _closeTime;
        operator = _operator;
        phase = Phase.Open;
    }

    /// @notice Register `count` equal-chance tickets for `wallet`, keyed by a
    ///         unique `ref` (off-chain entry txHash or conversion id, hashed).
    function registerTickets(address wallet, uint256 count, bytes32 ref) public onlyOperator {
        if (phase != Phase.Open) revert WrongPhase();
        if (count == 0) revert ZeroCount();
        if (processedRefs[ref]) revert RefAlreadyProcessed(ref);
        processedRefs[ref] = true;
        for (uint256 i = 0; i < count; i++) {
            entries.push(wallet);
        }
        emit TicketsRegistered(wallet, count, ref);
    }

    function totalTickets() external view returns (uint256) {
        return entries.length;
    }

    // fulfillRandomWords is added in Task 4 (required override).
    // Temporary stub so the contract compiles until then:
    function fulfillRandomWords(uint256, uint256[] calldata) internal virtual override {}
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run:
```bash
cd contracts && forge test --match-contract SolStrikerRaffleRegistryTest -vv && cd ..
```
Expected: the 4 registration tests PASS.

- [ ] **Step 5: Commit**

```bash
git add contracts/src/SolStrikerRaffleRegistry.sol contracts/test/SolStrikerRaffleRegistry.t.sol
git commit -m "feat(M6): SolStrikerRaffleRegistry registration + idempotency"
```

---

### Task 3: `registerBatch`

**Files:**
- Modify: `contracts/src/SolStrikerRaffleRegistry.sol`
- Modify: `contracts/test/SolStrikerRaffleRegistry.t.sol`

- [ ] **Step 1: Add the failing tests**

Add to `SolStrikerRaffleRegistryTest`:
```solidity
function test_registerBatch_appendsAll() public {
    address[] memory ws = new address[](2);
    uint256[] memory cs = new uint256[](2);
    bytes32[] memory rs = new bytes32[](2);
    ws[0] = alice; cs[0] = 2; rs[0] = keccak256("b1");
    ws[1] = bob;   cs[1] = 1; rs[1] = keccak256("b2");
    vm.prank(operator);
    raffle.registerBatch(ws, cs, rs);
    assertEq(raffle.totalTickets(), 3);
    assertEq(raffle.entries(0), alice);
    assertEq(raffle.entries(2), bob);
}

function test_registerBatch_rejectsLengthMismatch() public {
    address[] memory ws = new address[](2);
    uint256[] memory cs = new uint256[](1);
    bytes32[] memory rs = new bytes32[](2);
    vm.prank(operator);
    vm.expectRevert(SolStrikerRaffleRegistry.LengthMismatch.selector);
    raffle.registerBatch(ws, cs, rs);
}
```

- [ ] **Step 2: Run to verify failure**

Run:
```bash
cd contracts && forge test --match-test test_registerBatch && cd ..
```
Expected: FAIL — `registerBatch` not defined.

- [ ] **Step 3: Add `registerBatch` to the contract**

Insert after `registerTickets` in `SolStrikerRaffleRegistry.sol`:
```solidity
    function registerBatch(
        address[] calldata wallets,
        uint256[] calldata counts,
        bytes32[] calldata refs
    ) external onlyOperator {
        if (wallets.length != counts.length || wallets.length != refs.length) {
            revert LengthMismatch();
        }
        for (uint256 i = 0; i < wallets.length; i++) {
            registerTickets(wallets[i], counts[i], refs[i]);
        }
    }
```

- [ ] **Step 4: Run to verify pass**

Run:
```bash
cd contracts && forge test --match-test test_registerBatch && cd ..
```
Expected: both batch tests PASS.

- [ ] **Step 5: Commit**

```bash
git add contracts/src/SolStrikerRaffleRegistry.sol contracts/test/SolStrikerRaffleRegistry.t.sol
git commit -m "feat(M6): registerBatch with per-ref idempotency"
```

---

### Task 4: `drawWinner` + `fulfillRandomWords` (VRF)

**Files:**
- Modify: `contracts/src/SolStrikerRaffleRegistry.sol`
- Modify: `contracts/test/SolStrikerRaffleRegistry.t.sol`

- [ ] **Step 1: Add the failing tests (full draw via the mock)**

Add to `SolStrikerRaffleRegistryTest`:
```solidity
function _seedEntries() internal {
    vm.startPrank(operator);
    raffle.registerTickets(alice, 2, keccak256("e-a"));
    raffle.registerTickets(bob, 1, keccak256("e-b")); // entries: [alice, alice, bob]
    vm.stopPrank();
}

function test_drawWinner_rejectsBeforeCloseTime() public {
    _seedEntries();
    vm.prank(operator);
    vm.expectRevert(SolStrikerRaffleRegistry.TooEarly.selector);
    raffle.drawWinner();
}

function test_drawWinner_rejectsZeroEntries() public {
    vm.warp(closeTime + 1);
    vm.prank(operator);
    vm.expectRevert(SolStrikerRaffleRegistry.NoEntries.selector);
    raffle.drawWinner();
}

function test_fullDraw_picksWinnerByModIndex() public {
    _seedEntries();
    vm.warp(closeTime + 1);
    vm.prank(operator);
    raffle.drawWinner();
    assertEq(uint256(raffle.phase()), uint256(SolStrikerRaffleRegistry.Phase.Drawing));

    // Force randomWord = 4 -> 4 % 3 == 1 -> entries[1] == alice
    uint256[] memory words = new uint256[](1);
    words[0] = 4;
    coordinator.fulfillRandomWordsWithOverride(raffle.vrfRequestId(), address(raffle), words);

    assertEq(uint256(raffle.phase()), uint256(SolStrikerRaffleRegistry.Phase.Drawn));
    assertEq(raffle.winner(), alice);
    assertEq(raffle.randomWord(), 4);
}

function test_drawWinner_cannotDrawTwice() public {
    _seedEntries();
    vm.warp(closeTime + 1);
    vm.startPrank(operator);
    raffle.drawWinner();
    vm.expectRevert(SolStrikerRaffleRegistry.WrongPhase.selector);
    raffle.drawWinner();
    vm.stopPrank();
}

function test_register_blockedAfterDrawing() public {
    _seedEntries();
    vm.warp(closeTime + 1);
    vm.prank(operator);
    raffle.drawWinner();
    vm.prank(operator);
    vm.expectRevert(SolStrikerRaffleRegistry.WrongPhase.selector);
    raffle.registerTickets(bob, 1, keccak256("late"));
}
```

- [ ] **Step 2: Run to verify failure**

Run:
```bash
cd contracts && forge test --match-test "test_drawWinner|test_fullDraw|test_register_blockedAfterDrawing" && cd ..
```
Expected: FAIL — `drawWinner` not defined / stub `fulfillRandomWords` does nothing.

- [ ] **Step 3: Add `drawWinner` and replace the `fulfillRandomWords` stub**

In `SolStrikerRaffleRegistry.sol`, add `drawWinner` after `totalTickets`’ location (anywhere in the contract body), and **replace** the temporary `fulfillRandomWords` stub from Task 2 with the real implementation:
```solidity
    function drawWinner() external onlyOperator {
        if (phase != Phase.Open) revert WrongPhase();
        if (block.timestamp < closeTime) revert TooEarly();
        if (entries.length == 0) revert NoEntries();
        phase = Phase.Drawing;
        uint256 reqId = s_vrfCoordinator.requestRandomWords(
            VRFV2PlusClient.RandomWordsRequest({
                keyHash: keyHash,
                subId: subscriptionId,
                requestConfirmations: requestConfirmations,
                callbackGasLimit: callbackGasLimit,
                numWords: 1,
                extraArgs: VRFV2PlusClient._argsToBytes(
                    // nativePayment:true → pay the VRF fee in SOL (the subscription
                    // was funded with test SOL, not LINK). 60% premium vs LINK, but
                    // a one-time draw is negligible.
                    VRFV2PlusClient.ExtraArgsV1({nativePayment: true})
                )
            })
        );
        vrfRequestId = reqId;
        emit DrawRequested(reqId);
    }

    /// @dev Caller is restricted to the VRF coordinator by VRFConsumerBaseV2Plus.
    function fulfillRandomWords(uint256 requestId, uint256[] calldata randomWords)
        internal
        override
    {
        if (phase != Phase.Drawing) revert WrongPhase();
        if (requestId != vrfRequestId) revert BadRequestId();
        uint256 word = randomWords[0];
        randomWord = word;
        winner = entries[word % entries.length];
        phase = Phase.Drawn;
        emit WinnerDrawn(winner, word);
    }
```
Then **delete** the Task-2 stub:
```solidity
    function fulfillRandomWords(uint256, uint256[] calldata) internal virtual override {}
```

- [ ] **Step 4: Run to verify pass**

Run:
```bash
cd contracts && forge test --match-contract SolStrikerRaffleRegistryTest -vv && cd ..
```
Expected: ALL tests PASS (registration + batch + draw lifecycle).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/SolStrikerRaffleRegistry.sol contracts/test/SolStrikerRaffleRegistry.t.sol
git commit -m "feat(M6): VRF drawWinner + fulfillRandomWords winner selection"
```

---

### Task 5: Owner config setters, frozen after Open

**Files:**
- Modify: `contracts/src/SolStrikerRaffleRegistry.sol`
- Modify: `contracts/test/SolStrikerRaffleRegistry.t.sol`

- [ ] **Step 1: Add the failing tests**

Add to `SolStrikerRaffleRegistryTest`:
```solidity
function test_setOperator_ownerOnly_andTakesEffect() public {
    raffle.setOperator(bob); // owner == address(this)
    assertEq(raffle.operator(), bob);
    vm.prank(bob);
    raffle.registerTickets(alice, 1, keccak256("byNewOp")); // no revert
    assertEq(raffle.totalTickets(), 1);
}

function test_setCloseTime_frozenAfterDrawing() public {
    _seedEntries();
    vm.warp(closeTime + 1);
    vm.prank(operator);
    raffle.drawWinner();
    vm.expectRevert(SolStrikerRaffleRegistry.WrongPhase.selector);
    raffle.setCloseTime(uint64(block.timestamp + 100)); // owner == this
}
```

- [ ] **Step 2: Run to verify failure**

Run:
```bash
cd contracts && forge test --match-test "test_setOperator|test_setCloseTime" && cd ..
```
Expected: FAIL — setters not defined.

- [ ] **Step 3: Add the setters**

In `SolStrikerRaffleRegistry.sol`, add (note: `onlyOwner` comes from `VRFConsumerBaseV2Plus` → `ConfirmedOwner`):
```solidity
    function setOperator(address _operator) external onlyOwner {
        if (phase != Phase.Open) revert WrongPhase();
        operator = _operator;
        emit OperatorUpdated(_operator);
    }

    function setCloseTime(uint64 _closeTime) external onlyOwner {
        if (phase != Phase.Open) revert WrongPhase();
        closeTime = _closeTime;
        emit CloseTimeUpdated(_closeTime);
    }
```

- [ ] **Step 4: Run to verify pass**

Run:
```bash
cd contracts && forge test --match-contract SolStrikerRaffleRegistryTest && cd ..
```
Expected: ALL tests PASS.

- [ ] **Step 5: Commit**

```bash
git add contracts/src/SolStrikerRaffleRegistry.sol contracts/test/SolStrikerRaffleRegistry.t.sol
git commit -m "feat(M6): owner config setters frozen after Open phase"
```

---

### Task 6: Deploy script + Solana Devnet deploy + VRF subscription

**Files:**
- Create: `contracts/script/DeployRaffle.s.sol`

- [ ] **Step 1: Write the deploy script**

Create `contracts/script/DeployRaffle.s.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {SolStrikerRaffleRegistry} from "../src/SolStrikerRaffleRegistry.sol";

/// Deploys SolStrikerRaffleRegistry to Solana Devnet. Reads config from env:
///   VRF_COORDINATOR, VRF_SUB_ID, VRF_KEY_HASH, CLOSE_TIME, OPERATOR_ADDRESS
contract DeployRaffle is Script {
    function run() external returns (SolStrikerRaffleRegistry raffle) {
        address coordinator = vm.envAddress("VRF_COORDINATOR");
        uint256 subId = vm.envUint("VRF_SUB_ID");
        bytes32 keyHash = vm.envBytes32("VRF_KEY_HASH");
        uint64 closeTime = uint64(vm.envUint("CLOSE_TIME"));
        address operator = vm.envAddress("OPERATOR_ADDRESS");

        vm.startBroadcast();
        raffle = new SolStrikerRaffleRegistry(
            coordinator, subId, keyHash, 500000, 3, closeTime, operator
        );
        vm.stopBroadcast();
        console2.log("SolStrikerRaffleRegistry:", address(raffle));
    }
}
```

- [ ] **Step 2: Create + fund a VRF v2.5 subscription on Solana Devnet**

Manual (UI) steps — do these once and record the values:
1. Go to https://vrf.chain.link, connect a wallet on **Solana Devnet**, **Create subscription** → record the **subscription id**.
2. Get test LINK + test SOL from https://faucets.chain.link, then **Fund** the subscription with test LINK.
3. Leave the consumer step for Step 4 (we add the deployed contract as consumer after deploy).

- [ ] **Step 3: Deploy to Solana Devnet**

Set env (PowerShell) using the verified Solana Devnet values from the spec, then broadcast. `CLOSE_TIME` = a Unix timestamp after the WC final (for testing, any near-future value works; you can `setCloseTime` later).
```powershell
$env:VRF_COORDINATOR="0x5C210eF41CD1a72de73bF76eC39637bB0d3d7BEE"
$env:VRF_SUB_ID="70448094353984913356078249238468077664788566826510819341937889978179327569516"
$env:VRF_KEY_HASH="0x9e1344a1247c8a1785d0a4681a27152bffdb43666ae5bf7d14d24a5efd44bf71"
$env:CLOSE_TIME="1769900000"
$env:OPERATOR_ADDRESS="<operator wallet address>"
```
Run (uses your deployer key; never commit it):
```bash
cd contracts && forge script script/DeployRaffle.s.sol --rpc-url $SOLANA_RPC_URL --private-key $DEPLOYER_PK --broadcast && cd ..
```
Expected: `SolStrikerRaffleRegistry: 0x...` printed. **Record the address** → it becomes `RAFFLE_CONTRACT_ADDRESS`.

- [ ] **Step 4: Add the deployed contract as a VRF consumer**

In the vrf.chain.link UI for your subscription → **Add consumer** → paste the deployed `RAFFLE_CONTRACT_ADDRESS`.

- [ ] **Step 5: Commit the deploy script**

```bash
git add contracts/script/DeployRaffle.s.sol
git commit -m "chore(M6): Solana Devnet deploy script for SolStrikerRaffleRegistry"
```

---

# Phase 2 — Off-chain wiring (Next.js / Supabase)

### Task 7: `lib/raffle-registry.ts` — server-only viem write client

**Files:**
- Create: `lib/raffle-registry.ts`
- Test: none (integration-verified on Sepolia in Task 11)

- [ ] **Step 1: Write the module**

Create `lib/raffle-registry.ts`:
```ts
import {
  createWalletClient,
  http,
  keccak256,
  stringToHex,
  type Hash,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { publicClient, SOLANA_RPC_URL } from "./chain";

/**
 * Server-only WRITE client for the SolStrikerRaffleRegistry contract. Uses the
 * OPERATOR_PRIVATE_KEY (separate from the treasury key) to register tickets and
 * trigger the draw. Reads reuse the read-only publicClient from chain.ts.
 *
 * Idempotency: a `ref` (entry txHash or conversion id) is hashed to bytes32 and
 * the contract rejects duplicates (processedRefs). We also check processedRefs
 * before writing to avoid wasting a tx on a retry.
 */
function reqEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}`);
  return v;
}

const RAFFLE_ADDRESS = reqEnv("RAFFLE_CONTRACT_ADDRESS") as `0x${string}`;
const operatorAccount = privateKeyToAccount(
  reqEnv("OPERATOR_PRIVATE_KEY") as `0x${string}`,
);

const walletClient = createWalletClient({
  account: operatorAccount,
  chain: baseSepolia,
  transport: http(SOLANA_RPC_URL),
});

export const RAFFLE_ABI = [
  {
    type: "function",
    name: "registerTickets",
    stateMutability: "nonpayable",
    inputs: [
      { name: "wallet", type: "address" },
      { name: "count", type: "uint256" },
      { name: "ref", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "drawWinner",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    name: "processedRefs",
    stateMutability: "view",
    inputs: [{ name: "", type: "bytes32" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "totalTickets",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "phase",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "winner",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "closeTime",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
  },
] as const;

/** Hash an arbitrary off-chain ref (txHash / UUID) to a stable bytes32 key. */
export function refToBytes32(ref: string): `0x${string}` {
  return keccak256(stringToHex(ref));
}

/**
 * Register `count` tickets for `wallet`, keyed by `ref`. Idempotent: returns
 * null if count<1 or the ref was already processed on-chain; otherwise submits
 * the tx and returns its hash. Throws only on an unexpected RPC/contract error.
 */
export async function registerTicketsOnChain(
  wallet: string,
  count: number,
  ref: string,
): Promise<Hash | null> {
  if (!Number.isInteger(count) || count < 1) return null;
  const ref32 = refToBytes32(ref);

  const already = (await publicClient.readContract({
    address: RAFFLE_ADDRESS,
    abi: RAFFLE_ABI,
    functionName: "processedRefs",
    args: [ref32],
  })) as boolean;
  if (already) return null;

  return walletClient.writeContract({
    address: RAFFLE_ADDRESS,
    abi: RAFFLE_ABI,
    functionName: "registerTickets",
    args: [wallet as `0x${string}`, BigInt(count), ref32],
  });
}

/** Trigger the on-chain VRF draw (operator only). Returns the tx hash. */
export async function drawWinnerOnChain(): Promise<Hash> {
  return walletClient.writeContract({
    address: RAFFLE_ADDRESS,
    abi: RAFFLE_ABI,
    functionName: "drawWinner",
    args: [],
  });
}

export interface RaffleState {
  phase: "Open" | "Drawing" | "Drawn";
  totalTickets: number;
  winner: string | null;
  closeTime: number;
}

const PHASES = ["Open", "Drawing", "Drawn"] as const;

/** Read the live raffle state from the contract (read-only). */
export async function getRaffleState(): Promise<RaffleState> {
  const [phaseN, total, win, close] = await Promise.all([
    publicClient.readContract({ address: RAFFLE_ADDRESS, abi: RAFFLE_ABI, functionName: "phase" }),
    publicClient.readContract({ address: RAFFLE_ADDRESS, abi: RAFFLE_ABI, functionName: "totalTickets" }),
    publicClient.readContract({ address: RAFFLE_ADDRESS, abi: RAFFLE_ABI, functionName: "winner" }),
    publicClient.readContract({ address: RAFFLE_ADDRESS, abi: RAFFLE_ABI, functionName: "closeTime" }),
  ]);
  const winnerAddr = (win as string).toLowerCase();
  return {
    phase: PHASES[Number(phaseN)] ?? "Open",
    totalTickets: Number(total),
    winner:
      winnerAddr === "0x0000000000000000000000000000000000000000"
        ? null
        : winnerAddr,
    closeTime: Number(close),
  };
}
```

- [ ] **Step 2: Type-check it compiles in the Next app**

Run:
```bash
npx tsc --noEmit
```
Expected: no new errors from `lib/raffle-registry.ts`.

- [ ] **Step 3: Commit**

```bash
git add lib/raffle-registry.ts
git commit -m "feat(M6): server-only raffle-registry viem write client"
```

---

### Task 8: `convertCoinsToTickets` returns its conversion id

**Files:**
- Modify: `lib/economy-db.ts:267-317`

- [ ] **Step 1: Extend the `ConvertResult` interface**

In `lib/economy-db.ts`, change the interface (currently lines ~267-271):
```ts
export interface ConvertResult {
  newBalance: number;
  ticketsAdded: number;
  coinsBurned: number;
  convId: string;
}
```

- [ ] **Step 2: Return `convId` from `convertCoinsToTickets`**

In the same function, change the final return (currently `return { newBalance, ticketsAdded: numTickets, coinsBurned: cost };`) to:
```ts
  return { newBalance, ticketsAdded: numTickets, coinsBurned: cost, convId };
```

- [ ] **Step 3: Type-check**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors (existing `convert` route spreads `...r`, so the extra field is harmless).

- [ ] **Step 4: Commit**

```bash
git add lib/economy-db.ts
git commit -m "feat(M6): convertCoinsToTickets returns convId for on-chain ref"
```

---

### Task 9: Register purchased tickets on-chain in the entry route

**Files:**
- Modify: `app/api/campaign/enter/route.ts`

- [ ] **Step 1: Import the registry helper**

At the top of `app/api/campaign/enter/route.ts`, add after the existing imports:
```ts
import { registerTicketsOnChain } from "@/lib/raffle-registry";
```

- [ ] **Step 2: Add a best-effort registration helper inside the file**

Add this module-level helper below the imports (above `export async function POST`):
```ts
/**
 * Register the purchased GOAL ticket(s) on-chain (best-effort). Keyed by the
 * entry txHash so retries are idempotent (the contract rejects duplicate refs).
 * A failure here must NOT fail the entry response — the ticket grant already
 * succeeded off-chain and registration can be reconciled later.
 */
async function registerPurchasedTickets(
  wallet: string,
  goalGranted: number | undefined,
  txHash: string,
): Promise<void> {
  if (!goalGranted || goalGranted < 1) return;
  try {
    await registerTicketsOnChain(wallet, goalGranted, txHash);
  } catch (e) {
    console.error("registerTicketsOnChain failed (entry)", e);
  }
}
```

- [ ] **Step 3: Call it on each grant path (3 places)**

In `POST`, after each place that sets `grants` from `grantEntryRewards`, register on-chain. There are three: the `existing` (alreadyProcessed) path, the `23505` race path, and the fresh-entry path. After each successful grant, add:
```ts
    await registerPurchasedTickets(wallet, grants?.goalGranted, txHash);
```
Concretely, add that line:
- after the `grants = { ... }` assignment inside the `if (existing)` block (before its `return`),
- after the `grants = { ... }` assignment inside the `if ((error)...code === "23505")` block (before its `return`),
- and after the fresh-entry `grants = { ... }` assignment (before the final `return NextResponse.json({ ok: true, ticketCount: 1, grants })`).

- [ ] **Step 4: Type-check + lint**

Run:
```bash
npx tsc --noEmit && npm run lint
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/api/campaign/enter/route.ts
git commit -m "feat(M6): register purchased tickets on-chain after entry grant"
```

---

### Task 10: Register converted tickets on-chain in the convert route

**Files:**
- Modify: `app/api/campaign/convert/route.ts`

- [ ] **Step 1: Import the helper**

At the top of `app/api/campaign/convert/route.ts`, add:
```ts
import { registerTicketsOnChain } from "@/lib/raffle-registry";
```

- [ ] **Step 2: Register after a successful convert**

Replace the `try` block body (currently lines ~40-45) with:
```ts
  try {
    const r = await convertCoinsToTickets(wallet, Number(tickets));
    // Best-effort on-chain registration, keyed by the conversion id (idempotent).
    try {
      await registerTicketsOnChain(wallet, r.ticketsAdded, r.convId);
    } catch (e) {
      console.error("registerTicketsOnChain failed (convert)", e);
    }
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
```

- [ ] **Step 3: Type-check + lint**

Run:
```bash
npx tsc --noEmit && npm run lint
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add app/api/campaign/convert/route.ts
git commit -m "feat(M6): register converted tickets on-chain after coin burn"
```

---

### Task 11: Raffle-state read route + admin draw route

**Files:**
- Create: `app/api/campaign/raffle/route.ts`
- Create: `app/api/admin/raffle-draw/route.ts`

- [ ] **Step 1: Write the public raffle-state route**

Create `app/api/campaign/raffle/route.ts`:
```ts
import { NextResponse } from "next/server";
import { getRaffleState } from "@/lib/raffle-registry";

export const dynamic = "force-dynamic";

/** GET /api/campaign/raffle — live on-chain raffle state for the /prize page. */
export async function GET() {
  try {
    const state = await getRaffleState();
    return NextResponse.json(state);
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 2: Write the admin draw route**

Create `app/api/admin/raffle-draw/route.ts` (mirrors the `x-admin-secret` guard in `app/api/admin/settle/route.ts`):
```ts
import { NextResponse } from "next/server";
import { drawWinnerOnChain } from "@/lib/raffle-registry";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/raffle-draw — ADMIN-ONLY trigger for the on-chain VRF draw.
 * Guarded by the x-admin-secret header (== process.env.ADMIN_SECRET).
 * Returns the draw tx hash; the winner is set when VRF fulfills (read via
 * GET /api/campaign/raffle).
 */
export async function POST(req: Request) {
  const adminSecret = process.env.ADMIN_SECRET;
  const provided = req.headers.get("x-admin-secret");
  if (!adminSecret || provided !== adminSecret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const txHash = await drawWinnerOnChain();
    return NextResponse.json({ ok: true, txHash });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
```

- [ ] **Step 3: Type-check + lint**

Run:
```bash
npx tsc --noEmit && npm run lint
```
Expected: no errors.

- [ ] **Step 4: Add env vars to `.env.local`**

Append to `.env.local` (use the deployed address from Task 6; the operator key is the private key for `OPERATOR_ADDRESS`):
```
RAFFLE_CONTRACT_ADDRESS=0x...
OPERATOR_PRIVATE_KEY=0x...
NEXT_PUBLIC_OPERATOR_ADDRESS=0x...
```

- [ ] **Step 5: End-to-end Sepolia dress rehearsal**

With the dev server running (`npm run dev`), verify the full flow against the deployed test contract:
1. Make a test entry (existing flow) → check the entry route logs show a registration tx; confirm on Solana Devnet BaseScan that `TicketsRegistered` fired.
2. Convert coins → ticket (call `POST /api/campaign/convert`) → confirm a second `TicketsRegistered`.
3. `curl http://localhost:3001/api/campaign/raffle` → expect `{ phase: "Open", totalTickets: >=2, winner: null, ... }`.
4. `setCloseTime` to a past timestamp (via `cast send` or the contract owner), then `curl -X POST -H "x-admin-secret: <secret>" http://localhost:3001/api/admin/raffle-draw` → returns a txHash; wait for VRF fulfillment.
5. `curl .../api/campaign/raffle` again → expect `phase: "Drawn"` and a non-null `winner`. Verify on BaseScan that `winner == entries[randomWord % totalTickets]`.

- [ ] **Step 6: Commit**

```bash
git add app/api/campaign/raffle/route.ts app/api/admin/raffle-draw/route.ts
git commit -m "feat(M6): raffle-state read route + admin VRF draw trigger"
```

---

### Task 12: Show draw status on `/prize`

**Files:**
- Modify: `app/prize/PrizePool.tsx`

- [ ] **Step 1: Inspect the current component**

Read `app/prize/PrizePool.tsx` to match its existing data-fetching pattern (it already renders the pot). It uses the same SWR/fetch style as the rest of the app.

- [ ] **Step 2: Fetch + render raffle state**

Add a fetch of `GET /api/campaign/raffle` and render a status line that follows the component's existing styling tokens (accent `#EC0000`, `font-condensed`; see the Tailwind-tokens gotcha in `docs/RESUME.md`):
- `phase === "Open"` → "Raffle open — N tickets in. Draw after the final."
- `phase === "Drawing"` → "Drawing… waiting for Chainlink VRF."
- `phase === "Drawn"` → "Winner: `0xshort…` — verified on-chain." with a BaseScan link to the contract.

Keep it a small, self-contained addition; do not restructure the existing pot UI.

- [ ] **Step 3: Verify in the browser**

Run `npm run dev`, open `http://localhost:3001/prize`, confirm the status line reflects the on-chain state from Task 11's rehearsal (Open with a ticket count, or Drawn with a winner).

- [ ] **Step 4: Commit**

```bash
git add app/prize/PrizePool.tsx
git commit -m "feat(M6): show on-chain raffle draw status on /prize"
```

---

### Task 13: Wrap-up — docs + RESUME update

**Files:**
- Modify: `docs/RESUME.md`

- [ ] **Step 1: Update the milestone state**

In `docs/RESUME.md`, under "what's NEXT", change the M6 line to mark it built (testnet) and record: the deployed Solana Devnet `RAFFLE_CONTRACT_ADDRESS`, the new env vars, the Design-B decision (contract holds no funds; treasury pays), and that the mainnet flip (real LINK + multisig treasury + chainId 8453 coordinator/keyHash) is the remaining gated step.

- [ ] **Step 2: Commit**

```bash
git add docs/RESUME.md
git commit -m "docs(M6): mark on-chain raffle built on testnet; record addresses + next steps"
```

- [ ] **Step 3: Pre-mainnet security gate (do NOT skip before real funds/launch)**

Before any mainnet deploy, run an adversarial review of the contract: `/codex challenge` on `contracts/src/SolStrikerRaffleRegistry.sol` and/or the `security-review` skill. The contract holds no funds (so a bug can't drain a pot), but a wrong-winner or registration bug should still be caught. Record the outcome in `docs/RESUME.md`.

---

## Self-Review (completed during planning)

- **Spec coverage:** §2 ticket model → Tasks 2,9,10 (count math off-chain, 1/$2 via `goalGranted`/`ticketsAdded`); §3 contract → Tasks 2-5; §4.1 entry wiring → Task 9 (payment path untouched); §4.2 convert → Tasks 8,10; §4.3 write client → Task 7; §4.4 `/prize` reads → Tasks 11,12; §4.5 draw+payout trigger → Task 11 (payout itself is a manual treasury action, documented); §4.6 env → Task 11; §5 VRF addresses → Task 6; §6 build/test/rehearsal → Tasks 1-6,11; §7 security gate → Task 13.
- **Cap (§2):** the on-chain purchased count uses `grants.goalGranted`, which the `grant_entry_rewards` RPC already caps at `PURCHASED_GOAL_CAP` (20) — so the cap is honored on-chain without extra contract logic. Converted tickets use `ticketsAdded` (uncapped). ✓
- **Idempotency:** off-chain refs (entry txHash, conversion `convId`) → `refToBytes32` → contract `processedRefs`; pre-check read avoids wasted txs; both register paths are best-effort and never fail the user response. ✓
- **Type consistency:** `registerTicketsOnChain(wallet, count, ref)`, `drawWinnerOnChain()`, `getRaffleState()`, `RaffleState`, `ConvertResult.convId` are defined in Tasks 7/8 and used consistently in Tasks 9/10/11. Contract error selectors used in tests (`NotOperator`, `RefAlreadyProcessed`, `WrongPhase`, `LengthMismatch`, `NoEntries`, `TooEarly`, `ZeroCount`, `BadRequestId`) all exist in the Task-2/3/4 contract. ✓
- **Known external-version risk:** Chainlink import paths (Task 1 Step 6 verifies them) and the `VRFCoordinatorV2_5Mock` constructor signature can differ across `@chainlink/contracts` releases — the plan verifies paths before building and the mock ctor is exercised by Task 2's first compile/run, surfacing any mismatch immediately.
