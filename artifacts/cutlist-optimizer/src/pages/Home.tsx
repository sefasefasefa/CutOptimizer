import React, { useState } from 'react';
import { optimize, type Piece, type StockSheet, type OptimizationResult, generateDefaultPieces, generateDefaultStock } from "@/lib/optimizer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2, Plus, Settings2, Play, Ruler, LayoutTemplate, SquareDashedBottomCode, Printer } from "lucide-react";

// The same palette used in optimizer.ts to assign valid colors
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
  const [stock, setStock] = useState<StockSheet>(generateDefaultStock()[0] || { width: 2440, height: 1220, label: 'Standard Sheet' });
  const [kerf, setKerf] = useState<number>(3);
  const [allowRotation, setAllowRotation] = useState<boolean>(true);
  
  const [results, setResults] = useState<OptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  const handleOptimize = () => {
    setIsOptimizing(true);
    // Slight delay to allow UI to show loading state (adds a sense of algorithm weight)
    setTimeout(() => {
      const res = optimize(pieces, [stock], { kerf, allowRotation });
      setResults(res);
      setIsOptimizing(false);
    }, 150);
  };

  const updatePiece = (id: number, field: keyof Piece, value: any) => {
    setPieces(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const removePiece = (id: number) => {
    setPieces(prev => prev.filter(p => p.id !== id));
  };

  const addPiece = () => {
    const newId = pieces.length > 0 ? Math.max(...pieces.map(p => p.id)) + 1 : 1;
    setPieces(prev => [
      ...prev,
      { id: newId, label: `Part ${newId}`, width: 300, height: 200, quantity: 1, color: getNextColor(prev) }
    ]);
  };

  const totalPiecesToCut = pieces.reduce((acc, p) => acc + (p.quantity || 0), 0);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/30 pb-20">
      <header className="border-b border-border bg-card/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-[1400px] mx-auto px-4 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <SquareDashedBottomCode className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">Cut List Optimizer</h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground hide-on-print">
            <span className="hidden sm:inline-block">Precision Layout Engine</span>
            {results && (
              <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-2">
                <Printer className="w-4 h-4" />
                Print Layout
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column - Configuration */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader className="pb-4 border-b border-border/50 bg-muted/20">
              <CardTitle className="flex items-center gap-2 text-lg">
                <LayoutTemplate className="w-5 h-5 text-primary" />
                Stock Material
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground">Sheet Width (mm)</Label>
                <Input 
                  type="number" 
                  value={stock.width || ''} 
                  onChange={(e) => setStock({...stock, width: Number(e.target.value)})} 
                  className="font-mono text-lg h-11 bg-muted/50 border-border/50 focus-visible:bg-transparent" 
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Sheet Height (mm)</Label>
                <Input 
                  type="number" 
                  value={stock.height || ''} 
                  onChange={(e) => setStock({...stock, height: Number(e.target.value)})} 
                  className="font-mono text-lg h-11 bg-muted/50 border-border/50 focus-visible:bg-transparent" 
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4 border-b border-border/50 bg-muted/20">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Settings2 className="w-5 h-5 text-primary" />
                Machine Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="flex items-center justify-between group">
                <div className="space-y-1">
                  <Label className="text-base group-hover:text-primary transition-colors">Blade Kerf (mm)</Label>
                  <p className="text-sm text-muted-foreground">Material lost during cut</p>
                </div>
                <Input 
                  type="number" 
                  value={kerf} 
                  onChange={(e) => setKerf(Number(e.target.value))} 
                  className="w-24 font-mono text-lg text-right bg-muted/50 border-border/50 focus-visible:bg-transparent" 
                />
              </div>
              <div className="flex items-center justify-between group">
                <div className="space-y-1">
                  <Label className="text-base group-hover:text-primary transition-colors">Allow Rotation</Label>
                  <p className="text-sm text-muted-foreground">Rotate pieces to maximize fit</p>
                </div>
                <Switch checked={allowRotation} onCheckedChange={setAllowRotation} />
              </div>
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader className="pb-4 border-b border-border/50 bg-muted/20 flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Ruler className="w-5 h-5 text-primary" />
                Cut List
              </CardTitle>
              <span className="text-sm font-mono bg-background border border-border px-3 py-1 rounded-md shadow-sm">
                {totalPiecesToCut} Total
              </span>
            </CardHeader>
            <CardContent className="pt-6">
              {/* Pieces Table Header */}
              <div className="grid grid-cols-[16px_1fr_60px_60px_50px_32px] gap-3 mb-3 px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <div></div>
                <div>Label</div>
                <div className="text-center">W</div>
                <div className="text-center">H</div>
                <div className="text-center">Qty</div>
                <div></div>
              </div>
              
              {/* Pieces List */}
              <div className="space-y-2 mb-6">
                {pieces.map((piece) => (
                  <div key={piece.id} className="grid grid-cols-[16px_1fr_60px_60px_50px_32px] gap-3 items-center bg-muted/30 p-2 rounded-md border border-transparent focus-within:border-primary/30 focus-within:bg-muted/50 transition-colors group">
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
                Add Part
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Results */}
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
                  Calculating Layout...
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Play className="w-6 h-6 fill-current" />
                  GENERATE LAYOUT
                </div>
              )}
            </Button>

            {results ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Summary Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Sheets Used</span>
                    <span className="text-3xl font-mono font-bold text-foreground">{results.totalSheets}</span>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Parts Placed</span>
                    <span className="text-3xl font-mono font-bold text-foreground">{results.totalPieces}</span>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Efficiency</span>
                    <span className="text-3xl font-mono font-bold text-emerald-500">{results.efficiency.toFixed(1)}%</span>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-5 flex flex-col items-start justify-center shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-destructive/5 rounded-bl-full pointer-events-none" />
                    <span className="text-sm text-muted-foreground mb-2 font-medium">Waste</span>
                    <span className="text-3xl font-mono font-bold text-destructive">{results.wastePercent.toFixed(1)}%</span>
                  </div>
                </div>

                {/* Visualizations */}
                <div className="space-y-10 mt-8">
                  {results.sheets.map((sheet, idx) => (
                    <div key={idx} className="space-y-4">
                      <div className="flex items-end justify-between border-b border-border/50 pb-2">
                        <h3 className="text-xl font-bold flex items-center gap-3 text-foreground">
                          <span className="bg-primary text-primary-foreground w-8 h-8 rounded-md flex items-center justify-center text-sm shadow-sm">{idx + 1}</span>
                          {sheet.label}
                        </h3>
                        <div className="flex gap-6 text-sm font-mono text-muted-foreground">
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-primary/50" /> {sheet.placedPieces.length} parts</span>
                          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-destructive/50" /> {sheet.wastePercent.toFixed(1)}% waste</span>
                        </div>
                      </div>
                      
                      {/* SVG Canvas - Blueprint Style */}
                      <div 
                        className="relative w-full rounded-md border-2 border-border overflow-hidden bg-[#0F172A] shadow-inner print:border-black print:bg-white" 
                        style={{ aspectRatio: `${sheet.width} / ${sheet.height}` }}
                      >
                        {/* Blueprint grid pattern */}
                        <div className="absolute inset-0 opacity-10 pointer-events-none hide-on-print" 
                             style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
                        
                        <svg viewBox={`0 0 ${sheet.width} ${sheet.height}`} className="w-full h-full relative z-10">
                          {sheet.placedPieces.map((p, i) => {
                            // Determine if text fits
                            const showLabel = p.width > sheet.width * 0.06 && p.height > sheet.height * 0.05;
                            const showDims = p.width > sheet.width * 0.1 && p.height > sheet.height * 0.08;
                            
                            return (
                              <g key={i} className="group transition-opacity hover:opacity-90 cursor-crosshair">
                                <rect
                                  x={p.x}
                                  y={p.y}
                                  width={p.width}
                                  height={p.height}
                                  fill={p.color}
                                  stroke="rgba(0,0,0,0.4)"
                                  strokeWidth={Math.max(sheet.width / 800, 1)}
                                  className="transition-all print:stroke-black print:stroke-[2px]"
                                />
                                {/* Label */}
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
                                    {p.label}
                                  </text>
                                )}
                                {/* Dimensions */}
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
                                    {p.width}×{p.height}
                                  </text>
                                )}
                                
                                {/* Native Tooltip */}
                                <title>{`${p.label}\n${p.width}mm × ${p.height}mm\nRotated: ${p.rotated ? 'Yes' : 'No'}`}</title>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-80 flex flex-col items-center justify-center text-muted-foreground border-2 border-dashed border-border rounded-xl bg-card/30">
                <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6 shadow-inner">
                  <LayoutTemplate className="w-10 h-10 text-muted-foreground/50" />
                </div>
                <h3 className="text-xl font-medium text-foreground mb-2">Ready to Optimize</h3>
                <p className="max-w-md text-center">Configure your stock and parts on the left, then run the engine to generate an optimal layout.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
