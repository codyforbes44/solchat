/** Browser-only helpers for talking to an injected Solana wallet (Phantom, Solflare). */

type InjectedWallet = {
  isPhantom?: boolean;
  publicKey?: { toString(): string } | null;
  connect: (options?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  signMessage: (message: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
};

type WalletWindow = Window & {
  solana?: InjectedWallet;
  solflare?: InjectedWallet;
  phantom?: { solana?: InjectedWallet };
};

export function getInjectedWallet(): { name: string; provider: InjectedWallet } | null {
  if (typeof window === "undefined") return null;
  const win = window as WalletWindow;
  if (win.phantom?.solana) return { name: "Phantom", provider: win.phantom.solana };
  if (win.solana) return { name: win.solana.isPhantom ? "Phantom" : "Wallet", provider: win.solana };
  if (win.solflare) return { name: "Solflare", provider: win.solflare };
  return null;
}

export async function connectAndSign(message: string) {
  const wallet = getInjectedWallet();
  if (!wallet) {
    throw new Error(
      "No Solana wallet detected. Install Phantom or Solflare in this browser, then try again.",
    );
  }
  const { publicKey } = await wallet.provider.connect();
  const address = publicKey.toString();
  const signed = await wallet.provider.signMessage(new TextEncoder().encode(message), "utf8");
  const { default: bs58 } = await import("bs58");
  return { address, signature: bs58.encode(signed.signature), walletName: wallet.name };
}
