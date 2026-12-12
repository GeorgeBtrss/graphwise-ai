import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deploymentConfig, deployRender } from "../infra/deploy-render.mjs";

vi.mock("node:timers/promises", () => ({
  setTimeout: vi.fn(async () => undefined),
}));

const env = {
  RENDER_API_KEY: "test-render-key",
  RENDER_SERVICE_ID: "srv-graphwise123",
  PRODUCTION_URL: "https://graphwise.onrender.com",
  DEPLOY_IMAGE: `ghcr.io/georgebtrss/graphwise-ai:${"a".repeat(40)}`,
};
const fetchMock = vi.fn<typeof fetch>();
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("deployment configuration", () => {
  it.each(Object.keys(env))("requires %s before making requests", (key) => {
    expect(() => deploymentConfig({ ...env, [key]: "" })).toThrow(
      `${key} is required`,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([
    { DEPLOY_IMAGE: "ghcr.io/georgebtrss/graphwise-ai:latest" },
    { RENDER_SERVICE_ID: "srv-other/path" },
    { PRODUCTION_URL: "http://graphwise.onrender.com" },
    { PRODUCTION_URL: "https://name:password@graphwise.onrender.com" },
    { PRODUCTION_URL: "https://graphwise.onrender.com/other" },
  ])("rejects unsafe or ambiguous configuration: %j", (patch) => {
    expect(() => deploymentConfig({ ...env, ...patch })).toThrow();
  });
});

describe("Render deployment", () => {
  it("deploys the exact commit image, waits for that deployment, and verifies public health", async () => {
    fetchMock
      .mockResolvedValueOnce(
        response({ id: "dep-test", status: "update_in_progress" }, 201),
      )
      .mockResolvedValueOnce(response({ id: "dep-test", status: "live" }))
      .mockResolvedValueOnce(response({ status: "ok" }));
    await deployRender(deploymentConfig(env));
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.render.com/v1/services/srv-graphwise123/deploys",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ imageUrl: env.DEPLOY_IMAGE }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.render.com/v1/services/srv-graphwise123/deploys/dep-test",
      expect.anything(),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "https://graphwise.onrender.com/health",
      expect.not.objectContaining({ headers: expect.anything() }),
    );
  });
  it.each([
    "build_failed",
    "update_failed",
    "pre_deploy_failed",
    "canceled",
    "deactivated",
  ])(
    "fails without a health request when Render reports %s",
    async (status) => {
      fetchMock.mockResolvedValueOnce(response({ id: "dep-test", status }));
      await expect(deployRender(deploymentConfig(env))).rejects.toThrow(
        `failed: ${status}`,
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );
  it("does not disclose provider response bodies on API errors", async () => {
    fetchMock.mockResolvedValueOnce(
      response({ secret: "must not be logged" }, 401),
    );
    await expect(deployRender(deploymentConfig(env))).rejects.toThrow(
      "Render API request failed (401)",
    );
  });
  it("rejects a mismatched deployment ID", async () => {
    fetchMock
      .mockResolvedValueOnce(
        response({ id: "dep-test", status: "update_in_progress" }),
      )
      .mockResolvedValueOnce(response({ id: "dep-other", status: "live" }));
    await expect(deployRender(deploymentConfig(env))).rejects.toThrow(
      "different deployment ID",
    );
  });
  it("rejects malformed provider responses", async () => {
    fetchMock.mockResolvedValueOnce(response({ status: "live" }));
    await expect(deployRender(deploymentConfig(env))).rejects.toThrow(
      "invalid deployment response",
    );
  });
  it.each([response({ status: "wrong-app" }), response({ status: "ok" }, 503)])(
    "fails if the production health check is not healthy",
    async (healthResponse) => {
      fetchMock
        .mockResolvedValueOnce(response({ id: "dep-test", status: "live" }))
        .mockResolvedValueOnce(healthResponse);
      await expect(deployRender(deploymentConfig(env))).rejects.toThrow(
        "Production health check failed",
      );
    },
  );
  it("bounds the deployment wait", async () => {
    fetchMock.mockResolvedValueOnce(
      response({ id: "dep-test", status: "update_in_progress" }),
    );
    vi.spyOn(Date, "now")
      .mockReturnValueOnce(0)
      .mockReturnValue(15 * 60_000);
    await expect(deployRender(deploymentConfig(env))).rejects.toThrow(
      "within 15 minutes",
    );
  });
});
