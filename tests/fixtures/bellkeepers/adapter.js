import { contract } from "./contract.js";
import { exclusive } from "../../module/session.js";

// Deliberately no Actor, combat, dice, HP or turn model. The tower belongs
// to the fake world. A continuation exists only during this activation.
let ticket;
export const adapter = {
  contract, profile: () => ({ tower: "west" }),
  start(dispose) {
    const hook = Hooks.on("towerChange", () => { ticket = undefined; });
    dispose(() => { ticket = undefined; Hooks.off("towerChange", hook); });
  },
  run(op, input, valid) {
    return exclusive("tower", async () => {
      const t = game.tower;
      const { keeper, revision } = input;
      if (!op.readOnly && (revision !== t.revision || !valid())) throw Error("Stale tower");
      const eligible = () => !t.spent.has(keeper) && t.bag.length && !t.draw;
      if (op.id === "bellkeepers.draw") {
        if (!eligible()) throw Error("Cannot draw");
        t.draw = { from: keeper, color: t.bag.shift() };
        t.revision++;
        ticket = crypto.randomUUID();
        if (t.interrupt) throw Error("Unknown outcome. Inspect tower before continuing.");
      } else if (!op.readOnly) {
        if (!ticket || input.ticket !== ticket || !t.draw) throw Error("Expired ticket");
        if (op.id === "bellkeepers.offer") {
          if (t.draw.from !== keeper || keeper === input.to || t.draw.to) throw Error("Wrong keeper");
          t.draw.to = input.to;
          ticket = crypto.randomUUID();
        } else {
          if (t.draw.to !== keeper || t.spent.has(t.draw.from) || t.spent.has(keeper)) throw Error("Ineligible");
          t.spent.add(t.draw.from);
          if (t.draw.color === "blue") t.bell = keeper;
          t.draw = ticket = undefined;
        }
        t.revision++;
      }
      const involved = t.draw && [t.draw.from, t.draw.to].includes(keeper);
      return { revision: t.revision, remaining: t.bag.length,
        ...(involved && { color: t.draw.color, ticket }),
        actions: [...(eligible() ? ["draw"] : []), ...(t.bell === keeper ? ["ring"] : []),
          ...(t.draw?.to === keeper && ticket ? ["accept"] : [])] };
    });
  }
};
