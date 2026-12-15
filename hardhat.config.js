import "dotenv/config";
import { defineConfig } from "hardhat/config";
import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatMocha from "@nomicfoundation/hardhat-mocha";

const networks = {
  default: {
    type: "edr-simulated",
    chainType: "l1",
    chainId: 31337,
    allowUnlimitedContractSize: true,
    blockGasLimit: 16777216,
    gasPrice: 8000000000,
  },
  localhost: {
    type: "http",
    chainType: "l1",
    url: "http://127.0.0.1:8555",
  },
};

const externalNetworks = [
  ["sepolia", "SEPOLIA_RPC_URL", "SEPOLIA_PRIVATE_KEY"],
  ["mainnet", "MAINNET_RPC_URL", "MAINNET_PRIVATE_KEY"],
  ["polygon", "POLYGON_RPC_URL", "POLYGON_PRIVATE_KEY"],
  ["polygonAmoy", "POLYGON_AMOY_RPC_URL", "POLYGON_TESTNET_PRIVATE_KEY"],
];

for (const [networkName, rpcVariable, keyVariable] of externalNetworks) {
  const url = process.env[rpcVariable];
  if (url) {
    networks[networkName] = {
      type: "http",
      chainType: "l1",
      url,
      accounts: process.env[keyVariable] ? [process.env[keyVariable]] : [],
    };
  }
}

export default defineConfig({
  plugins: [hardhatEthers, hardhatMocha],
  solidity: {
    profiles: {
      default: {
        version: "0.8.24",
        settings: {
          optimizer: { enabled: true, runs: 1000 },
          evmVersion: "cancun",
        },
      },
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  test: {
    mocha: {
      timeout: 100_000,
    },
  },
  networks,
});
