import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export function deploymentConfig(env) {
  for (const name of [
    "RENDER_API_KEY",
    "RENDER_SERVICE_ID",
    "PRODUCTION_URL",
    "DEPLOY_IMAGE",
  ]) {
    if (!env[name]) throw new Error(`${name} is required for deployment`);
  }
  if (!/^srv-[a-z0-9]+$/.test(env.RENDER_SERVICE_ID))
    throw new Error("Invalid Render service ID");
  if (
    !/^ghcr\.io\/[a-z0-9_.-]+\/[a-z0-9_.-]+:[a-f0-9]{40}$/.test(
      env.DEPLOY_IMAGE,
    )
  ) {
    throw new Error(
      "DEPLOY_IMAGE must be a GHCR image with a full commit SHA tag",
    );
  }
  const url = new URL(env.PRODUCTION_URL);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  ) {
    throw new Error(
      "PRODUCTION_URL must be an HTTPS origin without credentials or a path",
    );
  }
  return {
    apiKey: env.RENDER_API_KEY,
    serviceId: env.RENDER_SERVICE_ID,
    image: env.DEPLOY_IMAGE,
    url: url.origin,
  };
}

function deployRecord(value) {
  if (
    !value ||
    typeof value !== "object" ||
    typeof value.id !== "string" ||
    typeof value.status !== "string"
  ) {
    throw new Error("Render returned an invalid deployment response");
  }
  return value;
}

export async function deployRender(config) {
  const endpoint = `https://api.render.com/v1/services/${config.serviceId}/deploys`;
  async function request(url, init = {}) {
    const response = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok)
      throw new Error(`Render API request failed (${response.status})`);
    return deployRecord(await response.json());
  }

  let deployment = await request(endpoint, {
    method: "POST",
    body: JSON.stringify({ imageUrl: config.image }),
  });
  const id = deployment.id;
  const deadline = Date.now() + 15 * 60_000;
  while (Date.now() < deadline) {
    if (deployment.id !== id)
      throw new Error("Render returned a different deployment ID");
    if (
      deployment.status.endsWith("_failed") ||
      ["canceled", "deactivated"].includes(deployment.status)
    ) {
      throw new Error(`Render deployment ${id} failed: ${deployment.status}`);
    }
    if (deployment.status === "live") {
      const response = await fetch(`${config.url}/health`, {
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
      const body = response.ok ? await response.json() : null;
      if (!body || body.status !== "ok")
        throw new Error("Production health check failed");
      console.log(`Deployment ${id} is live at ${config.url}`);
      return;
    }
    await delay(10_000);
    deployment = await request(`${endpoint}/${encodeURIComponent(id)}`);
  }
  throw new Error(
    `Render deployment ${id} did not become live within 15 minutes`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const config = deploymentConfig(process.env);
    if (process.argv[2] === "--check")
      console.log("Deployment configuration is valid");
    else await deployRender(config);
  } catch (error) {
    // API response bodies can contain provider details; log only controlled errors.
    console.error(error instanceof Error ? error.message : "Deployment failed");
    process.exitCode = 1;
  }
}
