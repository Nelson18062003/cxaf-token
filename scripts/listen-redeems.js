const hre = require("hardhat");

async function main() {
  const tokenAddr = process.env.TOKEN_ADDR;
  const token = await hre.ethers.getContractAt("CXAFToken", tokenAddr);

  token.on("RedeemRequested", (from, amount, payoutRef, channel, event) => {
    console.log("RedeemRequested:", {
      from,
      amount: Number(amount) / 1_000_000,
      payoutRef,
      channel,
      tx: event.log.transactionHash,
    });
    // Here: push to your DB / queue to trigger XAF payout via chosen rail
  });

  console.log("Listening for RedeemRequested events...");
  // keep process alive
  await new Promise(() => {});
}

main().catch(console.error);
