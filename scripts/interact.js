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
        console.log("Usage: npx hardhat run scripts/interact.js --network <network> -- <action> [args...]");
        console.log("");
        console.log("Stewards Actions:");
        console.log("  join                     - Join as a steward");
        console.log("  leave                    - Leave stewardship");
        console.log("  is-steward <address>     - Check if address is a steward");
        console.log("  join-many <addr1,addr2>  - Admin: Join multiple stewards");
        console.log("  revoke-batch <addr1,addr2> - Admin: Revoke multiple stewards");
        console.log("");
        console.log("TerraPreta Actions:");
        console.log("  mint <address> <amount>  - Mint tokens to address");
        console.log("  burn <address> <amount>  - Burn tokens from address");
        console.log("  balance <address>        - Check token balance");
        console.log("  transfer <to> <amount>   - Transfer tokens");
        console.log("  pause                    - Pause contract");
        console.log("  unpause                  - Unpause contract");
        console.log("  set-agent-approval <true/false> - Set transfer agent requirement");
        console.log("");
        process.exit(1);
    }
    
    const action = process.argv[2];
    const deployment = loadDeploymentData(network);
    
    console.log(`🤝 Interacting with contracts on network: ${network}`);
    console.log("==========================================");
    
    const stewards = await ethers.getContractAt("Stewards", deployment.contracts.stewards.address);
    const terraPreta = await ethers.getContractAt("TerraPreta", deployment.contracts.terraPreta.address);
    
    try {
        switch (action) {
            // Stewards actions
            case "join":
                await joinStewards(stewards);
                break;
            case "leave":
                await leaveStewards(stewards);
                break;
            case "is-steward":
                await checkSteward(stewards, process.argv[3]);
                break;
            case "join-many":
                await joinManySttewards(stewards, process.argv[3].split(','));
                break;
            case "revoke-batch":
                await revokeBatchStewards(stewards, process.argv[3].split(','));
                break;
                
            // TerraPreta actions
            case "mint":
                await mintTokens(terraPreta, process.argv[3], process.argv[4]);
                break;
            case "burn":
                await burnTokens(terraPreta, process.argv[3], process.argv[4]);
                break;
            case "balance":
                await checkBalance(terraPreta, process.argv[3]);
                break;
            case "transfer":
                await transferTokens(terraPreta, process.argv[3], process.argv[4]);
                break;
            case "pause":
                await pauseContract(terraPreta);
                break;
            case "unpause":
                await unpauseContract(terraPreta);
                break;
            case "set-agent-approval":
                await setAgentApproval(terraPreta, process.argv[3] === 'true');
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

// Stewards functions
async function joinStewards(stewards) {
    console.log("👋 Joining as steward...");
    const [signer] = await ethers.getSigners();
    
    const tx = await stewards.join();
    await tx.wait();
    
    console.log(`✅ ${signer.address} joined as steward! Transaction: ${tx.hash}`);
}

async function leaveStewards(stewards) {
    console.log("👋 Leaving stewardship...");
    const [signer] = await ethers.getSigners();
    
    const tx = await stewards.leave();
    await tx.wait();
    
    console.log(`✅ ${signer.address} left stewardship! Transaction: ${tx.hash}`);
}

async function checkSteward(stewards, address) {
    console.log(`🔍 Checking steward status for ${address}...`);
    
    const isSteward = await stewards.isSteward(address);
    console.log(`   Is steward: ${isSteward}`);
}

async function joinManySttewards(stewards, addresses) {
    console.log(`👥 Batch joining ${addresses.length} stewards...`);
    
    const tx = await stewards.joinMany(addresses);
    await tx.wait();
    
    console.log(`✅ Batch join complete! Transaction: ${tx.hash}`);
}

async function revokeBatchStewards(stewards, addresses) {
    console.log(`🚫 Batch revoking ${addresses.length} stewards...`);
    
    const tx = await stewards.revokeBatch(addresses);
    await tx.wait();
    
    console.log(`✅ Batch revoke complete! Transaction: ${tx.hash}`);
}

// TerraPreta functions
async function mintTokens(terraPreta, to, amount) {
    console.log(`🪙 Minting ${amount} tokens to ${to}...`);
    
    const amountWei = ethers.parseEther(amount);
    const tx = await terraPreta.mint(to, amountWei);
    await tx.wait();
    
    console.log(`✅ Minted ${amount} TP to ${to}! Transaction: ${tx.hash}`);
}

async function burnTokens(terraPreta, from, amount) {
    console.log(`🔥 Burning ${amount} tokens from ${from}...`);
    
    const amountWei = ethers.parseEther(amount);
    const tx = await terraPreta.burn(from, amountWei);
    await tx.wait();
    
    console.log(`✅ Burned ${amount} TP from ${from}! Transaction: ${tx.hash}`);
}

async function checkBalance(terraPreta, address) {
    console.log(`💰 Checking balance for ${address}...`);
    
    const balance = await terraPreta.balanceOf(address);
    const symbol = await terraPreta.symbol();
    
    console.log(`   Balance: ${ethers.formatEther(balance)} ${symbol}`);
}

async function transferTokens(terraPreta, to, amount) {
    console.log(`💸 Transferring ${amount} tokens to ${to}...`);
    
    const amountWei = ethers.parseEther(amount);
    const tx = await terraPreta.transfer(to, amountWei);
    await tx.wait();
    
    console.log(`✅ Transferred ${amount} TP to ${to}! Transaction: ${tx.hash}`);
}

async function pauseContract(terraPreta) {
    console.log("⏸️  Pausing contract...");
    
    const tx = await terraPreta.pause();
    await tx.wait();
    
    console.log(`✅ Contract paused! Transaction: ${tx.hash}`);
}

async function unpauseContract(terraPreta) {
    console.log("▶️  Unpausing contract...");
    
    const tx = await terraPreta.unpause();
    await tx.wait();
    
    console.log(`✅ Contract unpaused! Transaction: ${tx.hash}`);
}

async function setAgentApproval(terraPreta, required) {
    console.log(`🔒 Setting agent approval requirement to: ${required}...`);
    
    const tx = await terraPreta.setRequireAgentApproval(required);
    await tx.wait();
    
    console.log(`✅ Agent approval requirement set to ${required}! Transaction: ${tx.hash}`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });