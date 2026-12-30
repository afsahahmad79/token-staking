import React, { useState, useEffect } from "react";
import { ethers } from "ethers";

const TOKEN_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const STAKING_ADDRESS = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

const TOKEN_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function symbol() view returns (string)",
];

const STAKING_ABI = [
  "function stakes(address user) view returns (uint256 amount, uint256 timestamp)",
  "function stake(uint256 _amount) external",
  "function withdraw() external",
  "function MIN_STAKE_AMOUNT() view returns (uint256)",
  "function LOCK_DURATION() view returns (uint256)",
];

export default function App() {
  const [account, setAccount] = useState("");
  const [tokenContract, setTokenContract] = useState(null);
  const [stakingContract, setStakingContract] = useState(null);

  const [tokenBalance, setTokenBalance] = useState("0");
  const [stakedAmount, setStakedAmount] = useState("0");
  const [stakeTimestamp, setStakeTimestamp] = useState(0);
  const [inputAmount, setInputAmount] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const connectWallet = async () => {
    if (!window.ethereum) {
      alert("Please install MetaMask!");
      return;
    }
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();

      const token = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, signer);
      const staking = new ethers.Contract(STAKING_ADDRESS, STAKING_ABI, signer);

      setAccount(accounts[0]);
      setTokenContract(token);
      setStakingContract(staking);
      setStatus("Wallet connected.");
    } catch (err) {
      console.error(err);
      setStatus("Failed to connect wallet.");
    }
  };

  const loadData = async () => {
    if (!account || !tokenContract || !stakingContract) return;
    try {
      const bal = await tokenContract.balanceOf(account);
      setTokenBalance(ethers.formatEther(bal));

      const stakeData = await stakingContract.stakes(account);
      setStakedAmount(ethers.formatEther(stakeData.amount));
      setStakeTimestamp(Number(stakeData.timestamp));
    } catch (err) {
      console.error("Error loading data:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, [account, tokenContract, stakingContract]);

  const handleStake = async (e) => {
    e.preventDefault();
    if (!inputAmount || Number(inputAmount) < 50) {
      setStatus("Minimum stake is 50 ABC.");
      return;
    }
    if (Number(stakedAmount) > 0) {
      setStatus("You already have an active stake. Withdraw first.");
      return;
    }

    setLoading(true);
    try {
      const amountWei = ethers.parseEther(inputAmount);

      setStatus("Approving tokens...");
      const approveTx = await tokenContract.approve(STAKING_ADDRESS, amountWei);
      await approveTx.wait();

      setStatus("Staking tokens...");
      const stakeTx = await stakingContract.stake(amountWei);
      await stakeTx.wait();

      setStatus(`Successfully staked ${inputAmount} ABC!`);
      setInputAmount("");
      await loadData();
    } catch (err) {
      console.error(err);
      setStatus("Transaction failed: " + (err.reason || err.message));
    }
    setLoading(false);
  };

  const handleWithdraw = async () => {
    if (Number(stakedAmount) === 0) return;

    setLoading(true);
    try {
      setStatus("Withdrawing stake...");
      const tx = await stakingContract.withdraw();
      await tx.wait();

      setStatus("Withdrawal complete!");
      await loadData();
    } catch (err) {
      console.error(err);
      setStatus("Withdraw failed: " + (err.reason || err.message));
    }
    setLoading(false);
  };

  const unlockTime = stakeTimestamp + 3600;
  const now = Math.floor(Date.now() / 1000);
  const isUnlocked = stakeTimestamp > 0 && now >= unlockTime;

  return (
    <div
      style={{
        maxWidth: "500px",
        margin: "40px auto",
        fontFamily: "sans-serif",
      }}
    >
      <h2>XYZ Token Staking</h2>

      {!account ? (
        <button
          onClick={connectWallet}
          style={{ padding: "10px 20px", fontSize: "16px" }}
        >
          Connect MetaMask
        </button>
      ) : (
        <div>
          <p>
            <strong>Account:</strong> {account.slice(0, 6)}...
            {account.slice(-4)}
          </p>
          <p>
            <strong>Wallet Balance:</strong> {tokenBalance} ABC
          </p>
          <hr />

          <h3>Active Stake</h3>
          {Number(stakedAmount) > 0 ? (
            <div
              style={{
                background: "#f4f4f4",
                padding: "15px",
                borderRadius: "8px",
                color: "#111",
              }}
            >
              <p>
                <strong>Staked:</strong> {stakedAmount} ABC
              </p>
              <p>
                <strong>Unlock Time:</strong>{" "}
                {new Date(unlockTime * 1000).toLocaleTimeString()}
              </p>
              <p>
                <strong>Status:</strong>{" "}
                {isUnlocked
                  ? "✅ Unlocked (+2% Reward)"
                  : "⚠️ Locked (-2% Early Penalty)"}
              </p>
              <button
                onClick={handleWithdraw}
                disabled={loading}
                style={{ padding: "10px 15px", cursor: "pointer" }}
              >
                {loading ? "Processing..." : "Withdraw"}
              </button>
            </div>
          ) : (
            <p>No active stake.</p>
          )}

          <hr />

          <h3>Stake Tokens (Min 50 ABC)</h3>
          <form onSubmit={handleStake}>
            <input
              type="number"
              placeholder="Amount (e.g. 50)"
              value={inputAmount}
              onChange={(e) => setInputAmount(e.target.value)}
              disabled={loading || Number(stakedAmount) > 0}
              style={{ padding: "8px", width: "60%", marginRight: "10px" }}
            />
            <button
              type="submit"
              disabled={loading || Number(stakedAmount) > 0}
              style={{ padding: "8px 15px", cursor: "pointer" }}
            >
              {loading ? "Processing..." : "Stake"}
            </button>
          </form>

          {status && (
            <p
              style={{
                marginTop: "20px",
                color: "#0055aa",
                fontWeight: "bold",
              }}
            >
              {status}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
