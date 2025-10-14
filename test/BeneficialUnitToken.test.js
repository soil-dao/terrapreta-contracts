const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TerraPreta", function () {
  let TerraPreta;
  let token;
  let Stewards;
  let stewards;
  let owner, admin, minter, agent, addr1, addr2;

  beforeEach(async function () {
    [owner, admin, minter, agent, addr1, addr2] = await ethers.getSigners();

    // Deploy the compiled StewardsStub contract
    const StewardsFactory = await ethers.getContractFactory("StewardsStub");
    stewards = await StewardsFactory.deploy(admin.address);
    await stewards.waitForDeployment();

    const Token = await ethers.getContractFactory("TerraPreta");
    token = await Token.deploy("TerraPreta", "TP", owner.address, stewards.target ? stewards.target : stewards.address);
    await token.waitForDeployment();

    // Grant roles
    await token.grantRole(await token.MINTER_BURNER(), minter.address);
    await token.grantRole(await token.TRANSFER_AGENT(), agent.address);
    await token.grantRole(await token.PAUSER(), owner.address);
  });

  it("mint to steward succeeds and to non-steward reverts", async function () {
    // mark addr1 as steward
    await stewards.connect(admin).setMember(addr1.address, true);
    await expect(token.connect(minter).mint(addr1.address, 100)).to.not.be.reverted;
    expect(await token.balanceOf(addr1.address)).to.equal(100);

    // non-steward should revert
    await expect(token.connect(minter).mint(addr2.address, 1)).to.be.revertedWithCustomError(token, "NotSteward");
  });

  it("transfer steward->steward works and steward->non-steward reverts", async function () {
    await stewards.connect(admin).setMember(addr1.address, true);
    await stewards.connect(admin).setMember(addr2.address, true);
    await token.connect(minter).mint(addr1.address, 1000);

    await token.connect(addr1).transfer(addr2.address, 100);
    expect(await token.balanceOf(addr2.address)).to.equal(100);

    // transfer to non-steward should revert
    await stewards.connect(admin).setMember(addr2.address, false);
    await expect(token.connect(addr1).transfer(addr2.address, 1)).to.be.revertedWithCustomError(token, "NotSteward");
  });

  it("pause blocks transfers and mint/burn", async function () {
    await stewards.connect(admin).setMember(addr1.address, true);
    await stewards.connect(admin).setMember(addr2.address, true);
    await token.connect(minter).mint(addr1.address, 50);

    await token.connect(owner).pause();
    await expect(token.connect(addr1).transfer(addr2.address, 1)).to.be.revertedWithCustomError(token, "EnforcedPause");
    await expect(token.connect(minter).mint(addr1.address, 1)).to.be.revertedWithCustomError(token, "EnforcedPause");
    await token.connect(owner).unpause();
  });

  it("blocklist prevents transfers", async function () {
    await stewards.connect(admin).setMember(addr1.address, true);
    await stewards.connect(admin).setMember(addr2.address, true);
    await token.connect(minter).mint(addr1.address, 100);

    await token.connect(owner).setBlocklist(addr2.address, true);
    await expect(token.connect(addr1).transfer(addr2.address, 1)).to.be.revertedWithCustomError(token, "Blocklisted");

    // removing from blocklist allows transfer
    await token.connect(owner).setBlocklist(addr2.address, false);
    await token.connect(addr1).transfer(addr2.address, 1);
    expect(await token.balanceOf(addr2.address)).to.equal(1);
  });

  it("strict mode requires agent approval", async function () {
    await stewards.connect(admin).setMember(addr1.address, true);
    await stewards.connect(admin).setMember(addr2.address, true);
    await token.connect(minter).mint(addr1.address, 1000);

    // enable strict mode
    await token.connect(owner).setRequireAgentApproval(true);

    // transfer without approval should revert
    await expect(token.connect(addr1).transfer(addr2.address, 10)).to.be.revertedWithCustomError(token, "TransferNeedsAgent");

  // compute hash and approve (ethers v6)
  // _transferNonces is private; initial nonce is 0 in this test
  const nonce = 0;
  const abiCoder = new ethers.AbiCoder();
  const encoded = abiCoder.encode(["address", "address", "uint256", "uint256"], [addr1.address, addr2.address, 10, nonce]);
  const hash = ethers.keccak256(encoded);

    // call approveTransfer as agent
    await token.connect(agent).approveTransfer(hash);
    await token.connect(addr1).transfer(addr2.address, 10);
    expect(await token.balanceOf(addr2.address)).to.equal(10);
  });

  it("burn allowed only by minter burner", async function () {
    await stewards.connect(admin).setMember(addr1.address, true);
    await token.connect(minter).mint(addr1.address, 100);

  await expect(token.connect(addr1).burn(addr1.address, 10)).to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
    await token.connect(minter).burn(addr1.address, 10);
    expect(await token.balanceOf(addr1.address)).to.equal(90);
  });

  it("admin-only setters and events work", async function () {
    // only DEFAULT_ADMIN_ROLE can toggle requireAgentApproval
    await expect(token.connect(addr1).setRequireAgentApproval(true)).to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
    await expect(token.connect(owner).setRequireAgentApproval(true)).to.not.be.reverted;
    await expect(token.connect(owner).setRequireAgentApproval(false)).to.not.be.reverted;

    // setStewards only REGISTRY_ADMIN
    await expect(token.connect(addr1).setStewards(addr1.address)).to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
    // grant REGISTRY_ADMIN to admin and update
    await token.connect(owner).grantRole(await token.REGISTRY_ADMIN(), admin.address);
    await expect(token.connect(admin).setStewards(stewards.target ? stewards.target : stewards.address)).to.not.be.reverted;

    // events: setRequireAgentApproval emits
    await expect(token.connect(owner).setRequireAgentApproval(true)).to.emit(token, "RequireAgentApprovalSet").withArgs(true);
  });

  it("approveTransfer only TRANSFER_AGENT and approval is consumed and nonce enforced", async function () {
    await stewards.connect(admin).setMember(addr1.address, true);
    await stewards.connect(admin).setMember(addr2.address, true);
    await token.connect(minter).mint(addr1.address, 1000);

    // enable strict mode
    await token.connect(owner).setRequireAgentApproval(true);

    // non-agent cannot approve
    const abiCoder = new ethers.AbiCoder();
    const encoded = abiCoder.encode(["address", "address", "uint256", "uint256"], [addr1.address, addr2.address, 5, 0]);
    const hash = ethers.keccak256(encoded);
    await expect(token.connect(addr1).approveTransfer(hash)).to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");

    // agent approves and event emitted
    await expect(token.connect(agent).approveTransfer(hash)).to.emit(token, "TransferApproved").withArgs(hash, agent.address);

    // first transfer succeeds
    await token.connect(addr1).transfer(addr2.address, 5);
    expect(await token.balanceOf(addr2.address)).to.equal(5);

    // same approved hash cannot be reused (approval consumed) even if attempted
    await token.connect(minter).mint(addr1.address, 10);
    await expect(token.connect(addr1).transfer(addr2.address, 5)).to.be.revertedWithCustomError(token, "TransferNeedsAgent");
  });
});
