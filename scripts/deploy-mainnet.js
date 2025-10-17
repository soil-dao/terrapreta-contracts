const { deployContracts } = require("./deploy");
const readline = require("readline");

function askQuestion(question) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });
    
    return new Promise(resolve => {
        rl.question(question, answer => {
            rl.close();
            resolve(answer);
        });
    });
}

async function main() {
    console.log("🚀 MAINNET DEPLOYMENT");
    console.log("=====================");
    console.log("⚠️  WARNING: This will deploy to MAINNET!");
    console.log("⚠️  Make sure you have:");
    console.log("   - Sufficient ETH for gas fees");
    console.log("   - Verified the deployment configuration");
    console.log("   - Tested on testnet successfully");
    console.log("   - Prepared admin addresses");
    console.log("");
    
    const confirm = await askQuestion("Are you sure you want to deploy to MAINNET? (yes/no): ");
    
    if (confirm.toLowerCase() !== "yes") {
        console.log("❌ Deployment cancelled");
        process.exit(0);
    }
    
    const doubleConfirm = await askQuestion("Type 'DEPLOY TO MAINNET' to confirm: ");
    
    if (doubleConfirm !== "DEPLOY TO MAINNET") {
        console.log("❌ Deployment cancelled - confirmation text didn't match");
        process.exit(0);
    }
    
    console.log("\n🚀 Starting mainnet deployment...");
    
    // Deploy contracts
    const { stewards, terraPreta, addresses } = await deployContracts();
    
    console.log("\n🎉 MAINNET DEPLOYMENT COMPLETE!");
    console.log("===============================");
    console.log("🔗 Contract Addresses:");
    console.log(`   Stewards: ${addresses.stewards}`);
    console.log(`   TerraPreta: ${addresses.terraPreta}`);
    console.log("\n🚨 CRITICAL NEXT STEPS:");
    console.log("1. IMMEDIATELY verify contracts on Etherscan");
    console.log("2. Transfer admin roles to secure multisig wallets");
    console.log("3. Update all production systems with new addresses");
    console.log("4. Announce deployment to community");
    console.log("5. Monitor contracts for any issues");
    console.log("\n⚠️  SECURITY REMINDER:");
    console.log("- Review all admin permissions");
    console.log("- Set up monitoring and alerts");
    console.log("- Prepare emergency procedures");
    console.log("===============================");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });