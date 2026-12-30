import React, { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";

const TOKEN_ADDRESS =
  import.meta.env.VITE_TOKEN_ADDRESS ||
  "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const STAKING_ADDRESS =
  import.meta.env.VITE_STAKING_ADDRESS ||
  "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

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

function formatCountdown(seconds) {
  if (seconds <= 0) return "00:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export default function App() {
  const [account, setAccount] = useState("");
  const [networkName, setNetworkName] = useState("");
  const [tokenContract, setTokenContract] = useState(null);
  const [stakingContract, setStakingContract] = useState(null);

  const [symbol, setSymbol] = useState("ABC");
  const [minStake, setMinStake] = useState(50);
  const [lockDuration, setLockDuration] = useState(3600);

  const [tokenBalance, setTokenBalance] = useState("0");
  const [stakedAmount, setStakedAmount] = useState("0");
  const [stakeTimestamp, setStakeTimestamp] = useState(0);
  const [inputAmount, setInputAmount] = useState("");

  const [status, setStatus] = useState({ type: "", message: "" });
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const connectWallet = async () => {
    if (!window.ethereum) {
      setStatus({
        type: "error",
        message: "Please install MetaMask to continue.",
      });
      return;
    }
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();

      const token = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, signer);
      const staking = new ethers.Contract(STAKING_ADDRESS, STAKING_ABI, signer);

      setAccount(accounts[0]);
      setNetworkName(
        network.name === "unknown" ? `Chain ${network.chainId}` : network.name,
      );
      setTokenContract(token);
      setStakingContract(staking);
      setStatus({ type: "info", message: "Wallet connected." });
    } catch (err) {
      console.error(err);
      setStatus({
        type: "error",
        message:
          err?.shortMessage || err?.message || "Failed to connect wallet.",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadData = useCallback(async () => {
    if (!account || !tokenContract || !stakingContract) return;
    try {
      const [bal, stakeData] = await Promise.all([
        tokenContract.balanceOf(account),
        stakingContract.stakes(account),
      ]);

      setTokenBalance(ethers.formatEther(bal));
      setStakedAmount(ethers.formatEther(stakeData.amount));
      setStakeTimestamp(Number(stakeData.timestamp));

      try {
        const tokenSym = await tokenContract.symbol();
        if (tokenSym) setSymbol(tokenSym);
      } catch {
        // Keep default fallback
      }

      try {
        const [minWei, durationSec] = await Promise.all([
          stakingContract.MIN_STAKE_AMOUNT(),
          stakingContract.LOCK_DURATION(),
        ]);
        setMinStake(Number(ethers.formatEther(minWei)));
        setLockDuration(Number(durationSec));
      } catch {
        // Keep default fallback
      }
    } catch (err) {
      console.error("Error loading data:", err);
      setStatus({
        type: "error",
        message:
          "Could not read contract data. Check your network and contract addresses.",
      });
    }
  }, [account, tokenContract, stakingContract]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        setAccount("");
        setTokenContract(null);
        setStakingContract(null);
        setTokenBalance("0");
        setStakedAmount("0");
        setStakeTimestamp(0);
        setStatus({ type: "info", message: "Wallet disconnected." });
      } else {
        setAccount(accounts[0]);
      }
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, []);

  const handleStake = async (e) => {
    e.preventDefault();
    const numericAmount = Number(inputAmount);

    if (
      !inputAmount ||
      Number.isNaN(numericAmount) ||
      numericAmount < minStake
    ) {
      setStatus({
        type: "error",
        message: `Minimum stake is ${minStake} ${symbol}.`,
      });
      return;
    }
    if (Number(stakedAmount) > 0) {
      setStatus({
        type: "error",
        message: "You already have an active stake. Withdraw first.",
      });
      return;
    }
    if (numericAmount > Number(tokenBalance)) {
      setStatus({ type: "error", message: `Insufficient ${symbol} balance.` });
      return;
    }

    setLoading(true);
    try {
      const amountWei = ethers.parseEther(inputAmount);
      const currentAllowance = await tokenContract.allowance(
        account,
        STAKING_ADDRESS,
      );

      if (currentAllowance < amountWei) {
        setStatus({ type: "info", message: "Step 1/2: Approving tokens..." });
        const approveTx = await tokenContract.approve(
          STAKING_ADDRESS,
          amountWei,
        );
        await approveTx.wait();
      }

      setStatus({ type: "info", message: "Step 2/2: Staking tokens..." });
      const stakeTx = await stakingContract.stake(amountWei);
      await stakeTx.wait();

      setStatus({
        type: "success",
        message: `Successfully staked ${inputAmount} ${symbol}!`,
      });
      setInputAmount("");
      await loadData();
    } catch (err) {
      console.error(err);
      setStatus({
        type: "error",
        message: `Transaction failed: ${
          err?.reason || err?.shortMessage || err?.message
        }`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (Number(stakedAmount) === 0) return;

    setLoading(true);
    try {
      setStatus({ type: "info", message: "Withdrawing stake..." });
      const tx = await stakingContract.withdraw();
      await tx.wait();

      setStatus({ type: "success", message: "Withdrawal complete!" });
      await loadData();
    } catch (err) {
      console.error(err);
      setStatus({
        type: "error",
        message: `Withdraw failed: ${
          err?.reason || err?.shortMessage || err?.message
        }`,
      });
    } finally {
      setLoading(false);
    }
  };

  const hasStake = Number(stakedAmount) > 0;
  const unlockTime = stakeTimestamp + lockDuration;
  const secondsRemaining = Math.max(0, unlockTime - now);
  const isUnlocked = stakeTimestamp > 0 && now >= unlockTime;

  const statusColors = {
    success: { bg: "#ecfdf5", color: "#065f46", border: "#a7f3d0" },
    error: { bg: "#fef2f2", color: "#991b1b", border: "#fecaca" },
    info: { bg: "#eff6ff", color: "#1e40af", border: "#bfdbfe" },
  };
  const activeStatusStyle = statusColors[status.type] || statusColors.info;

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <h1 style={styles.title}>XYZ Token Staking</h1>
          {networkName && <span style={styles.badge}>{networkName}</span>}
        </div>

        {!account ? (
          <div style={styles.connectBox}>
            <p style={styles.subtitle}>
              Connect your MetaMask wallet to stake {symbol} tokens and earn
              rewards.
            </p>
            <button
              onClick={connectWallet}
              disabled={loading}
              style={styles.primaryBtn}
            >
              {loading ? "Connecting..." : "Connect MetaMask"}
            </button>
          </div>
        ) : (
          <>
            <div style={styles.statsGrid}>
              <div style={styles.statBox}>
                <span style={styles.statLabel}>Account</span>
                <span style={styles.statValue}>
                  {account.slice(0, 6)}...{account.slice(-4)}
                </span>
              </div>
              <div style={styles.statBox}>
                <span style={styles.statLabel}>Wallet Balance</span>
                <span style={styles.statValue}>
                  {Number(tokenBalance).toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                  })}{" "}
                  {symbol}
                </span>
              </div>
            </div>

            <div style={styles.section}>
              <h2 style={styles.sectionTitle}>Active Stake</h2>
              {hasStake ? (
                <div style={styles.stakeBox}>
                  <div style={styles.row}>
                    <span>Staked Amount</span>
                    <strong>
                      {Number(stakedAmount).toLocaleString(undefined, {
                        maximumFractionDigits: 4,
                      })}{" "}
                      {symbol}
                    </strong>
                  </div>
                  <div style={styles.row}>
                    <span>Unlock Time</span>
                    <strong>
                      {new Date(unlockTime * 1000).toLocaleTimeString()}
                    </strong>
                  </div>
                  <div style={styles.row}>
                    <span>Status</span>
                    <strong
                      style={{ color: isUnlocked ? "#059669" : "#d97706" }}
                    >
                      {isUnlocked
                        ? "Unlocked (+2% Reward)"
                        : `Locked (${formatCountdown(
                            secondsRemaining,
                          )} left • -2% Penalty)`}
                    </strong>
                  </div>
                  <button
                    onClick={handleWithdraw}
                    disabled={loading}
                    style={{
                      ...styles.primaryBtn,
                      width: "100%",
                      marginTop: "12px",
                      background: isUnlocked ? "#059669" : "#d97706",
                    }}
                  >
                    {loading
                      ? "Processing..."
                      : isUnlocked
                      ? "Withdraw + 2% Reward"
                      : "Withdraw Early (-2% Penalty)"}
                  </button>
                </div>
              ) : (
                <p style={styles.muted}>No active stake.</p>
              )}
            </div>

            <div style={styles.section}>
              <h2 style={styles.sectionTitle}>
                Stake Tokens (Min {minStake} {symbol})
              </h2>
              <form onSubmit={handleStake} style={styles.form}>
                <div style={styles.inputGroup}>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder={`Amount (min ${minStake})`}
                    value={inputAmount}
                    onChange={(e) => setInputAmount(e.target.value)}
                    disabled={loading || hasStake}
                    style={styles.input}
                  />
                  <button
                    type="button"
                    onClick={() => setInputAmount(tokenBalance)}
                    disabled={loading || hasStake}
                    style={styles.maxBtn}
                  >
                    MAX
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={loading || hasStake}
                  style={{
                    ...styles.primaryBtn,
                    opacity: loading || hasStake ? 0.6 : 1,
                    cursor: loading || hasStake ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Processing..." : "Stake"}
                </button>
              </form>
            </div>
          </>
        )}

        {status.message && (
          <div
            style={{
              ...styles.statusBox,
              background: activeStatusStyle.bg,
              color: activeStatusStyle.color,
              borderColor: activeStatusStyle.border,
            }}
          >
            {status.message}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    fontFamily:
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  card: {
    width: "100%",
    maxWidth: "480px",
    background: "#ffffff",
    borderRadius: "16px",
    padding: "28px",
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.08)",
    color: "#111827",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
  },
  title: {
    margin: 0,
    fontSize: "22px",
    fontWeight: 700,
  },
  badge: {
    background: "#e0e7ff",
    color: "#3730a3",
    padding: "4px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 600,
    textTransform: "capitalize",
  },
  connectBox: {
    textAlign: "center",
    padding: "24px 0 8px",
  },
  subtitle: {
    color: "#4b5563",
    fontSize: "14px",
    marginBottom: "20px",
    lineHeight: 1.5,
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "12px",
    marginBottom: "20px",
  },
  statBox: {
    background: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  statLabel: {
    fontSize: "12px",
    color: "#6b7280",
  },
  statValue: {
    fontSize: "14px",
    fontWeight: 600,
  },
  section: {
    borderTop: "1px solid #e5e7eb",
    paddingTop: "18px",
    marginTop: "18px",
  },
  sectionTitle: {
    margin: "0 0 12px",
    fontSize: "15px",
    fontWeight: 600,
  },
  stakeBox: {
    background: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    padding: "14px",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    fontSize: "14px",
    marginBottom: "8px",
  },
  muted: {
    color: "#6b7280",
    fontSize: "14px",
    margin: 0,
  },
  form: {
    display: "flex",
    gap: "10px",
  },
  inputGroup: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    paddingRight: "6px",
    background: "#fff",
  },
  input: {
    flex: 1,
    border: "none",
    outline: "none",
    padding: "10px 12px",
    fontSize: "14px",
    borderRadius: "8px",
    minWidth: 0,
  },
  maxBtn: {
    background: "#e5e7eb",
    border: "none",
    borderRadius: "6px",
    padding: "4px 8px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
    color: "#374151",
  },
  primaryBtn: {
    background: "#2563eb",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    padding: "10px 18px",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  statusBox: {
    marginTop: "18px",
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid",
    fontSize: "13px",
    fontWeight: 500,
    wordBreak: "break-word",
  },
};
