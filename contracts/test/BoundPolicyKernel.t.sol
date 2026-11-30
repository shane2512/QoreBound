// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {BoundPolicyKernel} from "../src/BoundPolicyKernel.sol";
import {ReceiptRegistry} from "../src/ReceiptRegistry.sol";
import {Phase3TestToken} from "../src/Phase3TestToken.sol";

// Unit-test precompile stand-ins. No cryptography is performed by these fixtures.
contract UnitKeyStatus {
    function pqcKeyStatus(address agent) external pure returns (bool, uint8, bytes memory key, bool) {
        return (agent == address(0xB0B), 1, new bytes(2592), true);
    }
}

contract UnitSignatureCheck {
    function pqcVerify(bytes calldata key, bytes calldata signature, bytes calldata message)
        external
        pure
        returns (bool)
    {
        return key.length == 2592 && signature.length == 4627 && message.length == 32
            && bytes32(signature[:32]) == bytes32(message[:32]);
    }
}

contract UnitToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external {
        allowance[msg.sender][spender] = amount;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (allowance[from][msg.sender] < amount || balanceOf[from] < amount) return false;
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract BoundPolicyKernelTest is Test {
    address private constant OWNER = address(0xA11CE);
    address private constant AGENT = address(0xB0B);
    address private constant RECIPIENT = address(0xCAFE);
    address private constant KEYS = address(0x0a02);
    address private constant VERIFY = address(0x0a01);

    BoundPolicyKernel private kernel;
    ReceiptRegistry private registry;
    UnitToken private token;
    BoundPolicyKernel.Policy private policy;
    BoundPolicyKernel.Intent private intent;

    function setUp() public {
        vm.chainId(9800);
        vm.warp(1100);
        vm.roll(30);
        vm.etch(KEYS, address(new UnitKeyStatus()).code);
        vm.etch(VERIFY, address(new UnitSignatureCheck()).code);
        kernel = new BoundPolicyKernel();
        registry = kernel.registry();
        token = new UnitToken();
        token.mint(OWNER, 1000);
        vm.prank(OWNER);
        token.approve(address(kernel), 1000);

        policy = BoundPolicyKernel.Policy({
            version: 1,
            owner: OWNER,
            agentIdentity: AGENT,
            recipient: RECIPIENT,
            asset: address(token),
            target: address(token),
            maxAmount: 100,
            budget: 150,
            startTime: 1000,
            expiry: 2000,
            executionLimit: 2,
            authMode: 1,
            requestCommitment: keccak256("unit test ciphertext commitment")
        });
        vm.prank(OWNER);
        bytes32 id = kernel.createPolicy(bytes32(uint256(1)), policy);
        intent = BoundPolicyKernel.Intent({
            version: 1,
            cosmosChainHash: kernel.COSMOS_CHAIN_HASH(),
            evmChainId: block.chainid,
            policyId: id,
            policyHash: kernel.hashPolicy(id, policy),
            requestCommitment: policy.requestCommitment,
            agentAddress: AGENT,
            recipient: RECIPIENT,
            asset: address(token),
            target: address(token),
            amount: 90,
            nonce: bytes32(uint256(7)),
            validAfter: 1000,
            validUntil: 1900,
            toolDigest: keccak256("unit test tool digest")
        });
    }

    function testDianaProofTokenPaymentConsumesAllowance() public {
        vm.prank(OWNER);
        Phase3TestToken proofToken = new Phase3TestToken();
        uint256 amount = proofToken.totalSupply();
        assertEq(proofToken.balanceOf(OWNER), amount);

        policy.asset = address(proofToken);
        policy.target = address(proofToken);
        policy.maxAmount = amount;
        policy.budget = amount;
        policy.executionLimit = 1;
        vm.startPrank(OWNER);
        bytes32 id = kernel.createPolicy(bytes32(uint256(2)), policy);
        proofToken.approve(address(kernel), amount);
        vm.stopPrank();

        BoundPolicyKernel.Intent memory proposal = intent;
        proposal.policyId = id;
        proposal.policyHash = kernel.hashPolicy(id, policy);
        proposal.asset = address(proofToken);
        proposal.target = address(proofToken);
        proposal.amount = amount;
        _accept(proposal);

        assertEq(proofToken.balanceOf(OWNER), 0);
        assertEq(proofToken.balanceOf(RECIPIENT), amount);
        assertEq(proofToken.allowance(OWNER, address(kernel)), 0);
    }

    function testValidPaymentAndReceipt() public {
        BoundPolicyKernel.Intent memory proposal = intent;
        bytes32 digest = kernel.hashIntent(proposal);
        ReceiptRegistry.Evaluation memory evaluation = ReceiptRegistry.Evaluation({
            policyId: proposal.policyId,
            policyHash: proposal.policyHash,
            requestCommitment: proposal.requestCommitment,
            intentHash: digest,
            nonce: proposal.nonce,
            agent: AGENT,
            reasonCode: 0
        });
        bytes32 expected = keccak256(
            abi.encode(
                registry.RECEIPT_DOMAIN(),
                block.chainid,
                address(kernel),
                uint256(1),
                evaluation,
                block.number,
                block.timestamp
            )
        );
        vm.expectEmit(true, true, true, true, address(registry));
        emit ReceiptRegistry.ReceiptAnchored(
            bytes32(uint256(1)), proposal.policyId, digest, expected, 1, evaluation, block.number, block.timestamp
        );
        _accept(proposal);
        assertEq(token.balanceOf(OWNER), 910);
        assertEq(token.balanceOf(RECIPIENT), 90);
        assertTrue(kernel.usedNonces(proposal.policyId, proposal.nonce));
        assertEq(registry.receiptHashes(bytes32(uint256(1))), expected);
        (,, uint256 executions, uint256 spent) = kernel.policyState(proposal.policyId);
        assertEq(executions, 1);
        assertEq(spent, 90);
    }

    function testWrongRecipient() public {
        intent.recipient = address(123);
        _reject(intent, BoundPolicyKernel.Reason.RECIPIENT_NOT_ALLOWED);
    }

    function testAmountTooHigh() public {
        intent.amount = 101;
        _reject(intent, BoundPolicyKernel.Reason.AMOUNT_LIMIT_EXCEEDED);
    }

    function testZeroAmount() public {
        intent.amount = 0;
        _reject(intent, BoundPolicyKernel.Reason.AMOUNT_LIMIT_EXCEEDED);
    }

    function testWrongAsset() public {
        intent.asset = address(123);
        _reject(intent, BoundPolicyKernel.Reason.ASSET_NOT_ALLOWED);
    }

    function testExpiredPolicy() public {
        vm.warp(2001);
        _reject(intent, BoundPolicyKernel.Reason.POLICY_EXPIRED);
    }

    function testExpiredIntent() public {
        vm.warp(1901);
        _reject(intent, BoundPolicyKernel.Reason.INTENT_EXPIRED);
    }

    function testReplayedNonce() public {
        _accept(intent);
        _reject(intent, BoundPolicyKernel.Reason.NONCE_ALREADY_USED);
    }

    function testAlteredRequestCommitmentWithValidSignature() public {
        intent.requestCommitment = bytes32(uint256(123));
        _reject(intent, BoundPolicyKernel.Reason.REQUEST_COMMITMENT_MISMATCH);
    }

    function testAlteredPolicyHash() public {
        intent.policyHash = bytes32(uint256(123));
        _reject(intent, BoundPolicyKernel.Reason.INVALID_SIGNATURE);
    }

    function testInvalidPqSignatureAndRetry() public {
        BoundPolicyKernel.Intent memory differentIntent = intent;
        differentIntent.amount = 91;
        _rejectWithSignature(intent, _mockSignature(differentIntent), BoundPolicyKernel.Reason.INVALID_SIGNATURE);
        _accept(intent);
    }

    function testClassicalOnlySignature() public {
        _rejectWithSignature(intent, new bytes(65), BoundPolicyKernel.Reason.CLASSICAL_ONLY_AUTHORIZATION);
        _rejectWithSignature(intent, new bytes(0), BoundPolicyKernel.Reason.CLASSICAL_ONLY_AUTHORIZATION);
    }

    function testClassicalOnlyDoesNotConsumeAllowanceOrBlockAuthorizedPayment() public {
        BoundPolicyKernel.Intent memory proposal = intent;
        uint256 allowanceBefore = token.allowance(OWNER, address(kernel));
        uint256 ownerBalanceBefore = token.balanceOf(OWNER);

        _rejectWithSignature(proposal, new bytes(65), BoundPolicyKernel.Reason.CLASSICAL_ONLY_AUTHORIZATION);
        assertEq(token.allowance(OWNER, address(kernel)), allowanceBefore);
        assertEq(token.balanceOf(OWNER), ownerBalanceBefore);
        (,, uint256 executions, uint256 spent) = kernel.policyState(proposal.policyId);
        assertEq(executions, 0);
        assertEq(spent, 0);

        _accept(proposal);
        assertEq(token.allowance(OWNER, address(kernel)), allowanceBefore - proposal.amount);
        assertEq(token.balanceOf(OWNER), ownerBalanceBefore - proposal.amount);
        _reject(proposal, BoundPolicyKernel.Reason.NONCE_ALREADY_USED);
    }

    function testMissingProofOfPossession() public {
        vm.mockCall(
            KEYS,
            abi.encodeCall(UnitKeyStatus.pqcKeyStatus, (AGENT)),
            abi.encode(true, uint8(1), new bytes(2592), false)
        );
        _reject(intent, BoundPolicyKernel.Reason.CLASSICAL_ONLY_AUTHORIZATION);
    }

    function testMissingKey() public {
        vm.mockCall(
            KEYS, abi.encodeCall(UnitKeyStatus.pqcKeyStatus, (AGENT)), abi.encode(false, uint8(0), new bytes(0), false)
        );
        _reject(intent, BoundPolicyKernel.Reason.CLASSICAL_ONLY_AUTHORIZATION);
    }

    function testMissingVerifierFailsClosed() public {
        vm.etch(VERIFY, "");
        bytes memory signature = _mockSignature(intent);
        vm.expectRevert();
        kernel.submit(intent, signature);
        assertFalse(kernel.usedNonces(intent.policyId, intent.nonce));
        assertEq(kernel.receiptSequence(), 0);
        assertEq(token.balanceOf(RECIPIENT), 0);
    }

    function testUnauthorizedTarget() public {
        intent.target = address(123);
        _reject(intent, BoundPolicyKernel.Reason.TARGET_NOT_ALLOWED);
    }

    function testDuplicateReceiptAndUnauthorizedAnchor() public {
        _accept(intent);
        ReceiptRegistry.Evaluation memory evaluation;
        vm.expectRevert(ReceiptRegistry.KernelOnly.selector);
        registry.anchor(2, evaluation);
        vm.prank(address(kernel));
        vm.expectRevert(ReceiptRegistry.DuplicateReceipt.selector);
        registry.anchor(1, evaluation);
    }

    function testRepeatedRejectionsHaveDistinctReceipts() public {
        intent.target = address(123);
        _reject(intent, BoundPolicyKernel.Reason.TARGET_NOT_ALLOWED);
        _reject(intent, BoundPolicyKernel.Reason.TARGET_NOT_ALLOWED);
        assertNotEq(registry.receiptHashes(bytes32(uint256(1))), registry.receiptHashes(bytes32(uint256(2))));
    }

    function testWrongChainAndWrongAgent() public {
        intent.evmChainId = 1;
        _reject(intent, BoundPolicyKernel.Reason.INVALID_SIGNATURE);
        intent.evmChainId = block.chainid;
        intent.cosmosChainHash = bytes32(uint256(123));
        _reject(intent, BoundPolicyKernel.Reason.INVALID_SIGNATURE);
        intent.cosmosChainHash = kernel.COSMOS_CHAIN_HASH();
        intent.agentAddress = address(123);
        _reject(intent, BoundPolicyKernel.Reason.INVALID_SIGNATURE);
    }

    function testNonexistentAndRevokedPolicy() public {
        BoundPolicyKernel.Intent memory unknown = intent;
        unknown.policyId = bytes32(uint256(123));
        _reject(unknown, BoundPolicyKernel.Reason.POLICY_NOT_FOUND);
        vm.prank(OWNER);
        kernel.revokePolicy(intent.policyId);
        _reject(intent, BoundPolicyKernel.Reason.POLICY_NOT_FOUND);
    }

    function testOwnerOnlyAndFixedTarget() public {
        vm.expectRevert(BoundPolicyKernel.OwnerOnly.selector);
        kernel.createPolicy(bytes32(uint256(2)), policy);
        vm.expectRevert(BoundPolicyKernel.OwnerOnly.selector);
        kernel.revokePolicy(intent.policyId);
        policy.target = address(123);
        vm.prank(OWNER);
        vm.expectRevert(BoundPolicyKernel.InvalidPolicy.selector);
        kernel.createPolicy(bytes32(uint256(2)), policy);
    }

    function testBudgetAndExecutionCount() public {
        _accept(intent);
        intent.nonce = bytes32(uint256(8));
        _reject(intent, BoundPolicyKernel.Reason.AMOUNT_LIMIT_EXCEEDED);
        intent.amount = 50;
        _accept(intent);
        intent.nonce = bytes32(uint256(9));
        intent.amount = 1;
        _reject(intent, BoundPolicyKernel.Reason.AMOUNT_LIMIT_EXCEEDED);
    }

    function testTransferFailureRollsBackNonceAndReceipt() public {
        vm.prank(OWNER);
        token.approve(address(kernel), 0);
        bytes memory signature = _mockSignature(intent);
        vm.expectRevert(BoundPolicyKernel.TransferFailed.selector);
        kernel.submit(intent, signature);
        assertFalse(kernel.usedNonces(intent.policyId, intent.nonce));
        assertEq(kernel.receiptSequence(), 0);
        assertEq(registry.receiptHashes(bytes32(uint256(1))), bytes32(0));
        (,, uint256 executions, uint256 spent) = kernel.policyState(intent.policyId);
        assertEq(executions, 0);
        assertEq(spent, 0);
        vm.prank(OWNER);
        token.approve(address(kernel), 1000);
        _accept(intent);
    }

    function testTypeScriptAbiVectors() public {
        address vectorKernel = 0x4444444444444444444444444444444444444444;
        vm.etch(vectorKernel, address(kernel).code);
        BoundPolicyKernel vector = BoundPolicyKernel(vectorKernel);
        address asset = 0x5555555555555555555555555555555555555555;
        bytes32 salt = 0xabababababababababababababababababababababababababababababababab;
        bytes32 commitment = 0xcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd;
        BoundPolicyKernel.Policy memory p = BoundPolicyKernel.Policy({
            version: 1,
            owner: 0x1111111111111111111111111111111111111111,
            agentIdentity: 0x2222222222222222222222222222222222222222,
            recipient: 0x3333333333333333333333333333333333333333,
            asset: asset,
            target: asset,
            maxAmount: 8_000_000,
            budget: 0,
            startTime: 1000,
            expiry: 2000,
            executionLimit: 1,
            authMode: 1,
            requestCommitment: commitment
        });
        bytes32 id = vector.derivePolicyId(p.owner, salt);
        assertEq(id, 0xb7ff36d697a6fde72de475d4417893b0f76c6eac829e7ab1c9495780e0158e43);
        bytes32 pHash = vector.hashPolicy(id, p);
        assertEq(pHash, 0x4ba5d7537992230448ddfdb458c08209d1b4bad06afd133340d0977991ee8fd4);

        BoundPolicyKernel.Intent memory proposal = BoundPolicyKernel.Intent({
            version: 1,
            cosmosChainHash: vector.COSMOS_CHAIN_HASH(),
            evmChainId: block.chainid,
            policyId: id,
            policyHash: pHash,
            requestCommitment: commitment,
            agentAddress: p.agentIdentity,
            recipient: p.recipient,
            asset: asset,
            target: asset,
            amount: 7_500_000,
            nonce: 0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee,
            validAfter: 1000,
            validUntil: 1900,
            toolDigest: 0x0101010101010101010101010101010101010101010101010101010101010101
        });
        bytes32 digest = vector.hashIntent(proposal);
        assertEq(digest, 0x9248d8572e273fd0c623bd863a93165324225feae933ac1ba9c42889b94992c5);

        vm.prank(vectorKernel);
        ReceiptRegistry vectorRegistry = new ReceiptRegistry();
        assertEq(vectorRegistry.kernel(), vectorKernel);
        vm.prank(vectorKernel);
        bytes32 receiptId = vectorRegistry.anchor(
            1,
            ReceiptRegistry.Evaluation({
                policyId: id,
                policyHash: pHash,
                requestCommitment: commitment,
                intentHash: digest,
                nonce: proposal.nonce,
                agent: p.agentIdentity,
                reasonCode: uint8(BoundPolicyKernel.Reason.RECIPIENT_NOT_ALLOWED)
            })
        );
        assertEq(
            vectorRegistry.receiptHashes(receiptId), 0xb4f0e760c5a938e0599024a23ee9ff6586d67876f0ac64af913d99ece91c0cc0
        );
    }

    function _mockSignature(BoundPolicyKernel.Intent memory proposal) private view returns (bytes memory) {
        return bytes.concat(kernel.hashIntent(proposal), new bytes(4627 - 32));
    }

    function _accept(BoundPolicyKernel.Intent memory proposal) private {
        (bool executed, BoundPolicyKernel.Reason reason) = kernel.submit(proposal, _mockSignature(proposal));
        assertTrue(executed);
        assertEq(uint8(reason), 0);
    }

    function _reject(BoundPolicyKernel.Intent memory proposal, BoundPolicyKernel.Reason expected) private {
        _rejectWithSignature(proposal, _mockSignature(proposal), expected);
    }

    function _rejectWithSignature(
        BoundPolicyKernel.Intent memory proposal,
        bytes memory signature,
        BoundPolicyKernel.Reason expected
    ) private {
        uint256 originalBalance = token.balanceOf(RECIPIENT);
        bool wasConsumed = kernel.usedNonces(proposal.policyId, proposal.nonce);
        uint256 sequence = kernel.receiptSequence() + 1;
        bytes32 digest = kernel.hashIntent(proposal);
        vm.expectEmit(true, true, false, true, address(kernel));
        emit BoundPolicyKernel.IntentRejected(proposal.policyId, digest, proposal.requestCommitment, expected);
        (bool executed, BoundPolicyKernel.Reason reason) = kernel.submit(proposal, signature);
        assertFalse(executed);
        assertEq(uint8(reason), uint8(expected));
        assertEq(token.balanceOf(RECIPIENT), originalBalance);
        assertEq(kernel.usedNonces(proposal.policyId, proposal.nonce), wasConsumed);
        assertEq(kernel.receiptSequence(), sequence);
        assertNotEq(registry.receiptHashes(bytes32(sequence)), bytes32(0));
    }
}
