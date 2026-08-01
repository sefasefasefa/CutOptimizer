// 2D Bin Packing Optimizer - MaxRects algoritması
// Destekler: çoklu yerleşim stratejisi, parça döndürme, kerf/bıçak kalınlığı, kenar bantlama

export interface BandingEdges {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
}

export interface Piece {
  id: number;
  label: string;
  width: number;
  height: number;
  quantity: number;
  color: string;
  bandingEdges?: BandingEdges;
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
  bandingEdges?: BandingEdges;
  originalWidth?: number;
  originalHeight?: number;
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

export interface AlgorithmInfo {
  sortingStrategy: string;
  placementHeuristic: string;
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
  algorithm: AlgorithmInfo;
}

interface Rect {
  width: number;
  height: number;
  id: number;
  label: string;
  color: string;
  bandingEdges?: BandingEdges;
  originalWidth?: number;
  originalHeight?: number;
}

interface FreeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type HeuristicType = 'bottom-left' | 'short-side-fit' | 'long-side-fit';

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

// ─── MaxRects Kutusu (tek levha) ───────────────────────────────────────────

class MaxRectsBin {
  private freeRects: FreeRect[] = [];
  private binWidth: number;
  private binHeight: number;
  private kerf: number;
  private heuristic: HeuristicType;

  constructor(width: number, height: number, kerf: number = 0, heuristic: HeuristicType = 'bottom-left') {
    this.binWidth = width;
    this.binHeight = height;
    this.kerf = kerf;
    this.heuristic = heuristic;
    this.freeRects = [{ x: 0, y: 0, width, height }];
  }

  private scoreRect(fr: FreeRect, w: number, h: number): number | null {
    if (w > fr.width || h > fr.height) return null;

    const rw = fr.width - w;
    const rh = fr.height - h;

    switch (this.heuristic) {
      case 'bottom-left':
        return fr.x + fr.y;                  // küçük x+y = alta-sola yakın
      case 'short-side-fit':
        return Math.min(rw, rh);             // kısa kenarı küçült
      case 'long-side-fit':
        return Math.max(rw, rh);             // uzun kenarı küçült
    }
  }

  private findBestPosition(w: number, h: number): { x: number; y: number; freeRectIndex: number } | null {
    let bestPos: { x: number; y: number; freeRectIndex: number } | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < this.freeRects.length; i++) {
      const fr = this.freeRects[i];
      const score = this.scoreRect(fr, w, h);
      if (score !== null && score < bestScore) {
        bestScore = score;
        bestPos = { x: fr.x, y: fr.y, freeRectIndex: i };
      }
    }

    return bestPos;
  }

  private splitFreeRect(freeRect: FreeRect, placed: { x: number; y: number; width: number; height: number }): FreeRect[] {
    const newRects: FreeRect[] = [];

    // Sağda kalan
    if (placed.x + placed.width < freeRect.x + freeRect.width) {
      newRects.push({
        x: placed.x + placed.width,
        y: freeRect.y,
        width: freeRect.x + freeRect.width - (placed.x + placed.width),
        height: placed.height,
      });
    }

    // Üstte kalan
    if (placed.y + placed.height < freeRect.y + freeRect.height) {
      newRects.push({
        x: freeRect.x,
        y: placed.y + placed.height,
        width: freeRect.width,
        height: freeRect.y + freeRect.height - (placed.y + placed.height),
      });
    }

    // Altta kalan (yerleşim üst kenardan başlamıyorsa)
    if (placed.y > freeRect.y) {
      newRects.push({
        x: freeRect.x,
        y: freeRect.y,
        width: freeRect.width,
        height: placed.y - freeRect.y,
      });
    }

    // Solda kalan (yerleşim sol kenardan başlamıyorsa)
    if (placed.x > freeRect.x) {
      newRects.push({
        x: freeRect.x,
        y: freeRect.y,
        width: placed.x - freeRect.x,
        height: freeRect.height,
      });
    }

    return newRects;
  }

  private pruneDuplicateRects(): void {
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

  placeRect(width: number, height: number, allowRotation: boolean): { x: number; y: number; rotated: boolean } | null {
    const normalPos = this.findBestPosition(width, height);

    let rotatedPos: { x: number; y: number; freeRectIndex: number } | null = null;
    if (allowRotation && width !== height) {
      rotatedPos = this.findBestPosition(height, width);
    }

    let pos = normalPos;
    let rotated = false;

    if (rotatedPos && normalPos) {
      if (rotatedPos.x + rotatedPos.y < normalPos.x + normalPos.y) {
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

    const newRects = this.splitFreeRect(fr, placedRect);
    this.freeRects.splice(pos!.freeRectIndex, 1);
    this.freeRects.push(...newRects);
    this.pruneDuplicateRects();

    // BL sıralaması
    this.freeRects.sort((a, b) => (a.x + a.y) - (b.x + b.y));

    return { x: pos!.x, y: pos!.y, rotated };
  }
}

// ─── Sıralama Stratejileri ─────────────────────────────────────────────────

type SortingKey = 'area-desc' | 'max-dim-desc' | 'width-desc' | 'perimeter-desc';

function sortPieces(pieces: Rect[], strategy: SortingKey): Rect[] {
  const sorted = [...pieces];
  switch (strategy) {
    case 'area-desc':
      sorted.sort((a, b) => (b.width * b.height) - (a.width * a.height));
      break;
    case 'max-dim-desc':
      sorted.sort((a, b) => Math.max(b.width, b.height) - Math.max(a.width, a.height));
      break;
    case 'width-desc':
      sorted.sort((a, b) => b.width - a.width || (b.height - a.height));
      break;
    case 'perimeter-desc':
      sorted.sort((a, b) => (b.width + b.height) * 2 - (a.width + a.height) * 2);
      break;
  }
  return sorted;
}

const STRATEGY_LABELS: Record<SortingKey, string> = {
  'area-desc': 'Büyük Alan → Küçük',
  'max-dim-desc': 'Büyük Kenar → Küçük',
  'width-desc': 'Geniş → Dar',
  'perimeter-desc': 'Büyük Çevre → Küçük',
};

const HEURISTIC_LABELS: Record<HeuristicType, string> = {
  'bottom-left': 'Sol-Alt (BL)',
  'short-side-fit': 'Kısa Kenar (BSSF)',
  'long-side-fit': 'Uzun Kenar (BLSF)',
};

// ─── Tek Strateji Çalıştır ─────────────────────────────────────────────────

function runSingleStrategy(
  flatPieces: Rect[],
  stockSheets: StockSheet[],
  kerf: number,
  allowRotation: boolean,
  sortingStrategy: SortingKey,
  heuristic: HeuristicType,
): OptimizationResult | null {
  const sortedPieces = sortPieces(flatPieces, sortingStrategy);
  const allPlaced: PlacedPiece[] = [];
  const sheets: SheetResult[] = [];
  let sheetIndex = 0;
  let remaining = [...sortedPieces];
  let attemptsWithoutPlacement = 0;
  const maxAttempts = stockSheets.length * 3;

  while (remaining.length > 0 && attemptsWithoutPlacement < maxAttempts) {
    const stockIndex = sheetIndex % stockSheets.length;
    const stock = stockSheets[stockIndex];
    const bin = new MaxRectsBin(stock.width, stock.height, kerf, heuristic);

    const placedOnSheet: PlacedPiece[] = [];
    const unplaced: Rect[] = [];

    for (const piece of remaining) {
      // Kerf önceden eklendi, placeRect kendi kerf'ini ekleyeceği için çıkar
      const actualW = Math.max(1, piece.width - kerf);
      const actualH = Math.max(1, piece.height - kerf);
      const placement = bin.placeRect(actualW, actualH, allowRotation);
      if (placement) {
        placedOnSheet.push({
          id: piece.id,
          label: piece.label,
          width: placement.rotated ? actualH : actualW,
          height: placement.rotated ? actualW : actualH,
          x: placement.x,
          y: placement.y,
          rotated: placement.rotated,
          color: piece.color,
          sheetIndex,
          bandingEdges: piece.bandingEdges,
          originalWidth: piece.originalWidth,
          originalHeight: piece.originalHeight,
        });
      } else {
        unplaced.push(piece);
      }
    }

    const sheetArea = stock.width * stock.height;
    // Kullanılan alan = parça + kerf payı (bin'in ayırdığı gerçek alan)
    const usedArea = placedOnSheet.reduce(
      (sum, p) => sum + (p.width + kerf) * (p.height + kerf), 0
    );
    // Parçaların net alanı (kerf hariç)
    const actualUsedArea = placedOnSheet.reduce(
      (sum, p) => sum + p.width * p.height, 0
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

    allPlaced.push(...placedOnSheet);

    if (unplaced.length === remaining.length) {
      attemptsWithoutPlacement++;
    } else {
      attemptsWithoutPlacement = 0;
    }

    remaining = unplaced;
    sheetIndex++;
  }

  // Eğer tüm parçalar yerleşmediyse başarısız
  if (remaining.length > 0) return null;

  const totalPieceArea = allPlaced.reduce((sum, p) => sum + p.width * p.height, 0);
  const totalSheetArea = sheets.reduce((sum, s) => sum + s.width * s.height, 0);

  return {
    sheets,
    totalSheets: sheets.length,
    totalPieces: allPlaced.length,
    totalArea: totalSheetArea,
    usedArea: totalPieceArea,
    wasteArea: totalSheetArea - totalPieceArea,
    wastePercent: totalSheetArea > 0 ? ((totalSheetArea - totalPieceArea) / totalSheetArea) * 100 : 0,
    efficiency: totalSheetArea > 0 ? (totalPieceArea / totalSheetArea) * 100 : 0,
    algorithm: {
      sortingStrategy: STRATEGY_LABELS[sortingStrategy],
      placementHeuristic: HEURISTIC_LABELS[heuristic],
    },
  };
}

// ─── Edge Banding Uygula ───────────────────────────────────────────────────

function applyEdgeBanding(pieces: Piece[], bandingThickness: number): Rect[] {
  const result: Rect[] = [];
  for (const piece of pieces) {
    if (piece.quantity <= 0) continue;

    const edges = piece.bandingEdges;
    const anyBanding = edges && bandingThickness > 0 &&
      (edges.top || edges.bottom || edges.left || edges.right);

    const wDeduction = anyBanding
      ? bandingThickness * ((edges!.left ? 1 : 0) + (edges!.right ? 1 : 0))
      : 0;
    const hDeduction = anyBanding
      ? bandingThickness * ((edges!.top ? 1 : 0) + (edges!.bottom ? 1 : 0))
      : 0;

    const adjustedW = Math.max(1, piece.width - wDeduction);
    const adjustedH = Math.max(1, piece.height - hDeduction);

    for (let q = 0; q < piece.quantity; q++) {
      result.push({
        id: piece.id,
        label: piece.label,
        width: adjustedW,
        height: adjustedH,
        color: piece.color,
        bandingEdges: anyBanding ? edges : undefined,
        originalWidth: anyBanding ? piece.width : undefined,
        originalHeight: anyBanding ? piece.height : undefined,
      });
    }
  }
  return result;
}

// ─── Ana Optimizasyon ─────────────────────────────────────────────────────

export function optimize(
  pieces: Piece[],
  stockSheets: StockSheet[],
  options: {
    kerf: number;
    allowRotation: boolean;
    bandingThickness?: number;
  } = { kerf: 0, allowRotation: true, bandingThickness: 0 },
): OptimizationResult {
  const { kerf, allowRotation } = options;
  const bandingThickness = options.bandingThickness ?? 0;

  // Edge banding uygula ve düz parça listesi oluştur
  let flatPieces = applyEdgeBanding(pieces, bandingThickness);

  // Hiç parça yoksa boş sonuç dön
  if (flatPieces.length === 0) {
    return {
      sheets: [],
      totalSheets: 0,
      totalPieces: 0,
      totalArea: 0,
      usedArea: 0,
      wasteArea: 0,
      wastePercent: 0,
      efficiency: 100,
      algorithm: { sortingStrategy: '-', placementHeuristic: '-' },
    };
  }

  const sortingKeys: SortingKey[] = ['area-desc', 'max-dim-desc', 'width-desc', 'perimeter-desc'];
  const heuristics: HeuristicType[] = ['bottom-left', 'short-side-fit', 'long-side-fit'];

  let bestResult: OptimizationResult | null = null;

  for (const sk of sortingKeys) {
    for (const h of heuristics) {
      // Kerf'i parça boyutuna ekle
      const piecesWithKerf = flatPieces.map(p => ({
        ...p,
        width: p.width + kerf,
        height: p.height + kerf,
      }));

      const result = runSingleStrategy(piecesWithKerf, stockSheets, kerf, allowRotation, sk, h);
      if (!result) continue;

      // Daha iyi mi? (önce daha az levha, sonra daha yüksek verim)
      if (!bestResult) {
        bestResult = result;
      } else {
        const isBetter =
          result.totalSheets < bestResult.totalSheets ||
          (result.totalSheets === bestResult.totalSheets && result.efficiency > bestResult.efficiency);
        if (isBetter) {
          bestResult = result;
        }
      }
    }
  }

  // Hiçbir strateji başarılı olmadıysa ilk stratejiyi dene (düşük ihtimal)
  if (!bestResult) {
    const fallback = runSingleStrategy(flatPieces.map(p => ({ ...p, width: p.width + kerf, height: p.height + kerf })), stockSheets, kerf, allowRotation, 'area-desc', 'bottom-left');
    if (fallback) {
      bestResult = fallback;
    } else {
      // Tamamen başarısız
      return {
        sheets: [],
        totalSheets: 0,
        totalPieces: flatPieces.length,
        totalArea: 0,
        usedArea: 0,
        wasteArea: 0,
        wastePercent: 0,
        efficiency: 0,
        algorithm: { sortingStrategy: '-', placementHeuristic: '-' },
      };
    }
  }

  return bestResult;
}

// ─── Varsayılan Değerler ──────────────────────────────────────────────────

export function generateDefaultPieces(): Piece[] {
  return [
    { id: 1, label: 'Parça 1', width: 1200, height: 600, quantity: 4, color: getColor(0) },
    { id: 2, label: 'Parça 2', width: 800, height: 400, quantity: 6, color: getColor(1) },
    { id: 3, label: 'Parça 3', width: 2000, height: 500, quantity: 2, color: getColor(2), bandingEdges: { top: true, bottom: true, left: true, right: true } },
  ];
}

export function generateDefaultStock(): StockSheet[] {
  return [
    { width: 2100, height: 2800, label: 'Standart Levha' },
  ];
}
