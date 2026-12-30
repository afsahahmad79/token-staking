# Token Staking DApp

A simple token staking project built with **Hardhat 3**, **Solidity**, **ethers.js v6**, and a **React** frontend component.

Users can stake the project's ERC-20 token (`ABCTOKEN` / `ABC`), lock it for 1 hour, and withdraw it later:

- **Minimum stake:** 50 ABC
- **Lock duration:** 1 hour
- **Reward (withdraw after lock):** +2%
- **Early withdrawal penalty (before lock ends):** -2%
- **One active stake per address** (withdraw before staking again)

## Project Structure

```
contracts/
  erc20.sol          ABCTOKEN ERC-20 token (OpenZeppelin)
  staking.sol        XYZStaking staking contract
  Counter.sol        Hardhat sample contract
  Counter.t.sol      Solidity (forge-std) tests for Counter
scripts/
  deploy.js          Deploys ABCTOKEN, XYZStaking, and funds rewards
  send-op-tx.ts      Sample OP transaction script
src/
  App.jsx            React UI for connecting MetaMask, staking, and withdrawing
test/
  Counter.ts         TypeScript (Mocha + ethers) tests for Counter
ignition/
  modules/Counter.ts Hardhat Ignition deployment module
hardhat.config.ts    Hardhat 3 configuration
```

## Prerequisites

- [Node.js](https://nodejs.org/) 20+ (npm included)
- [MetaMask](https://metamask.io/) browser extension (for the frontend)
- Optional: an RPC URL and funded private key for Sepolia deployments

## Getting Started

Install dependencies:

```shell
npm install
```

### Compile contracts

```shell
npx hardhat compile
```

### Run tests

Run all tests (Solidity + Mocha):

```shell
npx hardhat test
```

Run only one suite:

```shell
npx hardhat test solidity
npx hardhat test mocha
```

### Deploy locally

Start a local Hardhat node in one terminal:

```shell
npx hardhat node
```

Then deploy the token and staking contracts in another terminal:

```shell
npx hardhat run scripts/deploy.js --network localhost
```

The script deploys `ABCTOKEN` with a 1,000,000 ABC supply, deploys `XYZStaking` with the token address, and funds the staking contract with 10,000 ABC for rewards.

### Deploy to Sepolia

Configure the required Hardhat configuration variables:

```shell
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

Deploy with Ignition (sample Counter module):

```shell
npx hardhat ignition deploy --network sepolia ignition/modules/Counter.ts
```

Or run the staking deployment script:

```shell
npx hardhat run scripts/deploy.js --network sepolia
```

### Frontend

`src/App.jsx` is a standalone React component that connects to MetaMask via ethers.js. It expects the token and staking contracts at the default local Hardhat addresses:

```js
const TOKEN_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const STAKING_ADDRESS = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
```

If you deploy to another network or to a fresh local node, update these addresses in `src/App.jsx` to match the addresses printed by the deploy script. The component is not wired into a bundler yet; integrate it into a React app (e.g. Vite) to run it in the browser.

## Notes

- The staking contract pays rewards from its own token balance, so it must be funded before users withdraw with rewards (the deploy script handles this locally).
- Test accounts and keys used with a local node are for development only. Never commit real private keys or `.env` files.
