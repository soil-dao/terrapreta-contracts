# SoilDAO Contracts Deployment Guide

This guide explains how to deploy and manage the SoilDAO smart contracts using the provided deployment scripts.

## Contracts Overview

- **Stewards**: NFT-based membership system (soulbound tokens)
- **TerraPreta**: ERC20 token gated by Stewards membership

## Prerequisites

1. **Node.js & npm**: Install Node.js (v16+ recommended)
2. **Dependencies**: Run `npm install`
3. **Environment Setup**: Copy `.env.example` to `.env` and configure

## Environment Configuration

```bash
cp .env.example .env
```

Fill in your `.env` file with:

- RPC URLs for different networks
- Private key for deployment account
- Etherscan API key for verification
- Admin addresses for production deployment

## Deployment Scripts

### 1. Local Development Deployment

Deploy to local Hardhat network with test data:

```bash
# Start local node
npm run node

# Deploy with test setup (in another terminal)
npm run deploy:local
```

This script:
- Deploys both contracts
- Adds test stewards
- Mints test tokens
- Sets up development environment

### 2. Testnet Deployment

Deploy to Sepolia testnet:

```bash
npm run deploy:testnet
```

### 3. Mainnet Deployment

Deploy to Ethereum mainnet (use with extreme caution):

```bash
npm run deploy:mainnet
```

⚠️ **IMPORTANT**: Mainnet deployment includes safety confirmations and requires manual approval.

### 4. Custom Network Deployment

Deploy to any configured network:

```bash
npx hardhat run scripts/deploy.js --network <network-name>
```

## Verification

After deployment, verify your contracts:

```bash
# Verify on current network
npm run verify

# Verify on specific network
npm run verify:sepolia
npm run verify:mainnet
```

## Configuration

### Deployment Configuration

Edit `scripts/config/deployment.json` to customize:

- Contract names and symbols
- Base URIs
- Admin role assignments
- Network-specific settings

### Network Configuration

Networks are configured in `hardhat.config.js`. Supported networks:

- `localhost` - Local Hardhat node
- `sepolia` - Sepolia testnet
- `goerli` - Goerli testnet
- `mainnet` - Ethereum mainnet

## Management Scripts

### Role Management

Manage contract roles after deployment:

```bash
# List all roles for a contract
npx hardhat run scripts/manage-roles.js --network <network> -- list-roles stewards
npx hardhat run scripts/manage-roles.js --network <network> -- list-roles terraPreta

# Grant a role
npx hardhat run scripts/manage-roles.js --network <network> -- grant-role terraPreta MINTER_BURNER 0x1234...

# Revoke a role
npx hardhat run scripts/manage-roles.js --network <network> -- revoke-role stewards STEWARD_ADMIN 0x1234...

# Transfer admin role
npx hardhat run scripts/manage-roles.js --network <network> -- transfer-admin terraPreta 0x1234...
```

### Contract Interaction

Interact with deployed contracts:

```bash
# Stewards operations
npx hardhat run scripts/interact.js --network <network> -- join
npx hardhat run scripts/interact.js --network <network> -- is-steward 0x1234...
npx hardhat run scripts/interact.js --network <network> -- join-many 0x1234...,0x5678...

# TerraPreta operations
npx hardhat run scripts/interact.js --network <network> -- mint 0x1234... 100
npx hardhat run scripts/interact.js --network <network> -- balance 0x1234...
npx hardhat run scripts/interact.js --network <network> -- transfer 0x1234... 50
```

## Deployment Outputs

Deployment results are saved in `scripts/deployments/`:

- `<network>-latest.json` - Latest deployment for network
- `<network>-<timestamp>.json` - Historical deployments

Each file contains:
- Contract addresses
- Constructor arguments
- Transaction hashes
- Role setup information

## Security Best Practices

### For Testnet

1. Use separate accounts for testing
2. Configure test admin addresses
3. Test all functionality before mainnet

### For Mainnet

1. **Multi-signature wallets**: Use multisig for admin roles
2. **Role separation**: Assign different roles to different addresses
3. **Timelock**: Consider using timelock contracts for critical operations
4. **Monitoring**: Set up monitoring and alerts
5. **Emergency procedures**: Have emergency pause/upgrade procedures

## Common Issues

### Gas Issues

- Increase gas price in network config
- Check gas limit settings
- Monitor network congestion

### Permission Issues

- Verify deployer has sufficient ETH
- Check role assignments
- Ensure proper network configuration

### Verification Issues

- Confirm Etherscan API key is set
- Check constructor arguments match exactly
- Verify network name matches Etherscan

## Example Workflow

### Development

```bash
# 1. Start local node
npm run node

# 2. Deploy locally
npm run deploy:local

# 3. Test functionality
npx hardhat run scripts/interact.js --network localhost -- join
npx hardhat run scripts/interact.js --network localhost -- mint 0x... 100
```

### Testnet

```bash
# 1. Configure .env for testnet
# 2. Deploy to testnet
npm run deploy:testnet

# 3. Verify contracts
npm run verify:sepolia

# 4. Test through frontend/scripts
```

### Production

```bash
# 1. Review all configurations
# 2. Test extensively on testnet
# 3. Configure admin addresses
# 4. Deploy to mainnet
npm run deploy:mainnet

# 5. Verify contracts
npm run verify:mainnet

# 6. Transfer roles to secure addresses
# 7. Update frontend configurations
```

## Support

For deployment issues:

1. Check the console output for specific error messages
2. Verify network configuration and connectivity
3. Ensure sufficient ETH for gas fees
4. Review the deployment configuration files
5. Check that all required environment variables are set

## Contract Addresses

After deployment, contract addresses will be displayed and saved to deployment files. Update your frontend and other systems with these addresses.

Remember to never commit your `.env` file to version control!