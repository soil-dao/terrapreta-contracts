const { ethers } = require("hardhat");

async function main() {
    // Deploy Stewards contract first
    const Stewards = await ethers.getContractFactory("Stewards");
    const stewards = await Stewards.deploy("https://example.com/");
    await stewards.waitForDeployment();
    console.log("Stewards deployed to:", await stewards.getAddress());

    // Deploy TerraPreta token
    const TerraPreta = await ethers.getContractFactory("TerraPreta");
    const [deployer] = await ethers.getSigners();
    const terraPreta = await TerraPreta.deploy(
        "TerraPreta",  // name
        "TP",         // symbol
        deployer.address,  // admin
        await stewards.getAddress()  // stewardsRegistry
    );
    await terraPreta.waitForDeployment();
    console.log("TerraPreta token deployed to:", await terraPreta.getAddress());
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });