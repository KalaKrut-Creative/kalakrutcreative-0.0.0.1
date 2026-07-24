// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/utils/Nonces.sol";

/**
 * @title KalaKrutToken (KALA)
 * @dev A secure, access-controlled ERC20 token with a fixed supply cap,
 * pausable functionality, and governance features.
 *
 * This contract replaces the previous Ownable implementation with a more secure
 * AccessControl model, addressing key vulnerabilities identified in security audits.
 * - The DEFAULT_ADMIN_ROLE is the super-user, capable of granting and revoking roles.
 * - The MINTER_ROLE is required to mint new tokens.
 * - The PAUSER_ROLE is required to pause or unpause token transfers.
 *
 * It is strongly recommended to assign these roles to a multisig wallet for production use.
 */
contract KalaKrutToken is ERC20, ERC20Pausable, AccessControl, ERC20Permit, ERC20Votes {
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18; // 1 Billion tokens

    constructor(address initialAdmin, address initialTreasury)
        ERC20("Kala Token", "KALA")
        ERC20Permit("Kala Token")
    {
        // --- Grant Roles ---
        // The deployer of the contract becomes the default admin.
        // It is critical to transfer this role to a multisig wallet post-deployment.
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
        _grantRole(PAUSER_ROLE, initialAdmin);
        _grantRole(MINTER_ROLE, initialAdmin);

        // --- Mint Initial Supply ---
        // 25% of the max supply is minted to the treasury address.
        uint256 initialSupply = 250_000_000 * 10**18; // 250 Million tokens
        require(initialSupply <= MAX_SUPPLY, "Initial supply exceeds max supply");
        _mint(initialTreasury, initialSupply);
    }

    /**
     * @dev Mints new tokens.
     * - Can only be called by an account with the MINTER_ROLE.
     * - Will fail if the minting action exceeds MAX_SUPPLY.
     */
    function mint(address to, uint256 amount) public onlyRole(MINTER_ROLE) {
        require(ERC20.totalSupply() + amount <= MAX_SUPPLY, "KALA: Mint amount exceeds max supply");
        _mint(to, amount);
    }

    /**
     * @dev Pauses all token transfers.
     * - Can only be called by an account with the PAUSER_ROLE.
     */
    function pause() public onlyRole(PAUSER_ROLE) {
        _pause();
    }

    /**
     * @dev Resumes token transfers.
     * - Can only be called by an account with the PAUSER_ROLE.
     */
    function unpause() public onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    // --- OpenZeppelin Overrides ---

    function _beforeTokenTransfer(address from, address to, uint256 amount)
        internal
        override(ERC20, ERC20Pausable)
    {
        super._beforeTokenTransfer(from, to, amount);
    }

    function _update(address from, address to, uint256 value)
        internal
        override(ERC20, ERC20Votes)
    {
        super._update(from, to, value);
    }

    function nonces(address owner)
        public
        view
        override(ERC20Permit, Nonces)
        returns (uint256)
    {
        return super.nonces(owner);
    }
}
