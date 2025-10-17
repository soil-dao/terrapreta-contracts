const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// Load deployment configuration
function loadDeploymentConfig() {
    const configPath = path.join(__dirname, "config", "deployment.json");
    if (fs.existsSync(configPath)) {
        return JSON.parse(fs.readFileSync(configPath, "utf8"));
    }
    
    // Default configuration
    return {
        stewards: {
            name: "StewardRegistry",
            symbol: "STEWARD",
            baseURI: "https://images.fillout.com/orgid-200662/flowpublicid-cbP4J7Zztxus/widgetid-undefined/xdGDd59TS16nMU6rZSdHD8/SoilDAO-logo.png?a=xeevH3kCTnomCtjrq2aAXr"
        },
        terraPreta: {
            name: "TerraPreta",
            symbol: "TP"
        },
        roles: {
            // Will be set to deployer by default, can be changed later
            admin: '0x4B436FC151bb905020D10fF181C2d228b6d42548',
            stewardAdmin: '0x4B436FC151bb905020D10fF181C2d228b6d42548',
            minterBurner: '0x4B436FC151bb905020D10fF181C2d228b6d42548',
            transferAgent: '0x4B436FC151bb905020D10fF181C2d228b6d42548',
            pauser: '0x4B436FC151bb905020D10fF181C2d228b6d42548',
            registryAdmin: '0x4B436FC151bb905020D10fF181C2d228b6d42548'
        }
    };
}

// Save deployment results
function saveDeploymentResults(deploymentData) {
    const outputDir = path.join(__dirname, "deployments");
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }
    
    const network = hre.network.name;
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `${network}-${timestamp}.json`;
    
    fs.writeFileSync(
        path.join(outputDir, filename),
        JSON.stringify(deploymentData, null, 2)
    );
    
    // Also save as latest
    fs.writeFileSync(
        path.join(outputDir, `${network}-latest.json`),
        JSON.stringify(deploymentData, null, 2)
    );
    
    console.log(`\n📄 Deployment results saved to: ${filename}`);
}

async function deployContracts() {
    const [deployer] = await ethers.getSigners();
    const config = loadDeploymentConfig();
    const deploymentData = {
        network: hre.network.name,
        deployer: deployer.address,
        timestamp: new Date().toISOString(),
        contracts: {},
        transactions: {}
    };

    console.log("🚀 Starting deployment on network:", hre.network.name);
    console.log("👤 Deploying from account:", deployer.address);
    console.log("💰 Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH");
    console.log("=====================================\n");

    // Deploy Stewards contract first
    console.log("1️⃣ Deploying Stewards contract...");
    const Stewards = await ethers.getContractFactory("Stewards");
    const stewards = await Stewards.deploy(config.stewards.baseURI);
    
    const stewardsReceipt = await stewards.waitForDeployment();
    const stewardsAddress = await stewards.getAddress();
    
    console.log("✅ Stewards deployed to:", stewardsAddress);
    console.log("⛽ Gas used:", stewardsReceipt.deploymentTransaction().gasLimit.toString());
    
    deploymentData.contracts.stewards = {
        address: stewardsAddress,
        constructorArgs: [config.stewards.baseURI],
        txHash: stewardsReceipt.deploymentTransaction().hash
    };

    // Deploy TerraPreta token
    console.log("\n2️⃣ Deploying TerraPreta token...");
    const TerraPreta = await ethers.getContractFactory("TerraPreta");
    
    const adminAddress = config.roles.admin || deployer.address;
    const terraPreta = await TerraPreta.deploy(
        config.terraPreta.name,
        config.terraPreta.symbol,
        adminAddress,
        stewardsAddress
    );
    
    const terraPretaReceipt = await terraPreta.waitForDeployment();
    const terraPretaAddress = await terraPreta.getAddress();
    
    console.log("✅ TerraPreta token deployed to:", terraPretaAddress);
    console.log("⛽ Gas used:", terraPretaReceipt.deploymentTransaction().gasLimit.toString());
    
    deploymentData.contracts.terraPreta = {
        address: terraPretaAddress,
        constructorArgs: [
            config.terraPreta.name,
            config.terraPreta.symbol,
            adminAddress,
            stewardsAddress
        ],
        txHash: terraPretaReceipt.deploymentTransaction().hash
    };

    // Setup additional roles if specified
    console.log("\n3️⃣ Setting up roles...");
    const roleSetupTxs = [];

    // Grant steward admin role if different from deployer
    if (config.roles.stewardAdmin && config.roles.stewardAdmin !== deployer.address) {
        console.log("👑 Granting STEWARD_ADMIN role to:", config.roles.stewardAdmin);
        const tx = await stewards.grantStewardAdmin(config.roles.stewardAdmin);
        await tx.wait();
        roleSetupTxs.push({ role: "STEWARD_ADMIN", address: config.roles.stewardAdmin, txHash: tx.hash });
    }

    // Grant TerraPreta roles if specified
    const terraPretaRoles = {
        minterBurner: "MINTER_BURNER",
        transferAgent: "TRANSFER_AGENT",
        pauser: "PAUSER",
        registryAdmin: "REGISTRY_ADMIN"
    };

    for (const [configKey, roleName] of Object.entries(terraPretaRoles)) {
        if (config.roles[configKey] && config.roles[configKey] !== deployer.address) {
            console.log(`👑 Granting ${roleName} role to:`, config.roles[configKey]);
            const roleHash = ethers.keccak256(ethers.toUtf8Bytes(roleName));
            const tx = await terraPreta.grantRole(roleHash, config.roles[configKey]);
            await tx.wait();
            roleSetupTxs.push({ role: roleName, address: config.roles[configKey], txHash: tx.hash });
        }
    }

    deploymentData.transactions.roleSetup = roleSetupTxs;

    // Display deployment summary
    console.log("\n🎉 Deployment completed successfully!");
    console.log("=====================================");
    console.log("📋 DEPLOYMENT SUMMARY");
    console.log("=====================================");
    console.log("🏛️  Stewards Registry:", stewardsAddress);
    console.log("🪙  TerraPreta Token:  ", terraPretaAddress);
    console.log("👤 Admin Address:     ", adminAddress);
    console.log("🌐 Network:           ", hre.network.name);
    console.log("=====================================");

    // Verification instructions
    if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
        console.log("\n🔍 To verify contracts on Etherscan, run:");
        console.log(`npx hardhat verify --network ${hre.network.name} ${stewardsAddress} "${config.stewards.baseURI}"`);
        console.log(`npx hardhat verify --network ${hre.network.name} ${terraPretaAddress} "${config.terraPreta.name}" "${config.terraPreta.symbol}" "${adminAddress}" "${stewardsAddress}"`);
    }

    // Save deployment results
    saveDeploymentResults(deploymentData);

    return {
        stewards: stewards,
        terraPreta: terraPreta,
        addresses: {
            stewards: stewardsAddress,
            terraPreta: terraPretaAddress
        }
    };
}

async function main() {
    try {
        await deployContracts();
    } catch (error) {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    }
}

// Only run main if this script is executed directly
if (require.main === module) {
    main()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error(error);
            process.exit(1);
        });
}

module.exports = { deployContracts, loadDeploymentConfig };