// Only confirmed duplicate rows for the same artist and edition have a successor.
const sunThunder = new Map([
  ['2026-08-27-SunStage-avantasia-6', '2026-08-29-SunStage-avantasia-3'],
  ['2026-08-27-SunStage-soen-7', '2026-08-29-SunStage-soen-4'],
  ['2026-08-27-SunStage-lordi-8', '2026-08-28-SunStage-lordi-4'],
  ['2026-08-27-SunStage-primalfear-9', '2026-08-29-SunStage-primalfear-2'],
  ['2026-08-27-SunStage-destruction-10', '2026-08-28-SunStage-destruction-3'],
  ['2026-08-27-SunStage-gaerea-11', '2026-08-28-SunStage-gaerea-5'],
  ['2026-08-27-SunStage-allformetal-12', '2026-08-28-SunStage-allformetal-2'],
  ['2026-08-27-SunStage-calvalouise-13', '2026-08-29-SunStage-calvalouise-1'],
  ['2026-08-27-SunStage-vendettafm-16', '2026-08-28-SunStage-vendettafm-1'],
  ['2026-08-27-SunStage-sovengar-17', '2026-08-28-SunStage-sovengar-0'],
  ['2026-08-27-SunStage-nefarious-18', '2026-08-29-SunStage-nefarious-0'],
]);

export function currentActId(editionId: string, id: string) {
  return editionId === 'sun-thunder-fest-2026' ? sunThunder.get(id) ?? id : id;
}
