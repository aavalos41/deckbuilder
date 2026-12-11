import type { NodeType } from '../engine/types';

// Small, flat, single-colour (currentColor) glyphs for map nodes — bold silhouettes rather
// than fine line art, closer to a codex glyph than a line icon. One file, one viewBox, one
// style, so new node types stay cheap to add without an asset pipeline.
const SHAPES: Record<NodeType, string> = {
  // Dagger: blade + crossguard + grip + pommel, one outline.
  fight:
    'M12 1 L14.3 8.2 L12.9 8.2 L12.9 14.8 L15.6 14.8 L15.6 16.6 L8.4 16.6 L8.4 14.8 L11.1 14.8 L11.1 8.2 L9.7 8.2 Z ' +
    'M10.6 17 H13.4 V20.7 H10.6 Z ' +
    'M8.6 21 H15.4 V22.3 H8.6 Z',
  // Angry mask: pentagon face, angled eye slits and a jagged mouth cut out (evenodd).
  elite:
    'M12 2 L20 8.2 L17.6 20 H6.4 L4 8.2 Z ' +
    'M7.6 9.5 L10.6 9.5 L9.1 11.6 Z ' +
    'M13.4 9.5 L16.4 9.5 L14.9 11.6 Z ' +
    'M7.6 15.5 L9.4 14 L11 15.5 L12 14.3 L13 15.5 L14.6 14 L16.4 15.5 L16.4 17 L7.6 17 Z',
  // Campfire flame, classic teardrop-with-a-lick silhouette.
  rest:
    'M12 1.5 C9.2 5.3 7.3 8.4 7.3 12 C7.3 16.1 9.6 19 12.3 19 C15.3 19 17.6 16.4 17.6 12.6 ' +
    'C17.6 10.4 16.7 8.6 15.3 7.2 C15.4 9.1 14.6 10.3 13.2 10.6 C14.1 7.4 13.6 4 12 1.5 Z ' +
    'M12.3 11.2 C11 12.6 10.4 13.8 10.4 15 C10.4 16.4 11.2 17.3 12.2 17.3 C13.3 17.3 14.1 16.4 14.1 15.1 ' +
    'C14.1 14.2 13.7 13.5 13.1 13 C13.1 13.8 12.7 14.2 12.1 14.2 C12.5 13.2 12.6 12.2 12.3 11.2 Z',
  // Amphora / jar: narrow neck, rounded body.
  shop:
    'M9.3 2 H14.7 V4 H9.3 Z ' +
    'M9.8 4 H14.2 C16.2 5 17.6 8 17.6 11.5 C17.6 16.6 15.2 20.5 12 20.5 C8.8 20.5 6.4 16.6 6.4 11.5 ' +
    'C6.4 8 7.8 5 9.8 4 Z',
  // Coin pouch: cinched body with a knotted tie at the top.
  treasure:
    'M12 4 C13 4 13.7 4.7 13.7 5.6 C13.7 5.9 13.6 6.1 13.5 6.3 C16.1 7.1 18 9.9 18 13.4 ' +
    'C18 17.6 15.3 20.5 12 20.5 C8.7 20.5 6 17.6 6 13.4 C6 9.9 7.9 7.1 10.5 6.3 ' +
    'C10.4 6.1 10.3 5.9 10.3 5.6 C10.3 4.7 11 4 12 4 Z ' +
    'M10.7 12 H13.3 V13.6 H12.5 V16 H11.5 V13.6 H10.7 Z',
  // Eight-point sun burst — a single glyph read at a glance as "the end of the run".
  boss:
    'M12 2 L14.3 6.46 L19.07 4.93 L17.54 9.7 L22 12 L17.54 14.3 L19.07 19.07 L14.3 17.54 ' +
    'L12 22 L9.7 17.54 L4.93 19.07 L6.46 14.3 L2 12 L6.46 9.7 L4.93 4.93 L9.7 6.46 Z',
};

export function NodeIcon({ type }: { type: NodeType }) {
  return (
    <svg className="map__node-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d={SHAPES[type]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
