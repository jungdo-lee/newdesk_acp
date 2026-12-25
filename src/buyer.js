import AcpClient, { AcpContractClientV2, AcpJobPhases, FareAmount } from "@virtuals-protocol/acp-node";
import { APP_CONFIG, getMissingEnv } from "./config.js";

function assertEnv() {
  const missing = getMissingEnv("buyer");
  if (missing.length) {
    throw new Error(`Missing env: ${missing.join(", ")}`);
  }
}

async function main() {
  assertEnv();

  const acpClient = new AcpClient({
    acpContractClient: await AcpContractClientV2.build(
      APP_CONFIG.privateKey,
      APP_CONFIG.buyerEntityId,
      APP_CONFIG.buyerWalletAddress
    ),
    onNewTask: async (job) => {
      if (job.phase === AcpJobPhases.NEGOTIATION) {
        console.log(`[NEGOTIATION] Job ${job.id} - paying...`);
        try {
          await job.payAndAcceptRequirement("Payment approved");
          console.log(`[PAID] Job ${job.id}`);
        } catch (err) {
          console.error(`[PAY-FAIL] Job ${job.id}:`, err.message);
        }
      }
    },
    onEvaluate: async (job) => {
      console.log(`[EVALUATE] Job ${job.id} - checking deliverable...`);

      try {
        const parsed = JSON.parse(job.deliverable || "{}");

        // Check if deliverable indicates an error — reject for refund
        if (parsed.status === "ERROR") {
          const reason = `Service error: ${parsed.error_code || "UNKNOWN"} - ${parsed.message || "No details"}`;
          console.log(`[REJECT] Job ${job.id} - ${reason}`);
          await job.evaluate(false, reason);
          return;
        }

        // Validate expected fields for latest_news
        if (parsed.status === "OK" && Array.isArray(parsed.items)) {
          console.log(`[APPROVE] Job ${job.id} - ${parsed.count} items received`);
          await job.evaluate(true, "Approved.");
          return;
        }

        // Unexpected format — reject for refund
        console.log(`[REJECT] Job ${job.id} - unexpected deliverable format`);
        await job.evaluate(false, "Unexpected deliverable format.");
      } catch {
        console.log(`[REJECT] Job ${job.id} - deliverable is not valid JSON`);
        await job.evaluate(false, "Deliverable is not valid JSON.");
      }
    }
  });

  const requirement = {
    service: "latest_news",
    topic: "market",
    limit: 5,
    min_confidence: 0.7
  };

  const expireAt = Math.floor(Date.now() / 1000) + 60 * 10;

  const jobId = await acpClient.initiateJob(
    APP_CONFIG.sellerWalletAddress,
    JSON.stringify(requirement),
    new FareAmount(APP_CONFIG.defaultPriceUsdc, APP_CONFIG.usdcAddress),
    undefined,
    expireAt
  );

  console.log(`Buyer initiated job: ${jobId}`);
}

main().catch((err) => {
  console.error("Buyer failed:", err.message);
  process.exitCode = 1;
});
