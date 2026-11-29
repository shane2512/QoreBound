// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Records the kernel's evaluated outcomes. The enclosing log binds each anchor to its transaction.
contract ReceiptRegistry {
    error KernelOnly();
    error DuplicateReceipt();

    bytes32 public constant RECEIPT_DOMAIN = keccak256("bound-v1|onchain-receipt");
    address public immutable kernel = msg.sender;
    mapping(bytes32 => bytes32) public receiptHashes;

    struct Evaluation {
        bytes32 policyId;
        bytes32 policyHash;
        bytes32 requestCommitment;
        bytes32 intentHash;
        bytes32 nonce;
        address agent;
        uint8 reasonCode;
    }

    event ReceiptAnchored(
        bytes32 indexed receiptId,
        bytes32 indexed policyId,
        bytes32 indexed intentHash,
        bytes32 receiptHash,
        uint256 sequence,
        Evaluation evaluation,
        uint256 blockNumber,
        uint256 timestamp
    );

    function anchor(uint256 sequence, Evaluation calldata evaluation) external returns (bytes32 receiptId) {
        if (msg.sender != kernel) revert KernelOnly();
        receiptId = bytes32(sequence);
        if (receiptHashes[receiptId] != bytes32(0)) revert DuplicateReceipt();

        bytes32 commitment = keccak256(
            abi.encode(RECEIPT_DOMAIN, block.chainid, kernel, sequence, evaluation, block.number, block.timestamp)
        );
        receiptHashes[receiptId] = commitment;
        emit ReceiptAnchored(
            receiptId,
            evaluation.policyId,
            evaluation.intentHash,
            commitment,
            sequence,
            evaluation,
            block.number,
            block.timestamp
        );
    }
}
