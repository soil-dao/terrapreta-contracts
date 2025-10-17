const { deployContracts } = require("./deploy");

async function main() {
    console.log("🧪 Testnet Deployment");
    console.log("=====================");
    
    // Deploy contracts with testnet-specific configuration
    const { stewards, terraPreta, addresses } = await deployContracts();
    
    // Additional testnet setup
    console.log("\n🔧 Testnet-specific setup...");
    
    // Set up roles for testnet (these addresses should be configured)
    // Note: In practice, you'd want to configure these addresses in your deployment config
    
    console.log("\n⚠️  IMPORTANT: Testnet Deployment Complete");
    console.log("============================================");
    console.log("🔗 Contract Addresses:");
    console.log(`   Stewards: ${addresses.stewards}`);
    console.log(`   TerraPreta: ${addresses.terraPreta}`);
    console.log("\n📝 Next Steps:");
    console.log("1. Verify contracts on block explorer");
    console.log("2. Update frontend configuration with new addresses");
    console.log("3. Test functionality through UI");
    console.log("4. Document any issues before mainnet deployment");
    console.log("============================================");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });