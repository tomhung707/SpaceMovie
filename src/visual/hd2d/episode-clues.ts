import type { Hd2dStageProps } from '../../../contracts/visual.types.ts';
import { add } from './blocks.ts';
import type { Vec3 } from './scene-types.ts';

export type PropAsset = Hd2dStageProps['visualRegistry']['props'][number];
export type StageProp = { key: string; at: Vec3; asset: PropAsset; state?: string };
type Shot = Hd2dStageProps['shot'];

// The existing continuity states distinguish these story beats from ordinary instances of the same props.
export function clueStaging({ editing, entryState, exitState }: Shot) {
  const v2 = Boolean(editing);
  return {
    anomaly: entryState === 'compass_anomaly_at_porch' || v2 && exitState === 'compass_anomaly_alert',
    knock: entryState === 'knock_and_reply_knock' || v2 && exitState === 'reply_knock_heard',
    threshold: v2 && entryState === 'reply_knock_heard',
    porchExit: entryState === 'chasing_outside' || v2 && exitState === 'chasing_to_ruins',
    ledger: entryState === 'reading_wet_ink' || entryState === 'ledger_closeup' || entryState === 'compass_on_ledger'
      || v2 && (exitState === 'corner_table_focused' || exitState === 'wet_ink_found'),
    compassOnLedger: entryState === 'compass_on_ledger',
    carryWick: exitState === 'figure_places_wick',
    placeWick: entryState === 'dry_wick_placed',
    chestSolve: entryState === 'chest_puzzle_solved',
    chestConfirm: entryState === 'seal_matched',
    hoodReveal: entryState === 'hood_removed_reveal',
    hoodDrop: v2 && exitState === 'hood_dropped_anh_thu',
    revealConversation: entryState === 'twist_revealed',
    routeMap: entryState === 'series_bridge_insert' || v2 && exitState === 'north_map_locked',
    chestCompass: v2 && exitState === 'chest_unlocked',
    stashMap: v2 && exitState === 'flashback2_end',
  };
}

export const flatCompassPitch = -Math.PI / 2;
export const openChestKeyGrip: Vec3 = [0,.43,.435];

export function cinematicContactOffset(kind: string, anchor: string): Vec3 | undefined {
  // Map V2's semantic contact names to points on the existing props.
  if (kind === 'wooden-door' && anchor === 'handle') return [.49,1.31,.18];
  if (kind === 'book' && anchor === 'spine') return [0,.115,.17];
  if (kind === 'chest' && anchor === 'lock') return [0,.84,.43];
  return undefined;
}

export function stageClueProps(props: StageProp[], cues: ReturnType<typeof clueStaging>, edited: boolean) {
  const book = props.find(({ asset, state }) => asset.kind === 'book' && (state === 'open' || edited && state === 'open-map'));
  const compass = props.find(({ asset }) => asset.kind === 'compass');
  const table = edited && props.find(({ asset }) => asset.kind === 'table-chair');
  const lamp = props.find(({ asset }) => asset.kind === 'lantern');
  if (table) {
    // Set props authored at desk height on the modeled tabletop, clear of its edges.
    for (const prop of [book,lamp]) {
      if (prop && Math.abs(prop.at[1]-table.at[1]-.78) < .03) {
        const x = Math.max(table.at[0]+.03,Math.min(table.at[0]+.84,prop.at[0]));
        prop.at = [x,table.at[1]+1.132,prop.at[2]];
      }
    }
  }
  if (book?.state === 'open-map') book.state = 'route-map';
  if (book && cues.ledger) {
    book.state = 'ledger';
    if (lamp && Math.abs(lamp.at[0]-book.at[0]) < .72) lamp.at = [book.at[0]+.74,lamp.at[1],lamp.at[2]-.13];
    if (compass && cues.compassOnLedger) {
      compass.at = add(book.at,[.62,.044,.20]);
    }
  }
  if (book && compass && cues.routeMap) {
    book.state = 'route-map';
    book.at = add(book.at,[0,0,.29]);
    // The compass sits on the right page. The book stays in TomHung's hand.
    compass.at = add(book.at,[.25,.16,.19]);
    compass.state = 'north';
  }
}

const spokenActionStates = new Set([
  'compass_anomaly_alert', 'entered_inn_with_warning', 'asked_about_corner_table',
  'central_mystery_stated', 'asks_past_incident', 'flashback1_cue', 'gatekeeper_fear_explained',
  'wet_ink_found', 'cloaked_figure_spotted', 'standoff_initiated', 'chest_guarded',
  'compass_shown_peacefully', 'lantern_reawakened', 'dawn_departure_ready',
]);

export function idleSpeaker(shot: Shot, action: string, actorId: string) {
  if (action === 'talk') return true;
  // The V2 continuity states identify authored on-screen dialogue during another action.
  // CompiledShot does not carry the speaker or distinguish narration from dialogue captions.
  if (shot.editing && actorId === shot.character && spokenActionStates.has(shot.exitState ?? '')) return true;
  if (action !== 'idle' || actorId !== shot.character) return false;
  return ['innkeeper_calming','noticing_tomhung_compass','relieved_smile','next_target_locked'].includes(shot.entryState ?? '');
}
