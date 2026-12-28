---
name: vehicles
description: Drive, race, chase, ram or resolve vehicle damage.
---

# Handle vehicles and pursuits

Use with `dungeon-crawler-carl`. For advice stay offline. Confirm the active system and profile. Use the exact subject and current revision. Check the sheet and original card before resuming an uncertain step. Never replay to recover a result.

## Vehicles and pursuits

On Carl 2.0.0 the native sheet uses a different Speed scale, ram dice and Health Bar. Confirm driverUuid, actual Move in feet and crew. For drive specify maneuver. Use stop for consequential braking and provide move. Other consequential maneuvers use an unopposed Driving check with optional GM difficulty. Supply external advantage and disadvantage counts on core vehicle checks. The driver’s untrained penalty is automatic. For race provide move, track placements across legs and use final-leg placement to break total ties. For an opposed foot chase use chase true with opponent. Use the same stat for the quarry and the chaser’s skill. Both Move bonuses are included. Track Ground separately from race placement.

For ram confirm targetEvade and move. Only after a hit use ramDamage with confirmedHit true and the same Move, driver and vehicle. When available pass the original core `ramMessageUuid` on `ramDamage`. Check the exact vehicle and audience. The title and die cannot prove the hit, Move or driver. Record both message references privately. On interruption inspect the known ram and impact cards separately with `inspect_carl_card`, the vehicle’s `subjectUuid` and each `messageUuid`. Reserve `replacementUuid` for rerolls. Confirm the link with the GM. Resolve size, self damage, passenger DR, direction, speed loss and explosion separately. Track ten slots at size points per slot in a GM record. Vehicle cards do not move tokens or change health. Only when the GM explicitly chooses sheet conventions use nativeRules true on vehicle rolls or nativeVehicle true on ordinary vehicle health changes. Never apply both paths.
