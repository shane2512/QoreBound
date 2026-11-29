// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IQorePQC — QoreChain post-quantum precompiles (active on qorechain-diana).
/// @notice Addresses and interface per @qorechain/evm PRECOMPILE_ADDRESSES and the
///         official IQorePQC ABI. The kernel reads the agent's ML-DSA-87 key from the
///         chain's own registry (pqcKeyStatus) and verifies intents with pqcVerify.
interface IQorePQC {
    /// ML-DSA-87 (FIPS 204) verification: 2592-byte key, 4627-byte signature.
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        view
        returns (bool valid);

    /// The ML-DSA-87 key an account registered on chain (with proof-of-possession flag).
    function pqcKeyStatus(address account)
        external
        view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven);
}
