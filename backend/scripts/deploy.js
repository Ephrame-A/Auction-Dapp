const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);

  // --- Deploy the AuctionFactory contract ---
  const AuctionFactory = await ethers.getContractFactory("AuctionFactory");
  const commissionRateBps = 100; // 1% commission (100 basis points)
  const auctionFactory = await AuctionFactory.deploy(commissionRateBps);

  await auctionFactory.waitForDeployment();

  const factoryAddress = await auctionFactory.getAddress();
  console.log("AuctionFactory deployed to:", factoryAddress);
  console.log(`Commission rate set to: ${commissionRateBps / 100}%`);

  // --- Save contract addresses and ABIs to the frontend ---
  saveFrontendFiles(auctionFactory);
}

function saveFrontendFiles(factory) {
  const contractsDir = path.join(__dirname, "..", "..", "frontend", "src", "contracts");

  if (!fs.existsSync(contractsDir)) {
    fs.mkdirSync(contractsDir, { recursive: true });
  }

  // Save the factory address
  fs.writeFileSync(
    path.join(contractsDir, "contract-address.json"),
    JSON.stringify({ AuctionFactory: factory.target }, undefined, 2)
  );

  // Save the factory ABI
  const AuctionFactoryArtifact = require("../artifacts/contracts/AuctionFactory.sol/AuctionFactory.json");
  fs.writeFileSync(
    path.join(contractsDir, "AuctionFactory.json"),
    JSON.stringify(AuctionFactoryArtifact.abi, null, 2)
  );

  // Save the Auction ABI
  const AuctionArtifact = require("../artifacts/contracts/Auction.sol/Auction.json");
  fs.writeFileSync(
    path.join(contractsDir, "Auction.json"),
    JSON.stringify(AuctionArtifact.abi, null, 2)
  );

  console.log("Contract addresses and ABIs saved to frontend directory.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
