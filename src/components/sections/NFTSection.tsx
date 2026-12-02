"use client";

import React, { useState, useEffect } from "react";
import { User, NFTItem, UserNFT, NFTOwnerEntry, TabId } from "@/types";
import { useAppWallet } from "@/components/wallet/WalletProvider";
import { ConnectWalletModal } from "@/components/wallet/ConnectWalletModal";
import { Button } from "@/components/ui/Button";
import { Flag } from "@/components/ui/Flag";
import { SnowCap } from "@/components/decorations/SnowCap";

interface NFTSectionProps {
  user: User;
  nfts: NFTItem[];
  userNfts: UserNFT[];
  nftOwners: NFTOwnerEntry[];
  onGoTab: (tab: TabId) => void;
  onSaveWallet: (network: "ton" | "evm", address: string | null) => Promise<void>;
  onCreateOrder: (nftId: number, currency: "TON" | "USDT", network: "ton" | "bsc", walletAddress: string) => Promise<any>;
  onConfirmOrder: (orderId: string, txHash: string, walletAddress: string, network: "ton" | "bsc") => Promise<any>;
  onShowAlert?: (title: string, message: string, icon?: string) => void;
  showToast: (msg: string, type?: "ok" | "err" | "") => void;
}

type NftSubTab = "market" | "owned" | "owners";

function shortAddr(addr?: string | null) {
  if (!addr) return "";
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 8)}...${addr.slice(-6)}`;
}

const RARITY_STYLES: Record<string, string> = {
  Mythic: "bg-amber-500/20 text-amber-300 border-amber-400/50",
  Legendary: "bg-purple-500/20 text-purple-300 border-purple-400/50",
  Epic: "bg-emerald-500/20 text-emerald-300 border-emerald-400/50",
  Rare: "bg-sky-500/20 text-sky-300 border-sky-400/50",
};

export function NFTSection({
  user,
  nfts,
  userNfts,
  nftOwners,
  onGoTab,
  onSaveWallet,
  onCreateOrder,
  onConfirmOrder,
  onShowAlert,
  showToast,
}: NFTSectionProps) {
  const [subTab, setSubTab] = useState<NftSubTab>("market");
  const [buyingNftId, setBuyingNftId] = useState<number | null>(null);
  const [payMethod, setPayMethod] = useState<"ton" | "bsc">("ton");
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);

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
    hasWalletConnect,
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

  // Auto-select connected network
  useEffect(() => {
    if (tonConnected && !evmConnected) {
      setPayMethod("ton");
    } else if (evmConnected && !tonConnected) {
      setPayMethod("bsc");
    }
  }, [tonConnected, evmConnected]);

  const activeAddress = payMethod === "ton" ? tonAddress : evmAddress;
  const isAnyWalletConnected = Boolean(tonConnected || evmConnected);

  const handleConnectEvmClick = async () => {
    try {
      const addr = await connectEvm();
      if (addr) {
        setPayMethod("bsc");
        showToast("WalletConnect (BSC) connected!", "ok");
      } else {
        showToast(
          hasInjectedEvm || hasWalletConnect
            ? "Wallet connection cancelled"
            : "Use TON Wallet inside Telegram, or open in Trust Wallet / MetaMask browser.",
          "err"
        );
      }
    } catch (err: any) {
      showToast(err?.message || "Could not connect wallet", "err");
    }
  };

  const handleBuyNft = async (nft: NFTItem) => {
    if (buyingNftId !== null) return;

    // Strict Gate: User MUST connect their wallet before buying
    if (!isAnyWalletConnected || !activeAddress) {
      if (onShowAlert) {
        onShowAlert(
          "Connect Wallet Required",
          "Alert: You need to connect your wallet before purchasing an NFT. Tap 'Connect Your Wallet' to choose TON Wallet or WalletConnect.",
          "⚠️"
        );
      } else {
        showToast("Alert: You need to connect your wallet first!", "err");
      }
      setIsWalletModalOpen(true);
      return;
    }

    if (nft.max_supply > 0 && nft.minted_count >= nft.max_supply) {
      showToast("This NFT is sold out!", "err");
      return;
    }

    try {
      setBuyingNftId(nft.id);

      if (payMethod === "ton") {
        if (!tonAddress) {
          setIsWalletModalOpen(true);
          setBuyingNftId(null);
          return;
        }
        const orderRes = await onCreateOrder(nft.id, "TON", "ton", tonAddress);
        const receiver = orderRes.receiverWallet;
        showToast("Redirecting to TON Wallet for payment...", "");
        const payment = await sendTonPayment(receiver, Number(nft.price_ton));
        showToast("Verifying payment & minting your NFT...", "");
        await onConfirmOrder(orderRes.order.id, payment.txHash, payment.address, "ton");
        setSubTab("owned");
      } else {
        if (!evmAddress) {
          setIsWalletModalOpen(true);
          setBuyingNftId(null);
          return;
        }
        const orderRes = await onCreateOrder(nft.id, "USDT", "bsc", evmAddress);
        const receiver = orderRes.receiverWallet;
        showToast("Redirecting to WalletConnect for USDT payment...", "");
        const payment = await sendEvmUsdtPayment(receiver, Number(nft.price_usdt));
        showToast("Verifying payment & minting your NFT...", "");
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
          <div className="text-[10.5px] text-[var(--gold)] font-bold">Exclusive Collectibles &amp; Holders</div>
        </div>
        <div className="px-2.5 py-1 rounded-[10px] bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-extrabold text-[var(--g)]">
          {userNfts.length} Owned
        </div>
      </div>

      {/* Unified Wallet Connect Card */}
      <div className="card-base p-4 mb-4 rounded-[18px] border border-[#51201B] relative overflow-hidden">
        <SnowCap variant="compact" />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <div className="text-[13px] font-black text-white uppercase tracking-wide">
                Wallet Connection
              </div>
              <div className="text-[11px] text-[var(--muted)] font-semibold">
                Connect your wallet to buy &amp; own NFTs
              </div>
            </div>
            <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
              isAnyWalletConnected
                ? "bg-emerald-500/15 text-[var(--g)] border-emerald-500/40"
                : "bg-amber-500/15 text-amber-300 border-amber-500/40"
            }`}>
              {isAnyWalletConnected ? "✓ Connected" : "Not Connected"}
            </span>
          </div>

          {!isAnyWalletConnected || !activeAddress ? (
            <button
              type="button"
              onClick={() => setIsWalletModalOpen(true)}
              className="w-full py-3 px-4 rounded-[14px] bg-gradient-to-r from-[#0098EA] to-[#00D884] text-white font-black text-[13.5px] shadow-[0_4px_16px_rgba(0,152,234,0.28)] flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
            >
              <span>🔗</span>
              <span>Connect Your Wallet</span>
            </button>
          ) : (
            <div className="p-3 rounded-[14px] bg-[#140807] border border-emerald-500/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-black text-[var(--g)] uppercase">
                  {payMethod === "ton" ? "💎 TON Wallet" : "🦊 WalletConnect (BSC)"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsWalletModalOpen(true)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--card2)] text-[#5AC8FA] border border-[#51201B]"
                  >
                    Switch
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (payMethod === "ton") disconnectTon();
                      else disconnectEvm();
                    }}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30"
                  >
                    Disconnect
                  </button>
                </div>
              </div>
              <div className="text-[12px] font-mono font-bold text-white truncate">
                {shortAddr(activeAddress)}
              </div>
              {tonConnected && evmConnected && (
                <div className="flex gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPayMethod("ton")}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold ${
                      payMethod === "ton" ? "bg-[#0098EA] text-white" : "bg-[var(--card2)] text-[var(--muted)]"
                    }`}
                  >
                    Pay with TON
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod("bsc")}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold ${
                      payMethod === "bsc" ? "bg-[var(--g)] text-[var(--gtxt)]" : "bg-[var(--card2)] text-[var(--muted)]"
                    }`}
                  >
                    Pay with BSC
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-1.5 bg-[#160A09] p-1.5 rounded-[14px] border border-[#51201B] mb-4">
        <button
          onClick={() => setSubTab("market")}
          className={`py-2 rounded-[10px] text-[12px] font-extrabold transition-all ${
            subTab === "market"
              ? "bg-[var(--g)] text-[var(--gtxt)] shadow"
              : "text-[var(--muted)] hover:text-white"
          }`}
        >
          Available ({nfts.length})
        </button>
        <button
          onClick={() => setSubTab("owned")}
          className={`py-2 rounded-[10px] text-[12px] font-extrabold transition-all ${
            subTab === "owned"
              ? "bg-[var(--g)] text-[var(--gtxt)] shadow"
              : "text-[var(--muted)] hover:text-white"
          }`}
        >
          My NFTs ({userNfts.length})
        </button>
        <button
          onClick={() => setSubTab("owners")}
          className={`py-2 rounded-[10px] text-[12px] font-extrabold transition-all ${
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
                  <div className="w-[84px] h-[84px] rounded-[16px] bg-[var(--card3)] border border-[#71302A] flex-shrink-0 overflow-hidden flex items-center justify-center p-2">
                    <img
                      src={nft.image_url || "/assets/gift_box_3d.webp"}
                      alt={nft.title}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[9.5px] font-black px-2 py-0.5 rounded-full border uppercase leading-none ${rarityStyle}`}>
                        {nft.rarity}
                      </span>
                      <span className="text-[10.5px] text-[var(--muted)] font-bold">
                        {nft.max_supply > 0 ? `${nft.minted_count}/${nft.max_supply} minted` : `${nft.minted_count} minted`}
                      </span>
                    </div>

                    <div className="text-[15px] font-extrabold text-white mt-1.5 truncate">{nft.title}</div>
                    {nft.description && (
                      <div className="text-[11px] text-[var(--muted)] font-medium line-clamp-2 mt-0.5 leading-snug">
                        {nft.description}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-3">
                      <div>
                        <div className="text-[14.5px] font-black text-[#5AC8FA] leading-tight">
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
                        className={`px-4 py-2 text-[12px] font-black rounded-[11px] ${
                          !isAnyWalletConnected ? "opacity-85" : ""
                        }`}
                      >
                        {soldOut
                          ? "Sold Out"
                          : isBuying
                          ? "Processing..."
                          : !isAnyWalletConnected
                          ? "🔒 Connect to Buy"
                          : `Buy (${payMethod === "ton" ? "TON" : "USDT"})`}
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
                Connect your wallet and purchase an NFT from the marketplace.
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

      <ConnectWalletModal
        isOpen={isWalletModalOpen}
        onClose={() => setIsWalletModalOpen(false)}
        onSelectTon={() => {
          setPayMethod("ton");
          connectTon();
        }}
        onSelectWalletConnect={() => {
          handleConnectEvmClick();
        }}
        tonAddress={tonAddress}
        evmAddress={evmAddress}
      />
    </div>
  );
}
