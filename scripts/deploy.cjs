const { ethers } = require("hardhat");
require('dotenv').config();

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  // Deploy KalaKrutToken
  const KalaKrutToken = await ethers.getContractFactory("KalaKrutToken");
  const token = await KalaKrutToken.deploy(deployer.address);
  await token.waitForDeployment();
  console.log("KalaKrutToken deployed to:", token.target);

  // Deploy TimelockController
  const TimelockController = await ethers.getContractFactory("TimelockController");
  const timelock = await TimelockController.deploy(3600, [deployer.address], [deployer.address], deployer.address);
  await timelock.waitForDeployment();
  console.log("TimelockController deployed to:", timelock.target);

  // Deploy KalaKrutGovernor
  const KalaKrutGovernor = await ethers.getContractFactory("KalaKrutGovernor");
  const governor = await KalaKrutGovernor.deploy(token.target, timelock.target);
  await governor.waitForDeployment();
  console.log("KalaKrutGovernor deployed to:", governor.target);

  // Deploy Treasury
  const Treasury = await ethers.getContractFactory("Treasury");
  const treasury = await Treasury.deploy(governor.target);
  await treasury.waitForDeployment();
  console.log("Treasury deployed to:", treasury.target);

  // Deploy KalaKrutNFT
  const KalaKrutNFT = await ethers.getContractFactory("KalaKrutNFT");
  const nft = await KalaKrutNFT.deploy(deployer.address, "KalaKrut NFT", "KKT");
  await nft.waitForDeployment();
  console.log("KalaKrutNFT deployed to:", nft.target);

  // Mint a new NFT
  const mintTx = await nft.safeMint(deployer.address, "ipfs://some-uri");
  await mintTx.wait();
  console.log("Minted a new NFT with tokenId 0");

  // Deploy Fractionalizer
  const Fractionalizer = await ethers.getContractFactory("Fractionalizer");
  const fractionalizer = await Fractionalizer.deploy(deployer.address, "KalaKrut Fractionalizer", "KKTF", nft.target, 0, 1000);
  await fractionalizer.waitForDeployment();
  console.log("Fractionalizer deployed to:", fractionalizer.target);

  // Deploy EventTicket
  const EventTicket = await ethers.getContractFactory("EventTicket");
  const eventTicket = await EventTicket.deploy(deployer.address, "ipfs://some-uri");
  await eventTicket.waitForDeployment();
  console.log("EventTicket deployed to:", eventTicket.target);

  // Approve and deposit the NFT
  console.log(`Approving tokenId 0 for Fractionalizer ${fractionalizer.target}...`);
  const approveTx = await nft.approve(fractionalizer.target, 0);
  await approveTx.wait(); // Wait for the transaction to be mined
  console.log("Approval transaction hash:", approveTx.hash);

  // VERIFY blockchain state
  const ownerOfToken = await nft.ownerOf(0);
  console.log("Owner of tokenId 0 is:", ownerOfToken);
  console.log("Deployer address is:", deployer.address);

  const approvedAddress = await nft.getApproved(0);
  console.log("Approved address for tokenId 0 is:", approvedAddress);
  console.log("Fractionalizer address is:", fractionalizer.target);

  console.log("Depositing NFT into Fractionalizer...");
  const depositTx = await fractionalizer.depositNFT();
  await depositTx.wait();
  console.log("NFT deposited. Transaction hash:", depositTx.hash);

  // Deploy Escrow
  const Escrow = await ethers.getContractFactory("Escrow");
  const escrow = await Escrow.deploy(deployer.address, deployer.address, deployer.address);
  await escrow.waitForDeployment();
  console.log("Escrow deployed to:", escrow.target);
  
    // Deploy ServiceAgreement
  const ServiceAgreement = await ethers.getContractFactory("ServiceAgreement");
  const serviceAgreement = await ServiceAgreement.deploy(deployer.address, deployer.address, deployer.address, "Sample Service Agreement");
  await serviceAgreement.waitForDeployment();
  console.log("ServiceAgreement deployed to:", serviceAgreement.target);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
