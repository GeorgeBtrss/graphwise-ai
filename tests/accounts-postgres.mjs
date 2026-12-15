// Run through stdin in the isolated Compose app container; never against production.
import assert from "node:assert/strict";
import process from "node:process";
import console from "node:console";
import { randomUUID } from "node:crypto";
import { createDb } from "/app/dist/db/client.js";
import { createAccountRepository } from "/app/dist/repositories/accounts.js";
import { createGraphRepository } from "/app/dist/repositories/graphs.js";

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
  await db.$client`update graphs set labels = '[{"name":"Service"}]', collaborators = '["viewer"]', share_slug = ${randomUUID()}, folder_id = ${randomUUID()} where id = ${created.id}`;
  const copy = await graphs.duplicate(a, created.id, "Copy");
  const saved = await graphs.find(a, copy.id);
  assert.deepEqual(saved.labels, [{ name: "Service" }]);
  assert.deepEqual(saved.collaborators, []);
  assert.equal(saved.shareSlug, null);
  assert.equal(saved.folderId, null);
  assert.notEqual(copy.id, created.id);
  await graphs.rename(a, copy.id, "Independent");
  assert.equal((await graphs.find(a, created.id)).name, content.name);
  await graphs.remove(a, copy.id);
  assert.equal(await graphs.find(a, copy.id), undefined);
  await db.$client`insert into graphs (id, name, nodes, edges) values (${legacyId}, 'Ownerless fixture', '[]', '[]')`;
  for (const owner of [a, b]) {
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
