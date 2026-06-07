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
    address operator = address(0xBEEF);
    address alice = address(0xA11CE);
    address bob = address(0xB0B);
    uint64 closeTime = uint64(block.timestamp + 1 days);

    function setUp() public {
        // VRFCoordinatorV2_5Mock(baseFee, gasPriceLink, weiPerUnitLink)
        coordinator = new VRFCoordinatorV2_5Mock(0.1 ether, 1e9, 4e15);
        subId = coordinator.createSubscription();
        coordinator.fundSubscription(subId, 100 ether); // LINK balance (nativePayment=false)
        // nativePayment=false in tests so the mock charges the LINK balance above.
        raffle = new SolStrikerRaffleRegistry(
            address(coordinator), subId, KEY_HASH, 500000, 3, false, closeTime, operator
        );
        coordinator.addConsumer(subId, address(raffle));
    }

    function _seedEntries() internal {
        vm.startPrank(operator);
        raffle.registerTickets(alice, 2, keccak256("e-a"));
        raffle.registerTickets(bob, 1, keccak256("e-b")); // entries: [alice, alice, bob]
        vm.stopPrank();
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

    function test_setOperator_ownerOnly_andTakesEffect() public {
        raffle.setOperator(bob); // owner == address(this), the deployer
        assertEq(raffle.operator(), bob);
        vm.prank(bob);
        raffle.registerTickets(alice, 1, keccak256("byNewOp"));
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
}
