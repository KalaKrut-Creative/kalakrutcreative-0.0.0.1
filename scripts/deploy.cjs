const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");
require('dotenv').config();

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  const contracts = {
    KalaKrutToken: { name: "KalaKrutToken", args: [deployer.address] },
    TimelockController: { name: "TimelockController", args: [3600, [deployer.address], [deployer.address], deployer.address] },
    KalaKrutGovernor: { name: "KalaKrutGovernor", args: ["KalaKrutToken", "TimelockController"] },
    Treasury: { name: "Treasury", args: ["KalaKrutGovernor"] },
    KalaKrutNFT: { name: "KalaKrutNFT", args: [deployer.address, "KalaKrut NFT", "KKT"] },
    Fractionalizer: { name: "Fractionalizer", args: [deployer.address, "KalaKrut Fractionalizer", "KKTF", "KalaKrutNFT", 0, 1000] },
    EventTicket: { name: "EventTicket", args: [deployer.address, "ipfs://some-uri"] },
    Escrow: { name: "Escrow", args: [deployer.address, deployer.address, deployer.address] },
    ServiceAgreement: { name: "ServiceAgreement", args: [deployer.address, deployer.address, deployer.address, "Sample Service Agreement"] },
  };

  const addresses = {};

  for (const [key, { name, args }] of Object.entries(contracts)) {
    const resolvedArgs = args.map(arg => addresses[arg] || arg);
    const Contract = await ethers.getContractFactory(name);
    const contract = await Contract.deploy(...resolvedArgs);
    await contract.waitForDeployment();
    addresses[key] = contract.target;
    console.log(`${name} deployed to:`, contract.target);
  }

  const addressesPath = path.join(__dirname, "..", "src", "data", "contractAddresses.json");
  let existingAddresses = {};

  if (fs.existsSync(addressesPath)) {
    try {
      existingAddresses = JSON.parse(fs.readFileSync(addressesPath, "utf-8"));
    } catch (e) {
      console.error("Could not parse existing contract addresses file:", e);
    }
  }

  existingAddresses[network.name] = addresses;

  fs.writeFileSync(addressesPath, JSON.stringify(existingAddresses, null, 2));
  console.log(`Contract addresses saved to ${addressesPath}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
