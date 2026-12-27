import type { z } from "zod";
import type { constitution } from "./constitution-contract.js";
import type { CardParticipant } from "./contract.js";

interface State {
  as: string;
  actorUuid?: string;
  cardOpen?: boolean;
  stayAlive?: boolean;
  isForced?: boolean;
  isForcedFailure?: boolean;
  isForcedSuccess?: boolean;
  isStandby?: boolean;
  dicePool?: {
    difficulty: number;
    threshold?: number;
    setSuccess?: boolean;
    rolledDice: { rolled: boolean; baseDie?: number; unitDie?: number }[];
  };
}

function unconfirmed(): never {
  throw Error("Constitution check unconfirmed. Review the original card in Foundry.");
}

// Both supported releases store a separate CON card but expose its dice through
// the ordinary characteristic reader only. Keep the native pool and its recorded
// threshold on an unsaved clone. The live actor's CON may have changed since.
export function constitutionSource<T>(
  m: { blind: boolean; whisper: string[]; clone(changes: object, options: { keepId: true }): T },
  state: State,
) {
  if (state.as !== "CoC7ConCheck") return;
  const { actorUuid, stayAlive, dicePool } = state;
  if (
    !actorUuid ||
    typeof stayAlive !== "boolean" ||
    state.cardOpen !== true ||
    state.isForced !== false ||
    state.isForcedFailure !== false ||
    state.isForcedSuccess !== false ||
    !dicePool ||
    dicePool.setSuccess != null ||
    ![1, 2, 3].includes(dicePool.difficulty) ||
    !Array.isArray(dicePool.rolledDice) ||
    dicePool.rolledDice.length !== 1
  )
    unconfirmed();

  const dice = dicePool.rolledDice[0];
  if (typeof dice?.rolled !== "boolean" || (state.isStandby && dice.rolled)) unconfirmed();
  const faces = [dice.baseDie, dice.unitDie];
  if (dice.rolled) {
    if (
      !Number.isInteger(dicePool.threshold) ||
      !faces.every((d) => typeof d === "number" && Number.isInteger(d) && d >= 1 && d <= 10)
    )
      unconfirmed();
  } else if (dicePool.threshold != null || faces.some((d) => d !== 0)) unconfirmed();

  const source = m.clone(
    {
      "flags.CoC7.load": {
        as: "CoC7Check",
        type: "characteristic",
        key: "con",
        actorUuid,
        dicePool,
        allowPush: false,
        appliedDevelopment: false,
        cardOpen: true,
        customFlavor: false,
        isCombat: false,
        isForced: false,
        isForcedFailure: false,
        isForcedSuccess: false,
        isStandby: !dice.rolled,
        rollMode: m.blind ? "blind" : m.whisper.length ? "gm" : "public",
        standbyRightIcon: "",
      },
    },
    { keepId: true },
  );
  return {
    source,
    confirm(participants: CardParticipant[]): z.infer<typeof constitution> {
      const [row] = participants;
      if (
        participants.length !== 1 ||
        row.actorUuid !== actorUuid ||
        row.key !== "con" ||
        row.rolled !== dice.rolled ||
        row.pushed ||
        row.threshold !== (dicePool.threshold ?? null)
      )
        unconfirmed();
      if (
        row.rolled &&
        (row.total == null ||
          !Number.isInteger(row.total) ||
          row.total < 1 ||
          row.total > 100 ||
          row.grade == null ||
          typeof row.passed !== "boolean")
      )
        unconfirmed();
      // A roll records the check only. Blind results in particular can leave
      // the sheet unchanged. Never infer a new condition from the grade.
      return { purpose: stayAlive ? "survival" : "consciousness" };
    },
  };
}
