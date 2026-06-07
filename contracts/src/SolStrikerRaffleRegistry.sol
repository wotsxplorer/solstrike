// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {VRFConsumerBaseV2Plus} from "@chainlink/contracts/src/v0.8/vrf/dev/VRFConsumerBaseV2Plus.sol";
import {VRFV2PlusClient} from "@chainlink/contracts/src/v0.8/vrf/dev/libraries/VRFV2PlusClient.sol";

/// @title SolStrikerRaffleRegistry — zero-custody, provably-fair raffle.
/// @notice Holds NO funds. Records raffle tickets (one array slot per ticket)
///         and draws a single winner via Chainlink VRF v2.5. The prize pot lives
///         in the campaign treasury, which pays the on-chain-selected winner.
contract SolStrikerRaffleRegistry is VRFConsumerBaseV2Plus {
    enum Phase { Open, Drawing, Drawn }

    // raffle state
    address[] public entries;                      // one slot per ticket
    mapping(bytes32 => bool) public processedRefs; // idempotent registration keys
    uint64 public closeTime;                       // draw not allowed before this
    address public operator;                       // may register tickets + draw
    Phase public phase;
    address public winner;
    uint256 public randomWord;
    uint256 public vrfRequestId;

    // VRF config
    uint256 public subscriptionId;
    bytes32 public keyHash;
    uint32 public callbackGasLimit;
    uint16 public requestConfirmations;
    bool public nativePayment; // true = pay VRF fee in native ETH; false = LINK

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
        bool _nativePayment,
        uint64 _closeTime,
        address _operator
    ) VRFConsumerBaseV2Plus(_vrfCoordinator) {
        subscriptionId = _subscriptionId;
        keyHash = _keyHash;
        callbackGasLimit = _callbackGasLimit;
        requestConfirmations = _requestConfirmations;
        nativePayment = _nativePayment;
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
                    VRFV2PlusClient.ExtraArgsV1({nativePayment: nativePayment})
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

    function totalTickets() external view returns (uint256) {
        return entries.length;
    }
}
