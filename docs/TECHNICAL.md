# Technical Documentation — Soildao PMA

This technical document explains the architecture, contracts, APIs, roles, errors, tests, and developer workflows for the Soildao PMA repository.

Contents
- Overview
- Contracts
  - `Stewards` (ERC-721, soulbound)
  - `TerraPreta` (ERC-20, membership-gated)
- Roles and permissions
- Custom errors and events
- Token transfer rules and agent approvals
- Blocklist and pause behavior
- Tests and coverage
- CI configuration
- Developer setup and commands
- Security considerations
- Next steps / optional improvements

---

## Overview

This repository implements a Proof-of-Membership Agreement (PMA) composed of a membership registry (`Stewards`) and a membership-gated ERC-20 (`TerraPreta`). The design goal is to ensure that only active members (stewards) can hold and transfer the beneficial unit tokens while enabling administrative controls for compliance (pause/blocklist/agent approvals).

## Contracts

### `Stewards` (summary)
- Soulbound ERC-721 membership token.
- Implements `AccessControl` for role-based administration.
- Roles (examples): `DEFAULT_ADMIN_ROLE`, `STEWARD_ADMIN`, `PAUSER`.
- API highlights:
  - `join()` / `leave()` — public functions: anyone can call `join()` to self-mint their steward NFT and become a steward; any steward can call `leave()` to burn their NFT and leave.
  - `isSteward(address)` — returns membership status; this is used by `TerraPreta`.
  - Admins with `STEWARD_ADMIN` can perform batch operations (`joinMany`, `revokeBatch`) and manage steward roles.

Refer to `contracts/Steward.sol` for full implementation details and docstrings.

### `TerraPreta`
- Inherits: `ERC20`, `ERC20Permit`, `ERC20Pausable`, `AccessControl`.
- Purpose: Non-voting beneficial unit token; transfers are restricted to active `Stewards` members.

Key features:
- `mint(address to, uint256 amount)` — callable only by `MINTER_BURNER`. Requires recipient to be an active steward.
- `burn(address from, uint256 amount)` — callable only by `MINTER_BURNER`.
- Transfer gating: `transfer` and `transferFrom` are restricted so both `from` and `to` must be active stewards (except mint/burn involving zero address).
- Blocklist: Admins can block addresses from sending/receiving tokens.
- Optional strict mode: When `requireAgentApproval == true`, transfers require a pre-approved `bytes32` hash created from `(from, to, amount, nonce)` and signed off by a `TRANSFER_AGENT` via `approveTransfer(hash)`.
- EIP-2612 permit support via `ERC20Permit`.

See `contracts/TerraPreta.sol` for implementation and NatSpec comments.

## Roles and permissions

`TerraPreta` roles (AccessControl):
- `DEFAULT_ADMIN_ROLE` — full administrative access; typically a Gnosis Safe or multisig.
- `MINTER_BURNER` — allowed to mint and burn tokens (issuer/escrow).
- `TRANSFER_AGENT` — can call `approveTransfer(bytes32)` to approve specific transfers in strict mode.
- `PAUSER` — can pause/unpause token transfers.
- `REGISTRY_ADMIN` — can update the address of the `Stewards` registry.

`Stewards` roles (example):
- `DEFAULT_ADMIN_ROLE` — manage steward admins and global settings.
- `STEWARD_ADMIN` — manage steward allocations and batch operations.
- `PAUSER` — pause membership operations.

## Custom errors and events

`TerraPreta` uses custom errors for gas-efficient failure modes; key errors include:
- `NotSteward()` — reverted when a required steward check fails.
- `TransferNeedsAgent()` — when strict mode requires an agent approval that is missing.
- `Blocklisted()` — when a blocklisted address participates in a transfer.
- `ZeroAddress()` — invalid zero address passed to setter.

Events of note:
- `RegistryUpdated(address indexed newRegistry)` — emitted when the steward registry changes.
- `RequireAgentApprovalSet(bool enabled)` — emitted when strict mode toggled.
- `TransferApproved(bytes32 indexed hash, address indexed by)` — agent pre-approvals.
- `BlocklistUpdated(address indexed account, bool blocked)` — blocklist changes.

## Transfer rules and agent approvals

- Normal transfer: `from != 0 && to != 0` — both addresses must be stewards and not blocklisted.
- Mint: `from == 0` — `to` must be a steward.
- Burn: `to == 0` — only allowed by `MINTER_BURNER` via the `burn()` function.

Strict mode flow:
1. Admin enables strict mode via `setRequireAgentApproval(true)`.
2. A transfer agent computes `h = keccak256(abi.encode(from, to, amount, nonce[from]))` and calls `approveTransfer(h)`.
3. The transferer calls `transfer(to, amount)` — contract verifies `approved[h] == true`, consumes it, and increments `_transferNonces[from]`.

Note: `_transferNonces` is internal; if external tooling needs to read nonces, consider adding a read-only getter.

## Blocklist and pause

- Admins can call `setBlocklist(account, blocked)`.
- During transfers (not burns), if either participant is blocklisted the transfer reverts with `Blocklisted()`.
- Pausing with `pause()` stops transfers and mint/burn (inherited `ERC20Pausable`).

## Tests and coverage

- Tests are in `test/` and use Hardhat + Ethers v6.
- `test/TerraPreta.test.js` covers minting, burning, transfers, blocklist, strict mode approvals, role checks, and events.
- `test/Stewards.test.js` covers the `Stewards` contract behavior.
- Coverage: `npx hardhat coverage` produces `./coverage/` and `coverage.json`. Current coverage includes both `Stewards` and `TerraPreta`.

## CI

- GitHub Actions workflow: `.github/workflows/ci.yml` runs `npm ci`, compiles, runs tests, runs coverage, and uploads the coverage artifact.

## Developer setup

1. Install dependencies:
```bash
npm ci
```

2. Run tests:
```bash
npx hardhat test
```

3. Run coverage:
```bash
npx hardhat coverage
# coverage reports are written to ./coverage/
```

4. Linting / formatting: add your tools (prettier/eslint) as needed.

## Security considerations

- Admin roles are powerful — recommend using a multisig (Gnosis Safe) as `DEFAULT_ADMIN_ROLE`.
- `MINTER_BURNER` trusts external issuer/escrow; review and audits recommended for off-chain systems that call mint/burn.
- Blocklist and pause are centralization trade-offs — document governance processes for when they're used.

## Next steps / optional improvements

- Add a public `transferNonce(address)` getter to expose `_transferNonces` for tooling.
- Add snapshot support (if required) by using a compatible OZ snapshot implementation or separate snapshot contract.
- Add more tests (fuzzing / property-based) to improve coverage.
- Add UI (React) for non-technical users to manage tokens and membership.
- Integrate with codecov for PR coverage comments and badge.

---

If you want, I can also prepare a `CONTRIBUTING.md` with developer onboarding steps and a `SECURITY.md` describing responsible disclosure. Which of those should I add next?
