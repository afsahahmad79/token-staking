import { network } from "hardhat";

const { ethers } = await network.connect();

const [deployer] = await ethers.getSigners();
console.log("Deploying contracts with:", deployer.address);

// 1. Deploy ABCTOKEN with 1,000,000 initial supply
const initialSupply = ethers.parseEther("1000000");
const abcToken = await ethers.deployContract("ABCTOKEN", [initialSupply]);
await abcToken.waitForDeployment();
const tokenAddress = await abcToken.getAddress();
console.log("ABCTOKEN deployed to:", tokenAddress);

// 2. Deploy XYZStaking
const staking = await ethers.deployContract("XYZStaking", [tokenAddress]);
await staking.waitForDeployment();
const stakingAddress = await staking.getAddress();
console.log("XYZStaking deployed to:", stakingAddress);

// 3. Fund Staking Contract with 10,000 ABC so it can pay out 2% rewards
const fundAmount = ethers.parseEther("10000");
const tx = await abcToken.transfer(stakingAddress, fundAmount);
await tx.wait();
console.log("Funded XYZStaking with 10,000 ABC for rewards.");
