import { useEffect, useState, type RefObject } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Sparkles,
  X,
} from 'lucide-react';
import type { PlayableGameId } from './HowToPlayModal';
import { soundFx } from '../utils/sound';

type TourZone = 'board' | 'header';

interface InteractiveControlSpec {
  id: string;
  keyLabel: string;
  action: string;
  matchKeys?: string[];
}

interface GameTourSpec {
  title: string;
  subtitle: string;
  objectiveHeadline: string;
  objectiveDetail: string;
  winCondition: string;
  controlsHeadline: string;
  controlsDetail: string;
  interactiveControls: InteractiveControlSpec[];
  headerHeadline: string;
  headerDetail: string;
  proTip: string;
}

export const QUICK_START_TOURS: Record<PlayableGameId, GameTourSpec> = {
  chess: {
    title: 'Parlor Chess',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Checkmate the Opponent King',
    objectiveDetail:
      'Command your pieces across the 8×8 board to trap the rival king under attack with no legal escape. Full FIDE rules apply, including castling, en passant, and pawn promotion.',
    winCondition: 'Win by delivering checkmate in as few moves as possible.',
    controlsHeadline: 'Select & Move Pieces',
    controlsDetail:
      'Click any of your pieces to reveal legal destination dots and capture rings, then click a highlighted square to move. Try testing the key controls below:',
    interactiveControls: [
      {
        id: 'select',
        keyLabel: 'Click Piece',
        action: 'Show legal moves & capture rings',
      },
      {
        id: 'undo',
        keyLabel: 'Undo / Hint',
        action: 'Step back a turn or view engine move',
      },
      {
        id: 'flip',
        keyLabel: 'Flip Board',
        action: 'Switch perspective anytime',
      },
    ],
    headerHeadline: 'Switch Modes, Sides & Bot Skill',
    headerDetail:
      'Use the header bar above to toggle between vs Bot and 2-Player Pass & Play, pick White or Black, and adjust Bot Level (Easy, Medium, or Hard). Click the ? button anytime for full rules.',
    proTip: 'Develop knights and bishops toward the center and castle early to keep your king safe.',
  },
  jigsaw: {
    title: 'Interlocking Jigsaw',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Restore the Complete Artwork',
    objectiveDetail:
      'Fit every interlocking puzzle piece from the side tray onto its matching spot inside the framed canvas until the entire illustration locks cleanly into place.',
    winCondition: 'Complete all pieces to record your fastest solve time.',
    controlsHeadline: 'Drag, Drop, or Tap to Place',
    controlsDetail:
      'Drag pieces directly onto the board or select one and tap its target slot. Preview the helper tools below:',
    interactiveControls: [
      {
        id: 'drag',
        keyLabel: 'Drag & Drop',
        action: 'Snap piece directly into slot',
      },
      {
        id: 'guide',
        keyLabel: 'Guide On/Off',
        action: 'Toggle faint background reference',
      },
      {
        id: 'hint',
        keyLabel: 'Hint',
        action: 'Auto-place one remaining piece',
      },
    ],
    headerHeadline: 'Pick Artworks & Grid Complexity',
    headerDetail:
      'Switch between curated illustrations and choose 3×3, 4×4, or 5×5 piece counts in the header bar above. Press ? whenever you want a refresher.',
    proTip: 'Anchor flat-edged corner pieces first, then link border edges before filling the center.',
  },
  sudoku: {
    title: 'Classic Sudoku',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Complete Every Row, Column & 3×3 Box',
    objectiveDetail:
      'Fill every blank cell with digits 1–9 so each row, column, and 3×3 sub-grid contains all nine numbers without repeats.',
    winCondition: 'Solve the full 9×9 grid with zero conflicts.',
    controlsHeadline: 'Number Pad & Pencil Notes',
    controlsDetail:
      'Select any empty square and enter digits with your keyboard or on-screen pad. Test the primary shortcuts below:',
    interactiveControls: [
      {
        id: 'digits',
        keyLabel: '1 – 9',
        action: 'Place digit or pencil candidate',
        matchKeys: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
      },
      {
        id: 'notes',
        keyLabel: 'N',
        action: 'Toggle Pencil Notes mode',
        matchKeys: ['n', 'N'],
      },
      {
        id: 'arrows',
        keyLabel: 'Arrows',
        action: 'Navigate between grid cells',
        matchKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
      },
    ],
    headerHeadline: 'Adjust Puzzle Difficulty',
    headerDetail:
      'Choose Easy, Medium, or Hard in the header bar to generate a fresh unique-solution board. Check the ? button anytime for strategy tips.',
    proTip: 'Use Notes mode to mark candidates and spot cells where only one digit fits.',
  },
  sliding: {
    title: 'Sliding 15 Puzzle',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Order Tiles Sequentially',
    objectiveDetail:
      'Slide numbered tiles into ascending order from top-left to bottom-right, leaving the empty gap in the bottom-right corner. Green tiles are already home.',
    winCondition: 'Arrange all tiles in order using as few moves as possible.',
    controlsHeadline: 'Slide Single or Multi-Tile Rows',
    controlsDetail:
      'Click any tile aligned with the empty space to slide whole lines at once, or nudge tiles with keyboard keys:',
    interactiveControls: [
      {
        id: 'click',
        keyLabel: 'Click Tile',
        action: 'Slide aligned tile(s) into gap',
      },
      {
        id: 'wasd',
        keyLabel: 'Arrows / WASD',
        action: 'Shift adjacent tile into gap',
        matchKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'],
      },
      {
        id: 'undo',
        keyLabel: 'Undo',
        action: 'Revert previous slide',
      },
    ],
    headerHeadline: 'Select Board Dimensions',
    headerDetail:
      'Switch between Easy (3×3), Medium (4×4), and Hard (5×5) grids in the header above to scale the challenge.',
    proTip: 'Lock the top row and leftmost column into place first to simplify the rest of the board.',
  },
  memory: {
    title: 'Memory Pattern Recall',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Match All Emblem Pairs',
    objectiveDetail:
      'Flip two face-down cards each turn to uncover matching botanical and celestial symbols until every pair on the board is revealed.',
    winCondition: 'Clear the entire deck in the fewest total moves.',
    controlsHeadline: 'Flip & Pair Cards',
    controlsDetail:
      'Click or tap two cards to inspect them. Mismatches flip back over while matches stay locked face-up:',
    interactiveControls: [
      {
        id: 'flip',
        keyLabel: 'Tap Card',
        action: 'Reveal hidden emblem',
      },
      {
        id: 'deal',
        keyLabel: 'Deal New Deck',
        action: 'Shuffle a fresh layout anytime',
      },
    ],
    headerHeadline: 'Choose Deck Size',
    headerDetail:
      'Pick 4×4 (8 pairs), 5×4 (10 pairs), or 6×4 (12 pairs) from the header bar above. Open ? anytime to review rules.',
    proTip: 'Group your mental map into 2×2 corners so you remember symbol spots after the first peek.',
  },
  lights: {
    title: 'Lights Out Logic Matrix',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Extinguish Every Lit Cell',
    objectiveDetail:
      'Press illuminated amber cells to toggle them off. Each press flips that cell AND its four orthogonal neighbors (up, down, left, right).',
    winCondition: 'Leave every cell dark across the entire grid.',
    controlsHeadline: 'Toggle Cross Patterns & Hints',
    controlsDetail:
      'Click directly on cells or rely on Optimal Hint when a parity puzzle gets tricky:',
    interactiveControls: [
      {
        id: 'cell',
        keyLabel: 'Click Cell',
        action: 'Toggle cell + 4 orthogonal neighbors',
      },
      {
        id: 'hint',
        keyLabel: 'Optimal Hint',
        action: 'Highlight guaranteed next press',
      },
      {
        id: 'reset',
        keyLabel: 'Reset Board',
        action: 'Restart current pattern from zero moves',
      },
    ],
    headerHeadline: 'Change Matrix Grid Size',
    headerDetail:
      'Toggle between 4×4, 5×5, and 6×6 matrices in the top bar above. Each board is guaranteed solvable.',
    proTip: 'Chase lights top-to-bottom: clear row 1 by clicking the cells directly underneath in row 2.',
  },
  numpus: {
    title: 'Numpus 2048',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Merge Powers of Two',
    objectiveDetail:
      'Slide numbered tiles together so matching pairs combine into their sum (2 + 2 = 4, up to 512, 1024, or 2048) before the board fills up.',
    winCondition: 'Reach the target tile (512 / 1024 / 2048) and chase high scores.',
    controlsHeadline: 'Directional Slides & Undo',
    controlsDetail:
      'Every directional press shifts the whole board at once. Try testing your slide keys below:',
    interactiveControls: [
      {
        id: 'move',
        keyLabel: 'Arrows / WASD',
        action: 'Slide & merge all tiles',
        matchKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'],
      },
      {
        id: 'swipe',
        keyLabel: 'Swipe / D-Pad',
        action: 'Touch-friendly board sliding',
      },
      {
        id: 'undo',
        keyLabel: 'Undo',
        action: 'Step back from a mis-slide',
      },
    ],
    headerHeadline: 'Choose Target Tile Milestone',
    headerDetail:
      'Select Easy (512), Medium (1024), or Hard (2048) in the header above to set your target milestone.',
    proTip: 'Keep your largest tile anchored in one corner and build descending chains along that edge.',
  },
  tetri: {
    title: 'Tetri Block Stack',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Complete Horizontal Rows',
    objectiveDetail:
      'Rotate and position falling polyomino blocks to form solid horizontal lines. Completed rows clear instantly and award multi-line combo bonuses.',
    winCondition: 'Survive rising drop speeds and maximize your score.',
    controlsHeadline: 'Steer, Rotate & Hard Drop',
    controlsDetail:
      'Use crisp keyboard controls or the on-screen touch pad to place pieces quickly. Test the keys below:',
    interactiveControls: [
      {
        id: 'lr',
        keyLabel: 'A / D · Left / Right',
        action: 'Shift falling block horizontally',
        matchKeys: ['ArrowLeft', 'ArrowRight', 'a', 'd'],
      },
      {
        id: 'rot',
        keyLabel: 'W / Up · S / Down',
        action: 'Rotate clockwise / Soft drop',
        matchKeys: ['ArrowUp', 'ArrowDown', 'w', 's'],
      },
      {
        id: 'drop',
        keyLabel: 'Space / C',
        action: 'Hard drop / Hold piece',
        matchKeys: [' ', 'c', 'C'],
      },
    ],
    headerHeadline: 'Set Starting Drop Speed',
    headerDetail:
      'Pick Easy, Medium, or Hard starting gravity in the header bar above, and check the Next & Hold queues to plan ahead.',
    proTip: 'Keep your skyline flat and save the long vertical bar to clear four lines at once.',
  },
  sorting: {
    title: 'Token Sorting Problem',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Group Matching Tokens by Stack',
    objectiveDetail:
      'Move color-coded letter tokens between vertical stacks until every occupied column holds 4 identical tokens.',
    winCondition: 'Sort every token group cleanly in the fewest moves.',
    controlsHeadline: 'Lift, Drop & Buffer',
    controlsDetail:
      'Only matching top tokens or empty stacks accept drops. Consecutive matching tokens move together automatically:',
    interactiveControls: [
      {
        id: 'stack',
        keyLabel: 'Click Stack',
        action: 'Lift top token(s) or drop into target',
      },
      {
        id: 'extra',
        keyLabel: 'Extra Stack',
        action: 'Add one emergency buffer stack',
      },
      {
        id: 'hint',
        keyLabel: 'Undo / Hint',
        action: 'Backtrack or preview a legal move',
      },
    ],
    headerHeadline: 'Scale Color Count & Stack Depth',
    headerDetail:
      'Choose Easy, Medium, or Hard in the header above to adjust how many token families appear on the board.',
    proTip: 'Protect at least one empty buffer stack so you never trap mismatched colors underneath.',
  },
  traffic: {
    title: 'Traffic Jam & Intersection Sim',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Clear Gridlock & Manage Signals',
    objectiveDetail:
      'In Jam Escape, slide vehicles along their lanes to free the red car out Row 2. In Intersection Sim, switch 4-way traffic lights to clear vehicle waves without gridlock.',
    winCondition: 'Reach the EXIT gate in fewest moves, or survive full Sim waves.',
    controlsHeadline: 'Slide Lanes or Toggle Signals',
    controlsDetail:
      'Drag cars horizontally/vertically in Jam Escape, or tap Spacebar to cycle signals in Intersection Sim:',
    interactiveControls: [
      {
        id: 'drag',
        keyLabel: 'Drag / Arrows',
        action: 'Slide vehicles in Jam Escape',
        matchKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
      },
      {
        id: 'space',
        keyLabel: 'Spacebar',
        action: 'Switch green signal phase (Sim mode)',
        matchKeys: [' '],
      },
      {
        id: 'solve',
        keyLabel: 'Simulate Clear',
        action: 'Watch optimal solver clear the jam',
      },
    ],
    headerHeadline: 'Switch Jam Escape & Intersection Sim',
    headerDetail:
      'Use the mode toggle in the header above to switch between puzzle solving and live traffic simulation, plus Easy / Medium / Hard difficulty.',
    proTip: 'In Sim mode, flip signals proactively whenever a waiting red-light queue hits 4+ vehicles.',
  },
  drive: {
    title: 'Car Racing & Bus Simulation',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Win Apex Circuit or Complete the Bus Route',
    objectiveDetail:
      'In Car Racing, overtake 3 AI rivals across multi-lap Apex Circuit using clean apexes and Nitro Boost. In Bus Route Sim, stop cleanly inside yellow curbside bays to board passengers.',
    winCondition: 'Cross the finish line first in Racing, or serve all stops smoothly.',
    controlsHeadline: 'Throttle, Steer, Nitro & Doors',
    controlsDetail:
      'Use WASD / Arrow keys (or the touch pedals on screen) and Spacebar for Nitro / Bus Doors. Test your driving keys below:',
    interactiveControls: [
      {
        id: 'gas',
        keyLabel: 'W / S · Up / Down',
        action: 'Accelerate / Brake & Reverse',
        matchKeys: ['w', 's', 'ArrowUp', 'ArrowDown'],
      },
      {
        id: 'steer',
        keyLabel: 'A / D · Left / Right',
        action: 'Steer (Race) / Change Lane (Bus)',
        matchKeys: ['a', 'd', 'ArrowLeft', 'ArrowRight'],
      },
      {
        id: 'space',
        keyLabel: 'Spacebar',
        action: 'Nitro Boost (Race) / Bus Doors (Bus)',
        matchKeys: [' '],
      },
    ],
    headerHeadline: 'Toggle Car Racing & Bus Route Sim',
    headerDetail:
      'Switch between Car Racing and Bus Route Sim in the header above, and pick Easy, Medium, or Hard to tune lap count, AI speed, and route length.',
    proTip: 'Keep tires off the grass on tight bends, and brake smoothly inside yellow Bus Stop bays before opening doors.',
  },
  colorlink: {
    title: 'Color Link',
    subtitle: 'First-Time Quick Start',
    objectiveHeadline: 'Link Matching Channels Across Every Cell',
    objectiveDetail:
      'Draw continuous orthogonal paths connecting each matching pair of lettered circles without crossing other pipes, filling 100% of the grid.',
    winCondition:
      'Connect every channel pair with full board coverage in as few moves as possible.',
    controlsHeadline: 'Click & Drag Smooth Paths',
    controlsDetail:
      'Press on any colored circle and drag smoothly across adjacent squares to draw. Test the primary interactions below:',
    interactiveControls: [
      {
        id: 'draw',
        keyLabel: 'Click & Drag',
        action: 'Extend or backtrack a channel pipe',
      },
      {
        id: 'trim',
        keyLabel: 'Cross Pipe',
        action: 'Trim an obstructing channel to reroute',
      },
      {
        id: 'hint',
        keyLabel: 'Hint / Clear',
        action: 'Auto-link a channel or reset the board',
      },
    ],
    headerHeadline: 'Select Grid Complexity',
    headerDetail:
      'Toggle between 5×5 Easy, 6×6 Medium, and 7×7 Hard in the header above. Click ? anytime to review rules.',
    proTip:
      'Channels forced along outer perimeter edges usually have only one clean route—solve those first!',
  },
};

interface QuickStartTourProps {
  gameId: PlayableGameId;
  open: boolean;
  soundEnabled: boolean;
  containerRef: RefObject<HTMLDivElement | null>;
  onComplete: (gameId: PlayableGameId) => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function QuickStartTour({
  gameId,
  open,
  soundEnabled,
  containerRef,
  onComplete,
}: QuickStartTourProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [testedIds, setTestedIds] = useState<string[]>([]);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  const tour = QUICK_START_TOURS[gameId];

  // Reset step & tested controls whenever opening for a game
  useEffect(() => {
    if (open) {
      setStep(0);
      setTestedIds([]);
    }
  }, [gameId, open]);

  // Measure target zone (board vs header) inside containerRef
  useEffect(() => {
    if (!open) return;

    const targetZone: TourZone = step === 2 ? 'header' : 'board';

    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      const root = containerRef.current;
      const gameWrapper = root?.firstElementChild as HTMLElement | null;
      if (!gameWrapper) {
        setSpotlightRect(null);
        return;
      }

      const targetEl =
        targetZone === 'header'
          ? (gameWrapper.children[0] as HTMLElement | undefined)
          : (gameWrapper.children[1] as HTMLElement | undefined) || gameWrapper;

      if (!targetEl) {
        setSpotlightRect(null);
        return;
      }

      const rect = targetEl.getBoundingClientRect();
      const pad = 8;
      setSpotlightRect({
        top: Math.max(8, rect.top - pad),
        left: Math.max(8, rect.left - pad),
        width: Math.min(vw - 16, rect.width + pad * 2),
        height: Math.min(vh - 16, rect.height + pad * 2),
      });
    };

    // Scroll highlighted zone gently into view on step transitions
    const root = containerRef.current;
    const gameWrapper = root?.firstElementChild as HTMLElement | null;
    const targetEl =
      targetZone === 'header'
        ? (gameWrapper?.children[0] as HTMLElement | undefined)
        : (gameWrapper?.children[1] as HTMLElement | undefined);
    if (targetEl) {
      const r = targetEl.getBoundingClientRect();
      if (r.top < 72 || r.top > window.innerHeight * 0.72) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    const raf1 = window.requestAnimationFrame(measure);
    const timer = window.setTimeout(measure, 180);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [containerRef, gameId, open, step]);

  // Keyboard navigation + interactive key test on step 2
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundFx.click(soundEnabled);
        onComplete(gameId);
        return;
      }

      // On Step 1 (index 1: Controls), test matching control chips when user presses real keys
      if (step === 1) {
        const matched = tour.interactiveControls.filter((c) =>
          c.matchKeys?.includes(e.key)
        );
        if (matched.length > 0) {
          e.preventDefault();
          soundFx.snap(soundEnabled);
          setTestedIds((prev) =>
            Array.from(new Set([...prev, ...matched.map((m) => m.id)]))
          );
          return;
        }
      }

      if (e.key === 'ArrowRight' && step < 2) {
        e.preventDefault();
        soundFx.click(soundEnabled);
        setStep((prev) => (prev + 1) as 0 | 1 | 2);
      } else if (e.key === 'ArrowLeft' && step > 0) {
        e.preventDefault();
        soundFx.click(soundEnabled);
        setStep((prev) => (prev - 1) as 0 | 1 | 2);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameId, onComplete, open, soundEnabled, step, tour.interactiveControls]);

  if (!open) return null;

  const markTested = (id: string) => {
    soundFx.snap(soundEnabled);
    setTestedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  // Compute smart non-overlapping tour card coordinates
  const cardWidth = Math.min(440, viewport.w - 32);
  let cardStyle: { top?: number; bottom?: number; left: number } = {
    bottom: 24,
    left: Math.max(16, (viewport.w - cardWidth) / 2),
  };

  if (spotlightRect) {
    const spaceBelow = viewport.h - (spotlightRect.top + spotlightRect.height);
    const spaceAbove = spotlightRect.top;
    const preferredLeft = Math.min(
      Math.max(16, spotlightRect.left + spotlightRect.width / 2 - cardWidth / 2),
      viewport.w - cardWidth - 16
    );

    if (step === 2 && spaceBelow >= 280) {
      // Header spotlight -> place tour card directly beneath header
      cardStyle = {
        top: Math.min(
          viewport.h - 290,
          spotlightRect.top + spotlightRect.height + 14
        ),
        left: preferredLeft,
      };
    } else if (spaceAbove >= 270) {
      cardStyle = {
        top: Math.max(16, spotlightRect.top - 275),
        left: preferredLeft,
      };
    } else if (spaceBelow >= 260) {
      cardStyle = {
        top: spotlightRect.top + spotlightRect.height + 14,
        left: preferredLeft,
      };
    } else {
      // Board occupies full screen -> float cleanly near bottom-right / bottom-center
      cardStyle = {
        bottom: 20,
        left:
          viewport.w >= 1024
            ? viewport.w - cardWidth - 28
            : Math.max(16, (viewport.w - cardWidth) / 2),
      };
    }
  }

  const stepsMeta = [
    { idx: 0 as const, label: '01. Objective' },
    { idx: 1 as const, label: '02. Controls' },
    { idx: 2 as const, label: '03. Modes' },
  ];

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quickstart-tour-title"
    >
      {/* Clickable backdrop when spotlight isn't shown */}
      {!spotlightRect && (
        <div
          className="fixed inset-0 bg-slate-950/55"
          onClick={() => {
            soundFx.click(soundEnabled);
            onComplete(gameId);
          }}
        />
      )}

      {/* Spotlight Cutout Frame */}
      {spotlightRect && (
        <>
          <div
            className="fixed inset-0 cursor-pointer"
            onClick={() => {
              soundFx.click(soundEnabled);
              onComplete(gameId);
            }}
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="fixed pointer-events-none rounded-xl border-2 border-emerald-500 transition-all duration-200"
            style={{
              top: spotlightRect.top,
              left: spotlightRect.left,
              width: spotlightRect.width,
              height: spotlightRect.height,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.56)',
            }}
          />
        </>
      )}

      {/* Interactive Tour Popover Card */}
      <div
        className="fixed z-10 bg-white border border-slate-200 rounded-2xl shadow-xl p-5 sm:p-6 space-y-4 transition-all duration-200"
        style={{
          width: cardWidth,
          ...cardStyle,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
              <Compass className="w-3.5 h-3.5" />
              <span>{tour.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span>{tour.title}</span>
            </div>
            <h2
              id="quickstart-tour-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              {step === 0
                ? tour.objectiveHeadline
                : step === 1
                  ? tour.controlsHeadline
                  : tour.headerHeadline}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              onComplete(gameId);
            }}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
            aria-label="Skip quick start tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Step Tabs */}
        <div
          role="tablist"
          aria-label="Tour steps"
          className="grid grid-cols-3 gap-1 p-1 bg-[#EAE6DC] rounded-lg"
        >
          {stepsMeta.map((s) => (
            <button
              key={s.idx}
              type="button"
              role="tab"
              aria-selected={step === s.idx}
              onClick={() => {
                soundFx.click(soundEnabled);
                setStep(s.idx);
              }}
              className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                step === s.idx
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Step Content */}
        {step === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-700 leading-relaxed">
              {tour.objectiveDetail}
            </p>
            <div className="px-3.5 py-2.5 bg-[#F6F4EF] border border-slate-200 rounded-lg text-xs text-slate-700">
              <strong className="text-slate-900">Win Condition:</strong>{' '}
              {tour.winCondition}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {tour.controlsDetail}
            </p>
            <div className="space-y-2">
              {tour.interactiveControls.map((ctrl) => {
                const tested = testedIds.includes(ctrl.id);
                return (
                  <button
                    key={ctrl.id}
                    type="button"
                    onClick={() => markTested(ctrl.id)}
                    className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      tested
                        ? 'bg-emerald-50 border-emerald-300 text-slate-900'
                        : 'bg-[#F6F4EF] hover:bg-[#EAE6DC] border-slate-200 text-slate-800'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold text-slate-900 shrink-0">
                      {ctrl.keyLabel}
                    </span>
                    <span className="text-xs text-slate-600 flex-1 text-right">
                      {ctrl.action}
                    </span>
                    {tested && (
                      <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500">
              Click any control row (or press a listed key) to test it.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-700 leading-relaxed">
              {tour.headerDetail}
            </p>
            <div className="px-3.5 py-2.5 bg-[#F6F4EF] border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
              <strong className="text-slate-900">Pro Tip:</strong> {tour.proTip}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              onComplete(gameId);
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer whitespace-nowrap"
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setStep((prev) => (prev - 1) as 0 | 1 | 2);
                }}
                className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            {step < 2 ? (
              <button
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setStep((prev) => (prev + 1) as 0 | 1 | 2);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundFx.snap(soundEnabled);
                  onComplete(gameId);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Start Playing
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
