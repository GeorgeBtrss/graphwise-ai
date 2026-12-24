// Run through stdin in the isolated Compose app container; never against production.
import assert from "node:assert/strict";
import process from "node:process";
import console from "node:console";
import { randomUUID } from "node:crypto";
import { createDb } from "/app/dist/db/client.js";
import { createAccountRepository } from "/app/dist/repositories/accounts.js";
import { createGraphRepository } from "/app/dist/repositories/graphs.js";
import { createOrganizationRepository } from "/app/dist/repositories/organization.js";

assert.equal(
  process.env.DATABASE_URL,
  "postgres://graphwise:graphwise@postgres:5432/graphwise",
);
const db = createDb(process.env.DATABASE_URL);
try {
  const accounts = createAccountRepository(db);
  const subject = `postgres-test-${randomUUID()}`;
  const [a, same] = await Promise.all([
    accounts.ensure(subject),
    accounts.ensure(subject),
  ]);
  assert.equal(a, same);
  const b = await accounts.ensure(`${subject}-b`);
  const graphs = createGraphRepository(db);
  const content = { name: "Ownership fixture", nodes: [], edges: [] };
  const created = await graphs.create(a, content);
  assert.equal(created.ownerId, a);
  assert.equal((await graphs.find(a, created.id)).id, created.id);
  assert.equal(await graphs.find(b, created.id), undefined);
  assert.equal(
    await graphs.update(b, created.id, { ...content, name: "stolen" }),
    undefined,
  );
  assert.equal(
    (await graphs.list(b)).some((item) => item.id === created.id),
    false,
  );
  const legacyId = randomUUID();
  const org = createOrganizationRepository(db);
  const folder = await org.saveFolder(a, { name: "One" });
  const label = await org.saveLabel(a, { name: "Demo", color: "#72bc01" });
  const other = await org.saveLabel(b, { name: "Demo", color: "#ffffff" });
  await assert.rejects(graphs.create(b, { ...content, folderId: folder.id }));
  await org.organize(a, created.id, {
    folderId: folder.id,
    labelIds: [label.id],
    isFavorite: true,
    pinned: true,
  });
  await assert.rejects(
    org.organize(a, created.id, {
      folderId: null,
      labelIds: [other.id],
      isFavorite: false,
    }),
  );
  assert.equal(await org.organize(b, created.id, { pinned: false }), undefined);
  await graphs.update(a, created.id, content);
  const [summary] = await graphs.list(a);
  assert.equal(summary.folderId, folder.id);
  assert.equal(summary.isFavorite, true);
  assert.ok(summary.pinnedAt);
  assert.deepEqual(summary.labelIds, [label.id]);
  await db.$client`update graphs set labels = '[{"name":"Service"}]', collaborators = '["viewer"]', share_slug = ${randomUUID()} where id = ${created.id}`;
  const copy = await graphs.duplicate(a, created.id, "Copy");
  const saved = await graphs.find(a, copy.id);
  assert.deepEqual(saved.labels, [{ name: "Service" }]);
  const tag = { id: "svc", name: "Service", color: "#eebbaa" };
  const enhanced = await graphs.update(a, copy.id, {
    ...content,
    nodeLabels: [tag],
  });
  assert.deepEqual(enhanced.labels, [
    { name: "Service" },
    { ...tag, kind: "node" },
  ]);
  assert.equal(await graphs.update(a, copy.id, content), undefined);
  assert.equal(
    await graphs.update(b, copy.id, { ...content, nodeLabels: [] }),
    undefined,
  );
  assert.deepEqual(
    (await graphs.update(a, copy.id, { ...content, nodeLabels: [] })).labels,
    [{ name: "Service" }],
  );
  assert.deepEqual(saved.collaborators, []);
  const named = {
    ...content,
    nodeLabels: [],
    supportsEdgeLabels: true,
    nodes: ["a", "b"].map((id) => ({
      id,
      position: { x: 0, y: 0 },
      data: { label: id },
    })),
    edges: [{ id: "e", source: "a", target: "b", label: "HTTPS" }],
  };
  assert.equal((await graphs.update(a, copy.id, named)).version, 3);
  assert.equal(
    await graphs.update(a, copy.id, { ...content, nodeLabels: [] }),
    undefined,
  );
  assert.equal((await graphs.find(a, copy.id)).edges[0].label, "HTTPS");
  assert.equal(
    (await graphs.update(a, copy.id, { ...named, edges: [] })).version,
    2,
  );
  assert.equal(saved.shareSlug, null);
  assert.equal(saved.folderId, null);
  assert.equal(saved.isFavorite, false);
  assert.equal(saved.pinnedAt, null);
  assert.deepEqual(
    (await graphs.list(a)).find((g) => g.id === copy.id).labelIds,
    [],
  );
  await org.deleteFolder(a, folder.id);
  await org.deleteLabel(a, label.id);
  await org.deleteLabel(b, other.id);
  const kept = (await graphs.list(a)).find((g) => g.id === created.id);
  assert.equal(kept.folderId, null);
  assert.deepEqual(kept.labelIds, []);
  assert.notEqual(copy.id, created.id);
  await graphs.rename(a, copy.id, "Independent");
  assert.equal((await graphs.find(a, created.id)).name, content.name);
  await graphs.remove(a, copy.id);
  assert.equal(await graphs.find(a, copy.id), undefined);
  await db.$client`insert into graphs (id, name, nodes, edges) values (${legacyId}, 'Ownerless fixture', '[]', '[]')`;
  for (const owner of [a, b]) {
    assert.equal(
      await org.organize(owner, legacyId, { isFavorite: true }),
      undefined,
    );
    assert.equal(await graphs.rename(owner, legacyId, "Blocked"), undefined);
    assert.equal(await graphs.duplicate(owner, legacyId, "Blocked"), undefined);
    assert.equal(await graphs.remove(owner, legacyId), undefined);
    assert.equal(await graphs.find(owner, legacyId), undefined);
    assert.equal(await graphs.update(owner, legacyId, content), undefined);
    assert.equal(
      (await graphs.list(owner)).some((item) => item.id === legacyId),
      false,
    );
  }
  await assert.rejects(graphs.create(randomUUID(), content));
  await db.$client`delete from graphs where id in (${legacyId}, ${created.id})`;
  await db.$client`delete from app_users where id in (${a}, ${b})`;
  console.log(
    "PostgreSQL ownership checks passed: account uniqueness, ownership assignment, cross-account reads/writes, ownerless isolation, foreign key.",
  );
} finally {
  await db.$client.end();
}
