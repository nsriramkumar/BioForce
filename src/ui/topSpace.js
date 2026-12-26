// The free span along the top of the screen, between the left menu tiles (.bf-dock) and the Music / Hide GUI
// pills (.bf-pills), for a panel that covers the rows y0..y1. Panels there centre themselves in it, so on small
// phones nothing slides under the tiles or the buttons.
export function topSpace(y0, y1, margin = 10) {
  let left = 12, right = innerWidth - 12;
  for (const [sel, side] of [['.bf-dock', 'left'], ['.bf-pills', 'right']]) {
    const r = document.querySelector(sel)?.getBoundingClientRect();
    if (!r || r.width < 4 || r.right <= 0 || r.top >= y1 || r.bottom <= y0) continue;
    if (side === 'left') left = Math.max(left, r.right + margin); else right = Math.min(right, r.left - margin);
  }
  return { left, right, width: right - left };
}
// where a panel `width` wide should have its centre: the middle of the screen when it fits there, else as near as the free span allows
export function topCentre(span, width) {
  const mid = innerWidth / 2, half = width / 2;
  if (width >= span.width) return (span.left + span.right) / 2;
  return Math.min(Math.max(mid, span.left + half), span.right - half);
}
