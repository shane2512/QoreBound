// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IQorePQC} from "./IQorePQC.sol";
import {ReceiptRegistry} from "./ReceiptRegistry.sol";

interface IERC20TransferFrom {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract BoundPolicyKernel {
    bytes32 public constant POLICY_DOMAIN = keccak256("bound-v1|policy");
    bytes32 public constant INTENT_DOMAIN = keccak256("bound-v1|intent");
    bytes32 public constant COSMOS_CHAIN_HASH = keccak256("qorechain-diana");
    IQorePQC private constant PQC_KEYS = IQorePQC(address(0x0a02));
    IQorePQC private constant PQC_VERIFY = IQorePQC(address(0x0a01));
    uint8 private constant ML_DSA_87 = 1; // AlgorithmDilithium5 in @qorechain/sdk 0.14.0.

    // Wire values mirror packages/policy-types/src/rejection-codes.ts, starting at 1.
    enum Reason {
        NONE,
        INVALID_SIGNATURE,
        POLICY_NOT_FOUND,
        POLICY_EXPIRED,
        INTENT_EXPIRED,
        NONCE_ALREADY_USED,
        RECIPIENT_NOT_ALLOWED,
        ASSET_NOT_ALLOWED,
        AMOUNT_LIMIT_EXCEEDED,
        TARGET_NOT_ALLOWED,
        REQUEST_COMMITMENT_MISMATCH,
        CLASSICAL_ONLY_AUTHORIZATION
    }

    struct Policy {
        uint256 version;
        address owner;
        address agentIdentity;
        address recipient;
        address asset;
        address target;
        uint256 maxAmount;
        uint256 budget; // Zero represents no separate budget; the count still limits total spend.
        uint256 startTime;
        uint256 expiry;
        uint256 executionLimit;
        uint256 authMode; // 1 = ML-DSA required.
        bytes32 requestCommitment;
    }

    struct Intent {
        uint256 version;
        bytes32 cosmosChainHash;
        uint256 evmChainId;
        bytes32 policyId;
        bytes32 policyHash;
        bytes32 requestCommitment;
        address agentAddress;
        address recipient;
        address asset;
        address target;
        uint256 amount;
        bytes32 nonce;
        uint256 validAfter;
        uint256 validUntil;
        bytes32 toolDigest;
    }

    struct PolicyState {
        bytes32 policyHash;
        bool revoked;
        uint256 executions;
        uint256 spent;
    }

    error InvalidPolicy();
    error PolicyAlreadyExists();
    error OwnerOnly();
    error InvalidIntent();
    error ReentrantSubmission();
    error TransferFailed();

    event PolicyCreated(bytes32 indexed policyId, bytes32 indexed policyHash, address indexed owner);
    event PolicyRevoked(bytes32 indexed policyId);
    event IntentAccepted(bytes32 indexed policyId, bytes32 indexed intentHash, bytes32 requestCommitment);
    event IntentRejected(
        bytes32 indexed policyId, bytes32 indexed intentHash, bytes32 requestCommitment, Reason reason
    );
    event PaymentExecuted(
        bytes32 indexed policyId, bytes32 indexed intentHash, address indexed recipient, address asset, uint256 amount
    );
    event NonceConsumed(bytes32 indexed policyId, bytes32 indexed nonce, bytes32 indexed intentHash);

    ReceiptRegistry public immutable registry = new ReceiptRegistry();
    mapping(bytes32 => Policy) private policies;
    mapping(bytes32 => PolicyState) public policyState;
    mapping(bytes32 => mapping(bytes32 => bool)) public usedNonces;
    uint256 public receiptSequence;
    bool private submitting;

    function derivePolicyId(address owner, bytes32 salt) public pure returns (bytes32) {
        return keccak256(abi.encode(owner, salt));
    }

    function hashPolicy(bytes32 policyId, Policy calldata policy) public pure returns (bytes32) {
        return keccak256(abi.encode(POLICY_DOMAIN, policyId, policy));
    }

    function hashIntent(Intent calldata intent) public view returns (bytes32) {
        return keccak256(abi.encode(INTENT_DOMAIN, address(this), intent));
    }

    function getPolicy(bytes32 policyId) external view returns (Policy memory) {
        return policies[policyId];
    }

    function createPolicy(bytes32 salt, Policy calldata policy) external returns (bytes32 policyId) {
        if (msg.sender != policy.owner) revert OwnerOnly();
        if (
            policy.version != 1 || policy.authMode != 1 || policy.agentIdentity == address(0)
                || policy.recipient == address(0) || policy.recipient == policy.owner || policy.asset.code.length == 0
                || policy.target != policy.asset || policy.maxAmount == 0 || policy.expiry <= block.timestamp
                || policy.startTime >= policy.expiry || policy.executionLimit == 0
                || policy.requestCommitment == bytes32(0)
        ) revert InvalidPolicy();

        policyId = derivePolicyId(policy.owner, salt);
        if (policies[policyId].owner != address(0)) revert PolicyAlreadyExists();
        bytes32 commitment = hashPolicy(policyId, policy);
        policies[policyId] = policy;
        policyState[policyId].policyHash = commitment;
        emit PolicyCreated(policyId, commitment, policy.owner);
    }

    function revokePolicy(bytes32 policyId) external {
        if (msg.sender != policies[policyId].owner) revert OwnerOnly();
        policyState[policyId].revoked = true;
        emit PolicyRevoked(policyId);
    }

    function submit(Intent calldata intent, bytes calldata signature) external returns (bool executed, Reason reason) {
        if (submitting) revert ReentrantSubmission();
        if (intent.policyId == bytes32(0)) revert InvalidIntent();
        submitting = true;

        bytes32 digest = hashIntent(intent);
        Policy storage policy = policies[intent.policyId];
        PolicyState storage state = policyState[intent.policyId];
        reason = _check(intent, signature, digest, policy, state);
        executed = reason == Reason.NONE;
        if (executed) {
            _execute(intent, digest, policy.owner, state, policy.budget != 0);
        } else {
            emit IntentRejected(intent.policyId, digest, intent.requestCommitment, reason);
        }

        registry.anchor(
            ++receiptSequence,
            ReceiptRegistry.Evaluation({
                policyId: intent.policyId,
                policyHash: state.policyHash,
                requestCommitment: intent.requestCommitment,
                intentHash: digest,
                nonce: intent.nonce,
                agent: intent.agentAddress,
                reasonCode: uint8(reason)
            })
        );
        submitting = false;
    }

    function _check(
        Intent calldata intent,
        bytes calldata signature,
        bytes32 digest,
        Policy storage policy,
        PolicyState storage state
    ) private view returns (Reason) {
        if (policy.owner == address(0) || state.revoked) return Reason.POLICY_NOT_FOUND;
        if (
            intent.version != 1 || intent.evmChainId != block.chainid || intent.cosmosChainHash != COSMOS_CHAIN_HASH
                || intent.policyHash != state.policyHash || intent.agentAddress != policy.agentIdentity
        ) return Reason.INVALID_SIGNATURE;
        if (block.timestamp < policy.startTime || block.timestamp > policy.expiry) return Reason.POLICY_EXPIRED;
        if (block.timestamp < intent.validAfter || block.timestamp > intent.validUntil) return Reason.INTENT_EXPIRED;
        if (usedNonces[intent.policyId][intent.nonce]) return Reason.NONCE_ALREADY_USED;
        if (intent.asset != policy.asset) return Reason.ASSET_NOT_ALLOWED;
        if (intent.recipient != policy.recipient) return Reason.RECIPIENT_NOT_ALLOWED;
        if (
            intent.amount == 0 || intent.amount > policy.maxAmount || state.executions >= policy.executionLimit
                || (policy.budget != 0 && intent.amount > policy.budget - state.spent)
        ) return Reason.AMOUNT_LIMIT_EXCEEDED;
        if (intent.target != policy.target) return Reason.TARGET_NOT_ALLOWED;
        if (intent.requestCommitment != policy.requestCommitment) return Reason.REQUEST_COMMITMENT_MISMATCH;
        if (signature.length == 0 || signature.length == 64 || signature.length == 65) {
            return Reason.CLASSICAL_ONLY_AUTHORIZATION;
        }
        if (signature.length != 4627) return Reason.INVALID_SIGNATURE;

        (bool registered, uint8 algorithm, bytes memory key, bool proven) = PQC_KEYS.pqcKeyStatus(policy.agentIdentity);
        if (!registered || !proven || algorithm != ML_DSA_87 || key.length != 2592) {
            return Reason.CLASSICAL_ONLY_AUTHORIZATION;
        }
        return PQC_VERIFY.pqcVerify(key, signature, abi.encodePacked(digest)) ? Reason.NONE : Reason.INVALID_SIGNATURE;
    }

    function _execute(Intent calldata intent, bytes32 digest, address owner, PolicyState storage state, bool hasBudget)
        private
    {
        usedNonces[intent.policyId][intent.nonce] = true;
        ++state.executions;
        if (hasBudget) state.spent += intent.amount;
        emit NonceConsumed(intent.policyId, intent.nonce, digest);
        emit IntentAccepted(intent.policyId, digest, intent.requestCommitment);

        address target = intent.target;
        if (target.code.length == 0) revert TransferFailed();
        (bool ok, bytes memory result) =
            target.call(abi.encodeCall(IERC20TransferFrom.transferFrom, (owner, intent.recipient, intent.amount)));
        if (!ok || result.length != 32 || abi.decode(result, (uint256)) != 1) {
            revert TransferFailed();
        }
        emit PaymentExecuted(intent.policyId, digest, intent.recipient, intent.asset, intent.amount);
    }
}
