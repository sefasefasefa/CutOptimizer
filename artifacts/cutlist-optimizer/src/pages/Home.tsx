import React, { useState, useCallback } from 'react';
import { optimize, type Piece, type StockSheet, type OptimizationResult, generateDefaultPieces, generateDefaultStock } from "@/lib/optimizer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2, Plus, Settings2, Play, Ruler, LayoutTemplate, SquareDashedBottomCode, Printer, Brackets } from "lucide-react";
import type { BandingEdges } from "@/lib/optimizer";

const PIECE_COLORS = [
  '#4F46E5', '#059669', '#D97706', '#DC2626', '#7C3AED',
  '#0891B2', '#65A30D', '#DB2777', '#2563EB', '#CA8A04',
  '#16A34A', '#E11D48', '#9333EA', '#0284C7', '#84CC16',
  '#F97316', '#0D9488', '#A21CAF', '#0EA5E9', '#22C55E',
  '#EF4444', '#F59E0B', '#6366F1', '#EC4899', '#14B8A6',
];

function getNextColor(pieces: Piece[]): string {
  const nextId = pieces.length;
  return PIECE_COLORS[nextId % PIECE_COLORS.length];
}

export default function Home() {
  const [pieces, setPieces] = useState<Piece[]>(generateDefaultPieces());
  const [stock, setStock] = useState<StockSheet>({ width: 210, height: 280, label: 'Standart Levha' });
  const [kerf, setKerf] = useState<number>(3);
  const [allowRotation, setAllowRotation] = useState<boolean>(true);
  const [bandingThickness, setBandingThickness] = useState<number>(1);

  const [results, setResults] = useState<OptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [openBandingId, setOpenBandingId] = useState<number | null>(null);

  const handleOptimize = useCallback(() => {
    setIsOptimizing(true);
    // cm → mm dönüşümü
    const mmStock = { ...stock, width: stock.width * 10, height: stock.height * 10 };
    const mmPieces = pieces.map(p => ({
      ...p,
      width: p.width * 10,
      height: p.height * 10,
    }));
    setTimeout(() => {
      const res = optimize(mmPieces, [mmStock], { kerf, allowRotation, bandingThickness });
      // Sonuçları mm → cm dönüştür
      if (res.sheets.length > 0) {
        res.sheets.forEach(sheet => {
          sheet.width /= 10;
          sheet.height /= 10;
          sheet.placedPieces.forEach(pp => {
            pp.width /= 10;
            pp.height /= 10;
            pp.x /= 10;
            pp.y /= 10;
            if (pp.originalWidth) pp.originalWidth /= 10;
            if (pp.originalHeight) pp.originalHeight /= 10;
          });
        });
      }
      setResults(res);
      setIsOptimizing(false);
    }, 200);
  }, [pieces, stock, kerf, allowRotation, bandingThickness]);

  const updatePiece = useCallback((id: number, field: keyof Piece, value: any) => {
    setPieces(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
  }, []);

  const toggleBandingEdge = useCallback((pieceId: number, edge: keyof BandingEdges) => {
    setPieces(prev => prev.map(p => {
      if (p.id !== pieceId) return p;
      const current = p.bandingEdges ?? { top: false, bottom: false, left: false, right: false };
      return { ...p, bandingEdges: { ...current, [edge]: !current[edge] } };
    }));
  }, []);

  const removePiece = useCallback((id: number) => {
    setPieces(prev => prev.filter(p => p.id !== id));
  }, []);

  const addPiece = useCallback(() => {
    const newId = pieces.length > 0 ? Math.max(...pieces.map(p => p.id)) + 1 : 1;
    setPieces(prev => [
      ...prev,
      { id: newId, label: `Parça ${newId}`, width: 30, height: 20, quantity: 1, color: getNextColor(prev) }
    ]);
  }, [pieces]);

  const totalPiecesToCut = pieces.reduce((acc, p) => acc + (p.quantity || 0), 0);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/30 pb-20">
      <header className="border-b border-border bg-card/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-[1400px] mx-auto px-4 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <SquareDashedBottomCode className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">Kesim Optimizasyonu</h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground hide-on-print">
            <span className="hidden sm:inline-block">Hassas Yerleşim Motoru</span>
            {results && (
              <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-2">
                <Printer className="w-4 h-4" />
                Çıktı Al
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* Sol Kolon — Konfigürasyon */}
        <div className="lg:col-span-5 space-y-6">
          {/* Malzeme */}
          <Card>
            <CardHeader className="pb-4 border-b border-border/50 bg-muted/20">
              <CardTitle className="flex items-center gap-2 text-lg">
                <LayoutTemplate className="w-5 h-5 text-primary" />
                Malzeme
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground">Levha Genişliği (cm)</Label>
                <Input
                  type="number"
                  value={stock.width || ''}
                  onChange={(e) => setStock({...stock, width: Number(e.target.value)})}
                  className="font-mono text-lg h-11 bg-muted/50 border-border/50 focus-visible:bg-transparent"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Levha Yüksekliği (cm)</Label>
                <Input
                  type="number"
                  value={stock.height || ''}
                  onChange={(e) => setStock({...stock, height: Number(e.target.value)})}
                  className="font-mono text-lg h-11 bg-muted/50 border-border/50 focus-visible:bg-transparent"
                />
              </div>
            </CardContent>
          </Card>

          {/* Makine Ayarları */}
          <Card>
            <CardHeader className="pb-4 border-b border-border/50 bg-muted/20">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Settings2 className="w-5 h-5 text-primary" />
                Makine Ayarları
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="flex items-center justify-between group">
                <div className="space-y-1">
                  <Label className="text-base group-hover:text-primary transition-colors">Bıçak Kalınlığı (mm)</Label>
                  <p className="text-sm text-muted-foreground">Kesim sırasında kaybolan malzeme</p>
                </div>
                <Input
                  type="number"
                  step="0.1"
                  value={kerf}
                  onChange={(e) => setKerf(Number(e.target.value))}
                  className="w-24 font-mono text-lg text-right bg-muted/50 border-border/50 focus-visible:bg-transparent"
                />
              </div>
              <div className="flex items-center justify-between group">
                <div className="space-y-1">
                  <Label className="text-base group-hover:text-primary transition-colors">Dönmeye İzin Ver</Label>
                  <p className="text-sm text-muted-foreground">Parçaları en iyi yerleşim için döndür</p>
                </div>
                <Switch checked={allowRotation} onCheckedChange={setAllowRotation} />
              </div>
            </CardContent>
          </Card>

          {/* Kenar Bantlama */}
          <Card>
            <CardHeader className="pb-4 border-b border-border/50 bg-muted/20">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Brackets className="w-5 h-5 text-primary" />
                Kenar Bantlama
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between group">
                <div className="space-y-1">
                  <Label className="text-base group-hover:text-primary transition-colors">Bant Kalınlığı (mm)</Label>
                  <p className="text-sm text-muted-foreground">Kenar bandı ile kaybolan ölçü</p>
                </div>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={bandingThickness}
                  onChange={(e) => setBandingThickness(Math.max(0, Number(e.target.value)))}
                  className="w-24 font-mono text-lg text-right bg-muted/50 border-border/50 focus-visible:bg-transparent"
                />
              </div>
              <p className="text-xs text-muted-foreground/70 border-t border-border/30 pt-3">
                Her parçadaki <span className="font-mono font-bold text-primary">B</span> butonu ile 4 kenar ayrı ayrı seçilebilir.
                Bantlı kenarlardan bant kalınlığı kadar küçük kesilir.
              </p>
            </CardContent>
          </Card>

          {/* Kesim Listesi */}
          <Card className="flex flex-col">
            <CardHeader className="pb-4 border-b border-border/50 bg-muted/20 flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Ruler className="w-5 h-5 text-primary" />
                Kesim Listesi
              </CardTitle>
              <span className="text-sm font-mono bg-background border border-border px-3 py-1 rounded-md shadow-sm">
                {totalPiecesToCut} Adet
              </span>
            </CardHeader>
            <CardContent className="pt-6">
              {/* Tablo Başlığı */}
              <div className="grid grid-cols-[16px_1fr_60px_60px_50px_32px_32px] gap-3 mb-3 px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <div></div>
                <div>Parça</div>
                <div className="text-center">Genişlik (cm)</div>
                <div className="text-center">Yükseklik (cm)</div>
                <div className="text-center">Adet</div>
                <div className="text-center" title="Kenar Bantlama">Bant</div>
                <div></div>
              </div>

              {/* Parça Listesi */}
              <div className="space-y-2 mb-6">
                {pieces.map((piece) => (
                  <div key={piece.id} className="grid grid-cols-[16px_1fr_60px_60px_50px_32px_32px] gap-3 items-center bg-muted/30 p-2 rounded-md border border-transparent focus-within:border-primary/30 focus-within:bg-muted/50 transition-colors group">
                    <div className="w-4 h-4 rounded-full shadow-inner ring-1 ring-inset ring-black/20" style={{ backgroundColor: piece.color }} />
                    <Input
                      value={piece.label}
                      onChange={(e) => updatePiece(piece.id, 'label', e.target.value)}
                      className="h-8 px-2 bg-transparent border-transparent group-hover:border-border/50 focus-visible:border-primary"
                    />
                    <Input
                      type="number"
                      value={piece.width || ''}
                      onChange={(e) => updatePiece(piece.id, 'width', Number(e.target.value))}
                      className="h-8 px-2 font-mono text-center bg-transparent border-transparent group-hover:border-border/50 focus-visible:border-primary text-foreground"
                    />
                    <Input
                      type="number"
                      value={piece.height || ''}
                      onChange={(e) => updatePiece(piece.id, 'height', Number(e.target.value))}
                      className="h-8 px-2 font-mono text-center bg-transparent border-transparent group-hover:border-border/50 focus-visible:border-primary text-foreground"
                    />
                    <Input
                      type="number"
                      value={piece.quantity || ''}
                      onChange={(e) => updatePiece(piece.id, 'quantity', Number(e.target.value))}
                      className="h-8 px-2 font-mono text-center bg-transparent border-transparent group-hover:border-border/50 focus-visible:border-primary text-foreground font-semibold"
                    />
                    {/* Bantlama Popup — 4 Kenar Seçimi */}
                    <div className="relative">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setOpenBandingId(openBandingId === piece.id ? null : piece.id)}
                        className="h-8 w-8 relative text-muted-foreground hover:text-primary hover:bg-primary/10"
                      >
                        {/* 4 kenar göstergesi */}
                        <span className={`absolute top-0 left-1/2 -translate-x-1/2 w-3 h-[3px] rounded-full transition-colors ${
                          piece.bandingEdges?.top ? 'bg-primary shadow-[0_0_4px_rgba(249,115,22,0.6)]' : 'bg-muted-foreground/20'
                        }`} />
                        <span className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-[3px] rounded-full transition-colors ${
                          piece.bandingEdges?.bottom ? 'bg-primary shadow-[0_0_4px_rgba(249,115,22,0.6)]' : 'bg-muted-foreground/20'
                        }`} />
                        <span className={`absolute top-1/2 left-0 -translate-y-1/2 h-3 w-[3px] rounded-full transition-colors ${
                          piece.bandingEdges?.left ? 'bg-primary shadow-[0_0_4px_rgba(249,115,22,0.6)]' : 'bg-muted-foreground/20'
                        }`} />
                        <span className={`absolute top-1/2 right-0 -translate-y-1/2 h-3 w-[3px] rounded-full transition-colors ${
                          piece.bandingEdges?.right ? 'bg-primary shadow-[0_0_4px_rgba(249,115,22,0.6)]' : 'bg-muted-foreground/20'
                        }`} />
                      </Button>
                      {openBandingId === piece.id && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setOpenBandingId(null)} />
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-40 bg-popover border border-border rounded-lg shadow-xl p-3">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Bant Kenarları</p>
                            <div className="space-y-1.5">
                              {([
                                ['left', 'Sol'] as const,
                                ['right', 'Sağ'] as const,
                                ['top', 'Üst'] as const,
                                ['bottom', 'Alt'] as const,
                              ]).map(([edge, label]) => {
                                const isChecked = piece.bandingEdges?.[edge] ?? false;
                                return (
                                  <label key={edge} className="flex items-center gap-2 cursor-pointer group py-0.5 px-1 rounded hover:bg-muted/50 transition-colors">
                                    <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[9px] font-bold transition-all ${
                                      isChecked
                                        ? 'bg-primary border-primary text-primary-foreground'
                                        : 'border-muted-foreground/30 text-transparent'
                                    }`}
                                      onClick={(e) => { e.stopPropagation(); toggleBandingEdge(piece.id, edge); }}
                                    >
                                      {isChecked ? '✓' : ''}
                                    </span>
                                    <span className="text-sm group-hover:text-foreground transition-colors">{label}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removePiece(piece.id)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                className="w-full border-dashed border-2 hover:border-primary hover:bg-primary/5 text-muted-foreground hover:text-foreground h-12"
                onClick={addPiece}
              >
                <Plus className="w-5 h-5 mr-2" />
                Parça Ekle
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Sağ Kolon — Sonuçlar */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="sticky top-24">
            <Button
              size="lg"
              className="w-full text-lg h-16 shadow-[0_0_40px_-10px_rgba(249,115,22,0.4)] transition-all hover:scale-[1.01] active:scale-[0.99] mb-8 font-bold tracking-wide hide-on-print"
              onClick={handleOptimize}
              disabled={isOptimizing || pieces.length === 0 || totalPiecesToCut === 0}
            >
              {isOptimizing ? (
                <div className="flex items-center gap-3">
                  <Settings2 className="w-6 h-6 animate-spin" />
                  Yerleşim Hesaplanıyor...
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Play className="w-6 h-6 fill-current" />
                  YERLEŞİM OLUŞTUR
                </div>
              )}
            </Button>

            {results && results.sheets.length > 0 ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Özet İstatistikler */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Kullanılan Levha</span>
                    <span className="text-3xl font-mono font-bold text-foreground">{results.totalSheets}</span>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Yerleşen Parça</span>
                    <span className="text-3xl font-mono font-bold text-foreground">{results.totalPieces}</span>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Verimlilik</span>
                    <span className="text-3xl font-mono font-bold text-emerald-500">{results.efficiency.toFixed(1)}%</span>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-destructive/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Fire</span>
                    <span className="text-3xl font-mono font-bold text-destructive">{results.wastePercent.toFixed(1)}%</span>
                  </div>
                </div>

                {/* Seçilen Algoritma Bilgisi */}
                <div className="text-xs text-muted-foreground/60 text-right font-mono">
                  Algoritma: {results.algorithm.sortingStrategy} + {results.algorithm.placementHeuristic}
                  {' | '}12 strateji denendi, en iyisi seçildi
                </div>

                {/* Görselleştirmeler */}
                <div className="space-y-10 mt-8">
                  {results.sheets.map((sheet, idx) => (
                    <div key={idx} className="space-y-4">
                      <div className="flex items-end justify-between border-b border-border/50 pb-2">
                        <h3 className="text-xl font-bold flex items-center gap-3 text-foreground">
                          <span className="bg-primary text-primary-foreground w-8 h-8 rounded-md flex items-center justify-center text-sm shadow-sm">{idx + 1}</span>
                          {sheet.label}
                        </h3>
                        <div className="flex gap-6 text-sm font-mono text-muted-foreground">
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-primary/50" /> {sheet.placedPieces.length} parça</span>
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-destructive/50" /> %{sheet.wastePercent.toFixed(1)} fire</span>
                        </div>
                      </div>

                      {/* SVG Tuval — Blueprint Stili */}
                      <div
                        className="relative w-full rounded-md border-2 border-border overflow-hidden bg-[#0F172A] shadow-inner print:border-black print:bg-white"
                        style={{ aspectRatio: `${sheet.width} / ${sheet.height}` }}
                      >
                        {/* Izgara deseni */}
                        <div className="absolute inset-0 opacity-10 pointer-events-none hide-on-print"
                             style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

                        <svg viewBox={`0 0 ${sheet.width} ${sheet.height}`} className="w-full h-full relative z-10">
                          {sheet.placedPieces.map((p, i) => {
                            // Etiket boyut kontrolü
                            const showLabel = p.width > sheet.width * 0.06 && p.height > sheet.height * 0.05;
                            const showDims = p.width > sheet.width * 0.1 && p.height > sheet.height * 0.08;
                            const hasBanding = p.bandingEdges && (p.bandingEdges.top || p.bandingEdges.bottom || p.bandingEdges.left || p.bandingEdges.right);
                            const showBandingIcon = showLabel && hasBanding;

                            return (
                              <g key={i} className="group transition-opacity hover:opacity-90 cursor-crosshair">
                                <rect
                                  x={p.x}
                                  y={p.y}
                                  width={p.width}
                                  height={p.height}
                                  fill={hasBanding ? `${p.color}dd` : p.color}
                                  stroke="rgba(0,0,0,0.4)"
                                  strokeWidth={Math.max(sheet.width / 800, 1)}
                                  className="transition-all print:stroke-black print:stroke-[2px]"
                                />
                                {/* Bantlama göstergesi — ince iç çerçeve */}
                                {hasBanding && (
                                  <rect
                                    x={p.x + 2}
                                    y={p.y + 2}
                                    width={Math.max(0, p.width - 4)}
                                    height={Math.max(0, p.height - 4)}
                                    fill="none"
                                    stroke="rgba(255,255,255,0.25)"
                                    strokeWidth={1}
                                    strokeDasharray="3 2"
                                    className="pointer-events-none"
                                  />
                                )}
                                {/* Etiket */}
                                {showLabel && (
                                  <text
                                    x={p.x + p.width / 2}
                                    y={p.y + p.height / 2 + (showDims ? -Math.max(sheet.width / 80, 8) : 0)}
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    fill="#FFFFFF"
                                    fontSize={Math.max(sheet.width / 40, 14)}
                                    fontWeight="bold"
                                    className="pointer-events-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] font-sans"
                                  >
                                    {p.label}{showBandingIcon ? ' ◇' : ''}
                                  </text>
                                )}
                                {/* Boyutlar */}
                                {showDims && (
                                  <text
                                    x={p.x + p.width / 2}
                                    y={p.y + p.height / 2 + Math.max(sheet.width / 60, 10)}
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    fill="rgba(255,255,255,0.9)"
                                    fontSize={Math.max(sheet.width / 65, 11)}
                                    className="pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] font-mono tracking-wider"
                                  >
                                    {p.originalWidth ? `${p.originalWidth}→${Math.round(p.width)}` : Math.round(p.width)}×{p.originalHeight ? `${p.originalHeight}→${Math.round(p.height)}` : Math.round(p.height)}
                                  </text>
                                )}

                                {/* Native Tooltip */}
                                <title>{`${p.label}\nKesim: ${p.width}mm × ${p.height}mm${p.rotated ? '\nDöndürüldü: Evet' : ''}${hasBanding ? '\nBantlı Kenarlar: ' + [p.bandingEdges?.left ? 'Sol' : '', p.bandingEdges?.right ? 'Sağ' : '', p.bandingEdges?.top ? 'Üst' : '', p.bandingEdges?.bottom ? 'Alt' : ''].filter(Boolean).join(', ') : ''}`}</title>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : results && results.sheets.length === 0 ? (
              <div className="h-80 flex flex-col items-center justify-center text-muted-foreground border-2 border-dashed border-border rounded-xl bg-card/30">
                <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6 shadow-inner">
                  <LayoutTemplate className="w-10 h-10 text-muted-foreground/50" />
                </div>
                <h3 className="text-xl font-medium text-foreground mb-2">Yerleşim Mümkün Değil</h3>
                <p className="max-w-md text-center">Parçalar mevcut levha boyutlarına sığmıyor. Levha boyutlarını büyütmeyi veya parça ölçülerini küçültmeyi deneyin.</p>
              </div>
            ) : (
              <div className="h-80 flex flex-col items-center justify-center text-muted-foreground border-2 border-dashed border-border rounded-xl bg-card/30">
                <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6 shadow-inner">
                  <LayoutTemplate className="w-10 h-10 text-muted-foreground/50" />
                </div>
                <h3 className="text-xl font-medium text-foreground mb-2">Optimizasyona Hazır</h3>
                <p className="max-w-md text-center">Soldaki alanlarda malzeme ve parçalarınızı ayarlayın, ardından motoru çalıştırarak en iyi yerleşimi bulun.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
