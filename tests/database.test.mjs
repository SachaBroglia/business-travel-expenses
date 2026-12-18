import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// PostgreSQL-in-WASM with a minimal Supabase auth schema and roles.
// This checks SQL constraints, policies, grants and triggers; it does not
// simulate GoTrue, email delivery, PostgREST or a hosted Supabase project.
const alice = "00000000-0000-4000-8000-000000000001";
const bob = "00000000-0000-4000-8000-000000000002";
const manager = "00000000-0000-4000-8000-000000000003";
const trip = "00000000-0000-4000-8000-000000000010";

test("isolated PostgreSQL migration and RLS", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated;
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/202612180001_portfolio_schema.sql", import.meta.url), "utf8"));
    await db.exec(`insert into auth.users (id) values ('${alice}'), ('${bob}'), ('${manager}');
      update public.user_profiles set role = 'manager' where user_id = '${manager}';`);
    const rows = async (q) => (await db.query(q)).rows;
    const setUser = async (id) => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
      await db.exec("set role authenticated");
    };

    await t.test("new users get an employee profile and cannot promote themselves", async () => {
      await setUser(alice);
      assert.deepEqual(await rows("select role from public.user_profiles"), [{ role: "user" }]);
      await assert.rejects(db.exec("update public.user_profiles set role = 'manager'"));
      await assert.rejects(db.exec("insert into public.user_profiles values (gen_random_uuid(), 'manager', now())"));
    });
    await t.test("anonymous access denied", async () => {
      await db.exec("reset role; set role anon");
      await assert.rejects(db.query("select * from public.trasferte"));
      await assert.rejects(db.query("select * from public.impostazioni"));
    });
    await t.test("employees cannot update settings or create another person's trip", async () => {
      await setUser(alice);
      assert.equal((await rows("update public.impostazioni set tariffa_km = 50 returning id")).length, 0);
      await assert.rejects(db.exec(`insert into public.trasferte(user_id, data_inizio, destinazione) values ('${bob}','2026-01-01','Other')`));
      await assert.rejects(db.exec(`insert into public.trasferte(user_id, data_inizio, destinazione, stato) values ('${alice}','2026-01-01','Fake approval','approvato')`));
    });
    await t.test("database derives distance and overwrites client-supplied tariff/caps", async () => {
      await setUser(alice);
      const result = await rows(`insert into public.trasferte(id,user_id,data_inizio,destinazione,km_partenza,km_arrivo,km,tariffa_km,pranzo_massimale)
        values ('${trip}','${alice}','2026-01-01','Demo trip',1000,1120,999,99,999)
        returning km, tariffa_km, pranzo_massimale`);
      assert.equal(Number(result[0].km), 120);
      assert.equal(Number(result[0].tariffa_km), 0.4);
      assert.equal(Number(result[0].pranzo_massimale), 15);
    });
    await t.test("employees cannot approve, reassign, or enter invalid dates and negative expenses", async () => {
      await setUser(alice);
      await assert.rejects(db.exec(`update public.trasferte set stato = 'approvato' where id = '${trip}'`));
      await assert.rejects(db.exec(`update public.trasferte set user_id = '${bob}' where id = '${trip}'`));
      await assert.rejects(db.exec(`update public.trasferte set pedaggi = -1 where id = '${trip}'`));
      await assert.rejects(db.exec(`update public.trasferte set data_fine = '2025-01-01' where id = '${trip}'`));
    });
    await t.test("another employee cannot see or edit this trip", async () => {
      await setUser(bob);
      assert.equal((await rows("select id from public.trasferte")).length, 0);
      assert.equal((await rows(`update public.trasferte set note = 'Unauthorized' where id = '${trip}' returning id`)).length, 0);
    });
    await t.test("manager sees all trips, changes settings, and approves; stored rates are preserved", async () => {
      await setUser(manager);
      assert.equal((await rows("select id from public.trasferte")).length, 1);
      assert.equal((await rows("update public.impostazioni set tariffa_km = 0.75 returning id")).length, 1);
      const result = await rows(`update public.trasferte set note = 'Reviewed', tariffa_km = 0.75 where id = '${trip}' returning tariffa_km`);
      assert.equal(Number(result[0].tariffa_km), 0.4);
      assert.deepEqual(await rows(`update public.trasferte set stato='approvato' where id = '${trip}' returning stato`), [{ stato: "approvato" }]);
    });
    await t.test("approved trip cannot be edited or deleted by manager or employee", async () => {
      for (const id of [alice, manager]) {
        await setUser(id);
        assert.equal((await rows(`update public.trasferte set note = 'Changed' where id = '${trip}' returning id`)).length, 0);
        await assert.rejects(db.exec(`delete from public.trasferte where id = '${trip}'`));
      }
    });
  } finally {
    await db.close();
  }
});
