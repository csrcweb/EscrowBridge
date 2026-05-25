import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatUSDC, formatDistanceToNow, shortAddr } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "lock", type: "function", stateMutability: "payable", inputs: [{ name: "seller", type: "address" }, { name: "description", type: "string" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "release", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "refund", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "dispute", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getEscrow", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "", type: "tuple", components: [{ name: "buyer", type: "address" }, { name: "seller", type: "address" }, { name: "description", type: "string" }, { name: "amount", type: "uint256" }, { name: "status", type: "uint8" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyEscrows", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "totalEscrows", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#6ee7b7";
const STATUS = ["🔒 Locked", "✅ Released", "💔 Disputed", "↩️ Refunded"];
const STATUS_COLORS = ["#fbbf24", "#4ade80", "#ef4444", "#94a3b8"];

function EscrowCard({ id, address, onRefetch }: { id: bigint; address?: string; onRefetch: () => void }) {
  const { data: escrow, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getEscrow", args: [id] });
  const { writeContract, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) { refetch(); onRefetch(); } }, [isSuccess]);
  if (!escrow) return null;
  const e = escrow as any;
  const isBuyer = address && e.buyer.toLowerCase() === address.toLowerCase();
  const isSeller = address && e.seller.toLowerCase() === address.toLowerCase();
  return (
    <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${STATUS_COLORS[e.status]}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 11, color: STATUS_COLORS[e.status], fontWeight: 600 }}>{STATUS[e.status]}</span>
        <span style={{ fontSize: 11, color: "#475569" }}>#{id.toString()} • {formatDistanceToNow(Number(e.createdAt))}</span>
      </div>
      <div style={{ fontSize: 14, color: "#e2e8f0", marginBottom: 6 }}>{e.description}</div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>{shortAddr(e.buyer)} → {shortAddr(e.seller)} • {formatUSDC(e.amount)} USDC</div>
      {e.status === 0 && (
        <div style={{ display: "flex", gap: 8 }}>
          {isBuyer && <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "release", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "5px 12px", background: "#4ade80", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Release ✅</button>}
          {isSeller && <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "refund", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "5px 12px", background: "#94a3b8", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12 }}>Refund ↩️</button>}
          {(isBuyer || isSeller) && <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "dispute", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "5px 12px", background: "#ef444422", color: "#ef4444", border: "1px solid #ef444444", borderRadius: 6, cursor: "pointer", fontSize: 12 }}>Dispute ⚠️</button>}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"escrows" | "create">("escrows");
  const [seller, setSeller] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("0.01");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: total, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalEscrows" });
  const { data: myIds, refetch: refetchMy } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyEscrows", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); refetchMy(); setSeller(""); setDescription(""); setTxHash(undefined); setTab("escrows"); } }, [isSuccess]);

  const ids = (myIds as bigint[]) ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>🌉 EscrowBridge</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{total?.toString() ?? "0"} escrows created</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["escrows", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: tab === t ? "#000" : "#fff", fontWeight: 600, fontSize: 13 }}>
              {t === "escrows" ? "My Escrows" : "New Escrow"}
            </button>
          ))}
        </div>

        {tab === "escrows" && (
          !address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet first</div> :
            ids.length === 0 ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>No escrows yet.</div> :
              ids.map(id => <EscrowCard key={id.toString()} id={id} address={address} onRefetch={refetchMy} />)
        )}

        {tab === "create" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet first</div> : (
              <>
                <input value={seller} onChange={e => setSeller(e.target.value)} placeholder="Seller address (0x...)" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box", marginBottom: 10 }} />
                <input value={description} onChange={e => setDescription(e.target.value)} placeholder="What are you buying?" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box", marginBottom: 10 }} />
                <div style={{ marginBottom: 14 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Amount (USDC)</div>
                  <input value={amount} onChange={e => setAmount(e.target.value)} type="number" step="0.001" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <div style={{ background: "#0f172a", borderRadius: 8, padding: "10px 12px", marginBottom: 14, fontSize: 12, color: "#64748b" }}>
                  💡 Funds are locked until you release to seller, seller refunds, or either party disputes.
                </div>
                <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "lock", args: [seller as `0x${string}`, description], value: parseEther(amount) }, { onSuccess: h => setTxHash(h) })} disabled={!seller || !description || isPending} style={{ width: "100%", padding: 12, background: seller && description ? ACCENT : "#334155", color: seller && description ? "#000" : "#fff", border: "none", borderRadius: 8, cursor: seller && description ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Locking..." : isSuccess ? "✅ Escrow Created!" : `🌉 Lock ${amount} USDC in Escrow`}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
