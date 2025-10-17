const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// Load deployment data
function loadDeploymentData(network) {
    const deploymentPath = path.join(__dirname, "deployments", `${network}-latest.json`);
    if (!fs.existsSync(deploymentPath)) {
        throw new Error(`No deployment data found for network: ${network}`);
    }
    return JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
}

async function main() {
    const network = hre.network.name;
    
    if (process.argv.length < 3) {
        console.log("Usage: npx hardhat run scripts/manage-roles.js --network <network> -- <action> [args...]");
        console.log("");
        console.log("Actions:");
        console.log("  list-roles <contract>        - List all roles for a contract");
        console.log("  grant-role <contract> <role> <address> - Grant a role to an address");
        console.log("  revoke-role <contract> <role> <address> - Revoke a role from an address");
        console.log("  transfer-admin <contract> <newAdmin> - Transfer admin role");
        console.log("");
        console.log("Contracts: stewards, terraPreta");
        console.log("Roles (TerraPreta): MINTER_BURNER, TRANSFER_AGENT, PAUSER, REGISTRY_ADMIN");
        console.log("Roles (Stewards): STEWARD_ADMIN, PAUSER");
        process.exit(1);
    }
    
    const action = process.argv[2];
    const deployment = loadDeploymentData(network);
    
    console.log(`🔑 Managing roles on network: ${network}`);
    console.log("=====================================");
    
    try {
        switch (action) {
            case "list-roles":
                await listRoles(deployment, process.argv[3]);
                break;
            case "grant-role":
                await grantRole(deployment, process.argv[3], process.argv[4], process.argv[5]);
                break;
            case "revoke-role":
                await revokeRole(deployment, process.argv[3], process.argv[4], process.argv[5]);
                break;
            case "transfer-admin":
                await transferAdmin(deployment, process.argv[3], process.argv[4]);
                break;
            default:
                console.log("❌ Unknown action:", action);
                process.exit(1);
        }
    } catch (error) {
        console.error("❌ Error:", error.message);
        process.exit(1);
    }
}

async function listRoles(deployment, contractName) {
    console.log(`📋 Listing roles for ${contractName}...`);
    
    let contract;
    if (contractName === "stewards") {
        contract = await ethers.getContractAt("Stewards", deployment.contracts.stewards.address);
    } else if (contractName === "terraPreta") {
        contract = await ethers.getContractAt("TerraPreta", deployment.contracts.terraPreta.address);
    } else {
        throw new Error("Invalid contract name. Use 'stewards' or 'terraPreta'");
    }
    
    const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
    
    // Get admin role members (simplified - in practice you'd need to use events)
    const [signer] = await ethers.getSigners();
    const hasAdminRole = await contract.hasRole(DEFAULT_ADMIN_ROLE, signer.address);
    
    console.log(`   DEFAULT_ADMIN_ROLE: ${hasAdminRole ? signer.address : "Check events for full list"}`);
    
    if (contractName === "terraPreta") {
        const roles = ["MINTER_BURNER", "TRANSFER_AGENT", "PAUSER", "REGISTRY_ADMIN"];
        for (const roleName of roles) {
            const roleHash = await contract[roleName]();
            const hasRole = await contract.hasRole(roleHash, signer.address);
            console.log(`   ${roleName}: ${hasRole ? signer.address : "Check events for full list"}`);
        }
    } else if (contractName === "stewards") {
        const roles = ["STEWARD_ADMIN", "PAUSER"];
        for (const roleName of roles) {
            const roleHash = await contract[roleName]();
            const hasRole = await contract.hasRole(roleHash, signer.address);
            console.log(`   ${roleName}: ${hasRole ? signer.address : "Check events for full list"}`);
        }
    }
}

async function grantRole(deployment, contractName, roleName, address) {
    console.log(`👑 Granting ${roleName} role to ${address} on ${contractName}...`);
    
    let contract;
    if (contractName === "stewards") {
        contract = await ethers.getContractAt("Stewards", deployment.contracts.stewards.address);
    } else if (contractName === "terraPreta") {
        contract = await ethers.getContractAt("TerraPreta", deployment.contracts.terraPreta.address);
    } else {
        throw new Error("Invalid contract name. Use 'stewards' or 'terraPreta'");
    }
    
    let roleHash;
    if (roleName === "DEFAULT_ADMIN_ROLE") {
        roleHash = await contract.DEFAULT_ADMIN_ROLE();
    } else {
        roleHash = await contract[roleName]();
    }
    
    const tx = await contract.grantRole(roleHash, address);
    await tx.wait();
    
    console.log(`✅ Role granted! Transaction: ${tx.hash}`);
}

async function revokeRole(deployment, contractName, roleName, address) {
    console.log(`🚫 Revoking ${roleName} role from ${address} on ${contractName}...`);
    
    let contract;
    if (contractName === "stewards") {
        contract = await ethers.getContractAt("Stewards", deployment.contracts.stewards.address);
    } else if (contractName === "terraPreta") {
        contract = await ethers.getContractAt("TerraPreta", deployment.contracts.terraPreta.address);
    } else {
        throw new Error("Invalid contract name. Use 'stewards' or 'terraPreta'");
    }
    
    let roleHash;
    if (roleName === "DEFAULT_ADMIN_ROLE") {
        roleHash = await contract.DEFAULT_ADMIN_ROLE();
    } else {
        roleHash = await contract[roleName]();
    }
    
    const tx = await contract.revokeRole(roleHash, address);
    await tx.wait();
    
    console.log(`✅ Role revoked! Transaction: ${tx.hash}`);
}

async function transferAdmin(deployment, contractName, newAdmin) {
    console.log(`👑 Transferring admin role to ${newAdmin} on ${contractName}...`);
    
    let contract;
    if (contractName === "stewards") {
        contract = await ethers.getContractAt("Stewards", deployment.contracts.stewards.address);
    } else if (contractName === "terraPreta") {
        contract = await ethers.getContractAt("TerraPreta", deployment.contracts.terraPreta.address);
    } else {
        throw new Error("Invalid contract name. Use 'stewards' or 'terraPreta'");
    }
    
    const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
    
    // Grant admin role to new admin
    const grantTx = await contract.grantRole(DEFAULT_ADMIN_ROLE, newAdmin);
    await grantTx.wait();
    console.log(`✅ Admin role granted to ${newAdmin}`);
    
    // Revoke admin role from current admin (caller)
    const [signer] = await ethers.getSigners();
    const revokeTx = await contract.revokeRole(DEFAULT_ADMIN_ROLE, signer.address);
    await revokeTx.wait();
    console.log(`✅ Admin role revoked from ${signer.address}`);
    
    console.log(`🎉 Admin transfer complete!`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });