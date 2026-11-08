import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";

const connectionString = process.env.TEST_DATABASE_URL;
if (connectionString) {
  const url = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !/(_verify|_test)$/.test(url.pathname)
  )
    throw new Error(
      "Integration tests require a dedicated localhost database ending _verify or _test",
    );
}
test(
  "PostgreSQL audit, isolation and attendance invariants",
  { skip: !connectionString },
  async (t) => {
    const pool = new Pool({ connectionString });
    t.after(() => pool.end());
    async function fixture(
      work: (db: PoolClient, p: string, u: string) => Promise<void>,
    ) {
      const db = await pool.connect();
      await db.query("BEGIN");
      const p = randomUUID(),
        u = randomUUID();
      try {
        await db.query(
          `INSERT INTO "Pharmacy" (id,slug,name,"updatedAt") VALUES ($1,$1,'Test pharmacy',now())`,
          [p],
        );
        await db.query(
          `SELECT set_config('apotheke.actor_id','test-actor',true),set_config('apotheke.actor_name','Test manager',true),set_config('apotheke.reason','Fix forgotten punch',true)`,
        );
        await db.query(
          `INSERT INTO "User" (id,"pharmacyId",username,password,name,"employeeCode","pinHash","codeLookup","updatedAt") VALUES ($1,$2,$1,'password-sentinel','Test employee','pin-sentinel','hash-sentinel','lookup-sentinel',now())`,
          [u, p],
        );
        await work(db, p, u);
      } finally {
        await db.query("ROLLBACK");
        db.release();
      }
    }
    await t.test(
      "mutation and audit snapshot commit together, with actor/reason and credential redaction",
      () =>
        fixture(async (db, p, u) => {
          await db.query(
            `UPDATE "User" SET name='Renamed',"mfaSecret"='mfa-sentinel',"mfaRecoveryHashes"=ARRAY['recovery-sentinel'],"updatedAt"=now() WHERE id=$1`,
            [u],
          );
          const { rows } = await db.query(
            `SELECT * FROM "AuditLog" WHERE "pharmacyId"=$1 AND "entityId"=$2 ORDER BY "occurredAt",id`,
            [p, u],
          );
          assert.equal(rows.length, 2);
          assert.equal(rows[1].actorName, "Test manager");
          assert.equal(rows[1].reason, "Fix forgotten punch");
          const update = rows.find((row) => row.after?.name === "Renamed")!;
          assert.equal(update.before.name, "Test employee");
          assert.equal(update.after.name, "Renamed");
          const text = JSON.stringify(rows);
          for (const secret of [
            "password-sentinel",
            "pin-sentinel",
            "hash-sentinel",
            "lookup-sentinel",
            "mfa-sentinel",
            "recovery-sentinel",
          ])
            assert.ok(!text.includes(secret));
          assert.ok(rows[0].occurredAt instanceof Date);
          assert.ok(
            Math.abs(rows[0].occurredAt.getTime() - Date.now()) < 5000,
            "audit timestamp must be an actual instant, independent of PostgreSQL's session timezone",
          );
        }),
    );
    for (const statement of [
      "UPDATE \"AuditLog\" SET summary='tampered'",
      'DELETE FROM "AuditLog"',
      'TRUNCATE "AuditLog"',
    ]) {
      await t.test(`audit history rejects ${statement.split(" ")[0]}`, () =>
        fixture(async (db) => {
          await assert.rejects(db.query(statement), /append-only/);
        }),
      );
    }
    await t.test(
      "a failed transaction rolls back the attendance and its audit entry",
      () =>
        fixture(async (db, p, u) => {
          const before = await db.query(
            `SELECT count(*)::int AS n FROM "AuditLog" WHERE "pharmacyId"=$1`,
            [p],
          );
          await db.query("SAVEPOINT attendance_attempt");
          await db.query(
            `INSERT INTO "TimeEntry" (id,"userId","pharmacyId","clockIn","updatedAt") VALUES ($1,$2,$3,'2026-10-26 08:00',now())`,
            [randomUUID(), u, p],
          );
          await db.query("ROLLBACK TO SAVEPOINT attendance_attempt");
          assert.equal(
            (
              await db.query(
                `SELECT count(*)::int AS n FROM "AuditLog" WHERE "pharmacyId"=$1`,
                [p],
              )
            ).rows[0].n,
            before.rows[0].n,
          );
          assert.equal(
            (
              await db.query(
                `SELECT count(*)::int AS n FROM "TimeEntry" WHERE "userId"=$1`,
                [u],
              )
            ).rows[0].n,
            0,
          );
        }),
    );
    await t.test(
      "multiple sessions and overnight work are allowed; overlapping work is rejected",
      () =>
        fixture(async (db, p, u) => {
          for (const [start, end] of [
            ["08:00", "12:00"],
            ["13:00", "17:00"],
          ])
            await db.query(
              `INSERT INTO "TimeEntry" (id,"userId","pharmacyId","clockIn","clockOut","updatedAt") VALUES ($1,$2,$3,$4,$5,now())`,
              [randomUUID(), u, p, `2026-10-26 ${start}`, `2026-10-26 ${end}`],
            );
          await db.query(
            `INSERT INTO "TimeEntry" (id,"userId","pharmacyId","clockIn","clockOut","updatedAt") VALUES ($1,$2,$3,'2026-10-26 22:00','2026-10-27 06:00',now())`,
            [randomUUID(), u, p],
          );
          await assert.rejects(
            db.query(
              `INSERT INTO "TimeEntry" (id,"userId","pharmacyId","clockIn","clockOut","updatedAt") VALUES ($1,$2,$3,'2026-10-26 11:00','2026-10-26 14:00',now())`,
              [randomUUID(), u, p],
            ),
            /overlap/,
          );
        }),
    );
    await t.test("cross-pharmacy attendance is rejected by the database", () =>
      fixture(async (db, _p, u) => {
        const other = randomUUID();
        await db.query(
          `INSERT INTO "Pharmacy" (id,slug,"updatedAt") VALUES ($1,$1,now())`,
          [other],
        );
        await assert.rejects(
          db.query(
            `INSERT INTO "TimeEntry" (id,"userId","pharmacyId","clockIn","updatedAt") VALUES ($1,$2,$3,now(),now())`,
            [randomUUID(), u, other],
          ),
          /same pharmacy/,
        );
      }),
    );
    await t.test(
      "a non-owner application role can mutate attendance and trigger audit, but cannot change audit",
      () =>
        fixture(async (db, p, u) => {
          const role = `verify_${randomUUID().replaceAll("-", "")}`;
          await db.query(`CREATE ROLE ${role} NOLOGIN`);
          await db.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
          await db.query(
            `GRANT SELECT,INSERT,UPDATE ON "TimeEntry" TO ${role}`,
          );
          await db.query(`GRANT SELECT ON "User" TO ${role}`);
          await db.query(`GRANT SELECT,INSERT ON "AuditLog" TO ${role}`);
          await db.query(`SET LOCAL ROLE ${role}`);
          await db.query(
            `INSERT INTO "TimeEntry" (id,"userId","pharmacyId","clockIn","updatedAt") VALUES ($1,$2,$3,now(),now())`,
            [randomUUID(), u, p],
          );
          assert.equal(
            (
              await db.query(
                `SELECT count(*)::int n FROM "AuditLog" WHERE "entityType"='TimeEntry' AND "pharmacyId"=$1`,
                [p],
              )
            ).rows[0].n,
            1,
          );
          await assert.rejects(
            db.query(
              `UPDATE "AuditLog" SET summary='tampered' WHERE "pharmacyId"=$1`,
              [p],
            ),
            /permission denied/,
          );
        }),
    );
  },
);
