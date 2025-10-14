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
});
