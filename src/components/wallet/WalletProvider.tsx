"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { TonConnectUIProvider, useTonConnectUI, useTonAddress } from "@tonconnect/ui-react";

export type EvmChainKey = "bsc" | "eth" | "polygon";

export const EVM_CHAIN_CONFIG: Record<
  EvmChainKey,
  { idNum: number; idHex: string; label: string; symbol: string; name: string }
> = {
  bsc: { idNum: 56, idHex: "0x38", label: "BNB (BEP20)", symbol: "BNB", name: "BNB Smart Chain" },
  eth: { idNum: 1, idHex: "0x1", label: "ETH (ERC20)", symbol: "ETH", name: "Ethereum" },
  polygon: { idNum: 137, idHex: "0x89", label: "POL (Polygon)", symbol: "POL", name: "Polygon" },
};

interface WalletContextValue {
  tonAddress: string | null;
  tonConnected: boolean;
  evmAddress: string | null;
  evmConnected: boolean;
  evmChain: EvmChainKey;
  setEvmChain: (chain: EvmChainKey) => void;
  connectTon: () => Promise<void>;
  connectTelegramWallet: () => Promise<void>;
  connectTonkeeper: () => Promise<void>;
  disconnectTon: () => Promise<void>;
  sendTonPayment: (toAddress: string, amountTon: number) => Promise<{ txHash: string; address: string }>;
  connectEvm: () => Promise<string | null>;
  disconnectEvm: () => Promise<void>;
  sendEvmUsdtPayment: (toAddress: string, amountUsd: number) => Promise<{ txHash: string; address: string }>;
  sendEvmNativePayment: (
    toAddress: string,
    amountCoin: number,
    chainKey: EvmChainKey
  ) => Promise<{ txHash: string; address: string }>;
  hasInjectedEvm: boolean;
  hasWalletConnect: boolean;
  wcUri: string | null;
}

const WalletContext = createContext<WalletContextValue | null>(null);

const BSC_CHAIN_ID_NUM = 56;
const BSC_CHAIN_ID_HEX = "0x38";
const BSC_USDT_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const WC_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "";
const TWA_RETURN_URL = (process.env.NEXT_PUBLIC_BOT_APP_URL || "https://t.me/ChristmasWalletBot") as `${string}://${string}`;

function encodeErc20Transfer(to: string, amountWeiHex: string): string {
  const cleanTo = to.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const cleanAmt = amountWeiHex.replace(/^0x/, "").padStart(64, "0");
  return `0xa9059cbb${cleanTo}${cleanAmt}`;
}

function chainHexToKey(chainIdHex?: string | number | null): EvmChainKey {
  if (!chainIdHex) return "bsc";
  const str = String(chainIdHex).toLowerCase();
  if (str === "0x1" || str === "1") return "eth";
  if (str === "0x89" || str === "137") return "polygon";
  return "bsc";
}

function InnerWalletProvider({ children }: { children: React.ReactNode }) {
  const [tonConnectUI] = useTonConnectUI();
  const userFriendlyTonAddress = useTonAddress();
  const [evmAddress, setEvmAddress] = useState<string | null>(null);
  const [evmChain, setEvmChain] = useState<EvmChainKey>("bsc");
  const [hasInjectedEvm, setHasInjectedEvm] = useState(false);
  const [wcUri, setWcUri] = useState<string | null>(null);
  const wcProviderRef = useRef<any>(null);

  const wcInitPromiseRef = useRef<Promise<any> | null>(null);

  const clearStaleWcStorage = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith("wc@2:") || k.startsWith("walletconnect") || k.includes("W3M"))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch { }
    try {
      if (window.indexedDB?.deleteDatabase) {
        await new Promise<void>((resolve) => {
          const req = window.indexedDB.deleteDatabase("WALLET_CONNECT_V2_INDEXED_DB");
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
          req.onblocked = () => resolve();
          setTimeout(resolve, 600);
        });
      }
    } catch { }
  }, []);

  const attachWcListeners = useCallback((provider: any) => {
    if (!provider || provider.__cwListenersAttached) return;
    provider.__cwListenersAttached = true;
    provider.on("display_uri", (uri: string) => {
      setWcUri(uri || null);
    });
    provider.on("accountsChanged", (accs: string[]) => {
      setEvmAddress(accs?.[0] || null);
      if (accs?.[0]) setWcUri(null);
    });
    provider.on("chainChanged", (cid: string | number) => {
      setEvmChain(chainHexToKey(cid));
    });
    const handleDisconnect = () => {
      wcProviderRef.current = null;
      setEvmAddress(null);
      setWcUri(null);
    };
    provider.on("disconnect", handleDisconnect);
    provider.on("session_delete", handleDisconnect);
  }, []);

  const getOrInitWcProvider = useCallback(async () => {
    if (wcProviderRef.current) return wcProviderRef.current;
    if (wcInitPromiseRef.current) return wcInitPromiseRef.current;
    if (!WC_PROJECT_ID) return null;

    const initOnce = async () => {
      const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
      const provider = await EthereumProvider.init({
        projectId: WC_PROJECT_ID,
        chains: [BSC_CHAIN_ID_NUM],
        optionalChains: [1, BSC_CHAIN_ID_NUM, 137],
        rpcMap: {
          1: "https://ethereum-rpc.publicnode.com",
          56: "https://bsc-rpc.publicnode.com",
          137: "https://polygon-bor-rpc.publicnode.com",
        },
        showQrModal: true,
        qrModalOptions: { themeMode: "dark" },
        metadata: {
          name: "Christmas Wallet",
          description: "Christmas Wallet Rewards & NFTs",
          url: typeof window !== "undefined" ? window.location.origin : "https://christmas-wallet.onrender.com",
          icons: [typeof window !== "undefined" ? `${window.location.origin}/assets/gift_box_3d.webp` : ""],
        },
      });
      attachWcListeners(provider);
      wcProviderRef.current = provider;
      return provider;
    };

    wcInitPromiseRef.current = (async () => {
      try {
        return await initOnce();
      } catch (err: any) {
        // Recover from iOS WebKit IDBDatabase ("The database connection is closing")
        wcProviderRef.current = null;
        await clearStaleWcStorage();
        return await initOnce();
      }
    })();

    try {
      return await wcInitPromiseRef.current;
    } finally {
      wcInitPromiseRef.current = null;
    }
  }, [attachWcListeners, clearStaleWcStorage]);

  useEffect(() => {
    const eth = typeof window !== "undefined" ? (window as any).ethereum : null;
    setHasInjectedEvm(!!eth);
    if (eth) {
      eth
        .request({ method: "eth_accounts" })
        .then((accounts: string[]) => {
          if (accounts && accounts.length > 0) setEvmAddress(accounts[0]);
        })
        .catch(() => { });

      eth
        .request({ method: "eth_chainId" })
        .then((cid: string) => setEvmChain(chainHexToKey(cid)))
        .catch(() => { });

      const handleAccountsChanged = (accounts: string[]) => {
        setEvmAddress(accounts && accounts.length > 0 ? accounts[0] : null);
      };
      const handleChainChanged = (cid: string) => {
        setEvmChain(chainHexToKey(cid));
      };
      eth.on?.("accountsChanged", handleAccountsChanged);
      eth.on?.("chainChanged", handleChainChanged);
      return () => {
        eth.removeListener?.("accountsChanged", handleAccountsChanged);
        eth.removeListener?.("chainChanged", handleChainChanged);
      };
    }

    // Restore existing WalletConnect session on mount (important on iOS when WebView reloads)
    if (WC_PROJECT_ID) {
      getOrInitWcProvider()
        .then((provider) => {
          if (provider && provider.session && provider.accounts?.length > 0) {
            setEvmAddress(provider.accounts[0]);
            setEvmChain(chainHexToKey(provider.chainId));
          }
        })
        .catch(() => { });
    }
  }, [getOrInitWcProvider]);

  const connectTon = useCallback(async () => {
    await tonConnectUI.openModal();
  }, [tonConnectUI]);

  const connectTelegramWallet = useCallback(async () => {
    try {
      await tonConnectUI.openSingleWalletModal("telegram-wallet");
    } catch {
      await tonConnectUI.openModal();
    }
  }, [tonConnectUI]);

  const connectTonkeeper = useCallback(async () => {
    try {
      await tonConnectUI.openSingleWalletModal("tonkeeper");
    } catch {
      await tonConnectUI.openModal();
    }
  }, [tonConnectUI]);

  const disconnectTon = useCallback(async () => {
    await tonConnectUI.disconnect();
  }, [tonConnectUI]);

  const sendTonPayment = useCallback(
    async (toAddress: string, amountTon: number) => {
      if (!userFriendlyTonAddress) {
        await connectTelegramWallet();
        throw new Error("Please connect your TON wallet first, then tap Pay again.");
      }
      if (!toAddress || !toAddress.trim()) {
        throw new Error("Admin TON wallet address is not configured.");
      }
      const nano = Math.max(1000000, Math.round(amountTon * 1e9));
      const result = await tonConnectUI.sendTransaction({
        validUntil: Math.floor(Date.now() / 1000) + 300,
        messages: [
          {
            address: toAddress.trim(),
            amount: String(nano),
          },
        ],
      });
      return {
        txHash: result.boc,
        address: userFriendlyTonAddress,
      };
    },
    [tonConnectUI, userFriendlyTonAddress, connectTelegramWallet]
  );

  const getActiveEvmProvider = useCallback(() => {
    if (wcProviderRef.current && wcProviderRef.current.connected && wcProviderRef.current.session) {
      return wcProviderRef.current;
    }
    if (typeof window !== "undefined" && (window as any).ethereum) {
      return (window as any).ethereum;
    }
    return null;
  }, []);

  const connectEvm = useCallback(async (): Promise<string | null> => {
    const eth = typeof window !== "undefined" ? (window as any).ethereum : null;
    if (eth) {
      const accounts: string[] = await eth.request({ method: "eth_requestAccounts" });
      const addr = accounts?.[0] || null;
      setEvmAddress(addr);
      try {
        const cid = await eth.request({ method: "eth_chainId" });
        setEvmChain(chainHexToKey(cid));
      } catch { }
      return addr;
    }

    if (!WC_PROJECT_ID) {
      throw new Error(
        "WalletConnect Project ID (NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID) is not configured yet. Please use Walt (Telegram Wallet)."
      );
    }

    let provider = await getOrInitWcProvider();
    if (!provider) {
      throw new Error("Could not initialize WalletConnect.");
    }

    // If a live session already exists, reuse it instead of opening a duplicate pairing
    if (provider.session && provider.connected && provider.accounts?.length > 0) {
      const existingAddr = provider.accounts[0];
      setEvmAddress(existingAddr);
      setEvmChain(chainHexToKey(provider.chainId));
      return existingAddr;
    }

    // Clean any broken/half-open session (or closed IDBDatabase) before starting a fresh QR/deep-link connection
    if (provider.session && !provider.connected) {
      try { await provider.disconnect(); } catch { }
      wcProviderRef.current = null;
      await clearStaleWcStorage();
      provider = await getOrInitWcProvider();
    }

    try {
      await provider.connect();
    } catch (connErr) {
      // Retry once with a clean WalletConnect storage & IndexedDB if iOS WebView threw IDBDatabase/pairing error
      wcProviderRef.current = null;
      await clearStaleWcStorage();
      const freshProvider = await getOrInitWcProvider();
      if (!freshProvider) throw connErr;
      await freshProvider.connect();
      provider = freshProvider;
    }

    setWcUri(null);
    wcProviderRef.current = provider;
    const accounts: string[] = provider.accounts || [];
    const addr = accounts[0] || null;
    setEvmAddress(addr);
    setEvmChain(chainHexToKey(provider.chainId));
    return addr;
  }, [getOrInitWcProvider, clearStaleWcStorage]);

  const disconnectEvm = useCallback(async () => {
    if (wcProviderRef.current) {
      try {
        await wcProviderRef.current.disconnect();
      } catch { }
      wcProviderRef.current = null;
    }
    await clearStaleWcStorage();
    setWcUri(null);
    setEvmAddress(null);
  }, [clearStaleWcStorage]);

  const sendEvmUsdtPayment = useCallback(
    async (toAddress: string, amountUsd: number) => {
      let provider = getActiveEvmProvider();
      let from = evmAddress;
      if (!provider || !from) {
        from = await connectEvm();
        provider = getActiveEvmProvider();
      }
      if (!provider || !from) {
        throw new Error("WalletConnect connection was cancelled.");
      }

      try {
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BSC_CHAIN_ID_HEX }],
        });
      } catch { }

      const weiBigInt = BigInt(Math.round(amountUsd * 100)) * BigInt("10000000000000000");
      const data = encodeErc20Transfer(toAddress.trim(), weiBigInt.toString(16));

      const txHash: string = await provider.request({
        method: "eth_sendTransaction",
        params: [
          {
            from,
            to: BSC_USDT_CONTRACT,
            data,
            value: "0x0",
          },
        ],
      });

      return { txHash, address: from };
    },
    [evmAddress, connectEvm, getActiveEvmProvider]
  );

  const sendEvmNativePayment = useCallback(
    async (toAddress: string, amountCoin: number, chainKey: EvmChainKey) => {
      let provider = getActiveEvmProvider();
      let from = evmAddress;
      if (!provider || !from) {
        from = await connectEvm();
        provider = getActiveEvmProvider();
      }
      if (!provider || !from) {
        throw new Error("WalletConnect connection was cancelled.");
      }

      const targetChain = EVM_CHAIN_CONFIG[chainKey];
      // Verify active chain matches the selected fee network so ETH is never sent at BNB's price
      const getChainHex = async () => {
        try {
          const cid = await provider.request({ method: "eth_chainId" });
          return cid ? `0x${Number(cid).toString(16)}`.toLowerCase() : "";
        } catch {
          return "";
        }
      };

      let currentHex = await getChainHex();
      if (currentHex !== targetChain.idHex.toLowerCase()) {
        try {
          await provider.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: targetChain.idHex }],
          });
        } catch (switchErr: any) {
          if (switchErr?.code === 4902 && chainKey === "bsc") {
            try {
              await provider.request({
                method: "wallet_addEthereumChain",
                params: [
                  {
                    chainId: "0x38",
                    chainName: "BNB Smart Chain",
                    nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
                    rpcUrls: ["https://bsc-dataseed.binance.org"],
                    blockExplorerUrls: ["https://bscscan.com"],
                  },
                ],
              });
            } catch { }
          } else if (switchErr?.code === 4902 && chainKey === "polygon") {
            try {
              await provider.request({
                method: "wallet_addEthereumChain",
                params: [
                  {
                    chainId: "0x89",
                    chainName: "Polygon Mainnet",
                    nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
                    rpcUrls: ["https://polygon-bor-rpc.publicnode.com"],
                    blockExplorerUrls: ["https://polygonscan.com"],
                  },
                ],
              });
            } catch { }
          }
        }
        currentHex = await getChainHex();
        if (currentHex && currentHex !== targetChain.idHex.toLowerCase()) {
          throw new Error(
            `Wrong network in wallet! Please switch your wallet to ${targetChain.name} (${targetChain.symbol}) and try again.`
          );
        }
      }

      // Convert native coin amount (18 decimals) cleanly to wei hex
      const scaledUnits = BigInt(Math.max(1, Math.round(amountCoin * 1e8)));
      const weiBigInt = scaledUnits * BigInt("10000000000");
      const valueHex = `0x${weiBigInt.toString(16)}`;

      const activeFrom = (Array.isArray(provider.accounts) && provider.accounts[0] ? provider.accounts[0] : from).trim();

      // Pre-check native balance (value + 21,000 gas) so low-balance wallets show a clear message instead of "Internal error"
      try {
        const [balHex, gasPriceHex] = await Promise.all([
          provider.request({ method: "eth_getBalance", params: [activeFrom, "latest"] }),
          provider.request({ method: "eth_gasPrice", params: [] }).catch(() => "0x3b9aca00"),
        ]);
        if (balHex && typeof balHex === "string") {
          const balWei = BigInt(balHex);
          const gasPriceWei = gasPriceHex && typeof gasPriceHex === "string" ? BigInt(gasPriceHex) : BigInt("1000000000");
          const estGasWei = BigInt(21000) * gasPriceWei;
          const totalNeededWei = weiBigInt + estGasWei;
          if (balWei < totalNeededWei) {
            const haveNum = Number(balWei) / 1e18;
            const needNum = Number(totalNeededWei) / 1e18;
            throw new Error(
              `Insufficient ${targetChain.symbol} for fee + gas (have ${haveNum.toFixed(6)} ${targetChain.symbol}, need ~${needNum.toFixed(6)} ${targetChain.symbol} incl. gas).`
            );
          }
        }
      } catch (balErr: any) {
        if (balErr?.message?.startsWith("Insufficient ")) {
          throw balErr;
        }
      }

      try {
        const txHash: string = await provider.request({
          method: "eth_sendTransaction",
          params: [
            {
              from: activeFrom,
              to: toAddress.trim(),
              value: valueHex,
              data: "0x",
              gas: "0x5208",
            },
          ],
        });

        return { txHash, address: activeFrom };
      } catch (txErr: any) {
        const msg = String(txErr?.message || "");
        const code = txErr?.code !== undefined ? ` (code ${txErr.code})` : "";
        if (msg.toLowerCase().includes("internal error") || txErr?.code === -32603) {
          throw new Error(
            `Wallet rejected on ${targetChain.name}${code}: ${msg || "Internal error"}. Ensure your wallet has enough ${targetChain.symbol} for fee + gas, or try Wallet (TON).`
          );
        }
        throw txErr;
      }
    },
    [evmAddress, connectEvm, getActiveEvmProvider]
  );

  return (
    <WalletContext.Provider
      value={{
        tonAddress: userFriendlyTonAddress || null,
        tonConnected: Boolean(userFriendlyTonAddress),
        evmAddress,
        evmConnected: Boolean(evmAddress),
        evmChain,
        setEvmChain,
        connectTon,
        connectTelegramWallet,
        connectTonkeeper,
        disconnectTon,
        sendTonPayment,
        connectEvm,
        disconnectEvm,
        sendEvmUsdtPayment,
        sendEvmNativePayment,
        hasInjectedEvm,
        hasWalletConnect: Boolean(WC_PROJECT_ID),
        wcUri,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

const FALLBACK_APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://christmas-wallet.onrender.com").replace(/\/$/, "");

function resolveManifestUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/tonconnect-manifest.json`;
  }
  return `${FALLBACK_APP_URL}/tonconnect-manifest.json`;
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [manifestUrl] = useState<string>(() => resolveManifestUrl());

  return (
    <TonConnectUIProvider
      manifestUrl={manifestUrl}
      actionsConfiguration={{ twaReturnUrl: TWA_RETURN_URL }}
    >
      <InnerWalletProvider>{children}</InnerWalletProvider>
    </TonConnectUIProvider>
  );
}

export function useAppWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useAppWallet must be used within WalletProvider");
  }
  return ctx;
}
