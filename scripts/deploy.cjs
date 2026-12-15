const ethersPackage = require("ethers");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const { ZeroAddress, isAddress } = ethersPackage;
const DEFAULT_TIMELOCK_DELAY = 172800;
let connection;

function requireAddress(value, variableName, networkName) {
  if (!value || !isAddress(value)) {
    throw new Error(`${variableName} must be a valid address for ${networkName}.`);
  }
  return value;
}

async function main() {
  const { network } = await import("hardhat");
  connection = await network.create();
  const { ethers } = connection;
  const networkName = connection.networkName;
  const isLocalNetwork = ["default", "hardhat", "localhost"].includes(networkName);
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("No deployment signer is configured.");

  const governanceAdmin = isLocalNetwork
    ? deployer.address
    : requireAddress(process.env.GOVERNANCE_ADMIN_ADDRESS, "GOVERNANCE_ADMIN_ADDRESS", networkName);
  const initialTokenHolder = isLocalNetwork
    ? deployer.address
    : requireAddress(process.env.KALA_INITIAL_TREASURY_ADDRESS, "KALA_INITIAL_TREASURY_ADDRESS", networkName);
  const contractOwner = process.env.CONTRACTS_OWNER_ADDRESS
    ? requireAddress(process.env.CONTRACTS_OWNER_ADDRESS, "CONTRACTS_OWNER_ADDRESS", networkName)
    : isLocalNetwork
      ? deployer.address
      : governanceAdmin;
  const rawTimelockDelay = process.env.TIMELOCK_MIN_DELAY_SECONDS || DEFAULT_TIMELOCK_DELAY;
  const timelockDelay = Number(rawTimelockDelay);
  if (!Number.isSafeInteger(timelockDelay) || timelockDelay < 86400) {
    throw new Error("TIMELOCK_MIN_DELAY_SECONDS must be an integer of at least 86400 seconds.");
  }

  if (!isLocalNetwork && governanceAdmin.toLowerCase() === deployer.address.toLowerCase()) {
    throw new Error("GOVERNANCE_ADMIN_ADDRESS must differ from the deployment signer.");
  }
  if (!isLocalNetwork && initialTokenHolder.toLowerCase() !== deployer.address.toLowerCase()) {
    console.warn("The initial KALA holder must delegate voting power before proposing or voting.");
  }

  console.log("Deploying core contracts with the account:", deployer.address);

  try {
    const factory = await ethers.deployContract("ContractFactory", [deployer.address]);
    await factory.waitForDeployment();
    const factoryAddress = await factory.getAddress();
    console.log("ContractFactory deployed to:", factoryAddress);

    const deployerNames = [
      "KalaKrutTokenDeployer",
      "KalaKrutTimelockDeployer",
      "KalaKrutGovernorDeployer",
      "TreasuryDeployer",
      "KalaKrutNFTDeployer",
      "EventTicketDeployer",
      "FractionalizerDeployer",
      "EscrowDeployer",
      "ServiceAgreementDeployer",
    ];
    const deployerAddresses = {};
    for (const name of deployerNames) {
      const instance = await ethers.deployContract(name, [factoryAddress]);
      await instance.waitForDeployment();
      deployerAddresses[name] = await instance.getAddress();
    }

    await (
      await factory.configureDeployers({
        token: deployerAddresses.KalaKrutTokenDeployer,
        timelock: deployerAddresses.KalaKrutTimelockDeployer,
        governor: deployerAddresses.KalaKrutGovernorDeployer,
        treasury: deployerAddresses.TreasuryDeployer,
        nft: deployerAddresses.KalaKrutNFTDeployer,
        eventTicket: deployerAddresses.EventTicketDeployer,
        fractionalizer: deployerAddresses.FractionalizerDeployer,
        escrow: deployerAddresses.EscrowDeployer,
        serviceAgreement: deployerAddresses.ServiceAgreementDeployer,
      })
    ).wait();

    const deployed = { ContractFactory: factory };
    const deployThroughFactory = async (addressKey, artifactName, method, args) => {
      const transaction = await factory.getFunction(method)(...args);
      const receipt = await transaction.wait();
      const event = receipt.logs
        .map((log) => {
          try {
            return factory.interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find((parsed) => parsed?.name === "ContractCreated");
      if (!event) throw new Error(`${method} did not emit ContractCreated`);
      const instance = await ethers.getContractAt(artifactName, event.args.contractAddress);
      deployed[addressKey] = instance;
      console.log(`${addressKey} deployed to:`, event.args.contractAddress);
      return instance;
    };

    const timelock = await deployThroughFactory(
      "TimelockController",
      "KalaKrutTimelock",
      "createTimelockController",
      [timelockDelay, [], [ZeroAddress], deployer.address],
    );
    const treasury = await deployThroughFactory(
      "Treasury",
      "Treasury",
      "createTreasury",
      [await timelock.getAddress()],
    );
    const token = await deployThroughFactory(
      "KalaKrutToken",
      "KalaKrutToken",
      "createKalaKrutToken",
      [await timelock.getAddress(), initialTokenHolder],
    );
    if (initialTokenHolder.toLowerCase() === deployer.address.toLowerCase()) {
      await (await token.delegate(deployer.address)).wait();
    }

    const governor = await deployThroughFactory(
      "KalaKrutGovernor",
      "KalaKrutGovernor",
      "createGovernor",
      [await token.getAddress(), await timelock.getAddress()],
    );

    const proposerRole = await timelock.PROPOSER_ROLE();
    const cancellerRole = await timelock.CANCELLER_ROLE();
    const adminRole = await timelock.DEFAULT_ADMIN_ROLE();
    await (await timelock.grantRole(proposerRole, await governor.getAddress())).wait();
    await (await timelock.grantRole(cancellerRole, await governor.getAddress())).wait();
    if (governanceAdmin.toLowerCase() !== deployer.address.toLowerCase()) {
      await (await timelock.grantRole(adminRole, governanceAdmin)).wait();
    }
    await (await timelock.revokeRole(adminRole, deployer.address)).wait();

    await deployThroughFactory(
      "KalaKrutNFT",
      "KalaKrutNFT",
      "createKalaKrutNFT",
      ["KalaKrut NFT", "KKT", contractOwner],
    );
    await deployThroughFactory(
      "EventTicket",
      "EventTicket",
      "createEventTicket",
      ["ipfs://", contractOwner],
    );

    if (governanceAdmin.toLowerCase() !== deployer.address.toLowerCase()) {
      const factoryAdminRole = await factory.DEFAULT_ADMIN_ROLE();
      await (await factory.grantRole(factoryAdminRole, governanceAdmin)).wait();
      await (await factory.revokeRole(factoryAdminRole, deployer.address)).wait();
    }
    const addresses = Object.fromEntries(
      await Promise.all(
        Object.entries(deployed).map(async ([name, instance]) => [
          name,
          await instance.getAddress(),
        ]),
      ),
    );

    if (connection.networkConfig.type === "http") {
      const addressesPath = path.join(__dirname, "..", "src", "data", "contractAddresses.json");
      const existingAddresses = fs.existsSync(addressesPath)
        ? JSON.parse(fs.readFileSync(addressesPath, "utf8"))
        : {};
      existingAddresses[networkName] = addresses;
      fs.writeFileSync(addressesPath, `${JSON.stringify(existingAddresses, null, 2)}\n`);
      console.log(`Contract addresses saved to ${addressesPath}`);
    } else {
      console.log("Ephemeral network addresses were not saved.");
    }
    console.log(`Core deployment completed for ${networkName}.`);
  } finally {
    await connection.close();
    connection = undefined;
  }
}

main().catch((error) => {
  console.error(error);
  if (connection) {
    connection.close().catch((closeError) => {
      console.error("Failed to close the Hardhat network connection:", closeError);
    });
  }
  process.exitCode = 1;
});
