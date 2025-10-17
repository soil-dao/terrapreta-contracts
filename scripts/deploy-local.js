const { deployContracts } = require("./deploy");
const { ethers } = require("hardhat");

async function main() {
    console.log("🏠 Local Development Deployment");
    console.log("==============================");
    
    const [deployer, alice, bob] = await ethers.getSigners();
    
    // Deploy contracts
    const { stewards, terraPreta, addresses } = await deployContracts();
    
    // Setup for local development
    console.log("\n🔧 Setting up local development environment...");
    
    // Add some test stewards
    console.log("👥 Adding test stewards...");
    await stewards.connect(deployer).joinMany([alice.address, bob.address]);
    console.log(`✅ Added ${alice.address} as steward`);
    console.log(`✅ Added ${bob.address} as steward`);
    
    // Mint some test tokens
    const MINTER_BURNER = ethers.keccak256(ethers.toUtf8Bytes("MINTER_BURNER"));
    await terraPreta.grantRole(MINTER_BURNER, deployer.address);
    
    console.log("🪙 Minting test tokens...");
    await terraPreta.mint(alice.address, ethers.parseEther("1000"));
    await terraPreta.mint(bob.address, ethers.parseEther("500"));
    console.log("✅ Minted 1000 TP to alice");
    console.log("✅ Minted 500 TP to bob");
    
    console.log("\n🎉 Local development setup complete!");
    console.log("=====================================");
    console.log("Test accounts:");
    console.log(`👤 Deployer: ${deployer.address}`);
    console.log(`👤 Alice:    ${alice.address} (1000 TP)`);
    console.log(`👤 Bob:      ${bob.address} (500 TP)`);
    console.log("=====================================");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });