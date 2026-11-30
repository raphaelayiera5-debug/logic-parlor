import { useEffect } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { GameId } from '../types/games';
import { soundFx } from '../utils/sound';

export type PlayableGameId = Exclude<
  GameId,
  'hub' | 'leaderboards' | 'achievements' | 'goalhistory'
>;

interface HowToPlayGuide {
  title: string;
  goal: string;
  steps: string[];
  controls: Array<{ input: string; action: string }>;
  tip: string;
}

export const HOW_TO_PLAY_GUIDES: Record<PlayableGameId, HowToPlayGuide> = {
  jigsaw: {
    title: 'Interlocking Jigsaw',
    goal: 'Assemble every interlocking puzzle piece onto the square frame to restore the full illustration.',
    steps: [
      'Choose an illustrated board and grid complexity (3×3, 4×4, or 5×5) from the controls.',
      'Drag a piece directly from the tray onto its matching spot on the board, or click a piece to select it and tap the target square.',
      'Use Guide On/Off to toggle the faint background artwork reference, or click Hint to place one piece automatically.',
    ],
    controls: [
      { input: 'Drag & Drop', action: 'Move piece directly to board slot' },
      { input: 'Click Piece + Slot', action: 'Tap-to-place alternative' },
      { input: 'Shuffle', action: 'Reorder remaining tray pieces' },
    ],
    tip: 'Start with flat-edged corner and border pieces before filling in the interior.',
  },
  sudoku: {
    title: 'Classic Sudoku',
    goal: 'Fill the 9×9 grid so every row, column, and 3×3 sub-box contains the digits 1 through 9 exactly once.',
    steps: [
      'Select Easy, Medium, or Hard difficulty in the header to generate a unique-solution board.',
      'Click any empty cell and enter a digit using the on-screen number pad or your keyboard (1–9).',
      'Toggle Notes to jot down candidate digits inside a cell without committing to a final answer.',
    ],
    controls: [
      { input: 'Keys 1–9 / Pad', action: 'Place digit or toggle pencil note' },
      { input: 'Arrow Keys', action: 'Navigate between grid cells' },
      { input: 'N / Backspace', action: 'Toggle Notes mode / Clear cell' },
    ],
    tip: 'Use pencil notes to spot naked singles—cells where only one candidate digit remains valid.',
  },
  sliding: {
    title: 'Sliding 15 Puzzle',
    goal: 'Slide numbered tiles into ascending order from top-left to bottom-right, leaving the empty space at the final corner.',
    steps: [
      'Pick Easy (3×3), Medium (4×4), or Hard (5×5) in the header.',
      'Click any tile in the same row or column as the blank gap to slide one or more tiles at once.',
      'Tiles highlight in green when positioned in their final home square.',
    ],
    controls: [
      { input: 'Click / Tap Tile', action: 'Slide tile(s) toward the empty space' },
      { input: 'Arrows / WASD', action: 'Shift an adjacent tile into the gap' },
      { input: 'Undo / Restart', action: 'Step backward or retry the same deal' },
    ],
    tip: 'Solve the top row and leftmost column completely first so the remaining grid shrinks down.',
  },
  memory: {
    title: 'Memory Pattern Recall',
    goal: 'Uncover and pair every matching emblem on the board in as few moves as possible.',
    steps: [
      'Choose a deck size (4×4, 5×4, or 6×4) from the top bar.',
      'Click two face-down cards per turn to inspect their symbols.',
      'Matching pairs remain face-up and build your streak; mismatched cards flip back over.',
    ],
    controls: [
      { input: 'Click / Tap Card', action: 'Flip card face-up' },
      { input: 'Deal New Deck', action: 'Shuffle a fresh layout anytime' },
    ],
    tip: 'Anchor card positions mentally in 2×2 quadrants to cut down repeated guesses.',
  },
  lights: {
    title: 'Lights Out Logic Matrix',
    goal: 'Turn off every illuminated amber cell across the grid to leave the entire board dark.',
    steps: [
      'Select a 4×4, 5×5, or 6×6 matrix size in the header.',
      'Clicking any cell toggles that cell and its four orthogonal neighbors (up, down, left, right).',
      'Use Optimal Hint if you get stuck to highlight a guaranteed helpful press.',
    ],
    controls: [
      { input: 'Click / Tap Cell', action: 'Flip cell and orthogonal neighbors' },
      { input: 'Optimal Hint', action: 'Mark next recommended press (HIT)' },
      { input: 'Reset Board', action: 'Return to the starting pattern' },
    ],
    tip: 'Work top-to-bottom: clear lit cells in row 1 by pressing the cells directly beneath them in row 2.',
  },
  numpus: {
    title: 'Numpus 2048',
    goal: 'Slide and merge matching powers of two until you forge the target tile (512 on Easy, 1024 on Medium, or 2048 on Hard).',
    steps: [
      'Every directional slide shifts all tiles as far as possible and spawns a new 2 or 4 tile.',
      'When two identical numbers collide during a slide, they merge into their sum.',
      'Avoid filling all 16 squares with no adjacent matching numbers left.',
    ],
    controls: [
      { input: 'Arrows / WASD', action: 'Slide entire board in a direction' },
      { input: 'Swipe / D-Pad', action: 'Touch swipe or click directional pad' },
      { input: 'Undo', action: 'Revert your previous move' },
    ],
    tip: 'Keep your highest-value tile anchored in a corner and build descending chains along that edge.',
  },
  tetri: {
    title: 'Tetri Block Stack',
    goal: 'Rotate and place falling blocks to complete full horizontal rows before the stack reaches the top.',
    steps: [
      'Choose Easy, Medium, or Hard starting drop speed in the header.',
      'Completed horizontal rows clear immediately and award bonus points for multi-line clears.',
      'Use the Hold slot to bank an awkward piece for a better opening later.',
    ],
    controls: [
      { input: 'Left / Right (A/D)', action: 'Shift falling block horizontally' },
      { input: 'Up (W) / Down (S)', action: 'Rotate clockwise / Soft drop' },
      { input: 'Space / C / P', action: 'Hard drop / Hold piece / Pause' },
    ],
    tip: 'Keep the skyline relatively flat and save the vertical I-piece to clear four lines at once.',
  },
  sorting: {
    title: 'Token Sorting Problem',
    goal: 'Group matching color-and-letter tokens so every filled stack contains 4 identical tokens.',
    steps: [
      'Click a stack to lift its top token, then click a destination stack to drop it.',
      'You can only place tokens onto an empty stack or on top of a matching letter with room left.',
      'Consecutive matching top tokens move together automatically when space allows.',
    ],
    controls: [
      { input: 'Click Stack', action: 'Select source stack or drop token' },
      { input: 'Extra Stack', action: 'Add one emergency buffer stack per deal' },
      { input: 'Undo / Hint', action: 'Reverse last move or preview a legal move' },
    ],
    tip: 'Keep at least one empty buffer stack open whenever possible to avoid deadlocks.',
  },
  traffic: {
    title: 'Traffic Jam Sort Out & Vehicle Simulation',
    goal: 'Clear the red sports car out of the 6×6 parking jam, or switch to Intersection Sim to manage 4-way traffic signals without gridlock.',
    steps: [
      'Jam Escape: Drag vehicles along their lane (horizontal cars move left/right; vertical cars and buses move up/down) to open Row 2 to the EXIT gate.',
      'Use Optimal Hint or Simulate Clear in Jam Escape to preview or watch the solver sort out the jam.',
      'Intersection Sim: Switch between North–South Green and East–West Green phases to clear incoming vehicle waves before any queue hits the gridlock limit.',
    ],
    controls: [
      { input: 'Drag / Arrows', action: 'Slide vehicles in Jam Escape' },
      { input: 'Spacebar', action: 'Switch traffic light phase in Sim mode' },
      { input: 'Mode Toggle', action: 'Switch Jam Escape & Intersection Sim' },
    ],
    tip: 'In Jam Escape, work backward from the cars directly blocking row 2. In Sim mode, switch phases early when a cross-lane queue reaches 4+ cars.',
  },
  drive: {
    title: 'Car Racing & Bus Simulation',
    goal: 'Win the multi-lap Grand Prix circuit against rival racers in Car Racing, or complete every scheduled city transit stop on time with high passenger comfort in Bus Route Sim.',
    steps: [
      'Car Racing: Steer through corners, keep tires on the asphalt to avoid grass drag, use Nitro Boost on straights, and finish all laps ahead of the 3 rival racers.',
      'Bus Route Sim: Accelerate smoothly down the avenue, change lanes to pass slower traffic or align with curbside bus bays, and obey red traffic signals.',
      'At each yellow Bus Stop bay, brake to a full stop inside the zone and press Space (Open Doors) to board waiting passengers before closing doors and departing.',
    ],
    controls: [
      { input: 'W / Up · S / Down', action: 'Accelerate / Brake & Reverse' },
      { input: 'A / Left · D / Right', action: 'Steer (Race) / Change Lane (Bus)' },
      { input: 'Spacebar', action: 'Nitro Boost (Race) / Toggle Bus Doors' },
    ],
    tip: 'Brake smoothly before sharp hairpins and bus stops—gentle deceleration keeps your speed lines clean and passenger comfort high.',
  },
  chess: {
    title: 'Parlor Chess',
    goal: 'Checkmate the opponent king while protecting your own, either against the built-in tactical Bot or in 2-Player Pass & Play.',
    steps: [
      'Choose vs Bot (Easy, Medium, or Hard) or 2 Players in the header, and pick whether to play White or Black.',
      'Click any of your pieces to reveal legal destination dots and capture rings, then click a highlighted square to move.',
      'Full tournament rules apply: castling, en passant captures, pawn promotion (choose Q/R/B/N), threefold repetition, and stalemate detection.',
    ],
    controls: [
      { input: 'Click Piece + Square', action: 'Select piece and make legal move' },
      { input: 'Undo / Hint', action: 'Step back a turn or view engine move' },
      { input: 'Flip Board', action: 'Rotate board view 180 degrees' },
    ],
    tip: 'Control the four central squares (d4, d5, e4, e5) early, develop knights and bishops before launching attacks, and castle to safeguard your king.',
  },
  colorlink: {
    title: 'Color Link',
    goal: 'Connect every matching color-and-letter pair with continuous non-crossing pipes while covering 100% of the board squares.',
    steps: [
      'Choose 5×5 Easy, 6×6 Medium, or 7×7 Hard in the header to pick your grid size.',
      'Click and drag from any lettered circle node (or continue from an existing pipe tip) across orthogonal squares toward its matching twin.',
      'Drag backward along your own line to retract, or cross over another color’s line to trim it and reroute.',
    ],
    controls: [
      { input: 'Click & Drag', action: 'Draw continuous path between twin circles' },
      { input: 'Drag Back / Tap Node', action: 'Retract segments or restart a channel' },
      { input: 'Hint / Clear', action: 'Auto-solve one channel or reset all pipes' },
    ],
    tip: 'Route corner-hugging endpoints along the outer walls first so interior squares stay open for remaining bridges.',
  },
};

interface HowToPlayButtonProps {
  soundEnabled: boolean;
  onOpen: () => void;
}

export function HowToPlayButton({ soundEnabled, onOpen }: HowToPlayButtonProps) {
  return (
    <button
      type="button"
      onClick={() => {
        soundFx.click(soundEnabled);
        onOpen();
      }}
      className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg border border-slate-200 bg-[#F6F4EF] hover:bg-[#EAE6DC] text-slate-600 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-800"
      aria-label="How to Play"
      title="How to Play"
    >
      <HelpCircle className="w-4 h-4" />
    </button>
  );
}

interface HowToPlayModalProps {
  gameId: PlayableGameId;
  open: boolean;
  onClose: () => void;
}

export function HowToPlayModal({
  gameId,
  open,
  onClose,
}: HowToPlayModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const guide = HOW_TO_PLAY_GUIDES[gameId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              How to Play
            </p>
            <h2
              id="how-to-play-title"
              className="font-display text-xl font-semibold text-slate-900 mt-0.5"
            >
              {guide.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer shrink-0"
            aria-label="Close instructions"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Objective */}
        <div className="space-y-1">
          <h3 className="text-xs font-semibold text-slate-900">Objective</h3>
          <p className="text-sm text-slate-600 leading-relaxed">{guide.goal}</p>
        </div>

        {/* Steps */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900">Rules</h3>
          <ol className="space-y-2 text-sm text-slate-700 leading-relaxed">
            {guide.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-emerald-800 pt-0.5 shrink-0 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Controls */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-900">Controls</h3>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-[#F6F4EF]/60">
            {guide.controls.map((ctrl) => (
              <div
                key={ctrl.input}
                className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs"
              >
                <span className="font-mono font-semibold text-slate-900 shrink-0">
                  {ctrl.input}
                </span>
                <span className="text-slate-600 text-right">{ctrl.action}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Strategy Tip */}
        <div className="p-3.5 bg-[#F6F4EF] border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed">
          <strong className="text-slate-900">Tip:</strong> {guide.tip}
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
