/** Browser-only helpers for talking to any injected Solana wallet (Phantom, Solflare, Backpack, Glow, Coinbase…). */

type InjectedWallet = {
  isPhantom?: boolean;
  publicKey?: { toString(): string } | null;
  connect: (options?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  signMessage: (message: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
};

type WalletWindow = Window & {
  solana?: InjectedWallet & { isBackpack?: boolean; isGlow?: boolean };
  solflare?: InjectedWallet;
  backpack?: InjectedWallet;
  glow?: InjectedWallet;
  glowSolana?: InjectedWallet;
  coinbaseSolana?: InjectedWallet;
  trustwallet?: { solana?: InjectedWallet };
  phantom?: { solana?: InjectedWallet };
};

export function getInjectedWallet(): { name: string; provider: InjectedWallet } | null {
  if (typeof window === "undefined") return null;
  const win = window as WalletWindow;
  if (win.phantom?.solana) return { name: "Phantom", provider: win.phantom.solana };
  if (win.solflare) return { name: "Solflare", provider: win.solflare };
  if (win.backpack) return { name: "Backpack", provider: win.backpack };
  if (win.glowSolana ?? win.glow) return { name: "Glow", provider: (win.glowSolana ?? win.glow)! };
  if (win.coinbaseSolana) return { name: "Coinbase Wallet", provider: win.coinbaseSolana };
  if (win.trustwallet?.solana) return { name: "Trust Wallet", provider: win.trustwallet.solana };
  if (win.solana) {
    const name = win.solana.isPhantom
      ? "Phantom"
      : win.solana.isBackpack
        ? "Backpack"
        : win.solana.isGlow
          ? "Glow"
          : "Solana wallet";
    return { name, provider: win.solana };
  }
  return null;
}

export async function connectAndSign(message: string) {
  const wallet = getInjectedWallet();
  if (!wallet) {
    throw new Error(
      "No Solana wallet detected. Install a Solana wallet extension — Phantom, Solflare, Backpack or similar — then try again.",
    );
  }
  const { publicKey } = await wallet.provider.connect();
  const address = publicKey.toString();
  const signed = await wallet.provider.signMessage(new TextEncoder().encode(message), "utf8");
  const { default: bs58 } = await import("bs58");
  return { address, signature: bs58.encode(signed.signature), walletName: wallet.name };
}
