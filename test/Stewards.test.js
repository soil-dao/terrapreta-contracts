const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Stewards", function () {
  let Stewards, stewards, owner, addr1, addr2, addr3;

  beforeEach(async function () {
    const stewardsFactory = await ethers.getContractFactory("Stewards");
    [owner, addr1, addr2, addr3] = await ethers.getSigners();
    stewards = await stewardsFactory.deploy("https://example.com/");
    await stewards.waitForDeployment();
    await stewards.grantStewardAdmin(owner.address);
  });

  it("should allow a user to join and mint NFT", async function () {
    await stewards.connect(addr1).join();
    expect(await stewards.isSteward(addr1.address)).to.be.true;
    expect(await stewards.ownerOf(addr1.address)).to.equal(addr1.address);
  });

  it("should not allow a user to join twice", async function () {
    await stewards.connect(addr1).join();
    await expect(stewards.connect(addr1).join()).to.be.revertedWithCustomError(stewards, "AlreadyJoined");
  });

  it("should allow a user to leave and burn NFT", async function () {
    await stewards.connect(addr1).join();
    await stewards.connect(addr1).leave();
    expect(await stewards.isSteward(addr1.address)).to.be.false;
    await expect(stewards.ownerOf(addr1.address)).to.be.reverted;
  });

  it("should not allow a user to leave if not joined", async function () {
    await expect(stewards.connect(addr1).leave()).to.be.revertedWithCustomError(stewards, "NotJoined");
  });

  it("should allow admin to batch join stewards", async function () {
    await stewards.connect(owner).joinMany([addr1.address, addr2.address]);
    expect(await stewards.isSteward(addr1.address)).to.be.true;
    expect(await stewards.isSteward(addr2.address)).to.be.true;
  });

  it("should allow admin to batch revoke stewards", async function () {
    await stewards.connect(owner).joinMany([addr1.address, addr2.address]);
    await stewards.connect(owner).revokeBatch([addr1.address, addr2.address]);
    expect(await stewards.isSteward(addr1.address)).to.be.false;
    expect(await stewards.isSteward(addr2.address)).to.be.false;
  });

  it("should revert batch join if any already joined", async function () {
    await stewards.connect(addr1).join();
    await expect(
      stewards.connect(owner).joinMany([addr1.address, addr2.address])
    ).to.be.revertedWithCustomError(stewards, "AlreadyJoined");
  });

  it("should revert batch revoke if any not joined", async function () {
    await stewards.connect(owner).joinMany([addr1.address]);
    await expect(
      stewards.connect(owner).revokeBatch([addr1.address, addr2.address])
    ).to.be.revertedWithCustomError(stewards, "NotJoined");
  });

  it("should allow only admin to batch join/revoke", async function () {
    await expect(
      stewards.connect(addr1).joinMany([addr2.address])
    ).to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    await expect(
      stewards.connect(addr1).revokeBatch([addr2.address])
    ).to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
  });

  it("should allow only PAUSER to pause/unpause", async function () {
    await expect(stewards.connect(addr1).pause()).to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    await stewards.grantRole(await stewards.PAUSER(), owner.address);
    await stewards.connect(owner).pause();
    await stewards.connect(owner).unpause();
  });

  it("should block join/leave when paused", async function () {
    await stewards.grantRole(await stewards.PAUSER(), owner.address);
    await stewards.connect(owner).pause();
    await expect(stewards.connect(addr1).join()).to.be.revertedWithCustomError(stewards, "EnforcedPause");
    await stewards.connect(owner).unpause();
    await stewards.connect(addr1).join();
    await stewards.connect(owner).pause();
    await expect(stewards.connect(addr1).leave()).to.be.revertedWithCustomError(stewards, "EnforcedPause");
  });

  describe("Role Management Helpers", function () {
    it("should allow admin to grant and revoke STEWARD_ADMIN role", async function () {
      const STEWARD_ADMIN_ROLE = await stewards.STEWARD_ADMIN();
      
      // Initially addr1 should not have STEWARD_ADMIN role
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.false;
      
      // Grant STEWARD_ADMIN role and emit event
      await expect(stewards.connect(owner).grantStewardAdmin(addr1.address))
        .to.emit(stewards, "AdminGranted")
        .withArgs(addr1.address, owner.address);
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.true;
      
      // Revoke STEWARD_ADMIN role and emit event
      await expect(stewards.connect(owner).revokeStewardAdmin(addr1.address))
        .to.emit(stewards, "AdminRevoked")
        .withArgs(addr1.address, owner.address);
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.false;
    });

    it("should prevent non-admin from granting/revoking STEWARD_ADMIN role", async function () {
      await expect(stewards.connect(addr1).grantStewardAdmin(addr2.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
      await expect(stewards.connect(addr1).revokeStewardAdmin(addr2.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    });

    it("should prevent granting STEWARD_ADMIN role to zero address", async function () {
      await expect(stewards.connect(owner).grantStewardAdmin(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(stewards, "ZeroAddress");
    });

    it("should allow admin to grant and revoke PAUSER role", async function () {
      const PAUSER_ROLE = await stewards.PAUSER();
      
      expect(await stewards.hasRole(PAUSER_ROLE, addr1.address)).to.be.false;
      
      await stewards.connect(owner).grantPauser(addr1.address);
      expect(await stewards.hasRole(PAUSER_ROLE, addr1.address)).to.be.true;
      
      await stewards.connect(owner).revokePauser(addr1.address);
      expect(await stewards.hasRole(PAUSER_ROLE, addr1.address)).to.be.false;
    });

    it("should prevent granting PAUSER role to zero address", async function () {
      await expect(stewards.connect(owner).grantPauser(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(stewards, "ZeroAddress");
    });

    it("should allow newly granted roles to function correctly", async function () {
      // Grant STEWARD_ADMIN role to addr1
      await stewards.connect(owner).grantStewardAdmin(addr1.address);
      
      // addr1 should now be able to perform steward admin functions
      await expect(stewards.connect(addr1).joinMany([addr2.address]))
        .to.not.be.reverted;
      expect(await stewards.isSteward(addr2.address)).to.be.true;
      
      // Grant PAUSER role to addr2
      await stewards.connect(owner).grantPauser(addr2.address);
      
      // addr2 should now be able to pause
      await expect(stewards.connect(addr2).pause())
        .to.not.be.reverted;
      await expect(stewards.connect(addr2).unpause())
        .to.not.be.reverted;
    });

    it("should prevent non-admin from granting/revoking PAUSER role", async function () {
      await expect(stewards.connect(addr1).grantPauser(addr2.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
      await expect(stewards.connect(addr1).revokePauser(addr2.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    });
  });

  describe("Admin Transfer", function () {
    it("should allow admin to transfer admin role to another address", async function () {
      const DEFAULT_ADMIN_ROLE = await stewards.DEFAULT_ADMIN_ROLE();
      
      // Initially owner has admin role, addr1 does not
      expect(await stewards.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
      expect(await stewards.hasRole(DEFAULT_ADMIN_ROLE, addr1.address)).to.be.false;
      
      // Transfer admin role and emit event
      await expect(stewards.connect(owner).transferAdmin(addr1.address))
        .to.emit(stewards, "AdminTransferred")
        .withArgs(owner.address, addr1.address);
      
      // After transfer, addr1 has admin role, owner does not
      expect(await stewards.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.false;
      expect(await stewards.hasRole(DEFAULT_ADMIN_ROLE, addr1.address)).to.be.true;
    });

    it("should prevent transferring admin role to zero address", async function () {
      await expect(stewards.connect(owner).transferAdmin(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(stewards, "ZeroAddress");
    });

    it("should prevent non-admin from transferring admin role", async function () {
      await expect(stewards.connect(addr1).transferAdmin(addr2.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    });

    it("should allow new admin to perform admin functions after transfer", async function () {
      // Transfer admin role
      await stewards.connect(owner).transferAdmin(addr1.address);
      
      // New admin should be able to grant roles
      await expect(stewards.connect(addr1).grantStewardAdmin(addr2.address))
        .to.not.be.reverted;
      
      // Old admin should not be able to grant roles
      await expect(stewards.connect(owner).grantStewardAdmin(addr3.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    });

    it("should prevent original admin from performing admin functions after transfer", async function () {
      // Transfer admin role
      await stewards.connect(owner).transferAdmin(addr1.address);
      
      // Original admin should no longer be able to perform admin functions
      await expect(stewards.connect(owner).grantPauser(addr2.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
      await expect(stewards.connect(owner).setBaseURI("https://new-uri.com/"))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    });
  });

  describe("Edge Cases and Security", function () {
    it("should handle multiple role grants and revokes correctly", async function () {
      const STEWARD_ADMIN_ROLE = await stewards.STEWARD_ADMIN();
      
      // Grant role multiple times (should not cause issues)
      await stewards.connect(owner).grantStewardAdmin(addr1.address);
      await stewards.connect(owner).grantStewardAdmin(addr1.address); // Second grant
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.true;
      
      // Revoke role multiple times (should not cause issues)
      await stewards.connect(owner).revokeStewardAdmin(addr1.address);
      await stewards.connect(owner).revokeStewardAdmin(addr1.address); // Second revoke
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.false;
    });

    it("should maintain role separation correctly", async function () {
      // Grant different roles to different addresses
      await stewards.connect(owner).grantStewardAdmin(addr1.address);
      await stewards.connect(owner).grantPauser(addr2.address);
      
      const STEWARD_ADMIN_ROLE = await stewards.STEWARD_ADMIN();
      const PAUSER_ROLE = await stewards.PAUSER();
      
      // Each address should only have their assigned role
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.true;
      expect(await stewards.hasRole(PAUSER_ROLE, addr1.address)).to.be.false;
      
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr2.address)).to.be.false;
      expect(await stewards.hasRole(PAUSER_ROLE, addr2.address)).to.be.true;
    });

    it("should allow admin to manage multiple roles for same address", async function () {
      // Admin should be able to grant multiple roles to same address
      await stewards.connect(owner).grantStewardAdmin(addr1.address);
      await stewards.connect(owner).grantPauser(addr1.address);
      
      const STEWARD_ADMIN_ROLE = await stewards.STEWARD_ADMIN();
      const PAUSER_ROLE = await stewards.PAUSER();
      
      // Verify both roles are granted
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.true;
      expect(await stewards.hasRole(PAUSER_ROLE, addr1.address)).to.be.true;
      
      // Admin should be able to revoke both roles
      await stewards.connect(owner).revokeStewardAdmin(addr1.address);
      await stewards.connect(owner).revokePauser(addr1.address);
      
      // Verify both roles are revoked
      expect(await stewards.hasRole(STEWARD_ADMIN_ROLE, addr1.address)).to.be.false;
      expect(await stewards.hasRole(PAUSER_ROLE, addr1.address)).to.be.false;
    });

    it("should allow multi-level role management", async function () {
      // Transfer admin to addr1
      await stewards.connect(owner).transferAdmin(addr1.address);
      
      // New admin grants steward admin to addr2
      await stewards.connect(addr1).grantStewardAdmin(addr2.address);
      
      // addr2 should be able to manage stewards
      await expect(stewards.connect(addr2).joinMany([addr3.address]))
        .to.not.be.reverted;
      expect(await stewards.isSteward(addr3.address)).to.be.true;
      
      // But addr2 should not be able to grant admin roles (only DEFAULT_ADMIN can)
      await expect(stewards.connect(addr2).grantStewardAdmin(addr3.address))
        .to.be.revertedWithCustomError(stewards, "AccessControlUnauthorizedAccount");
    });
  });
});
