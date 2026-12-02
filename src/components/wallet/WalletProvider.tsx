"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { TonConnectUIProvider, useTonConnectUI, useTonAddress } from "@tonconnect/ui-react";

interface WalletContextValue {
  tonAddress: string | null;
  tonConnected: boolean;
  evmAddress: string | null;
  evmConnected: boolean;
  connectTon: () => Promise<void>;
  disconnectTon: () => Promise<void>;
  sendTonPayment: (toAddress: string, amountTon: number) => Promise<{ txHash: string; address: string }>;
  connectEvm: () => Promise<string | null>;
  disconnectEvm: () => Promise<void>;
  sendEvmUsdtPayment: (toAddress: string, amountUsd: number) => Promise<{ txHash: string; address: string }>;
  hasInjectedEvm: boolean;
  hasWalletConnect: boolean;
}

const WalletContext = createContext<WalletContextValue | null>(null);

const BSC_CHAIN_ID_NUM = 56;
const BSC_CHAIN_ID_HEX = "0x38";
const BSC_USDT_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const WC_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "";

function encodeErc20Transfer(to: string, amountWeiHex: string): string {
  const cleanTo = to.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const cleanAmt = amountWeiHex.replace(/^0x/, "").padStart(64, "0");
  return `0xa9059cbb${cleanTo}${cleanAmt}`;
}

function InnerWalletProvider({ children }: { children: React.ReactNode }) {
  const [tonConnectUI] = useTonConnectUI();
  const userFriendlyTonAddress = useTonAddress();
  const [evmAddress, setEvmAddress] = useState<string | null>(null);
  const [hasInjectedEvm, setHasInjectedEvm] = useState(false);
  const wcProviderRef = useRef<any>(null);

  useEffect(() => {
    const eth = typeof window !== "undefined" ? (window as any).ethereum : null;
    setHasInjectedEvm(!!eth);
    if (eth) {
      eth
        .request({ method: "eth_accounts" })
        .then((accounts: string[]) => {
          if (accounts && accounts.length > 0) setEvmAddress(accounts[0]);
        })
        .catch(() => {});

      const handleAccountsChanged = (accounts: string[]) => {
        setEvmAddress(accounts && accounts.length > 0 ? accounts[0] : null);
      };
      eth.on?.("accountsChanged", handleAccountsChanged);
      return () => {
        eth.removeListener?.("accountsChanged", handleAccountsChanged);
      };
    }
  }, []);

  const connectTon = useCallback(async () => {
    await tonConnectUI.openModal();
  }, [tonConnectUI]);

  const disconnectTon = useCallback(async () => {
    await tonConnectUI.disconnect();
  }, [tonConnectUI]);

  const sendTonPayment = useCallback(
    async (toAddress: string, amountTon: number) => {
      if (!userFriendlyTonAddress) {
        await tonConnectUI.openModal();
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
    [tonConnectUI, userFriendlyTonAddress]
  );

  const getActiveEvmProvider = useCallback(() => {
    if (wcProviderRef.current && wcProviderRef.current.connected) {
      return wcProviderRef.current;
    }
    if (typeof window !== "undefined" && (window as any).ethereum) {
      return (window as any).ethereum;
    }
    return null;
  }, []);

  const connectEvm = useCallback(async (): Promise<string | null> => {
    // 1. Prefer injected provider if available (Trust Wallet / MetaMask in-app browser or extension)
    const eth = typeof window !== "undefined" ? (window as any).ethereum : null;
    if (eth) {
      const accounts: string[] = await eth.request({ method: "eth_requestAccounts" });
      const addr = accounts?.[0] || null;
      setEvmAddress(addr);
      try {
        await eth.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BSC_CHAIN_ID_HEX }],
        });
      } catch {}
      return addr;
    }

    // 2. Otherwise use WalletConnect v2 (if NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is configured)
    if (WC_PROJECT_ID) {
      const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
      const provider = await EthereumProvider.init({
        projectId: WC_PROJECT_ID,
        chains: [BSC_CHAIN_ID_NUM],
        optionalChains: [1, BSC_CHAIN_ID_NUM],
        showQrModal: true,
        metadata: {
          name: "Christmas Wallet",
          description: "Christmas Wallet Rewards & NFTs",
          url: typeof window !== "undefined" ? window.location.origin : "https://christmas-wallet.onrender.com",
          icons: [typeof window !== "undefined" ? `${window.location.origin}/assets/usdt_coin.png` : ""],
        },
      });
      await provider.connect();
      wcProviderRef.current = provider;
      const accounts: string[] = provider.accounts || [];
      const addr = accounts[0] || null;
      setEvmAddress(addr);
      provider.on("accountsChanged", (accs: string[]) => {
        setEvmAddress(accs?.[0] || null);
      });
      provider.on("disconnect", () => {
        wcProviderRef.current = null;
        setEvmAddress(null);
      });
      return addr;
    }

    return null;
  }, []);

  const disconnectEvm = useCallback(async () => {
    if (wcProviderRef.current) {
      try {
        await wcProviderRef.current.disconnect();
      } catch {}
      wcProviderRef.current = null;
    }
    setEvmAddress(null);
  }, []);

  const sendEvmUsdtPayment = useCallback(
    async (toAddress: string, amountUsd: number) => {
      let provider = getActiveEvmProvider();
      let from = evmAddress;
      if (!provider || !from) {
        from = await connectEvm();
        provider = getActiveEvmProvider();
      }
      if (!provider || !from) {
        throw new Error(
          WC_PROJECT_ID
            ? "WalletConnect connection was cancelled."
            : "Please use TON Connect inside Telegram, or open in Trust Wallet / MetaMask browser."
        );
      }

      try {
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BSC_CHAIN_ID_HEX }],
        });
      } catch {}

      // BSC USDT uses 18 decimals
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

  return (
    <WalletContext.Provider
      value={{
        tonAddress: userFriendlyTonAddress || null,
        tonConnected: Boolean(userFriendlyTonAddress),
        evmAddress,
        evmConnected: Boolean(evmAddress),
        connectTon,
        disconnectTon,
        sendTonPayment,
        connectEvm,
        disconnectEvm,
        sendEvmUsdtPayment,
        hasInjectedEvm,
        hasWalletConnect: Boolean(WC_PROJECT_ID),
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [manifestUrl, setManifestUrl] = useState<string>("/tonconnect-manifest.json");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setManifestUrl(`${window.location.origin}/tonconnect-manifest.json`);
    }
  }, []);

  return (
    <TonConnectUIProvider manifestUrl={manifestUrl}>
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
