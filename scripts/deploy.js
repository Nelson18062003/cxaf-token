const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const CXAF = await hre.ethers.getContractFactory("CXAFToken");
  // Pass the admin address (we'll use the deployer as admin for MVP)
  const token = await CXAF.deploy(deployer.address);

  await token.waitForDeployment();

  const addr = await token.getAddress();
  console.log("cXAF deployed at:", addr);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
