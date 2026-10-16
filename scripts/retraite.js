/*
 * La retraite de l'ancien jeton cXAF, remplacé par XAFe (dépôt Glisil,
 * contracts/). Un contrat ne s'efface pas d'une blockchain : on le rend
 * INERTE, pour toujours, et on le dit.
 *
 *   1. personne n'en détient plus (totalSupply = 0) — sinon on s'arrête et
 *      on liste les détenteurs : leurs cXAF doivent d'abord être rachetés ;
 *   2. pause : plus aucun transfert, frappe ni destruction ;
 *   3. le signataire renonce à MINTER, BURNER, PAUSER, puis à l'ADMIN en
 *      dernier : plus personne ne peut reprendre, ni frapper, ni dépauser.
 *
 * Sans `confirmer`, rien n'est envoyé : l'état est lu et le plan est dit.
 */
const ROLES = ["MINTER_ROLE", "BURNER_ROLE", "PAUSER_ROLE"];

async function detenteurs(token, depuisBloc = 0) {
  const soldes = new Map();
  for (const e of await token.queryFilter(token.filters.Transfer(), depuisBloc)) {
    const [de, vers, montant] = e.args;
    if (de !== "0x0000000000000000000000000000000000000000") soldes.set(de, (soldes.get(de) ?? 0n) - montant);
    if (vers !== "0x0000000000000000000000000000000000000000") soldes.set(vers, (soldes.get(vers) ?? 0n) + montant);
  }
  return [...soldes].filter(([, s]) => s > 0n).map(([adresse, solde]) => ({ adresse, solde }));
}

async function etat(token, signataire) {
  const qui = await signataire.getAddress();
  const r = { nom: await token.name(), symbole: await token.symbol(), offre: await token.totalSupply(), enPause: await token.paused(), roles: {} };
  r.roles.ADMIN = await token.hasRole(await token.DEFAULT_ADMIN_ROLE(), qui);
  for (const role of ROLES) r.roles[role] = await token.hasRole(await token[role](), qui);
  return r;
}

/** Rend { fait, etat, plan, detenteurs } ; lève si l'offre n'est pas nulle et qu'on veut agir. */
async function retirer(token, signataire, { confirmer = false, depuisBloc = 0, journal = () => {} } = {}) {
  const t = token.connect(signataire);
  const avant = await etat(t, signataire);
  const plan = [];
  if (!avant.enPause) plan.push("pause()");
  for (const role of ROLES) if (avant.roles[role]) plan.push(`renounceRole(${role})`);
  if (avant.roles.ADMIN) plan.push("renounceRole(DEFAULT_ADMIN_ROLE) — en dernier");
  journal(`${avant.nom} (${avant.symbole}) · offre ${avant.offre} · ${avant.enPause ? "en pause" : "actif"} · rôles du signataire : ${Object.entries(avant.roles).filter(([, v]) => v).map(([k]) => k).join(", ") || "aucun"}`);
  if (avant.offre > 0n) {
    const qui = await detenteurs(t, depuisBloc);
    journal(`des cXAF circulent encore : ${qui.map((d) => `${d.adresse} (${d.solde})`).join(", ") || "détenteurs introuvables depuis ce bloc"}`);
    if (confirmer) throw new Error("retraite refusée : des cXAF circulent encore — rachetez-les d'abord (adminBurnFrom ou burnForRedeem)");
    return { fait: false, etat: avant, plan, detenteurs: qui };
  }
  if (!confirmer) { journal(`plan : ${plan.join(" → ") || "rien à faire"}`); return { fait: false, etat: avant, plan, detenteurs: [] }; }
  if (plan.length > 0 && !avant.roles.PAUSER_ROLE && !avant.enPause) throw new Error("ce signataire ne peut pas mettre en pause : ce n'est pas le bon wallet");
  const qui = await signataire.getAddress();
  if (!avant.enPause) await (await t.pause()).wait();
  for (const role of ROLES) if (avant.roles[role]) await (await t.renounceRole(await t[role](), qui)).wait();
  if (avant.roles.ADMIN) await (await t.renounceRole(await t.DEFAULT_ADMIN_ROLE(), qui)).wait();
  const apres = await etat(t, signataire);
  journal(`fait : ${apres.enPause ? "en pause" : "PAS en pause"} · rôles restants : ${Object.entries(apres.roles).filter(([, v]) => v).map(([k]) => k).join(", ") || "aucun"}`);
  return { fait: true, etat: apres, plan, detenteurs: [] };
}

module.exports = { retirer, detenteurs };
