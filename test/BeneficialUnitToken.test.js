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

  describe("Role Management Helpers", function () {
    it("should allow admin to grant and revoke MINTER_BURNER role", async function () {
      const MINTER_BURNER_ROLE = await token.MINTER_BURNER();
      
      // Initially addr1 should not have MINTER_BURNER role
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.false;
      
      // Grant MINTER_BURNER role
      await expect(token.connect(owner).grantMinterBurner(addr1.address))
        .to.not.be.reverted;
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.true;
      
      // Revoke MINTER_BURNER role
      await expect(token.connect(owner).revokeMinterBurner(addr1.address))
        .to.not.be.reverted;
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.false;
    });

    it("should prevent non-admin from granting/revoking MINTER_BURNER role", async function () {
      await expect(token.connect(addr1).grantMinterBurner(addr2.address))
        .to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
      await expect(token.connect(addr1).revokeMinterBurner(addr2.address))
        .to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
    });

    it("should prevent granting MINTER_BURNER role to zero address", async function () {
      await expect(token.connect(owner).grantMinterBurner(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(token, "ZeroAddress");
    });

    it("should allow admin to grant and revoke TRANSFER_AGENT role", async function () {
      const TRANSFER_AGENT_ROLE = await token.TRANSFER_AGENT();
      
      expect(await token.hasRole(TRANSFER_AGENT_ROLE, addr1.address)).to.be.false;
      
      await token.connect(owner).grantTransferAgent(addr1.address);
      expect(await token.hasRole(TRANSFER_AGENT_ROLE, addr1.address)).to.be.true;
      
      await token.connect(owner).revokeTransferAgent(addr1.address);
      expect(await token.hasRole(TRANSFER_AGENT_ROLE, addr1.address)).to.be.false;
    });

    it("should prevent granting TRANSFER_AGENT role to zero address", async function () {
      await expect(token.connect(owner).grantTransferAgent(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(token, "ZeroAddress");
    });

    it("should allow admin to grant and revoke PAUSER role", async function () {
      const PAUSER_ROLE = await token.PAUSER();
      
      expect(await token.hasRole(PAUSER_ROLE, addr1.address)).to.be.false;
      
      await token.connect(owner).grantPauser(addr1.address);
      expect(await token.hasRole(PAUSER_ROLE, addr1.address)).to.be.true;
      
      await token.connect(owner).revokePauser(addr1.address);
      expect(await token.hasRole(PAUSER_ROLE, addr1.address)).to.be.false;
    });

    it("should prevent granting PAUSER role to zero address", async function () {
      await expect(token.connect(owner).grantPauser(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(token, "ZeroAddress");
    });

    it("should allow admin to grant and revoke REGISTRY_ADMIN role", async function () {
      const REGISTRY_ADMIN_ROLE = await token.REGISTRY_ADMIN();
      
      expect(await token.hasRole(REGISTRY_ADMIN_ROLE, addr1.address)).to.be.false;
      
      await token.connect(owner).grantRegistryAdmin(addr1.address);
      expect(await token.hasRole(REGISTRY_ADMIN_ROLE, addr1.address)).to.be.true;
      
      await token.connect(owner).revokeRegistryAdmin(addr1.address);
      expect(await token.hasRole(REGISTRY_ADMIN_ROLE, addr1.address)).to.be.false;
    });

    it("should prevent granting REGISTRY_ADMIN role to zero address", async function () {
      await expect(token.connect(owner).grantRegistryAdmin(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(token, "ZeroAddress");
    });

    it("should allow newly granted roles to function correctly", async function () {
      // Grant roles
      await token.connect(owner).grantMinterBurner(addr1.address);
      await token.connect(owner).grantTransferAgent(addr2.address);
      
      // Setup stewards
      await stewards.connect(admin).setMember(owner.address, true);
      
      // Test MINTER_BURNER functionality
      await expect(token.connect(addr1).mint(owner.address, 100))
        .to.not.be.reverted;
      expect(await token.balanceOf(owner.address)).to.equal(100);
      
      // Test TRANSFER_AGENT functionality
      await token.connect(owner).setRequireAgentApproval(true);
      const abiCoder = new ethers.AbiCoder();
      const encoded = abiCoder.encode(["address", "address", "uint256", "uint256"], [owner.address, owner.address, 50, 0]);
      const hash = ethers.keccak256(encoded);
      
      await expect(token.connect(addr2).approveTransfer(hash))
        .to.not.be.reverted;
    });
  });

  describe("Admin Transfer", function () {
    it("should allow admin to transfer admin role to another address", async function () {
      const DEFAULT_ADMIN_ROLE = await token.DEFAULT_ADMIN_ROLE();
      
      // Initially owner has admin role, addr1 does not
      expect(await token.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
      expect(await token.hasRole(DEFAULT_ADMIN_ROLE, addr1.address)).to.be.false;
      
      // Transfer admin role and emit event
      await expect(token.connect(owner).transferAdmin(addr1.address))
        .to.emit(token, "AdminTransferred")
        .withArgs(owner.address, addr1.address);
      
      // After transfer, addr1 has admin role, owner does not
      expect(await token.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.false;
      expect(await token.hasRole(DEFAULT_ADMIN_ROLE, addr1.address)).to.be.true;
    });

    it("should prevent transferring admin role to zero address", async function () {
      await expect(token.connect(owner).transferAdmin(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(token, "ZeroAddress");
    });

    it("should prevent non-admin from transferring admin role", async function () {
      await expect(token.connect(addr1).transferAdmin(addr2.address))
        .to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
    });

    it("should allow new admin to perform admin functions after transfer", async function () {
      // Transfer admin role
      await token.connect(owner).transferAdmin(addr1.address);
      
      // New admin should be able to grant roles
      await expect(token.connect(addr1).grantMinterBurner(addr2.address))
        .to.not.be.reverted;
      
      // Old admin should not be able to grant roles
      await expect(token.connect(owner).grantMinterBurner(addr2.address))
        .to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
    });

    it("should prevent admin from performing admin functions after transferring role", async function () {
      // Transfer admin role
      await token.connect(owner).transferAdmin(addr1.address);
      
      // Original admin should no longer be able to perform admin functions
      await expect(token.connect(owner).setRequireAgentApproval(true))
        .to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
      await expect(token.connect(owner).grantMinterBurner(addr2.address))
        .to.be.revertedWithCustomError(token, "AccessControlUnauthorizedAccount");
    });
  });

  describe("Edge Cases and Security", function () {
    it("should handle multiple role grants and revokes correctly", async function () {
      const MINTER_BURNER_ROLE = await token.MINTER_BURNER();
      
      // Grant role multiple times (should not cause issues)
      await token.connect(owner).grantMinterBurner(addr1.address);
      await token.connect(owner).grantMinterBurner(addr1.address); // Second grant
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.true;
      
      // Revoke role multiple times (should not cause issues)
      await token.connect(owner).revokeMinterBurner(addr1.address);
      await token.connect(owner).revokeMinterBurner(addr1.address); // Second revoke
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.false;
    });

    it("should maintain role separation correctly", async function () {
      // Grant different roles to different addresses
      await token.connect(owner).grantMinterBurner(addr1.address);
      await token.connect(owner).grantTransferAgent(addr2.address);
      
      const MINTER_BURNER_ROLE = await token.MINTER_BURNER();
      const TRANSFER_AGENT_ROLE = await token.TRANSFER_AGENT();
      
      // Each address should only have their assigned role
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.true;
      expect(await token.hasRole(TRANSFER_AGENT_ROLE, addr1.address)).to.be.false;
      
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr2.address)).to.be.false;
      expect(await token.hasRole(TRANSFER_AGENT_ROLE, addr2.address)).to.be.true;
    });

    it("should allow admin to manage all roles simultaneously", async function () {
      // Admin should be able to grant multiple roles to same address
      await token.connect(owner).grantMinterBurner(addr1.address);
      await token.connect(owner).grantTransferAgent(addr1.address);
      await token.connect(owner).grantPauser(addr1.address);
      await token.connect(owner).grantRegistryAdmin(addr1.address);
      
      const MINTER_BURNER_ROLE = await token.MINTER_BURNER();
      const TRANSFER_AGENT_ROLE = await token.TRANSFER_AGENT();
      const PAUSER_ROLE = await token.PAUSER();
      const REGISTRY_ADMIN_ROLE = await token.REGISTRY_ADMIN();
      
      // Verify all roles are granted
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.true;
      expect(await token.hasRole(TRANSFER_AGENT_ROLE, addr1.address)).to.be.true;
      expect(await token.hasRole(PAUSER_ROLE, addr1.address)).to.be.true;
      expect(await token.hasRole(REGISTRY_ADMIN_ROLE, addr1.address)).to.be.true;
      
      // Admin should be able to revoke all roles
      await token.connect(owner).revokeMinterBurner(addr1.address);
      await token.connect(owner).revokeTransferAgent(addr1.address);
      await token.connect(owner).revokePauser(addr1.address);
      await token.connect(owner).revokeRegistryAdmin(addr1.address);
      
      // Verify all roles are revoked
      expect(await token.hasRole(MINTER_BURNER_ROLE, addr1.address)).to.be.false;
      expect(await token.hasRole(TRANSFER_AGENT_ROLE, addr1.address)).to.be.false;
      expect(await token.hasRole(PAUSER_ROLE, addr1.address)).to.be.false;
      expect(await token.hasRole(REGISTRY_ADMIN_ROLE, addr1.address)).to.be.false;
    });
  });
});
