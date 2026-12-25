const requiredKeys = [
  "WHITELISTED_WALLET_PRIVATE_KEY",
  "SELLER_AGENT_WALLET_ADDRESS",
  "SELLER_ENTITY_ID",
  "BUYER_AGENT_WALLET_ADDRESS",
  "BUYER_ENTITY_ID"
];

export const APP_CONFIG = {
  newsApiUrl: process.env.NEWS_API_URL || "http://localhost:3000/resource/latest",
  sellerWalletAddress: process.env.SELLER_AGENT_WALLET_ADDRESS,
  sellerEntityId: Number(process.env.SELLER_ENTITY_ID || 0),
  buyerWalletAddress: process.env.BUYER_AGENT_WALLET_ADDRESS,
  buyerEntityId: Number(process.env.BUYER_ENTITY_ID || 0),
  privateKey: process.env.WHITELISTED_WALLET_PRIVATE_KEY,
  usdcAddress:
    process.env.USDC_ADDRESS || "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS || 8000),
  defaultPriceUsdc: Number(process.env.DEFAULT_PRICE_USDC || 0.01)
};

export function getMissingEnv(target = "seller") {
  if (target === "buyer") {
    return requiredKeys.filter((k) =>
      ["WHITELISTED_WALLET_PRIVATE_KEY", "BUYER_AGENT_WALLET_ADDRESS", "BUYER_ENTITY_ID"].includes(k)
    ).filter((k) => !process.env[k]);
  }

  return requiredKeys.filter((k) =>
    ["WHITELISTED_WALLET_PRIVATE_KEY", "SELLER_AGENT_WALLET_ADDRESS", "SELLER_ENTITY_ID"].includes(k)
  ).filter((k) => !process.env[k]);
}
