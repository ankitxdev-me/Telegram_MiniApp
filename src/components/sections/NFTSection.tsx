"use client";

import React, { useState, useEffect } from "react";
import { User, Settings, NFTItem, UserNFT, NFTOwnerEntry, TabId } from "@/types";
import { useAppWallet } from "@/components/wallet/WalletProvider";
import { Button } from "@/components/ui/Button";
import { Flag } from "@/components/ui/Flag";
import { SnowCap } from "@/components/decorations/SnowCap";

interface NFTSectionProps {
  user: User;
  settings: Settings;
  nfts: NFTItem[];
  userNfts: UserNFT[];
  nftOwners: NFTOwnerEntry[];
  onGoTab: (tab: TabId) => void;
  onSaveWallet: (network: "ton" | "evm", address: string | null) => Promise<void>;
  onCreateOrder: (nftId: number, currency: "TON" | "USDT", network: "ton" | "bsc", walletAddress: string) => Promise<any>;
  onConfirmOrder: (orderId: string, txHash: string, walletAddress: string, network: "ton" | "bsc") => Promise<any>;
  showToast: (msg: string, type?: "ok" | "err" | "") => void;
}

type NftSubTab = "market" | "owned" | "owners";

function shortAddr(addr?: string | null) {
  if (!addr) return "";
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

const RARITY_STYLES: Record<string, string> = {
  Mythic: "bg-amber-500/20 text-amber-300 border-amber-400/50",
  Legendary: "bg-purple-500/20 text-purple-300 border-purple-400/50",
  Epic: "bg-emerald-500/20 text-emerald-300 border-emerald-400/50",
  Rare: "bg-sky-500/20 text-sky-300 border-sky-400/50",
};

export function NFTSection({
  user,
  settings,
  nfts,
  userNfts,
  nftOwners,
  onGoTab,
  onSaveWallet,
  onCreateOrder,
  onConfirmOrder,
  showToast,
}: NFTSectionProps) {
  const [subTab, setSubTab] = useState<NftSubTab>("market");
  const [buyingNftId, setBuyingNftId] = useState<number | null>(null);
  const [payMethod, setPayMethod] = useState<"ton" | "bsc">("ton");

  const {
    tonAddress,
    tonConnected,
    evmAddress,
    evmConnected,
    connectTon,
    disconnectTon,
    sendTonPayment,
    connectEvm,
    disconnectEvm,
    sendEvmUsdtPayment,
    hasInjectedEvm,
  } = useAppWallet();

  // Sync connected wallet addresses to backend linked to Telegram ID
  useEffect(() => {
    if (tonAddress && tonAddress !== user.ton_wallet) {
      onSaveWallet("ton", tonAddress);
    }
  }, [tonAddress, user.ton_wallet, onSaveWallet]);

  useEffect(() => {
    if (evmAddress && evmAddress !== user.evm_wallet) {
      onSaveWallet("evm", evmAddress);
    }
  }, [evmAddress, user.evm_wallet, onSaveWallet]);

  const handleBuyNft = async (nft: NFTItem) => {
    if (buyingNftId !== null) return;
    if (nft.max_supply > 0 && nft.minted_count >= nft.max_supply) {
      showToast("This NFT is sold out!", "err");
      return;
    }

    try {
      setBuyingNftId(nft.id);

      if (payMethod === "ton") {
        if (!tonConnected || !tonAddress) {
          await connectTon();
          setBuyingNftId(null);
          return;
        }
        const currency = "TON";
        const network = "ton";
        const orderRes = await onCreateOrder(nft.id, currency, network, tonAddress);
        const receiver = orderRes.receiverWallet;
        showToast("Confirm TON payment in your wallet...", "");
        const payment = await sendTonPayment(receiver, Number(nft.price_ton));
        showToast("Verifying purchase & minting NFT...", "");
        await onConfirmOrder(orderRes.order.id, payment.txHash, payment.address, "ton");
        setSubTab("owned");
      } else {
        let activeEvm = evmAddress;
        if (!activeEvm) {
          activeEvm = await connectEvm();
        }
        if (!activeEvm) {
          throw new Error("Please connect Trust Wallet / MetaMask or switch to TON Connect.");
        }
        const orderRes = await onCreateOrder(nft.id, "USDT", "bsc", activeEvm);
        const receiver = orderRes.receiverWallet;
        showToast("Confirm USDT (BEP20) payment in your wallet...", "");
        const payment = await sendEvmUsdtPayment(receiver, Number(nft.price_usdt));
        showToast("Verifying purchase & minting NFT...", "");
        await onConfirmOrder(orderRes.order.id, payment.txHash, payment.address, "bsc");
        setSubTab("owned");
      }
    } catch (err: any) {
      showToast(err?.message || "NFT purchase cancelled or failed", "err");
    } finally {
      setBuyingNftId(null);
    }
  };

  return (
    <div className="px-4 py-1.5 pb-8">
      {/* Top Header */}
      <div className="flex items-center justify-between mt-1 mb-3">
        <button
          onClick={() => onGoTab("home")}
          className="px-3 py-1.5 rounded-[10px] bg-[var(--card2)] border border-[#51201B] text-[12px] font-bold text-[var(--muted)] hover:text-white active:scale-95 transition-all"
        >
          ‹ Back
        </button>
        <div className="text-center">
          <div className="text-[16px] font-black text-white tracking-tight">NFT Program</div>
          <div className="text-[10.5px] text-[var(--gold)] font-bold">Exclusive Collectibles & Holders</div>
        </div>
        <div className="px-2.5 py-1 rounded-[10px] bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-extrabold text-[var(--g)]">
          {userNfts.length} Owned
        </div>
      </div>

      {/* Wallet Connect Panel */}
      <div className="card-base p-3.5 mb-4 rounded-[18px] border border-[#51201B] relative overflow-hidden">
        <SnowCap variant="compact" />
        <div className="flex items-center justify-between gap-2 relative z-10 mb-2.5">
          <div>
            <div className="text-[12px] font-black text-white uppercase tracking-wide">
              Connected Wallets
            </div>
            <div className="text-[11px] text-[var(--muted)] font-semibold">
              Primary: TON Connect · Secondary: Trust Wallet / MetaMask
            </div>
          </div>
          <div className="flex bg-[#160A09] p-0.5 rounded-[10px] border border-[#51201B]">
            <button
              type="button"
              onClick={() => setPayMethod("ton")}
              className={`px-2.5 py-1 rounded-[8px] text-[11px] font-extrabold transition-all ${
                payMethod === "ton"
                  ? "bg-[#0098EA] text-white shadow"
                  : "text-[var(--muted)] hover:text-white"
              }`}
            >
              TON
            </button>
            <button
              type="button"
              onClick={() => setPayMethod("bsc")}
              className={`px-2.5 py-1 rounded-[8px] text-[11px] font-extrabold transition-all ${
                payMethod === "bsc"
                  ? "bg-[var(--g)] text-[var(--gtxt)] shadow"
                  : "text-[var(--muted)] hover:text-white"
              }`}
            >
              BSC
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 relative z-10">
          {/* TON Connect Button */}
          {tonConnected && tonAddress ? (
            <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-[12px] bg-[#0098EA]/15 border border-[#0098EA]/40">
              <div className="min-w-0">
                <div className="text-[9.5px] font-black text-[#5AC8FA] uppercase">TON Connected</div>
                <div className="text-[11.5px] font-mono font-bold text-white truncate">
                  {shortAddr(tonAddress)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => disconnectTon()}
                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => connectTon()}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-[12px] bg-[#0098EA] text-white text-[12px] font-extrabold shadow hover:opacity-90 active:scale-95 transition-all"
            >
              <span>💎</span>
              <span>Connect TON</span>
            </button>
          )}

          {/* EVM / Trust Wallet / MetaMask Button */}
          {evmConnected && evmAddress ? (
            <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-[12px] bg-emerald-500/15 border border-emerald-500/40">
              <div className="min-w-0">
                <div className="text-[9.5px] font-black text-[var(--g)] uppercase">BSC Connected</div>
                <div className="text-[11.5px] font-mono font-bold text-white truncate">
                  {shortAddr(evmAddress)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => disconnectEvm()}
                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const addr = await connectEvm();
                if (!addr) {
                  showToast(
                    hasInjectedEvm
                      ? "Wallet connection cancelled"
                      : "Use TON Connect in Telegram, or open in Trust Wallet / MetaMask browser.",
                    "err"
                  );
                }
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-[12px] bg-[var(--card2)] border border-[#71302A] text-white text-[12px] font-extrabold hover:border-[var(--g)] active:scale-95 transition-all"
            >
              <span>🦊</span>
              <span>Trust / MetaMask</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-1.5 bg-[#160A09] p-1 rounded-[14px] border border-[#51201B] mb-4">
        <button
          onClick={() => setSubTab("market")}
          className={`py-2 rounded-[11px] text-[12px] font-extrabold transition-all ${
            subTab === "market"
              ? "bg-[var(--g)] text-[var(--gtxt)] shadow"
              : "text-[var(--muted)] hover:text-white"
          }`}
        >
          Available ({nfts.length})
        </button>
        <button
          onClick={() => setSubTab("owned")}
          className={`py-2 rounded-[11px] text-[12px] font-extrabold transition-all ${
            subTab === "owned"
              ? "bg-[var(--g)] text-[var(--gtxt)] shadow"
              : "text-[var(--muted)] hover:text-white"
          }`}
        >
          My NFTs ({userNfts.length})
        </button>
        <button
          onClick={() => setSubTab("owners")}
          className={`py-2 rounded-[11px] text-[12px] font-extrabold transition-all ${
            subTab === "owners"
              ? "bg-[var(--g)] text-[var(--gtxt)] shadow"
              : "text-[var(--muted)] hover:text-white"
          }`}
        >
          All Users ({nftOwners.length})
        </button>
      </div>

      {/* TAB 1: AVAILABLE NFTs MARKETPLACE */}
      {subTab === "market" && (
        <div className="space-y-3">
          {nfts.length === 0 ? (
            <div className="card-base p-6 text-center text-[var(--muted)] text-[13px] font-semibold">
              No NFTs listed yet. Check back soon!
            </div>
          ) : (
            nfts.map((nft) => {
              const soldOut = nft.max_supply > 0 && nft.minted_count >= nft.max_supply;
              const isBuying = buyingNftId === nft.id;
              const rarityStyle = RARITY_STYLES[nft.rarity] || RARITY_STYLES.Rare;

              return (
                <div
                  key={nft.id}
                  className="card-base p-3.5 rounded-[18px] border border-[#51201B] flex gap-3.5 items-center animate-fadeUp"
                >
                  <div className="w-[82px] h-[82px] rounded-[16px] bg-[var(--card3)] border border-[#71302A] flex-shrink-0 overflow-hidden flex items-center justify-center p-1.5">
                    <img
                      src={nft.image_url || "/assets/gift_box_3d.webp"}
                      alt={nft.title}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[9.5px] font-black px-2 py-0.5 rounded-full border uppercase ${rarityStyle}`}>
                        {nft.rarity}
                      </span>
                      <span className="text-[10.5px] text-[var(--muted)] font-bold">
                        {nft.max_supply > 0 ? `${nft.minted_count}/${nft.max_supply} minted` : `${nft.minted_count} minted`}
                      </span>
                    </div>

                    <div className="text-[15px] font-extrabold text-white mt-1 truncate">{nft.title}</div>
                    {nft.description && (
                      <div className="text-[11px] text-[var(--muted)] font-medium line-clamp-2 mt-0.5">
                        {nft.description}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-2.5">
                      <div>
                        <div className="text-[14px] font-black text-[#5AC8FA]">
                          {payMethod === "ton" ? `${nft.price_ton} TON` : `$${Number(nft.price_usdt).toFixed(2)} USDT`}
                        </div>
                        <div className="text-[10px] text-[var(--muted)] font-bold">
                          {payMethod === "ton" ? `≈ $${Number(nft.price_usdt).toFixed(2)} USD` : `or ${nft.price_ton} TON`}
                        </div>
                      </div>

                      <Button
                        variant="sm"
                        disabled={soldOut || isBuying}
                        onClick={() => handleBuyNft(nft)}
                        className="px-4 py-2 text-[12px] font-black"
                      >
                        {soldOut ? "Sold Out" : isBuying ? "Processing..." : `Buy (${payMethod === "ton" ? "TON" : "USDT"})`}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: MY OWNED NFTs */}
      {subTab === "owned" && (
        <div className="space-y-3">
          {userNfts.length === 0 ? (
            <div className="card-base p-6 text-center space-y-2.5">
              <div className="text-[28px]">🎁</div>
              <div className="text-[14px] font-extrabold text-white">You don&apos;t own any NFTs yet</div>
              <div className="text-[12px] text-[var(--muted)]">
                Connect your TON or BSC wallet and purchase an NFT from the marketplace.
              </div>
              <Button variant="sm" onClick={() => setSubTab("market")} className="mt-2">
                Browse Available NFTs
              </Button>
            </div>
          ) : (
            userNfts.map((un) => {
              const rarityStyle = RARITY_STYLES[un.rarity] || RARITY_STYLES.Rare;
              return (
                <div
                  key={un.order_id}
                  className="card-base p-3.5 rounded-[18px] border border-emerald-500/35 flex gap-3.5 items-center animate-fadeUp"
                >
                  <div className="w-[74px] h-[74px] rounded-[15px] bg-[var(--card3)] border border-emerald-500/40 flex-shrink-0 overflow-hidden flex items-center justify-center p-1.5">
                    <img
                      src={un.image_url || "/assets/gift_box_3d.webp"}
                      alt={un.title}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[9.5px] font-black px-2 py-0.5 rounded-full border uppercase ${rarityStyle}`}>
                        {un.rarity}
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-[var(--g)] border border-emerald-500/30">
                        ✓ Owned
                      </span>
                    </div>
                    <div className="text-[14.5px] font-extrabold text-white mt-1 truncate">{un.title}</div>
                    <div className="text-[11px] text-[var(--muted)] font-semibold mt-0.5">
                      Paid {un.purchase_price} {un.currency} ({un.network.toUpperCase()})
                    </div>
                    <div className="text-[10px] text-[var(--muted2)] font-mono mt-0.5 truncate">
                      Wallet: {shortAddr(un.wallet_address)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: ALL NFT PROGRAM USERS / HOLDERS */}
      {subTab === "owners" && (
        <div className="space-y-2.5">
          {nftOwners.length === 0 ? (
            <div className="card-base p-6 text-center text-[var(--muted)] text-[13px] font-semibold">
              No NFT holders yet. Be the first to join!
            </div>
          ) : (
            nftOwners.map((owner, idx) => (
              <div
                key={owner.user_id}
                className={`card-base p-3 rounded-[16px] border flex items-center gap-3 ${
                  owner.is_me ? "border-[var(--g)] bg-emerald-500/10" : "border-[#51201B]"
                }`}
              >
                <div className="w-7 text-center text-[13px] font-black text-[var(--gold)]">
                  #{idx + 1}
                </div>
                <Flag code={owner.country_code || undefined} className="w-8 h-8 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-extrabold text-white truncate flex items-center gap-1.5">
                    <span>{owner.name}</span>
                    {owner.is_me && (
                      <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--g)] text-[var(--gtxt)] font-black">
                        YOU
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mt-1 overflow-x-auto">
                    {owner.nfts.slice(0, 5).map((item, i) => (
                      <img
                        key={`${item.id}-${i}`}
                        src={item.image_url}
                        alt={item.title}
                        title={item.title}
                        className="w-5 h-5 rounded object-contain bg-[var(--card3)] border border-[#71302A]"
                      />
                    ))}
                    {owner.nfts.length > 5 && (
                      <span className="text-[10px] text-[var(--muted)] font-bold">
                        +{owner.nfts.length - 5}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-[13px] font-black text-[var(--g)]">{owner.nft_count} NFTs</div>
                  <div className="text-[10.5px] text-[var(--muted)] font-bold">
                    ~${owner.total_spent_usdt.toFixed(2)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
