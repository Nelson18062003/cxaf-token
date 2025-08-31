// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
Backend
/**
 * cXAF Stablecoin (MVP)
 * - ERC20 with 6 decimals (1 cXAF == 1 XAF == 1e6 base units)
 * - Roles (AccessControl): ADMIN, MINTER, BURNER, PAUSER
 * - Mint requires a unique fiat RefID to prevent double-mint
 * - Users can burn to request fiat payout (off-chain settlement)
 * - Pausable for operational safety
 * - Events carry references for audit/reconciliation
 *
 * IMPORTANT (OZ v5 import paths):
 *  - Pausable is in `utils/Pausable.sol` (NOT security/)
 */

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

contract CXAFToken is ERC20, ERC20Burnable, AccessControl, Pausable {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant BURNER_ROLE = keccak256("BURNER_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    // Prevents double-mint against the same off-chain deposit reference
    mapping(bytes32 => bool) public fiatRefUsed;

    // --- Events with audit refs (indexed for easy backend filtering) ---
    event MintedWithFiatRef(address indexed to, uint256 amount, bytes32 indexed fiatRef, string channel);
    event RedeemRequested(address indexed from, uint256 amount, bytes32 indexed payoutRef, string channel);

    constructor(address admin_)
        ERC20("cXAF Stablecoin", "cXAF")
    {
        _grantRole(DEFAULT_ADMIN_ROLE, admin_);
        _grantRole(MINTER_ROLE, admin_);
        _grantRole(BURNER_ROLE, admin_);
        _grantRole(PAUSER_ROLE, admin_);
    }

    /// 6 decimals so on-chain units map cleanly to fiat cents-like units (XAF has no cents, but 6 is industry-standard for fiat-pegged UX)
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /**
     * Mint tokens after confirming a fiat deposit off-chain.
     * Only MINTER_ROLE (your backend service account) can call this.
     *
     * @param to      user wallet receiving cXAF
     * @param amount  amount in 1e6 units (e.g., 10,000 XAF => 10_000 * 1e6)
     * @param fiatRef unique deposit reference from bank/MoMo (hashable)
     * @param channel "MTN_MOMO", "ORANGE", "BANK", etc. (for audit)
     */
    function mintWithFiatRef(
        address to,
        uint256 amount,
        bytes32 fiatRef,
        string calldata channel
    ) external onlyRole(MINTER_ROLE) whenNotPaused {
        require(to != address(0), "to=0");
        require(amount > 0, "amount=0");
        require(fiatRef != bytes32(0), "ref=0");
        require(!fiatRefUsed[fiatRef], "ref used");

        fiatRefUsed[fiatRef] = true;
        _mint(to, amount);

        emit MintedWithFiatRef(to, amount, fiatRef, channel);
    }

    /**
     * User burns their cXAF to request a fiat payout off-chain.
     * Backend listens to RedeemRequested event, pays on the chosen rail,
     * and stores payoutRef in your off-chain ledger.
     */
    function burnForRedeem(
        uint256 amount,
        bytes32 payoutRef,
        string calldata channel
    ) external whenNotPaused {
        require(amount > 0, "amount=0");
        _burn(_msgSender(), amount);
        emit RedeemRequested(_msgSender(), amount, payoutRef, channel);
    }

    /// Admin/operator burn (for custodial/operational flows)
    function adminBurnFrom(address account, uint256 amount)
        external
        onlyRole(BURNER_ROLE)
        whenNotPaused
    {
        _burn(account, amount);
    }

    /// Emergency/maintenance controls
    function pause() external onlyRole(PAUSER_ROLE) { _pause(); }
    function unpause() external onlyRole(PAUSER_ROLE) { _unpause(); }

    /**
     * OpenZeppelin v5 uses _update instead of _beforeTokenTransfer for hooks.
     * We block transfers while paused (mint/transfer/burn all route via _update).
     */
    function _update(address from, address to, uint256 value)
        internal
        override
        whenNotPaused
    {
        super._update(from, to, value);
    }
}
