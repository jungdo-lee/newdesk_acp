import AcpClient, { AcpContractClientV2, AcpJobPhases } from "@virtuals-protocol/acp-node";
import { APP_CONFIG, getMissingEnv } from "./config.js";
import { makeError, ServiceError } from "./errors.js";
import { fetchLatestNews } from "./news-api.js";
import { JobQueue } from "./queue.js";
import { validateRequest } from "./validation.js";

const queue = new JobQueue();
const processedJobs = new Set();

const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS || 20000);

function assertEnv() {
  const missing = getMissingEnv("seller");
  if (missing.length) {
    throw new Error(`Missing env: ${missing.join(", ")}`);
  }
}

async function executeService(requirement) {
  const parsed = validateRequest(requirement);
  if (!parsed.ok) {
    return makeError("unknown", "INVALID_INPUT", parsed.reason);
  }

  const { service, ...params } = parsed.request;
  if (service !== "latest_news") {
    throw new ServiceError(service, "INVALID_INPUT", `Unsupported service: "${service}"`);
  }

  return await fetchLatestNews(params);
}

async function handleRequest(job) {
  const jobId = job.id;
  const requirement = job.serviceRequirement ?? job.requirement;
  console.log(`[REQUEST] Job ${jobId} - validating...`);

  const validation = validateRequest(requirement);
  if (!validation.ok) {
    console.log(`[REJECT] Job ${jobId} - ${validation.reason}`);
    await job.reject(validation.reason);
    return;
  }

  console.log(`[ACCEPT] Job ${jobId}`);
  await job.accept("Request accepted");
}

async function handleTransaction(job) {
  const jobId = job.id;
  if (processedJobs.has(jobId)) return;
  processedJobs.add(jobId);

  return queue.enqueue(async () => {
    console.log(`[TRANSACTION] Job ${jobId} - executing service...`);
    const requirement = job.serviceRequirement ?? job.requirement;

    try {
      const result = await executeService(requirement);
      const payload = JSON.stringify(result);
      console.log(`[DELIVER] Job ${jobId} - status: ${result.status}`);
      await job.deliver(payload);
    } catch (error) {
      const errorPayload = error instanceof ServiceError
        ? error.payload
        : makeError("latest_news", "EXECUTION_ERROR", error.message || "Unhandled error");

      console.log(`[DELIVER-ERROR] Job ${jobId} - ${errorPayload.error_code}: ${errorPayload.message}`);
      await job.deliver(JSON.stringify(errorPayload));
    }
  });
}

async function handleEvaluate(job) {
  const jobId = job.id;
  console.log(`[EVALUATE] Job ${jobId}`);

  try {
    const parsed = JSON.parse(job.deliverable || "{}");
    const valid = parsed?.status === "OK" && Array.isArray(parsed?.items);
    const message = valid ? "Deliverable verified." : "Invalid deliverable schema.";

    console.log(`[EVALUATE] Job ${jobId} - ${valid ? "PASS" : "FAIL"}: ${message}`);
    await job.evaluate(valid, message);
  } catch {
    console.log(`[EVALUATE] Job ${jobId} - FAIL: not valid JSON`);
    await job.evaluate(false, "Deliverable is not valid JSON.");
  }
}

async function main() {
  assertEnv();

  const acpClient = new AcpClient({
    acpContractClient: await AcpContractClientV2.build(
      APP_CONFIG.privateKey,
      APP_CONFIG.sellerEntityId,
      APP_CONFIG.sellerWalletAddress
    ),
    onNewTask: async (job) => {
      if (job.phase === AcpJobPhases.REQUEST) {
        await handleRequest(job);
        return;
      }
      if (job.phase === AcpJobPhases.TRANSACTION) {
        await handleTransaction(job);
      }
    },
    onEvaluate: async (job) => {
      await handleEvaluate(job);
    }
  });

  console.log(`Seller agent started: ${APP_CONFIG.sellerWalletAddress}`);
  console.log(`Polling interval: ${POLL_INTERVAL_MS}ms`);

  // Polling fallback for missed WebSocket events
  setInterval(async () => {
    try {
      const activeJobs = await acpClient.getActiveJobs();
      for (const job of activeJobs) {
        if (job.phase === AcpJobPhases.TRANSACTION) {
          await handleTransaction(job);
        }
      }
    } catch {
      // No active jobs or polling error — silent
    }
  }, POLL_INTERVAL_MS);

  process.stdin.resume();
}

main().catch((err) => {
  console.error("Seller boot failed:", err.message);
  process.exitCode = 1;
});
