// La retraite du cXAF (voir scripts/retraite.js).
//   TOKEN_ADDR=0x… RPC_URL=… npx hardhat run scripts/retirer.js --network bsctestnet              → lit et dit le plan
//   CONFIRMER=oui TOKEN_ADDR=0x… RPC_URL=… npx hardhat run scripts/retirer.js --network bsctestnet → agit
// Le signataire est PRIVATE_KEY (.env) : le wallet qui administre le cXAF.
const hre = require("hardhat");
const { retirer } = require("./retraite");

async function main() {
  const adresse = process.env.TOKEN_ADDR;
  if (!adresse) throw new Error("TOKEN_ADDR manque : l'adresse du cXAF déployé");
  const [signataire] = await hre.ethers.getSigners();
  const token = await hre.ethers.getContractAt("CXAFToken", adresse);
  const r = await retirer(token, signataire, {
    confirmer: process.env.CONFIRMER === "oui",
    depuisBloc: Number(process.env.DEPUIS_BLOC ?? 0),
    journal: (l) => console.log(l),
  });
  if (!r.fait) console.log("Rien n'a été envoyé. CONFIRMER=oui pour agir.");
}

main().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; });
