const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const tokenAddr = process.env.TOKEN_ADDR;
  const to = process.env.MINT_TO;
  const xaf = Number(process.env.MINT_XAF || "1000000000"); // 1 000 000 000 XAF
  const ref = process.env.MINT_REF || "DEP_2025_0001";
  const channel = process.env.MINT_CHANNEL || "MTN_MOMO";

  if (!tokenAddr || !to) {
    throw new Error("Set TOKEN_ADDR and MINT_TO in your .env");
  }

  // 6 decimals on the token: 1 XAF => 1e6 units
  const amount = BigInt(xaf) * 1_000_000n;

  const token = await ethers.getContractAt("CXAFToken", tokenAddr);

  // ethers.id("string") -> keccak256 hash (bytes32) required by the contract
  const fiatRef = ethers.id(ref);

  const tx = await token.mintWithFiatRef(to, amount, fiatRef, channel);
  console.log("Mint tx:", tx.hash);
  await tx.wait();
  console.log(`Minted ${xaf} cXAF to ${to} with ref ${ref}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
