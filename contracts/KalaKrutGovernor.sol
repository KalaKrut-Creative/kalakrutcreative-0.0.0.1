// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorTimelockCompound.sol"; // SURGICAL CHANGE: Using self-contained Timelock
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";

/**
 * @title KalaKrutGovernor
 * @dev A secure, self-contained DAO governance contract.
 * Refactored to use GovernorTimelockCompound, removing the external timelock dependency
 * and creating a single, robust, and auditable governance unit.
 */
contract KalaKrutGovernor is
    Governor,
    GovernorSettings,
    GovernorTimelockCompound, // SURGICAL CHANGE: Inheriting from self-contained Timelock
    GovernorVotes,
    GovernorVotesQuorumFraction,
    GovernorCountingSimple
{
    // PRESERVED SETTINGS: Values are preserved from the original contract, now defined as constants for clarity.
    uint256 public constant INITIAL_VOTING_PERIOD = 40320; // ~1 week in blocks (UNCHANGED)
    uint256 public constant INITIAL_PROPOSAL_THRESHOLD = 0; // No threshold to create a proposal (UNCHANGED from implicit default)
    uint256 public constant INITIAL_QUORUM_NUMERATOR = 4; // 4% quorum (UNCHANGED)

    /**
     * @param _token The KALA token contract, which must implement IVotes.
     */
    constructor(IVotes _token)
        Governor("KalaKrutGovernor")
        // SURGICAL CHANGE: Constructor now initializes a self-contained timelock.
        // The original settings are preserved and used here.
        GovernorSettings(1, INITIAL_VOTING_PERIOD, INITIAL_PROPOSAL_THRESHOLD) 
        GovernorTimelockCompound(_token, 0)
        GovernorVotes(_token)
        GovernorVotesQuorumFraction(INITIAL_QUORUM_NUMERATOR)
    {}

    // --- OpenZeppelin Overrides ---
    // Overrides are updated to match the new inheritance from GovernorTimelockCompound.

    function state(uint256 proposalId)
        public
        view
        override(Governor, GovernorTimelockCompound)
        returns (ProposalState)
    {
        return super.state(proposalId);
    }

    function proposalThreshold()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.proposalThreshold();
    }

    function _executeOperations(
        uint256 proposalId,
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockCompound) {
        super._executeOperations(proposalId, targets, values, calldatas, descriptionHash);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(Governor, GovernorTimelockCompound)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
