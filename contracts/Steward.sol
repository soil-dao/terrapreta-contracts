// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title Stewards Membership NFT (Soulbound)
/// @notice Allows users to join/leave as stewards, and admins to manage membership
contract Stewards is ERC721, AccessControl, Pausable {
    using Strings for uint256;

    // Roles
    bytes32 public constant STEWARD_ADMIN = keccak256("STEWARD_ADMIN");
    bytes32 public constant PAUSER = keccak256("PAUSER");

    // Events & Errors
    event StewardJoined(address indexed steward, uint256 indexed tokenId);
    event StewardLeft(address indexed steward, uint256 indexed tokenId);

    /// @dev Prevents transfers except mint/burn
    error Soulbound();
    /// @dev User is already a steward
    error AlreadyJoined(address steward);
    /// @dev User is not a steward
    error NotJoined(address steward);
    /// @dev Caller is not the token owner
    error NotTokenOwner(address caller, uint256 tokenId);
    /// @dev Only admin can perform this action
    error OnlyAdmin(address caller);
    /// @dev Zero address not allowed
    error ZeroAddress();

    // Membership state
    mapping(address => bool) private active;
    string private baseURI;

    constructor(string memory initialBaseURI) ERC721("StewardRegistry", "STEWARD") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        baseURI = initialBaseURI;
    }

    // ========== Membership API ==========

    /// @notice Join as a steward and mint your membership NFT
    function join() external whenNotPaused {
        if (active[msg.sender]) revert AlreadyJoined(msg.sender);
        uint256 tokenId = uint256(uint160(msg.sender));
        active[msg.sender] = true;
        _safeMint(msg.sender, tokenId);
        emit StewardJoined(msg.sender, tokenId);
    }

    /// @notice Leave the stewards and burn your membership NFT
    function leave() external whenNotPaused {
        uint256 tokenId = uint256(uint160(msg.sender));
        if (!active[msg.sender]) revert NotJoined(msg.sender);
        if (_ownerOf(tokenId) != msg.sender) revert NotTokenOwner(msg.sender, tokenId);
        active[msg.sender] = false;
        _burn(tokenId);
        emit StewardLeft(msg.sender, tokenId);
    }

    /// @notice Check if an address is a steward
    /// @param a The address to check
    /// @return True if steward, false otherwise
    function isSteward(address a) external view returns (bool) {
        return active[a];
    }

    /// @notice Admin: Batch join stewards
    /// @param stewards Array of addresses to join
    function joinMany(address[] calldata stewards) external onlyRole(STEWARD_ADMIN) whenNotPaused {
        uint256 len = stewards.length;
        for (uint256 i = 0; i < len; ++i) {
            address steward = stewards[i];
            if (active[steward]) revert AlreadyJoined(steward);
        }
        for (uint256 i = 0; i < len; ++i) {
            address steward = stewards[i];
            uint256 tokenId = uint256(uint160(steward));
            active[steward] = true;
            _safeMint(steward, tokenId);
            emit StewardJoined(steward, tokenId);
        }
    }

    /// @notice Admin: Batch revoke stewards
    /// @param members Array of addresses to revoke
    function revokeBatch(address[] calldata members) external onlyRole(STEWARD_ADMIN) whenNotPaused {
        uint256 len = members.length;
        for (uint256 i = 0; i < len; ++i) {
            if (!active[members[i]]) revert NotJoined(members[i]);
        }
        for (uint256 i = 0; i < len; ++i) {
            address member = members[i];
            uint256 tokenId = uint256(uint160(member));
            active[member] = false;
            _burn(tokenId);
            emit StewardLeft(member, tokenId);
        }
    }

    // ========== Soulbound Enforcement ==========

    function _update(address to, uint256 tokenId, address auth) internal virtual override returns (address from) {
        from = _ownerOf(tokenId);
        // Only allow mint (from == 0) or burn (to == 0)
        if (!(from == address(0) || to == address(0))) revert Soulbound();
        return super._update(to, tokenId, auth);
    }

    function approve(address /*operator*/, uint256 /*tokenId*/) public virtual override {
        revert Soulbound();
    }

    function setApprovalForAll(address /*operator*/, bool /*approved*/) public virtual override {
        revert Soulbound();
    }

    // ========== Metadata ==========

    function setBaseURI(string calldata uri) external onlyRole(DEFAULT_ADMIN_ROLE) {
        baseURI = uri;
    }

    function _baseURI() internal view override returns (string memory) {
        return baseURI;
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        return string.concat(baseURI, Strings.toHexString(tokenId, 20));
    }

    // ========== Pause Control ==========

    function pause() external onlyRole(PAUSER) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER) {
        _unpause();
    }

    // ========== Role Helpers ==========
    /// @notice Grant STEWARD_ADMIN role to an address
    /// @param account Address to grant STEWARD_ADMIN role
    function grantStewardAdmin(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        _grantRole(STEWARD_ADMIN, account);
        emit AdminGranted(account, msg.sender);
    }

    /// @notice Revoke STEWARD_ADMIN role from an address
    /// @param account Address to revoke STEWARD_ADMIN role
    function revokeStewardAdmin(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(STEWARD_ADMIN, account);
        emit AdminRevoked(account, msg.sender);
    }

    /// @notice Grant PAUSER role to an address
    /// @param account Address to grant PAUSER role
    function grantPauser(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        _grantRole(PAUSER, account);
    }

    /// @notice Revoke PAUSER role from an address
    /// @param account Address to revoke PAUSER role
    function revokePauser(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(PAUSER, account);
    }

    /// @notice Transfer DEFAULT_ADMIN_ROLE from caller to a new admin
    /// @dev Grants DEFAULT_ADMIN_ROLE to `newAdmin` then revokes it from caller in the same tx
    /// @param newAdmin Address to transfer admin role to
    function transferAdmin(address newAdmin) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (newAdmin == address(0)) revert ZeroAddress();
        address previous = msg.sender;
        _grantRole(DEFAULT_ADMIN_ROLE, newAdmin);
        _revokeRole(DEFAULT_ADMIN_ROLE, previous);
        emit AdminTransferred(previous, newAdmin);
    }

    // ========== Events for Role Changes ==========
    event AdminGranted(address indexed newAdmin, address indexed by);
    event AdminRevoked(address indexed oldAdmin, address indexed by);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    // ========== ERC721Enumerable Overrides ==========
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}