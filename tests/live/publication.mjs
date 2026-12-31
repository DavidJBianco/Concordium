import { realpath } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { startNative } from "../helpers/native.mjs";
import { runWorld } from "./harness.mjs";

for (const fixture of [
  { id: "dnd5e", directory: process.env.DND5E_PATH },
  { id: "CoC7", directory: process.env.COC7_PATH },
]) {
  test(
    fixture.id + " imports an offline ZIP in a clean world without Concordium",
    { timeout: 120000 },
    async (t) => {
      const server = await startNative(t, { app: process.env.CONCORDIUM_TEST_APP });
      const client = await server.connect("publication-test");
      const call = async (name, args = {}) => {
        const r = await client.callTool({ name, arguments: args });
        assert(!r.isError, r.content[0].text);
        return r.structuredContent;
      };
      const caps = await client.callTool({ name: "describe_capabilities", arguments: {} });
      assert(caps.isError);
      assert.match(caps.content[0].text, /disconnected/i);
      const scope = { campaign: "Trial", adventure: "quay" };
      const source = "A boat is missing.\n\n**Look downstream.** @UUID[Actor.{{id:keeper}}]{Keeper}";
      const plan = {
        title: "The Last Ferry",
        system: fixture.id,
        markdown: "Guide.md",
        documents: {
          actors: [{ _id: "{{id:keeper}}", type: "npc", name: "Keeper", prototypeToken: { actorLink: true } }],
          items: [{ type: fixture.id === "CoC7" ? "item" : "equipment", name: "Badge" }],
          scenes: [
            {
              name: "Quay",
              width: 1200,
              height: 800,
              initialLevel: "{{id:lower}}",
              levels: [
                { _id: "{{id:lower}}", name: "Dock", elevation: { bottom: 0, top: 10 } },
                { _id: "{{id:upper}}", name: "Office", elevation: { bottom: 10, top: null } },
              ],
              tokens: [
                {
                  name: "Keeper",
                  x: 200,
                  y: 200,
                  actorLink: true,
                  actorId: "{{id:keeper}}",
                  level: "{{id:upper}}",
                  elevation: 10,
                  hidden: true,
                },
              ],
            },
          ],
        },
      };
      for (const [file, text] of [
        ["Guide.md", source],
        ["notes/publication/foundry.json", JSON.stringify(plan)],
      ]) {
        await call("write_campaign_text", { ...scope, path: "adventures/quay/" + file, text });
      }
      const { id, reviewDigest } = await call("publish_foundry_adventure", { ...scope, operation: "review" });
      const result = await call("publish_foundry_adventure", {
        ...scope,
        operation: "build",
        approved: true,
        acceptWarnings: true,
        reviewDigest,
      });
      const { hostPath: archive } = await call("locate_campaign_file", {
        campaign: scope.campaign,
        path: result.path,
      });
      assert.equal(archive, await realpath(join(server.profile + "-campaigns", "Trial", result.path)));
      const adventure = { id, archive };
      await runWorld(t, { ...fixture, server, client, adventure }, async ({ gm, player }) => {
        const pack = id + ".adventure";
        const visible = () =>
          player.evaluate(
            (key) => [
              game.packs.get(key)?.visible ?? false,
              game.journal.some((j) => j.visible),
              game.actors.some((a) => a.visible),
            ],
            pack,
          );
        assert.deepEqual(await visible(), [false, false, false]);
        // A fresh Foundry world can already have a starter scene. Preserve it and
        // compare the exact imported IDs instead of assuming an empty sidebar.
        const expectedScenes = await gm.evaluate(async (key) => {
          const pack = game.packs.get(key);
          const adventure = await pack.getDocument((await pack.getIndex()).contents[0]._id);
          if (game.actors.size || game.journal.size) throw Error("Expected clean world");
          const before = Array.from(game.scenes.keys());
          const incoming = Array.from(adventure.scenes, (s) => s.id ?? s._id);
          await adventure.importContent(await adventure.prepareImport({}));
          return [...before, ...incoming].sort();
        }, pack);
        await gm.reload();
        await gm.waitForFunction(() => window.game?.ready);
        assert.deepEqual(await gm.evaluate(() => Array.from(game.scenes.keys()).sort()), expectedScenes);
        assert.deepEqual(await visible(), [false, false, false]);
        const state = await gm.evaluate(async () => {
          const scene = game.scenes.getName("Quay"),
            token = scene.tokens.contents[0];
          const book = game.journal.getName("The Last Ferry"),
            page = book.pages.contents[0];
          await book.sheet.render({ force: true });
          return [
            scene.levels.size,
            scene.levels.get(token.level)?.name,
            token.hidden,
            token.actor?.name,
            game.items.getName("Badge")?.name,
            page.text.format,
          ];
        });
        assert.deepEqual(state, [2, "Office", true, "Keeper", "Badge", 2]);
        await gm.getByText("Look downstream.", { exact: true }).first().waitFor({ timeout: 7000 });
        assert.equal(await gm.locator(".journal-entry-content .content-link:not(.broken)").count(), 1);
        for (let i = 0; i < 2; i++)
          assert(
            await gm.evaluate(async () => {
              const p = game.journal.contents[0].pages.contents[0];
              await p.sheet.render({ force: true });
              const ok =
                p.sheet.constructor.name === "JournalEntryPageMarkdownSheet" &&
                p.text.markdown.includes("**Look downstream.**");
              await p.sheet.close();
              return ok;
            }),
          );
      });
    },
  );
}
