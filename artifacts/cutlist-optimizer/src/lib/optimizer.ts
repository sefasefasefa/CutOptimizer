// 2D Bin Packing Optimizer using MaxRects algorithm
// Supports: piece rotation, kerf/blade width, multiple stock sheets

export interface Piece {
  id: number;
  label: string;
  width: number;
  height: number;
  quantity: number;
  color: string;
}

export interface StockSheet {
  width: number;
  height: number;
  label: string;
}

export interface PlacedPiece {
  id: number;
  label: string;
  width: number;
  height: number;
  x: number;
  y: number;
  rotated: boolean;
  color: string;
  sheetIndex: number;
}

export interface SheetResult {
  sheetIndex: number;
  label: string;
  width: number;
  height: number;
  placedPieces: PlacedPiece[];
  usedArea: number;
  wasteArea: number;
  wastePercent: number;
}

export interface OptimizationResult {
  sheets: SheetResult[];
  totalSheets: number;
  totalPieces: number;
  totalArea: number;
  usedArea: number;
  wasteArea: number;
  wastePercent: number;
  efficiency: number;
}

interface Rect {
  width: number;
  height: number;
  id: number;
  label: string;
  color: string;
}

interface FreeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Predefined palette for piece colors
const PIECE_COLORS = [
  '#4F46E5', '#059669', '#D97706', '#DC2626', '#7C3AED',
  '#0891B2', '#65A30D', '#DB2777', '#2563EB', '#CA8A04',
  '#16A34A', '#E11D48', '#9333EA', '#0284C7', '#84CC16',
  '#F97316', '#0D9488', '#A21CAF', '#0EA5E9', '#22C55E',
  '#EF4444', '#F59E0B', '#6366F1', '#EC4899', '#14B8A6',
];

function getColor(index: number): string {
  return PIECE_COLORS[index % PIECE_COLORS.length];
}

// MaxRects algorithm - one of the best heuristic algorithms for 2D bin packing
class MaxRectsBin {
  private freeRects: FreeRect[] = [];
  private binWidth: number;
  private binHeight: number;
  private kerf: number;

  constructor(width: number, height: number, kerf: number = 0) {
    this.binWidth = width;
    this.binHeight = height;
    this.kerf = kerf;
    this.freeRects = [{ x: 0, y: 0, width: width, height: height }];
  }

  private rectFits(rect: FreeRect, width: number, height: number): boolean {
    return width <= rect.width && height <= rect.height;
  }

  private splitFreeRect(freeRect: FreeRect, placedRect: { x: number; y: number; width: number; height: number }): FreeRect[] {
    const newRects: FreeRect[] = [];

    // Check if there's leftover space on the right
    if (placedRect.x + placedRect.width < freeRect.x + freeRect.width) {
      newRects.push({
        x: placedRect.x + placedRect.width,
        y: freeRect.y,
        width: freeRect.x + freeRect.width - (placedRect.x + placedRect.width),
        height: placedRect.height,
      });
    }

    // Check if there's leftover space on the top
    if (placedRect.y + placedRect.height < freeRect.y + freeRect.height) {
      newRects.push({
        x: freeRect.x,
        y: placedRect.y + placedRect.height,
        width: freeRect.width,
        height: freeRect.y + freeRect.height - (placedRect.y + placedRect.height),
      });
    }

    // Check if there's leftover space on the bottom
    if (placedRect.y > freeRect.y) {
      newRects.push({
        x: freeRect.x,
        y: freeRect.y,
        width: freeRect.width,
        height: placedRect.y - freeRect.y,
      });
    }

    // Check if there's leftover space on the left (when placed rect is not at the left edge)
    if (placedRect.x > freeRect.x) {
      newRects.push({
        x: freeRect.x,
        y: freeRect.y,
        width: placedRect.x - freeRect.x,
        height: freeRect.height,
      });
    }

    return newRects;
  }

  private pruneDuplicateRects(): void {
    // Remove rectangles that are contained within others
    this.freeRects = this.freeRects.filter((rect, i) => {
      for (let j = 0; j < this.freeRects.length; j++) {
        if (i !== j &&
            this.freeRects[j].x <= rect.x &&
            this.freeRects[j].y <= rect.y &&
            this.freeRects[j].x + this.freeRects[j].width >= rect.x + rect.width &&
            this.freeRects[j].y + this.freeRects[j].height >= rect.y + rect.height) {
          return false;
        }
      }
      return true;
    });
  }

  private findBestPosition(
    width: number,
    height: number
  ): { x: number; y: number; freeRectIndex: number } | null {
    let bestScore = Infinity;
    let bestRect: { x: number; y: number; freeRectIndex: number } | null = null;

    for (let i = 0; i < this.freeRects.length; i++) {
      const fr = this.freeRects[i];

      // Try normal orientation
      if (this.rectFits(fr, width, height)) {
        const score = fr.x + fr.y;  // Bottom-Left heuristic
        if (score < bestScore) {
          bestScore = score;
          bestRect = { x: fr.x, y: fr.y, freeRectIndex: i };
        }
      }
    }

    return bestRect;
  }

  placeRect(width: number, height: number, allowRotation: boolean): { x: number; y: number; rotated: boolean } | null {
    // Try normal orientation
    const normalPos = this.findBestPosition(width, height);

    let rotatedPos: { x: number; y: number; freeRectIndex: number } | null = null;
    if (allowRotation && width !== height) {
      rotatedPos = this.findBestPosition(height, width);
    }

    // Choose the best position
    let pos = normalPos;
    let rotated = false;

    if (rotatedPos && normalPos) {
      const normalScore = normalPos.x + normalPos.y;
      const rotatedScore = rotatedPos.x + rotatedPos.y;
      if (rotatedScore < normalScore) {
        pos = rotatedPos;
        rotated = true;
      }
    } else if (rotatedPos && !normalPos) {
      pos = rotatedPos;
      rotated = true;
    } else if (!normalPos) {
      return null;
    }

    const pw = rotated ? height : width;
    const ph = rotated ? width : height;
    const pwKerf = pw + this.kerf;
    const phKerf = ph + this.kerf;

    const fr = this.freeRects[pos!.freeRectIndex];
    const placedRect = { x: pos!.x, y: pos!.y, width: pwKerf, height: phKerf };

    // Split the free rect and add new ones
    const newRects = this.splitFreeRect(fr, placedRect);

    // Remove the used free rect and add new ones
    this.freeRects.splice(pos!.freeRectIndex, 1);
    this.freeRects.push(...newRects);

    // Prune duplicates
    this.pruneDuplicateRects();

    // Sort by position (bottom-left heuristic)
    this.freeRects.sort((a, b) => (a.x + a.y) - (b.x + b.y));

    return { x: pos!.x, y: pos!.y, rotated };
  }

  get usedArea(): number {
    // This is approximate - tracks what's been placed
    return 0; // We track this externally
  }
}

export function optimize(
  pieces: Piece[],
  stockSheets: StockSheet[],
  options: {
    kerf: number;
    allowRotation: boolean;
  } = { kerf: 0, allowRotation: true }
): OptimizationResult {
  const { kerf, allowRotation } = options;

  // Flatten pieces by quantity
  const flatPieces: Rect[] = [];
  for (const piece of pieces) {
    if (piece.quantity <= 0) continue;
    const adjustedW = piece.width + kerf;
    const adjustedH = piece.height + kerf;
    for (let q = 0; q < piece.quantity; q++) {
      flatPieces.push({
        id: piece.id,
        label: piece.label,
        width: adjustedW,
        height: adjustedH,
        color: piece.color,
      });
    }
  }

  // Sort pieces by area (largest first) for better packing
  flatPieces.sort((a, b) => (b.width * b.height) - (a.width * a.height));

  const allPlacedPieces: PlacedPiece[] = [];
  const sheets: SheetResult[] = [];
  let sheetIndex = 0;
  let remainingPieces = [...flatPieces];

  // Try to place all pieces across sheets
  let attemptsWithoutPlacement = 0;
  const maxAttempts = stockSheets.length * 2;

  while (remainingPieces.length > 0 && attemptsWithoutPlacement < maxAttempts) {
    const stockIndex = sheetIndex % stockSheets.length;
    const stock = stockSheets[stockIndex];
    const bin = new MaxRectsBin(stock.width, stock.height, kerf);

    const placedOnSheet: PlacedPiece[] = [];
    const unplaced: Rect[] = [];

    for (const piece of remainingPieces) {
      const actualW = piece.width - kerf;
      const actualH = piece.height - kerf;
      const placement = bin.placeRect(actualW, actualH, allowRotation);
      if (placement) {
        placedOnSheet.push({
          id: piece.id,
          label: piece.label,
          width: actualW,
          height: actualH,
          x: placement.x,
          y: placement.y,
          rotated: placement.rotated,
          color: piece.color,
          sheetIndex,
        });
      } else {
        unplaced.push(piece);
      }
    }

    const sheetArea = stock.width * stock.height;
    const usedArea = placedOnSheet.reduce(
      (sum, p) => sum + (p.width + kerf) * (p.height + kerf),
      0
    );
    const actualUsedArea = placedOnSheet.reduce(
      (sum, p) => sum + p.width * p.height,
      0
    );

    sheets.push({
      sheetIndex,
      label: `${stock.label} #${Math.floor(sheetIndex / stockSheets.length) + 1}`,
      width: stock.width,
      height: stock.height,
      placedPieces: placedOnSheet,
      usedArea: actualUsedArea,
      wasteArea: sheetArea - usedArea,
      wastePercent: ((sheetArea - usedArea) / sheetArea) * 100,
    });

    allPlacedPieces.push(...placedOnSheet);

    if (unplaced.length === remainingPieces.length) {
      attemptsWithoutPlacement++;
    } else {
      attemptsWithoutPlacement = 0;
    }

    remainingPieces = unplaced;
    sheetIndex++;
  }

  const totalPieceArea = flatPieces.reduce(
    (sum, p) => sum + (p.width - kerf) * (p.height - kerf),
    0
  );
  const totalSheetArea = sheets.length * (stockSheets[0]?.width ?? 0) * (stockSheets[0]?.height ?? 0);

  return {
    sheets,
    totalSheets: sheets.length,
    totalPieces: flatPieces.length,
    totalArea: totalSheetArea,
    usedArea: totalPieceArea,
    wasteArea: totalSheetArea - totalPieceArea,
    wastePercent: totalSheetArea > 0 ? ((totalSheetArea - totalPieceArea) / totalSheetArea) * 100 : 0,
    efficiency: totalSheetArea > 0 ? (totalPieceArea / totalSheetArea) * 100 : 0,
  };
}

export function generateDefaultPieces(): Piece[] {
  return [
    { id: 1, label: 'Piece 1', width: 120, height: 60, quantity: 4, color: getColor(0) },
    { id: 2, label: 'Piece 2', width: 80, height: 40, quantity: 6, color: getColor(1) },
    { id: 3, label: 'Piece 3', width: 200, height: 50, quantity: 2, color: getColor(2) },
  ];
}

export function generateDefaultStock(): StockSheet[] {
  return [
    { width: 2440, height: 1220, label: 'Standard Sheet' },
  ];
}
