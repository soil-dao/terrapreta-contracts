// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {ERC20Pausable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

interface IStewards {
    function isSteward(address) external view returns (bool);
}

/**
 * @title TerraPreta
 * @dev ERC20 token representing beneficial units, gated by Stewards membership.
 * Transfers are only allowed between active Stewards members.
 */
contract TerraPreta is
    ERC20,
    ERC20Permit,
    ERC20Pausable,
    AccessControl
{
    // ======================
    // Roles
    // ======================
    bytes32 public constant MINTER_BURNER = keccak256("MINTER_BURNER");
    bytes32 public constant TRANSFER_AGENT = keccak256("TRANSFER_AGENT");
    bytes32 public constant PAUSER = keccak256("PAUSER");
    bytes32 public constant REGISTRY_ADMIN = keccak256("REGISTRY_ADMIN");

    // ======================
    // State
    // ======================
    IStewards private _stewards;
    bool public requireAgentApproval;
    mapping(address => uint256) private _transferNonces;
    mapping(bytes32 => bool) public approved;
    mapping(address => bool) private _blocklisted;

    // ======================
    // Events
    // ======================
    event RegistryUpdated(address indexed newRegistry);
    event RequireAgentApprovalSet(bool enabled);
    event TransferApproved(bytes32 indexed hash, address indexed by);
    event BlocklistUpdated(address indexed account, bool blocked);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    // ======================
    // Errors
    // ======================
    error NotSteward();
    error TransferNeedsAgent();
    error Blocklisted();
    error ZeroAddress();

    // ======================
    // Constructor
    // ======================
    constructor(
        string memory name_,
        string memory symbol_,
        address admin_,
        address stewardsRegistry_
    ) ERC20(name_, symbol_) ERC20Permit(name_) {
        if (admin_ == address(0) || stewardsRegistry_ == address(0))
            revert ZeroAddress();

        _stewards = IStewards(stewardsRegistry_);
        _grantRole(DEFAULT_ADMIN_ROLE, admin_);
        _grantRole(PAUSER, admin_);
        _grantRole(REGISTRY_ADMIN, admin_);
    }

    // ======================
    // View Functions
    // ======================
    /// @notice Returns the address of the Stewards registry contract
    function stewards() public view returns (address) {
        return address(_stewards);
    }

    // ======================
    // Admin Functions
    // ======================
    /// @notice Sets whether transfers require agent approval
    function setRequireAgentApproval(
        bool required
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        requireAgentApproval = required;
        emit RequireAgentApprovalSet(required);
    }

    /// @notice Updates the Stewards registry address
    function setStewards(
        address newRegistry
    ) external onlyRole(REGISTRY_ADMIN) {
        if (newRegistry == address(0)) revert ZeroAddress();
        _stewards = IStewards(newRegistry);
        emit RegistryUpdated(newRegistry);
    }

    /// @notice Adds or removes an address from the blocklist
    function setBlocklist(
        address account,
        bool blocked
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        _blocklisted[account] = blocked;
        emit BlocklistUpdated(account, blocked);
    }

    /// @notice Pre-approves a transfer by its hash
    function approveTransfer(bytes32 hash) external onlyRole(TRANSFER_AGENT) {
        approved[hash] = true;
        emit TransferApproved(hash, msg.sender);
    }

    // ======================
    // Role management helpers
    // ======================
    /// @notice Grant MINTER_BURNER role to an address
    function grantMinterBurner(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        _grantRole(MINTER_BURNER, account);
    }

    /// @notice Revoke MINTER_BURNER role from an address
    function revokeMinterBurner(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(MINTER_BURNER, account);
    }

    /// @notice Grant TRANSFER_AGENT role to an address
    function grantTransferAgent(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        _grantRole(TRANSFER_AGENT, account);
    }

    /// @notice Revoke TRANSFER_AGENT role from an address
    function revokeTransferAgent(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(TRANSFER_AGENT, account);
    }

    /// @notice Grant PAUSER role to an address
    function grantPauser(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        _grantRole(PAUSER, account);
    }

    /// @notice Revoke PAUSER role from an address
    function revokePauser(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(PAUSER, account);
    }

    /// @notice Grant REGISTRY_ADMIN role to an address
    function grantRegistryAdmin(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        _grantRole(REGISTRY_ADMIN, account);
    }

    /// @notice Revoke REGISTRY_ADMIN role from an address
    function revokeRegistryAdmin(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(REGISTRY_ADMIN, account);
    }

    /// @notice Transfer DEFAULT_ADMIN_ROLE from caller to a new admin
    /// @dev Grants DEFAULT_ADMIN_ROLE to `newAdmin` then revokes it from caller in the same tx
    function transferAdmin(address newAdmin) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (newAdmin == address(0)) revert ZeroAddress();
        address previous = msg.sender;
        _grantRole(DEFAULT_ADMIN_ROLE, newAdmin);
        _revokeRole(DEFAULT_ADMIN_ROLE, previous);
        emit AdminTransferred(previous, newAdmin);
    }

    // ======================
    // Token Operations
    // ======================
    /// @notice Mints new tokens to a steward address
    function mint(address to, uint256 amount) external onlyRole(MINTER_BURNER) {
        if (!_stewards.isSteward(to)) revert NotSteward();
        _mint(to, amount);
    }

    /// @notice Burns tokens from an address
    function burn(
        address from,
        uint256 amount
    ) external onlyRole(MINTER_BURNER) {
        _burn(from, amount);
    }

    // Snapshot functionality removed as it's not available in current OZ version

    /// @notice Pauses all token transfers
    function pause() external onlyRole(PAUSER) {
        _pause();
    }

    /// @notice Unpauses token transfers
    function unpause() external onlyRole(PAUSER) {
        _unpause();
    }

    function transferNonce(address account) external view returns (uint256) {
        return _transferNonces[account];
    }
    function computeApprovalHash(
        address from,
        address to,
        uint256 value
    ) external view returns (bytes32) {
        return keccak256(abi.encode(from, to, value, _transferNonces[from]));
    }
    // ======================
    // Internal Functions
    // ======================
    function _update(
        address from,
        address to,
        uint256 value
    ) internal virtual override(ERC20, ERC20Pausable) {
        // Check blocklist for transfers (not burns)
        if (to != address(0) && (_blocklisted[from] || _blocklisted[to]))
            revert Blocklisted();

        // Handle transfers between non-zero addresses
        if (from != address(0) && to != address(0)) {
            if (!_stewards.isSteward(from) || !_stewards.isSteward(to))
                revert NotSteward();

            if (requireAgentApproval) {
                bytes32 hash = keccak256(
                    abi.encode(from, to, value, _transferNonces[from])
                );
                if (!approved[hash]) revert TransferNeedsAgent();
                delete approved[hash];
                unchecked {
                    _transferNonces[from]++;
                }
            }
        }
        // Handle mints
        else if (from == address(0) && to != address(0)) {
            if (!_stewards.isSteward(to)) revert NotSteward();
        }
        // Burns are handled by role check in burn()

        super._update(from, to, value);
    }
}
