const { expect } = require("chai");
const { ethers } = require("hardhat");
const { retirer } = require("../scripts/retraite");

describe("La retraite du cXAF", function () {
  async function jeton() {
    const [admin, client] = await ethers.getSigners();
    const t = await (await ethers.getContractFactory("CXAFToken")).deploy(admin.address);
    return { t, admin, client };
  }

  it("refuse tant que des cXAF circulent, et nomme les détenteurs", async function () {
    const { t, admin, client } = await jeton();
    await t.mintWithFiatRef(client.address, 1_000_000_000n, ethers.id("DP-1"), "MTN_MOMO");
    const lu = await retirer(t, admin);
    expect(lu.fait).to.equal(false);
    expect(lu.detenteurs.map((d) => d.adresse)).to.deep.equal([client.address]);
    await expect(retirer(t, admin, { confirmer: true })).to.be.rejectedWith("des cXAF circulent encore");
    expect(await t.paused()).to.equal(false, "rien n'a été touché");
  });

  it("sans confirmation, ne fait que lire", async function () {
    const { t, admin } = await jeton();
    const r = await retirer(t, admin);
    expect(r.fait).to.equal(false);
    expect(r.plan[0]).to.equal("pause()");
    expect(await t.paused()).to.equal(false);
  });

  it("une fois retiré : en pause pour toujours, plus personne ne frappe, ne dépause, ni ne reprend la main", async function () {
    const { t, admin, client } = await jeton();
    await t.mintWithFiatRef(client.address, 5n, ethers.id("DP-2"), "MTN_MOMO");
    await t.adminBurnFrom(client.address, 5n);
    const r = await retirer(t, admin, { confirmer: true });
    expect(r.fait).to.equal(true);
    expect(await t.paused()).to.equal(true);
    expect(Object.values(r.etat.roles).some(Boolean)).to.equal(false, "aucun rôle ne reste");
    await expect(t.unpause()).to.be.reverted;
    await expect(t.mintWithFiatRef(admin.address, 1n, ethers.id("DP-3"), "X")).to.be.reverted;
    await expect(t.grantRole(await t.MINTER_ROLE(), admin.address)).to.be.reverted;
  });
});
