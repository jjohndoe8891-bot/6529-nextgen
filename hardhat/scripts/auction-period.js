const { ethers } = require("hardhat")
const { time } = require("@nomicfoundation/hardhat-network-helpers")
const deploy = require("./fixturesDeployment")

async function main() {
  const { contracts, signers } = await deploy()
  const { hhCore: core, hhMinter: minter, hhRandomizer: randomizer } = contracts
  const { owner, addr1: artist } = signers

  await core.updateContracts(2, minter)
  await core.createCollection("First light", "Artist", "Example", "", "CC0",
    "ipfs://example/", "", ethers.ZeroHash, ["console.log(tokenId);"])
  await core.setCollectionData(1, artist, 1, 10, 60)
  await core.addRandomizer(1, randomizer)
  const start = await time.latest()
  const period = seconds => minter.setCollectionCosts(1, 1000, 0, 0, seconds, 1, core)
  const startAt = from => minter.setCollectionPhases(1, from, from, from, start + 600, ethers.ZeroHash)

  async function auction(label) {
    try {
      await (await minter.mintAndAuction(owner, "0", 1, 1, (await time.latest()) + 700)).wait()
      console.log("auction:", label, "success", (await core.viewCirSupply(1)).toString())
    } catch (error) {
      console.log("auction:", label, error.message)
    }
  }

  await period(0)
  await startAt(start)
  await auction("zero")
  await period(60)
  await startAt(0)
  await auction("start zero")
  await startAt(start)
  await auction("positive")
  await auction("immediate")
  await time.increaseTo(start + 180)
  await auction("late")
  await auction("carry")
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
