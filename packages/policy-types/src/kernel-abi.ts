import { parseAbi } from "viem";

export const kernelAbi = parseAbi([
  "function registry() view returns (address)",
  "function submit((uint256 version, bytes32 cosmosChainHash, uint256 evmChainId, bytes32 policyId, bytes32 policyHash, bytes32 requestCommitment, address agentAddress, address recipient, address asset, address target, uint256 amount, bytes32 nonce, uint256 validAfter, uint256 validUntil, bytes32 toolDigest) intent, bytes signature) returns (bool executed, uint8 reason)",
  "event PaymentExecuted(bytes32 indexed policyId, bytes32 indexed intentHash, address indexed recipient, address asset, uint256 amount)",
  "event IntentRejected(bytes32 indexed policyId, bytes32 indexed intentHash, bytes32 requestCommitment, uint8 reason)",
]);

export const registryAbi = parseAbi([
  "function kernel() view returns (address)",
  "function receiptHashes(bytes32 receiptId) view returns (bytes32)",
  "event ReceiptAnchored(bytes32 indexed receiptId, bytes32 indexed policyId, bytes32 indexed intentHash, bytes32 receiptHash, uint256 sequence, (bytes32 policyId, bytes32 policyHash, bytes32 requestCommitment, bytes32 intentHash, bytes32 nonce, address agent, uint8 reasonCode) evaluation, uint256 blockNumber, uint256 timestamp)",
]);
