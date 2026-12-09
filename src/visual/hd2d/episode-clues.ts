import type { Hd2dStageProps } from '../../../contracts/visual.types.ts';
import { add } from './blocks.ts';
import type { Vec3 } from './scene-types.ts';

export type PropAsset = Hd2dStageProps['visualRegistry']['props'][number];
export type StageProp = { key: string; at: Vec3; asset: PropAsset; state?: string };
type Shot = Hd2dStageProps['shot'];

// The existing continuity states distinguish these story beats from ordinary instances of the same props.
export function clueStaging({ entryState, exitState }: Shot) {
  return {
    anomaly: entryState === 'compass_anomaly_at_porch',
    knock: entryState === 'knock_and_reply_knock',
    porchExit: entryState === 'chasing_outside',
    ledger: entryState === 'reading_wet_ink' || entryState === 'ledger_closeup' || entryState === 'compass_on_ledger',
    compassOnLedger: entryState === 'compass_on_ledger',
    carryWick: exitState === 'figure_places_wick',
    placeWick: entryState === 'dry_wick_placed',
    chestSolve: entryState === 'chest_puzzle_solved',
    chestConfirm: entryState === 'seal_matched',
    hoodReveal: entryState === 'hood_removed_reveal',
    revealConversation: entryState === 'twist_revealed',
    routeMap: entryState === 'series_bridge_insert',
  };
}

export const flatCompassPitch = -Math.PI / 2;
export const openChestKeyGrip: Vec3 = [0,.43,.435];

export function stageClueProps(props: StageProp[], cues: ReturnType<typeof clueStaging>) {
  const book = props.find(({ asset, state }) => asset.kind === 'book' && state === 'open');
  const compass = props.find(({ asset }) => asset.kind === 'compass');
  if (book && cues.ledger) {
    book.state = 'ledger';
    const lamp = props.find(({ asset }) => asset.kind === 'lantern');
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

export function idleSpeaker(shot: Shot, action: string, actorId: string) {
  if (action === 'talk') return true;
  if (action !== 'idle' || actorId !== shot.character) return false;
  // Compiled shots retain the performance state, but do not expose their VO span or speaker.
  return ['innkeeper_calming','noticing_tomhung_compass','relieved_smile','next_target_locked'].includes(shot.entryState ?? '');
}
