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

type HeuristicType = 'bottom-left' | 'short-side-fit' | 'long-side-fit' | 'best-area-fit' | 'natural-first' | 'shelf';

interface Shelf {
  y: number;
  height: number;
  usedWidth: number;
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

// ─── MaxRects Kutusu (tek levha) ───────────────────────────────────────────

class MaxRectsBin {
  private freeRects: FreeRect[] = [];
  private shelves: Shelf[] = [];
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

  clone(): MaxRectsBin {
    const copy = new MaxRectsBin(
      this.binWidth,
      this.binHeight,
      this.kerf,
      this.heuristic,
    );
    copy.freeRects = this.freeRects.map((rect) => ({ ...rect }));
    copy.shelves = this.shelves.map((shelf) => ({ ...shelf }));
    return copy;
  }

  private scoreRect(
    fr: FreeRect,
    w: number,
    h: number,
    x: number,
    y: number,
  ): [number, number, number, number] | null {
    if (
      x < fr.x ||
      y < fr.y ||
      x + w > fr.x + fr.width ||
      y + h > fr.y + fr.height
    ) {
      return null;
    }

    const rw = fr.width - w;
    const rh = fr.height - h;

    switch (this.heuristic) {
      case 'bottom-left':
        // Gerçek bottom-left: önce en küçük Y, sonra en küçük X.
        return [y, x, rw + rh, Math.max(rw, rh)];
      case 'short-side-fit':
        return [Math.min(rw, rh), Math.max(rw, rh), y, x];
      case 'long-side-fit':
        return [Math.max(rw, rh), Math.min(rw, rh), y, x];
      case 'best-area-fit':
        return [rw * rh, Math.min(rw, rh), y, x];
      case 'natural-first':
        return [y, x, rw + rh, Math.max(rw, rh)];
      case 'shelf':
        return [y, x, rw + rh, Math.max(rw, rh)];
    }
  }

  private findBestPosition(w: number, h: number): { x: number; y: number; freeRectIndex: number; score: [number, number, number, number] } | null {
    let bestPos: { x: number; y: number; freeRectIndex: number; score: [number, number, number, number] } | null = null;

    for (let i = 0; i < this.freeRects.length; i++) {
      const fr = this.freeRects[i];
      if (w > fr.width || h > fr.height) continue;

      // Boş dikdörtgenin dört köşesini de denemek, büyük parçaların
      // altında/yanında kalan cepleri daha iyi doldurur. Eski sürüm sadece
      // sol-üst köşeyi denediği için bazı kullanılabilir alanları bölüyordu.
      const candidates = [
        { x: fr.x, y: fr.y },
        { x: fr.x + fr.width - w, y: fr.y },
        { x: fr.x, y: fr.y + fr.height - h },
        { x: fr.x + fr.width - w, y: fr.y + fr.height - h },
      ];

      const seen = new Set<string>();
      for (const candidate of candidates) {
        const key = `${candidate.x}:${candidate.y}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const score = this.scoreRect(fr, w, h, candidate.x, candidate.y);
        if (score !== null && (!bestPos || compareScores(score, bestPos.score) < 0)) {
          bestPos = { ...candidate, freeRectIndex: i, score };
        }
      }
    }

    return bestPos;
  }

  private splitFreeRects(placed: { x: number; y: number; width: number; height: number }): void {
    const nextFreeRects: FreeRect[] = [];

    // Yerleşen parça ile kesişen bütün boş dikdörtgenleri böl.
    // Sadece seçilen dikdörtgeni bölmek, diğer boş alanların eski haliyle
    // kalmasına ve ilerleyen parçalarda hatalı/gereksiz boşluklara yol açıyordu.
    for (const freeRect of this.freeRects) {
      const intersects =
        placed.x < freeRect.x + freeRect.width &&
        placed.x + placed.width > freeRect.x &&
        placed.y < freeRect.y + freeRect.height &&
        placed.y + placed.height > freeRect.y;

      if (!intersects) {
        nextFreeRects.push(freeRect);
        continue;
      }

      if (placed.x > freeRect.x) {
        nextFreeRects.push({
          x: freeRect.x,
          y: freeRect.y,
          width: placed.x - freeRect.x,
          height: freeRect.height,
        });
      }
      if (placed.x + placed.width < freeRect.x + freeRect.width) {
        nextFreeRects.push({
          x: placed.x + placed.width,
          y: freeRect.y,
          width: freeRect.x + freeRect.width - (placed.x + placed.width),
          height: freeRect.height,
        });
      }
      if (placed.y > freeRect.y) {
        nextFreeRects.push({
          x: freeRect.x,
          y: freeRect.y,
          width: freeRect.width,
          height: placed.y - freeRect.y,
        });
      }
      if (placed.y + placed.height < freeRect.y + freeRect.height) {
        nextFreeRects.push({
          x: freeRect.x,
          y: placed.y + placed.height,
          width: freeRect.width,
          height: freeRect.y + freeRect.height - (placed.y + placed.height),
        });
      }
    }

    this.freeRects = nextFreeRects.filter(rect => rect.width > 0 && rect.height > 0);
    this.pruneDuplicateRects();
  }

  private pruneDuplicateRects(): void {
    this.freeRects = this.freeRects.filter((rect, i) => {
      for (let j = 0; j < this.freeRects.length; j++) {
        if (i !== j &&
            (this.freeRects[j].x !== rect.x ||
             this.freeRects[j].y !== rect.y ||
             this.freeRects[j].width !== rect.width ||
             this.freeRects[j].height !== rect.height) &&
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

  private placeOnShelf(
    width: number,
    height: number,
    allowRotation: boolean,
  ): { x: number; y: number; rotated: boolean } | null {
    const candidates = [{ width, height, rotated: false }];
    if (allowRotation && width !== height) {
      candidates.push({ width: height, height: width, rotated: true });
    }

    type Candidate = {
      x: number;
      y: number;
      width: number;
      height: number;
      rotated: boolean;
      shelfIndex: number;
      isNewShelf: boolean;
      score: [number, number, number];
    };

    let best: Candidate | null = null;

    for (const option of candidates) {
      const packedWidth = option.width + this.kerf;
      const packedHeight = option.height + this.kerf;

      for (let i = 0; i < this.shelves.length; i++) {
        const shelf = this.shelves[i];
        if (packedHeight > shelf.height || shelf.usedWidth + packedWidth > this.binWidth) continue;

        const candidate: Candidate = {
          x: shelf.usedWidth,
          y: shelf.y,
          width: option.width,
          height: option.height,
          rotated: option.rotated,
          shelfIndex: i,
          isNewShelf: false,
          // Existing shelf is always preferred, then the tightest horizontal fit.
          score: [0, this.binWidth - shelf.usedWidth - packedWidth, shelf.y],
        };
        if (!best || compareShelfScores(candidate.score, best.score) < 0) best = candidate;
      }

      const nextY = this.shelves.reduce((sum, shelf) => sum + shelf.height, 0);
      if (nextY + packedHeight <= this.binHeight) {
        const candidate: Candidate = {
          x: 0,
          y: nextY,
          width: option.width,
          height: option.height,
          rotated: option.rotated,
          shelfIndex: this.shelves.length,
          isNewShelf: true,
          score: [1, this.binWidth - packedWidth, nextY],
        };
        if (!best || compareShelfScores(candidate.score, best.score) < 0) best = candidate;
      }
    }

    if (!best) return null;

    if (best.isNewShelf) {
      this.shelves.push({ y: best.y, height: best.height + this.kerf, usedWidth: best.width + this.kerf });
    } else {
      const shelf = this.shelves[best.shelfIndex];
      shelf.usedWidth += best.width + this.kerf;
    }

    return { x: best.x, y: best.y, rotated: best.rotated };
  }

  placeRect(width: number, height: number, allowRotation: boolean): { x: number; y: number; rotated: boolean } | null {
    if (this.heuristic === 'shelf') {
      return this.placeOnShelf(width, height, allowRotation);
    }

    const normalPos = this.findBestPosition(width + this.kerf, height + this.kerf);

    let rotatedPos: { x: number; y: number; freeRectIndex: number; score: [number, number, number, number] } | null = null;
    if (allowRotation && width !== height) {
      rotatedPos = this.findBestPosition(height + this.kerf, width + this.kerf);
    }

    let pos = normalPos;
    let rotated = false;

    if (rotatedPos && normalPos) {
      // Büyük levha parçalarında doğal yönü korumak, sonraki parçalar için
      // uzun ve kullanılabilir boş şeritleri korur. Diğer stratejiler
      // yönleri skorla seçmeye devam eder.
      if (
        this.heuristic !== 'natural-first' &&
        compareScores(rotatedPos.score, normalPos.score) < 0
      ) {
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

    const placedRect = { x: pos!.x, y: pos!.y, width: pwKerf, height: phKerf };

    this.splitFreeRects(placedRect);

    return { x: pos!.x, y: pos!.y, rotated };
  }
}

function compareShelfScores(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

// ─── Sıralama Stratejileri ─────────────────────────────────────────────────

type SortingKey = 'area-desc' | 'max-dim-desc' | 'width-desc' | 'perimeter-desc';

function compareScores(a: [number, number, number, number], b: [number, number, number, number]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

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
  'best-area-fit': 'En Küçük Alan (BAF)',
  'natural-first': 'Doğal Yön Öncelikli',
  'shelf': 'Satır Satır Yerleşim',
};

function layoutCompactness(result: OptimizationResult): number {
  // Aynı sayıda levha kullanan iki sonuçta parça alanı zaten aynıdır.
  // Bu nedenle yalnızca verimlilik karşılaştırması her zaman aynı sonucu
  // seçer. Paketleme zarfını küçültmek tek başına yetmez: satır yerleşimi
  // parçaları farklı yükseklikteki satırlara kilitlediğinde zarf aynı kalabilir
  // ama satırlar arasında büyük iç boşluklar oluşur.
  return result.sheets.reduce((total, sheet) => {
    if (sheet.placedPieces.length === 0) return total;

    const right = Math.max(...sheet.placedPieces.map(piece => piece.x + piece.width));
    const bottom = Math.max(...sheet.placedPieces.map(piece => piece.y + piece.height));
    const envelopeArea = right * bottom;

    // Parçaların sol/üst kenara yakın kalmasını ikincil bir ölçüt yap.
    const distanceFromOrigin = sheet.placedPieces.reduce(
      (sum, piece) => sum + piece.x + piece.y,
      0,
    );

    // Birbirine yatay veya dikey komşu olan parçalar arasındaki gerçek
    // kullanılmayan şeritleri cezalandır. Kerf kadar boşluk normaldir; bu
    // toleransı çıkardığımız için puan yalnızca gereksiz açıklıklara büyür.
    const internalGapArea = sheet.placedPieces.reduce((sum, piece, index) => {
      return sum + sheet.placedPieces.slice(index + 1).reduce((pairSum, other) => {
        const verticalOverlap = Math.max(
          0,
          Math.min(piece.y + piece.height, other.y + other.height) -
            Math.max(piece.y, other.y),
        );
        const horizontalOverlap = Math.max(
          0,
          Math.min(piece.x + piece.width, other.x + other.width) -
            Math.max(piece.x, other.x),
        );
        const horizontalGap =
          piece.x + piece.width <= other.x
            ? other.x - (piece.x + piece.width)
            : other.x + other.width <= piece.x
              ? piece.x - (other.x + other.width)
              : 0;
        const verticalGap =
          piece.y + piece.height <= other.y
            ? other.y - (piece.y + piece.height)
            : other.y + other.height <= piece.y
              ? piece.y - (other.y + other.height)
              : 0;

        const usefulHorizontalGap = Math.max(0, horizontalGap - 3) * verticalOverlap;
        const usefulVerticalGap = Math.max(0, verticalGap - 3) * horizontalOverlap;
        return pairSum + usefulHorizontalGap + usefulVerticalGap;
      }, 0);
    }, 0);

    return total + envelopeArea + internalGapArea * 2 + distanceFromOrigin * 0.1;
  }, 0);
}

function layoutRotationPenalty(result: OptimizationResult): number {
  // Büyük ve uzun parçaların gereksiz döndürülmesi, levha sayısı aynı kalsa
  // bile kesim planını görsel ve pratik olarak kötüleştirir.
  return result.sheets.reduce(
    (total, sheet) =>
      total +
      sheet.placedPieces.reduce(
        (sheetTotal, piece) =>
          sheetTotal + (piece.rotated ? piece.width * piece.height : 0),
        0,
      ),
    0,
  );
}

function layoutBalancePenalty(result: OptimizationResult): number {
  if (result.sheets.length === 0) return 0;

  const wasteRatios = result.sheets.map((sheet) =>
    sheet.width * sheet.height > 0
      ? (sheet.wasteArea / (sheet.width * sheet.height)) * 100
      : 0,
  );
  const maximumWaste = Math.max(...wasteRatios);
  const averageWaste =
    wasteRatios.reduce((sum, waste) => sum + waste, 0) / wasteRatios.length;
  const variance =
    wasteRatios.reduce((sum, waste) => sum + (waste - averageWaste) ** 2, 0) /
    wasteRatios.length;

  // A plan with the same total fire but one almost empty levha is harder to
  // use in practice. Prefer a balanced distribution before visual
  // compactness, then use variance as a stable tie-breaker.
  return maximumWaste * 100 + variance;
}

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

function runBalancedStrategy(
  flatPieces: Rect[],
  stockSheets: StockSheet[],
  kerf: number,
  allowRotation: boolean,
  sortingStrategy: SortingKey,
  heuristic: HeuristicType,
): OptimizationResult | null {
  const sortedPieces = sortPieces(flatPieces, sortingStrategy);
  const totalAllocatedArea = sortedPieces.reduce(
    (sum, piece) => sum + piece.width * piece.height,
    0,
  );
  const averageSheetArea =
    stockSheets.reduce((sum, stock) => sum + stock.width * stock.height, 0) /
    stockSheets.length;
  const lowerBoundSheetCount = Math.max(
    1,
    Math.ceil(totalAllocatedArea / averageSheetArea),
  );
  const targetAllocatedArea = totalAllocatedArea / lowerBoundSheetCount;
  const targetTolerance = targetAllocatedArea * 0.08;

  type BalancedBin = {
    bin: MaxRectsBin;
    stock: StockSheet;
    placedPieces: PlacedPiece[];
    allocatedArea: number;
  };

  type Candidate = {
    binIndex: number;
    bin: MaxRectsBin;
    placement: { x: number; y: number; rotated: boolean };
    score: [number, number, number, number];
  };

  const bins: BalancedBin[] = [];

  for (const piece of sortedPieces) {
    const actualW = Math.max(1, piece.width - kerf);
    const actualH = Math.max(1, piece.height - kerf);
    const allocatedPieceArea = piece.width * piece.height;
    let bestCandidate: Candidate | null = null;

    for (let i = 0; i < bins.length; i++) {
      const trialBin = bins[i].bin.clone();
      const placement = trialBin.placeRect(actualW, actualH, allowRotation);
      if (!placement) continue;

      const nextAllocatedArea = bins[i].allocatedArea + allocatedPieceArea;
      const remainingArea = bins[i].stock.width * bins[i].stock.height - nextAllocatedArea;
      const targetDistance = Math.abs(targetAllocatedArea - nextAllocatedArea);
      const beyondTarget =
        nextAllocatedArea > targetAllocatedArea + targetTolerance ? 1 : 0;
      const score: [number, number, number, number] = [
        beyondTarget,
        targetDistance,
        Math.max(0, remainingArea),
        placement.y,
      ];

      if (!bestCandidate || compareScores(score, bestCandidate.score) < 0) {
        bestCandidate = {
          binIndex: i,
          bin: trialBin,
          placement,
          score,
        };
      }
    }

    // Mevcut levha hedef doluluğu aşacaksa, alt sınırdaki levhalardan biri
    // henüz açılmadıysa yeni levhayı da aday olarak değerlendir.
    if (bins.length < lowerBoundSheetCount) {
      const stock = stockSheets[bins.length % stockSheets.length];
      const newBin = new MaxRectsBin(stock.width, stock.height, kerf, heuristic);
      const placement = newBin.placeRect(actualW, actualH, allowRotation);
      if (placement) {
        const newBinScore: [number, number, number, number] = [
          0,
          Math.abs(targetAllocatedArea - allocatedPieceArea),
          stock.width * stock.height - allocatedPieceArea,
          placement.y,
        ];

        if (
          !bestCandidate ||
          compareScores(newBinScore, bestCandidate.score) < 0
        ) {
          bestCandidate = {
            binIndex: -1,
            bin: newBin,
            placement,
            score: newBinScore,
          };
        }
      }
    }

    if (!bestCandidate) {
      const stock = stockSheets[bins.length % stockSheets.length];
      const newBin = new MaxRectsBin(stock.width, stock.height, kerf, heuristic);
      const placement = newBin.placeRect(actualW, actualH, allowRotation);
      if (!placement) return null;

      bins.push({
        bin: newBin,
        stock,
        allocatedArea: allocatedPieceArea,
        placedPieces: [{
          id: piece.id,
          label: piece.label,
          width: placement.rotated ? actualH : actualW,
          height: placement.rotated ? actualW : actualH,
          x: placement.x,
          y: placement.y,
          rotated: placement.rotated,
          color: piece.color,
          sheetIndex: bins.length,
          bandingEdges: piece.bandingEdges,
          originalWidth: piece.originalWidth,
          originalHeight: piece.originalHeight,
        }],
      });
      continue;
    }

    if (bestCandidate.binIndex === -1) {
      const stock = stockSheets[bins.length % stockSheets.length];
      bins.push({
        bin: bestCandidate.bin,
        stock,
        allocatedArea: allocatedPieceArea,
        placedPieces: [{
          id: piece.id,
          label: piece.label,
          width: bestCandidate.placement.rotated ? actualH : actualW,
          height: bestCandidate.placement.rotated ? actualW : actualH,
          x: bestCandidate.placement.x,
          y: bestCandidate.placement.y,
          rotated: bestCandidate.placement.rotated,
          color: piece.color,
          sheetIndex: bins.length,
          bandingEdges: piece.bandingEdges,
          originalWidth: piece.originalWidth,
          originalHeight: piece.originalHeight,
        }],
      });
      continue;
    }

    const selectedBin = bins[bestCandidate.binIndex];
    selectedBin.bin = bestCandidate.bin;
    selectedBin.allocatedArea += allocatedPieceArea;
    selectedBin.placedPieces.push({
      id: piece.id,
      label: piece.label,
      width: bestCandidate.placement.rotated ? actualH : actualW,
      height: bestCandidate.placement.rotated ? actualW : actualH,
      x: bestCandidate.placement.x,
      y: bestCandidate.placement.y,
      rotated: bestCandidate.placement.rotated,
      color: piece.color,
      sheetIndex: bestCandidate.binIndex,
      bandingEdges: piece.bandingEdges,
      originalWidth: piece.originalWidth,
      originalHeight: piece.originalHeight,
    });
  }

  const sheets: SheetResult[] = bins.map((packed, sheetIndex) => {
    const sheetArea = packed.stock.width * packed.stock.height;
    const actualUsedArea = packed.placedPieces.reduce(
      (sum, piece) => sum + piece.width * piece.height,
      0,
    );

    return {
      sheetIndex,
      label: `${packed.stock.label} #${Math.floor(sheetIndex / stockSheets.length) + 1}`,
      width: packed.stock.width,
      height: packed.stock.height,
      placedPieces: packed.placedPieces,
      usedArea: actualUsedArea,
      wasteArea: sheetArea - packed.allocatedArea,
      wastePercent: ((sheetArea - packed.allocatedArea) / sheetArea) * 100,
    };
  });

  const totalPieceArea = sheets.reduce((sum, sheet) => sum + sheet.usedArea, 0);
  const totalSheetArea = sheets.reduce(
    (sum, sheet) => sum + sheet.width * sheet.height,
    0,
  );

  return {
    sheets,
    totalSheets: sheets.length,
    totalPieces: sortedPieces.length,
    totalArea: totalSheetArea,
    usedArea: totalPieceArea,
    wasteArea: totalSheetArea - totalPieceArea,
    wastePercent: totalSheetArea > 0
      ? ((totalSheetArea - totalPieceArea) / totalSheetArea) * 100
      : 0,
    efficiency: totalSheetArea > 0
      ? (totalPieceArea / totalSheetArea) * 100
      : 0,
    algorithm: {
      sortingStrategy: STRATEGY_LABELS[sortingStrategy],
      placementHeuristic: `${HEURISTIC_LABELS[heuristic]} + Dengeli`,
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
  const heuristics: HeuristicType[] = ['bottom-left', 'short-side-fit', 'long-side-fit', 'best-area-fit', 'natural-first', 'shelf'];

  let bestResult: OptimizationResult | null = null;

  for (const sk of sortingKeys) {
    for (const h of heuristics) {
      // Kerf'i parça boyutuna ekle
      const piecesWithKerf = flatPieces.map(p => ({
        ...p,
        width: p.width + kerf,
        height: p.height + kerf,
      }));

      const candidates = [
        runSingleStrategy(piecesWithKerf, stockSheets, kerf, allowRotation, sk, h),
        runBalancedStrategy(piecesWithKerf, stockSheets, kerf, allowRotation, sk, h),
      ];

      for (const result of candidates) {
        if (!result) continue;

        // Daha iyi mi? (önce daha az levha, sonra daha yüksek verim)
        if (!bestResult) {
          bestResult = result;
        } else {
          const resultCompactness = layoutCompactness(result);
          const bestCompactness = layoutCompactness(bestResult);
          const resultBalance = layoutBalancePenalty(result);
          const bestBalance = layoutBalancePenalty(bestResult);
          const resultRotationPenalty = layoutRotationPenalty(result);
          const bestRotationPenalty = layoutRotationPenalty(bestResult);
          const isBetter =
            result.totalSheets < bestResult.totalSheets ||
            (result.totalSheets === bestResult.totalSheets && (
              result.efficiency > bestResult.efficiency ||
              (result.efficiency === bestResult.efficiency && (
                resultRotationPenalty < bestRotationPenalty ||
                (resultRotationPenalty === bestRotationPenalty && (
                  resultBalance < bestBalance ||
                  (resultBalance === bestBalance && resultCompactness < bestCompactness)
                ))
              ))
            ));
          if (isBetter) {
            bestResult = result;
          }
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
