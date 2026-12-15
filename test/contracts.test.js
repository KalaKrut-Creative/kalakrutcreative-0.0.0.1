import { expect } from "chai";
import { network } from "hardhat";

describe("KalaKrut contracts", function () {
  let connection;
  let ethers;
  let signers;

  beforeEach(async function () {
    connection = await network.create();
    ethers = connection.ethers;
    signers = await ethers.getSigners();
  });

  afterEach(async function () {
    await connection.close();
  });

  async function expectRevert(action) {
    let reverted = false;
    try {
      await action();
    } catch {
      reverted = true;
    }
    expect(reverted).to.equal(true);
  }

  async function getCreatedAddress(transaction, factory) {
    const tx = await transaction;
    const receipt = await tx.wait();
    for (const log of receipt.logs) {
      try {
        const event = factory.interface.parseLog(log);
        if (event?.name === "ContractCreated") {
          return event.args.contractAddress;
        }
      } catch {
        // Ignore logs emitted by the newly created child contract.
      }
    }
    throw new Error("Factory did not emit ContractCreated");
  }

  async function deployConfiguredFactory(adminAddress) {
    const factory = await ethers.deployContract("ContractFactory", [adminAddress]);
    const factoryAddress = await factory.getAddress();
    const names = {
      token: "KalaKrutTokenDeployer",
      timelock: "KalaKrutTimelockDeployer",
      governor: "KalaKrutGovernorDeployer",
      treasury: "TreasuryDeployer",
      nft: "KalaKrutNFTDeployer",
      eventTicket: "EventTicketDeployer",
      fractionalizer: "FractionalizerDeployer",
      escrow: "EscrowDeployer",
      serviceAgreement: "ServiceAgreementDeployer",
    };
    const addresses = {};
    for (const [key, name] of Object.entries(names)) {
      const deployer = await ethers.deployContract(name, [factoryAddress]);
      addresses[key] = await deployer.getAddress();
    }
    await (await factory.configureDeployers(addresses)).wait();
    return factory;
  }

  it("creates user contracts only from the compiled templates", async function () {
    const [admin, creator, beneficiary, provider, arbiter] = signers;
    const factory = await deployConfiguredFactory(admin.address);
    const nftAddress = await getCreatedAddress(
      factory.connect(creator).createKalaKrutNFT("Creator collection", "CRC", creator.address),
      factory,
    );
    const nft = await ethers.getContractAt("KalaKrutNFT", nftAddress, creator);
    await (await nft.safeMint(creator.address, "ipfs://art")).wait();

    const fractionalizerAddress = await getCreatedAddress(
      factory.connect(creator).createFractionalizer(
        "Art shares",
        "ARTS",
        nftAddress,
        0,
        100,
      ),
      factory,
    );
    const fractionalizer = await ethers.getContractAt("Fractionalizer", fractionalizerAddress, creator);
    await (await nft.approve(fractionalizerAddress, 0)).wait();
    await (await fractionalizer.depositNFT()).wait();
    expect(await fractionalizer.owner()).to.equal(creator.address);

    const ticketAddress = await getCreatedAddress(
      factory.connect(creator).createEventTicket("ipfs://event/", creator.address),
      factory,
    );
    const tickets = await ethers.getContractAt("EventTicket", ticketAddress);
    expect(await tickets.owner()).to.equal(creator.address);

    const escrowAddress = await getCreatedAddress(
      factory.connect(creator).createEscrow(beneficiary.address),
      factory,
    );
    const escrow = await ethers.getContractAt("Escrow", escrowAddress);
    const amount = ethers.parseEther("1");
    await (await escrow.connect(creator).deposit({ value: amount })).wait();
    await (await escrow.connect(creator).release()).wait();
    expect(await escrow.currentState()).to.equal(2n);

    const agreementAddress = await getCreatedAddress(
      factory.connect(creator).createServiceAgreement(
        provider.address,
        arbiter.address,
        "Deliver the work",
        { value: amount },
      ),
      factory,
    );
    const agreement = await ethers.getContractAt("ServiceAgreement", agreementAddress);
    expect(await agreement.client()).to.equal(creator.address);
    expect(await ethers.provider.getBalance(agreementAddress)).to.equal(amount);
  });

  it("restricts platform token, timelock, governor, and treasury creation to admins", async function () {
    const [admin, user, treasuryOwner] = signers;
    const factory = await deployConfiguredFactory(admin.address);

    await expectRevert(() =>
      factory.connect(user).createKalaKrutToken(user.address, user.address),
    );
    const tokenAddress = await getCreatedAddress(
      factory.createKalaKrutToken(admin.address, treasuryOwner.address),
      factory,
    );
    const token = await ethers.getContractAt("KalaKrutToken", tokenAddress);
    const timelockAddress = await getCreatedAddress(
      factory.createTimelockController(
        172_800,
        [],
        [ethers.ZeroAddress],
        admin.address,
      ),
      factory,
    );
    const governorAddress = await getCreatedAddress(
      factory.createGovernor(tokenAddress, timelockAddress),
      factory,
    );
    const treasuryAddress = await getCreatedAddress(
      factory.createTreasury(timelockAddress),
      factory,
    );
    const treasury = await ethers.getContractAt("Treasury", treasuryAddress);

    expect(await token.balanceOf(treasuryOwner.address)).to.equal(
      ethers.parseEther("250000000"),
    );
    expect(governorAddress).not.to.equal(ethers.ZeroAddress);
    expect(await treasury.owner()).to.equal(timelockAddress);
  });

  it("enforces token pause controls and voting delegation", async function () {
    const [admin, treasury, recipient] = signers;
    const token = await ethers.deployContract("KalaKrutToken", [
      admin.address,
      treasury.address,
    ]);

    await (await token.connect(treasury).delegate(treasury.address)).wait();
    expect(await token.getVotes(treasury.address)).to.equal(
      await token.balanceOf(treasury.address),
    );

    await (await token.pause()).wait();
    await expectRevert(() => token.connect(treasury).transfer(recipient.address, 1n));
    await (await token.unpause()).wait();
    await (await token.connect(treasury).transfer(recipient.address, 1n)).wait();
    const maxSupply = await token.MAX_SUPPLY();
    await expectRevert(() => token.mint(recipient.address, maxSupply));
  });

  it("hands timelock control to the governor without leaving the deployer as admin", async function () {
    const [deployer, treasury] = signers;
    const timelock = await ethers.deployContract("KalaKrutTimelock", [
      86_400,
      [],
      [ethers.ZeroAddress],
      deployer.address,
    ]);
    const token = await ethers.deployContract("KalaKrutToken", [
      await timelock.getAddress(),
      treasury.address,
    ]);
    const governor = await ethers.deployContract("KalaKrutGovernor", [
      await token.getAddress(),
      await timelock.getAddress(),
    ]);
    const proposerRole = await timelock.PROPOSER_ROLE();
    const cancellerRole = await timelock.CANCELLER_ROLE();
    const adminRole = await timelock.DEFAULT_ADMIN_ROLE();

    await (await timelock.grantRole(proposerRole, await governor.getAddress())).wait();
    await (await timelock.grantRole(cancellerRole, await governor.getAddress())).wait();
    await (await timelock.revokeRole(adminRole, deployer.address)).wait();

    expect(await timelock.hasRole(proposerRole, await governor.getAddress())).to.equal(true);
    expect(await timelock.hasRole(cancellerRole, await governor.getAddress())).to.equal(true);
    expect(await timelock.hasRole(adminRole, deployer.address)).to.equal(false);
    expect(await timelock.hasRole(adminRole, await timelock.getAddress())).to.equal(true);
  });

  it("completes a governance proposal, vote, timelock queue, and execution", async function () {
    const [admin, initialHolder] = signers;
    const minDelay = 172_800;
    const timelock = await ethers.deployContract("KalaKrutTimelock", [
      minDelay,
      [],
      [ethers.ZeroAddress],
      admin.address,
    ]);
    const token = await ethers.deployContract("KalaKrutToken", [
      await timelock.getAddress(),
      initialHolder.address,
    ]);
    const governor = await ethers.deployContract("KalaKrutGovernor", [
      await token.getAddress(),
      await timelock.getAddress(),
    ]);
    const proposerRole = await timelock.PROPOSER_ROLE();
    const cancellerRole = await timelock.CANCELLER_ROLE();
    const adminRole = await timelock.DEFAULT_ADMIN_ROLE();

    await (await timelock.grantRole(proposerRole, await governor.getAddress())).wait();
    await (await timelock.grantRole(cancellerRole, await governor.getAddress())).wait();
    await (await timelock.revokeRole(adminRole, admin.address)).wait();
    await (await token.connect(initialHolder).delegate(initialHolder.address)).wait();

    const targets = [await token.getAddress()];
    const values = [0n];
    const calldatas = [token.interface.encodeFunctionData("pause")];
    const description = "Pause token through governance";
    const descriptionHash = ethers.id(description);
    await (
      await governor.connect(initialHolder).propose(targets, values, calldatas, description)
    ).wait();
    const proposalId = await governor.hashProposal(
      targets,
      values,
      calldatas,
      descriptionHash,
    );

    expect(await governor.state(proposalId)).to.equal(0n);
    await ethers.provider.send("hardhat_mine", ["0x2"]);
    expect(await governor.state(proposalId)).to.equal(1n);
    await (await governor.connect(initialHolder).castVote(proposalId, 1)).wait();
    await ethers.provider.send(
      "hardhat_mine",
      [`0x${(Number(await governor.votingPeriod()) + 1).toString(16)}`],
    );
    expect(await governor.state(proposalId)).to.equal(4n);

    await (await governor.queue(targets, values, calldatas, descriptionHash)).wait();
    expect(await governor.state(proposalId)).to.equal(5n);
    await expectRevert(() =>
      governor.execute(targets, values, calldatas, descriptionHash),
    );
    await ethers.provider.send("evm_increaseTime", [minDelay]);
    await ethers.provider.send("evm_mine", []);
    await (await governor.execute(targets, values, calldatas, descriptionHash)).wait();

    expect(await governor.state(proposalId)).to.equal(7n);
    expect(await token.paused()).to.equal(true);
  });

  it("releases escrowed funds only through the payer-authorized flow", async function () {
    const [payer, payee, owner, stranger] = signers;
    const escrow = await ethers.deployContract("Escrow", [
      payer.address,
      payee.address,
      owner.address,
    ]);
    const amount = ethers.parseEther("1");
    const payeeBefore = await ethers.provider.getBalance(payee.address);

    await expectRevert(() => escrow.connect(stranger).deposit({ value: amount }));
    await (await escrow.connect(payer).deposit({ value: amount })).wait();
    await (await escrow.connect(payer).release()).wait();

    expect(await ethers.provider.getBalance(payee.address) - payeeBefore).to.equal(amount);
    expect(await escrow.currentState()).to.equal(2n);
    expect(await ethers.provider.getBalance(await escrow.getAddress())).to.equal(0n);
  });

  it("allows only the payer to cancel a funded escrow and receive a refund", async function () {
    const [payer, payee, owner, stranger] = signers;
    const escrow = await ethers.deployContract("Escrow", [
      payer.address,
      payee.address,
      owner.address,
    ]);
    const amount = ethers.parseEther("1");
    const escrowAddress = await escrow.getAddress();
    const payeeBefore = await ethers.provider.getBalance(payee.address);

    await (await escrow.connect(payer).deposit({ value: amount })).wait();
    await expectRevert(() => escrow.connect(stranger).cancel());

    const payerBeforeRefund = await ethers.provider.getBalance(payer.address);
    const cancelReceipt = await (await escrow.connect(payer).cancel()).wait();
    const payerAfterRefund = await ethers.provider.getBalance(payer.address);

    expect(payerAfterRefund).to.equal(
      payerBeforeRefund + amount - cancelReceipt.gasUsed * cancelReceipt.gasPrice,
    );
    expect(await ethers.provider.getBalance(payee.address)).to.equal(payeeBefore);
    expect(await ethers.provider.getBalance(escrowAddress)).to.equal(0n);
    expect(await escrow.currentState()).to.equal(3n);
    await expectRevert(() => escrow.connect(payer).release());
    await expectRevert(() => escrow.connect(payer).cancel());
  });

  it("burns a ticket unit when a holder checks in", async function () {
    const [owner, holder] = signers;
    const tickets = await ethers.deployContract("EventTicket", [
      owner.address,
      "ipfs://tickets/",
    ]);

    await (await tickets.mint(holder.address, 7, 2)).wait();
    await (await tickets.checkInTicket(holder.address, 7)).wait();

    expect(await tickets.balanceOf(holder.address, 7)).to.equal(1n);
    expect(await tickets.checkedIn(7, holder.address)).to.equal(true);
  });

  it("keeps fractions non-transferable until the NFT is in custody", async function () {
    const [owner, buyer] = signers;
    const nft = await ethers.deployContract("KalaKrutNFT", [
      owner.address,
      "KalaKrut",
      "KKT",
    ]);
    await (await nft.safeMint(owner.address, "ipfs://asset")).wait();

    const fractions = await ethers.deployContract("Fractionalizer", [
      owner.address,
      "Asset fractions",
      "AF",
      await nft.getAddress(),
      0,
      100,
    ]);
    await expectRevert(() => fractions.transfer(buyer.address, 1n));

    await (await nft.approve(await fractions.getAddress(), 0)).wait();
    await (await fractions.depositNFT()).wait();
    await (await fractions.transfer(buyer.address, 1n)).wait();

    expect(await nft.ownerOf(0)).to.equal(await fractions.getAddress());
    expect(await fractions.balanceOf(buyer.address)).to.equal(1n);
    await expectRevert(() => fractions.connect(buyer).withdrawNFT());

    await (await fractions.transfer(buyer.address, 99n)).wait();
    await (await fractions.connect(buyer).withdrawNFT()).wait();
    expect(await nft.ownerOf(0)).to.equal(buyer.address);
    expect(await fractions.totalSupply()).to.equal(0n);
  });

  it("pays service-agreement funds to the provider after client confirmation", async function () {
    const [provider, client, arbiter] = signers;
    const agreementFactory = await ethers.getContractFactory("ServiceAgreement");
    const agreement = await agreementFactory.deploy(
      provider.address,
      client.address,
      arbiter.address,
      "Deliver the work",
      { value: ethers.parseEther("1") },
    );
    await agreement.waitForDeployment();
    const amount = await ethers.provider.getBalance(await agreement.getAddress());
    const providerBefore = await ethers.provider.getBalance(provider.address);

    await (await agreement.connect(client).confirmCompletion()).wait();

    expect(await ethers.provider.getBalance(provider.address) - providerBefore).to.equal(
      amount,
    );
    expect(await agreement.currentState()).to.equal(2n);
    expect(await ethers.provider.getBalance(await agreement.getAddress())).to.equal(0n);
  });

  it("restricts treasury withdrawals to its configured owner", async function () {
    const [owner, recipient, stranger] = signers;
    const treasury = await ethers.deployContract("Treasury", [owner.address]);
    const amount = ethers.parseEther("1");
    await (await owner.sendTransaction({ to: await treasury.getAddress(), value: amount })).wait();
    const recipientBefore = await ethers.provider.getBalance(recipient.address);

    await expectRevert(() =>
      treasury.connect(stranger).withdraw(recipient.address, amount),
    );
    await (await treasury.withdraw(recipient.address, amount)).wait();

    expect(await ethers.provider.getBalance(recipient.address) - recipientBefore).to.equal(
      amount,
    );
  });
});
