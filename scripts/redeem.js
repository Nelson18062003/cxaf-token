const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const tokenAddr = process.env.TOKEN_ADDR;
  const from = process.env.REDEEM_FROM || process.env.MINT_TO;   // wallet that holds cXAF
  const xaf = Number(process.env.REDEEM_XAF || "5000000");          // redeem 5 000 000 cXAF
  const ref = process.env.REDEEM_REF || "PAYOUT_2025_0007";      // your payout ticket
  const channel = process.env.REDEEM_CHANNEL || "BANK";          // BANK | MTN_MOMO | ORANGE

  if (!tokenAddr || !from) throw new Error("Set TOKEN_ADDR and REDEEM_FROM/MINT_TO in .env");

  // The script uses whatever signer Hardhat loads (PRIVATE_KEY).
  // Make sure PRIVATE_KEY corresponds to the 'from' wallet, or the tx will revert.
  const [signer] = await hre.ethers.getSigners();
  console.log("Signer:", await signer.getAddress());

  const token = await ethers.getContractAt("CXAFToken", tokenAddr, signer);

  const amount = BigInt(xaf) * 1_000_000n; // 6 decimals
  const payoutRef = ethers.id(ref);

  const tx = await token.burnForRedeem(amount, payoutRef, channel);
  console.log("Redeem (burn) tx:", tx.hash);
  await tx.wait();
  console.log(`Burned ${xaf} cXAF to request payout via ${channel} with ref ${ref}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
