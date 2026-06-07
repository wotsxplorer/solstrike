// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {SolStrikerRaffleRegistry} from "../src/SolStrikerRaffleRegistry.sol";

/// Deploys SolStrikerRaffleRegistry to Base Sepolia. Reads config from env:
///   VRF_COORDINATOR, VRF_SUB_ID, VRF_KEY_HASH, CLOSE_TIME, OPERATOR_ADDRESS
/// Optional: NATIVE_PAYMENT ("true"/"false", default true — pay the VRF fee in
/// native ETH since the subscription is funded with test ETH, not LINK).
contract DeployRaffle is Script {
    function run() external returns (SolStrikerRaffleRegistry raffle) {
        address coordinator = vm.envAddress("VRF_COORDINATOR");
        uint256 subId = vm.envUint("VRF_SUB_ID");
        bytes32 keyHash = vm.envBytes32("VRF_KEY_HASH");
        uint64 closeTime = uint64(vm.envUint("CLOSE_TIME"));
        address operator = vm.envAddress("OPERATOR_ADDRESS");
        bool nativePayment = vm.envOr("NATIVE_PAYMENT", true);

        vm.startBroadcast();
        raffle = new SolStrikerRaffleRegistry(
            coordinator,
            subId,
            keyHash,
            500000, // callbackGasLimit
            3, // requestConfirmations
            nativePayment,
            closeTime,
            operator
        );
        vm.stopBroadcast();
        console2.log("SolStrikerRaffleRegistry:", address(raffle));
    }
}
