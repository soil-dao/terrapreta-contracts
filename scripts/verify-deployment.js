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

async function verifyContractDeployment(contractName, address, expectedArgs) {
    console.log(`\n🔍 Verifying ${contractName} at ${address}...`);
    
    try {
        const contract = await ethers.getContractAt(contractName, address);
        
        // Basic deployment verification
        const code = await ethers.provider.getCode(address);
        if (code === "0x") {
            console.log(`❌ No code found at address ${address}`);
            return false;
        }
        
        console.log(`✅ Contract deployed and has code`);
        return contract;
    } catch (error) {
        console.log(`❌ Error verifying ${contractName}:`, error.message);
        return false;
    }
}

async function verifyStewardsContract(deployment) {
    const contract = await verifyContractDeployment(
        "Stewards", 
        deployment.contracts.stewards.address,
        deployment.contracts.stewards.constructorArgs
    );
    
    if (!contract) return false;
    
    try {
        // Verify contract configuration
        const name = await contract.name();
        const symbol = await contract.symbol();
        const baseURI = await contract._baseURI();
        
        console.log(`   Name: ${name}`);
        console.log(`   Symbol: ${symbol}`);
        console.log(`   Base URI: ${baseURI}`);
        
        // Check roles
        const [deployer] = await ethers.getSigners();
        const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
        const hasAdminRole = await contract.hasRole(DEFAULT_ADMIN_ROLE, deployer.address);
        
        console.log(`   Deployer has admin role: ${hasAdminRole}`);
        
        return true;
    } catch (error) {
        console.log(`❌ Error verifying Stewards configuration:`, error.message);
        return false;
    }
}

async function verifyTerraPretaContract(deployment) {
    const contract = await verifyContractDeployment(
        "TerraPreta", 
        deployment.contracts.terraPreta.address,
        deployment.contracts.terraPreta.constructorArgs
    );
    
    if (!contract) return false;
    
    try {
        // Verify contract configuration
        const name = await contract.name();
        const symbol = await contract.symbol();
        const stewardsAddress = await contract.stewards();
        const decimals = await contract.decimals();
        const totalSupply = await contract.totalSupply();
        
        console.log(`   Name: ${name}`);
        console.log(`   Symbol: ${symbol}`);
        console.log(`   Decimals: ${decimals}`);
        console.log(`   Total Supply: ${ethers.formatEther(totalSupply)} ${symbol}`);
        console.log(`   Stewards Registry: ${stewardsAddress}`);
        
        // Verify stewards registry connection
        const expectedStewardsAddress = deployment.contracts.stewards.address;
        if (stewardsAddress.toLowerCase() !== expectedStewardsAddress.toLowerCase()) {
            console.log(`❌ Stewards registry mismatch! Expected: ${expectedStewardsAddress}, Got: ${stewardsAddress}`);
            return false;
        }
        
        // Check roles
        const [deployer] = await ethers.getSigners();
        const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
        const hasAdminRole = await contract.hasRole(DEFAULT_ADMIN_ROLE, deployer.address);
        
        console.log(`   Deployer has admin role: ${hasAdminRole}`);
        
        // Check other roles
        const MINTER_BURNER = await contract.MINTER_BURNER();
        const TRANSFER_AGENT = await contract.TRANSFER_AGENT();
        const PAUSER = await contract.PAUSER();
        const REGISTRY_ADMIN = await contract.REGISTRY_ADMIN();
        
        console.log(`   MINTER_BURNER role count: ${await getRoleMembers(contract, MINTER_BURNER)}`);
        console.log(`   TRANSFER_AGENT role count: ${await getRoleMembers(contract, TRANSFER_AGENT)}`);
        console.log(`   PAUSER role count: ${await getRoleMembers(contract, PAUSER)}`);
        console.log(`   REGISTRY_ADMIN role count: ${await getRoleMembers(contract, REGISTRY_ADMIN)}`);
        
        return true;
    } catch (error) {
        console.log(`❌ Error verifying TerraPreta configuration:`, error.message);
        return false;
    }
}

async function getRoleMembers(contract, role) {
    try {
        // Note: This is a simplified count - in reality you'd need to use events
        // or a more sophisticated approach to count role members
        return "N/A (use role events to count)";
    } catch (error) {
        return "Error counting";
    }
}

async function verifyContractInteraction(deployment) {
    console.log(`\n🔄 Testing contract interaction...`);
    
    try {
        const stewards = await ethers.getContractAt("Stewards", deployment.contracts.stewards.address);
        const terraPreta = await ethers.getContractAt("TerraPreta", deployment.contracts.terraPreta.address);
        const [deployer] = await ethers.getSigners();
        
        // Test basic stewards functionality
        const isSteward = await stewards.isSteward(deployer.address);
        console.log(`   Deployer is steward: ${isSteward}`);
        
        // Test paused state
        const isPaused = await terraPreta.paused();
        console.log(`   TerraPreta is paused: ${isPaused}`);
        
        // Test stewards registry connection
        const stewardsFromToken = await terraPreta.stewards();
        const match = stewardsFromToken.toLowerCase() === deployment.contracts.stewards.address.toLowerCase();
        console.log(`   Stewards registry connected: ${match}`);
        
        return true;
    } catch (error) {
        console.log(`❌ Error testing contract interaction:`, error.message);
        return false;
    }
}

async function main() {
    const network = hre.network.name;
    console.log(`🔍 Verifying deployment on network: ${network}`);
    console.log("===========================================");
    
    try {
        // Load deployment data
        const deployment = loadDeploymentData(network);
        console.log(`📄 Loaded deployment from: ${deployment.timestamp}`);
        console.log(`👤 Deployed by: ${deployment.deployer}`);
        
        let allVerified = true;
        
        // Verify Stewards contract
        const stewardsVerified = await verifyStewardsContract(deployment);
        allVerified = allVerified && stewardsVerified;
        
        // Verify TerraPreta contract
        const terraPretaVerified = await verifyTerraPretaContract(deployment);
        allVerified = allVerified && terraPretaVerified;
        
        // Test contract interaction
        const interactionVerified = await verifyContractInteraction(deployment);
        allVerified = allVerified && interactionVerified;
        
        // Summary
        console.log("\n===========================================");
        if (allVerified) {
            console.log("✅ ALL VERIFICATIONS PASSED!");
            console.log("🎉 Deployment is healthy and ready to use");
        } else {
            console.log("❌ SOME VERIFICATIONS FAILED!");
            console.log("⚠️  Please review the errors above");
        }
        console.log("===========================================");
        
        // Etherscan verification reminder
        if (network !== "hardhat" && network !== "localhost") {
            console.log("\n📋 Etherscan Verification Commands:");
            console.log("===========================================");
            const stewardsArgs = deployment.contracts.stewards.constructorArgs;
            const terraPretaArgs = deployment.contracts.terraPreta.constructorArgs;
            
            console.log(`npx hardhat verify --network ${network} ${deployment.contracts.stewards.address} "${stewardsArgs[0]}"`);
            console.log(`npx hardhat verify --network ${network} ${deployment.contracts.terraPreta.address} "${terraPretaArgs[0]}" "${terraPretaArgs[1]}" "${terraPretaArgs[2]}" "${terraPretaArgs[3]}"`);
        }
        
    } catch (error) {
        console.error("❌ Verification failed:", error.message);
        process.exit(1);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });