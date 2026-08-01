import { useState, useCallback, useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Trash2, Plus, Settings, Ruler, Table2, Download, Printer, Maximize2, Minimize2, Percent, Blocks, Gauge } from 'lucide-react';
import { optimize, type Piece, type StockSheet, type OptimizationResult, type SheetResult, generateDefaultPieces, generateDefaultStock } from '@/lib/optimizer';

type Tab = 'pieces' | 'settings' | 'results';

export default function Home() {
  const [pieces, setPieces] = useState<Piece[]>(generateDefaultPieces());
  const [stockSheets, setStockSheets] = useState<StockSheet[]>(generateDefaultStock());
  const [kerf, setKerf] = useState(3);
  const [allowRotation, setAllowRotation] = useState(true);
  const [result, setResult] = useState<OptimizationResult | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('pieces');
  const [expandedSheet, setExpandedSheet] = useState<number | null>(null);
  const [newPiece, setNewPiece] = useState({ label: '', width: '', height: '', quantity: '1' });
  const [stockWidth, setStockWidth] = useState(String(stockSheets[0]?.width || 2440));
  const [stockHeight, setStockHeight] = useState(String(stockSheets[0]?.height || 1220));
  const [showAddForm, setShowAddForm] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const handleAddPiece = useCallback(() => {
    const w = parseFloat(newPiece.width);
    const h = parseFloat(newPiece.height);
    const q = parseInt(newPiece.quantity) || 1;
    if (!newPiece.label.trim() || isNaN(w) || isNaN(h) || w <= 0 || h <= 0) return;

    const maxId = pieces.reduce((max, p) => Math.max(max, p.id), 0);
    setPieces(prev => [...prev, {
      id: maxId + 1,
      label: newPiece.label.trim(),
      width: w,
      height: h,
      quantity: q,
      color: '',
    }]);
    setNewPiece({ label: '', width: '', height: '', quantity: '1' });
    setShowAddForm(false);
  }, [newPiece, pieces]);

  const handleRemovePiece = useCallback((id: number) => {
    setPieces(prev => prev.filter(p => p.id !== id));
  }, []);

  const handleUpdateStock = useCallback(() => {
    const w = parseFloat(stockWidth);
    const h = parseFloat(stockHeight);
    if (!isNaN(w) && !isNaN(h) && w > 0 && h > 0) {
      setStockSheets([{ width: w, height: h, label: 'Standard Sheet' }]);
      if (result) setResult(null);
    }
  }, [stockWidth, stockHeight]);

  const handleOptimize = useCallback(() => {
    if (pieces.length === 0) return;
    setOptimizing(true);
    // Small delay to show loading state
    setTimeout(() => {
      const res = optimize(pieces, stockSheets, { kerf, allowRotation });
      setResult(res);
      setOptimizing(false);
      setActiveTab('results');
      setExpandedSheet(null);
    }, 300);
  }, [pieces, stockSheets, kerf, allowRotation]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const totalPiecesCount = useMemo(() =>
    pieces.reduce((sum, p) => sum + p.quantity, 0),
    [pieces]
  );

  // Helper to render a sheet visualization
  const renderSheetVisual = (sheet: SheetResult, index: number, compact: boolean = false) => {
    const scale = compact
      ? Math.min(180 / sheet.width, 280 / sheet.height, 0.15)
      : Math.min(360 / sheet.width, 500 / sheet.height, 0.3);
    const svgW = sheet.width * scale;
    const svgH = sheet.height * scale;

    return (
      <div className="border rounded-lg overflow-hidden bg-white">
        <div className="p-3 border-b bg-muted/30 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{sheet.label}</span>
            <Badge variant="outline" className="text-xs">
              {sheet.placedPieces.length} pieces
            </Badge>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>Waste: {sheet.wastePercent.toFixed(1)}%</span>
            <span>{sheet.width}×{sheet.height}mm</span>
            {!compact && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setExpandedSheet(expandedSheet === index ? null : index)}
              >
                {expandedSheet === index ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
              </Button>
            )}
          </div>
        </div>
        <div className="p-4 flex justify-center">
          <svg
            viewBox={`0 0 ${sheet.width} ${sheet.height}`}
            width={expandedSheet === index ? Math.min(800, sheet.width * Math.min(600 / sheet.width, 800 / sheet.height, 0.8)) : svgW}
            height={expandedSheet === index ? Math.min(600, sheet.height * Math.min(600 / sheet.width, 800 / sheet.height, 0.8)) : svgH}
            className="border border-gray-200 bg-gray-50"
            style={{ maxWidth: '100%', height: 'auto' }}
          >
            {/* Sheet background */}
            <rect x="0" y="0" width={sheet.width} height={sheet.height} fill="#f8f9fa" stroke="#ccc" strokeWidth="1" />

            {/* Placed pieces */}
            {sheet.placedPieces.map((piece, i) => (
              <g key={i}>
                <rect
                  x={piece.x}
                  y={piece.y}
                  width={piece.width}
                  height={piece.height}
                  fill={piece.color}
                  stroke="#fff"
                  strokeWidth="2"
                  rx="1"
                  opacity="0.9"
                />
                {/* Label */}
                {expandedSheet === index ? (
                  <>
                    <text
                      x={piece.x + piece.width / 2}
                      y={piece.y + piece.height / 2 - 6}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="white"
                      fontSize={Math.min(piece.width, piece.height) / 8}
                      fontWeight="bold"
                      style={{ pointerEvents: 'none' }}
                    >
                      {piece.label}
                    </text>
                    <text
                      x={piece.x + piece.width / 2}
                      y={piece.y + piece.height / 2 + 10}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="rgba(255,255,255,0.8)"
                      fontSize={Math.min(piece.width, piece.height) / 12}
                      style={{ pointerEvents: 'none' }}
                    >
                      {piece.width}×{piece.height}
                      {piece.rotated ? ' ↻' : ''}
                    </text>
                  </>
                ) : (
                  <>
                    {piece.width * piece.height > 5000 && (
                      <text
                        x={piece.x + piece.width / 2}
                        y={piece.y + piece.height / 2}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="white"
                        fontSize={Math.min(piece.width, piece.height) / 10}
                        fontWeight="bold"
                        style={{ pointerEvents: 'none' }}
                      >
                        {piece.label}
                      </text>
                    )}
                  </>
                )}
                {/* Kerf indicator when zoomed */}
                {expandedSheet === index && kerf > 0 && (
                  <circle
                    cx={piece.x + piece.width}
                    cy={piece.y + piece.height}
                    r="3"
                    fill="rgba(255,100,100,0.6)"
                  />
                )}
                {/* Tooltip target (invisible rect for hover) */}
                <title>{piece.label}: {piece.width}×{piece.height}mm{piece.rotated ? ' (rotated)' : ''}</title>
              </g>
            ))}
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <Ruler className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">CutList Optimizer</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">Minimize waste, maximize yield</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="hidden sm:flex gap-2"
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
              <Button
                size="lg"
                onClick={handleOptimize}
                disabled={optimizing || pieces.length === 0}
                className="gap-2 font-semibold shadow-lg shadow-primary/25"
              >
                {optimizing ? (
                  <>Optimizing...</>
                ) : (
                  <>
                    <Blocks className="h-5 w-5" />
                    Optimize
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6" ref={printRef}>
        {/* Tab Navigation */}
        <div className="flex gap-1 mb-6 p-1 bg-muted/60 rounded-lg w-fit">
          {([
            { id: 'pieces' as Tab, label: 'Pieces', icon: Table2 },
            { id: 'settings' as Tab, label: 'Settings', icon: Settings },
            { id: 'results' as Tab, label: 'Results', icon: Gauge, disabled: !result },
          ]).map(tab => (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'default' : 'ghost'}
              size="sm"
              disabled={tab.disabled}
              onClick={() => setActiveTab(tab.id)}
              className="gap-2"
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {tab.id === 'results' && result && (
                <Badge variant="secondary" className="ml-1 text-xs">
                  {result.totalSheets}s
                </Badge>
              )}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Pieces & Settings */}
          <div className={`lg:col-span-1 space-y-6 ${activeTab === 'results' ? 'hidden lg:block' : ''}`}>
            {/* Pieces Section */}
            <Card className={activeTab === 'pieces' || activeTab === 'results' ? '' : 'hidden'}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Table2 className="h-4 w-4" />
                      Pieces
                    </CardTitle>
                    <CardDescription>
                      {pieces.length} types · {totalPiecesCount} total
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddForm(!showAddForm)}
                    className="gap-1"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {showAddForm && (
                  <div className="mb-4 p-3 border rounded-lg bg-muted/30 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <Label className="text-xs">Label</Label>
                        <Input
                          value={newPiece.label}
                          onChange={e => setNewPiece(p => ({ ...p, label: e.target.value }))}
                          placeholder="e.g. Shelf"
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Width (mm)</Label>
                        <Input
                          type="number"
                          value={newPiece.width}
                          onChange={e => setNewPiece(p => ({ ...p, width: e.target.value }))}
                          placeholder="120"
                          min="1"
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Height (mm)</Label>
                        <Input
                          type="number"
                          value={newPiece.height}
                          onChange={e => setNewPiece(p => ({ ...p, height: e.target.value }))}
                          placeholder="60"
                          min="1"
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Quantity</Label>
                        <Input
                          type="number"
                          value={newPiece.quantity}
                          onChange={e => setNewPiece(p => ({ ...p, quantity: e.target.value }))}
                          min="1"
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="flex items-end">
                        <Button size="sm" className="w-full h-8" onClick={handleAddPiece}>
                          Add Piece
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {pieces.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p className="text-sm">No pieces added yet</p>
                    <Button variant="link" size="sm" onClick={() => setShowAddForm(true)}>
                      Add your first piece
                    </Button>
                  </div>
                ) : (
                  <ScrollArea className="max-h-[400px]">
                    <div className="space-y-2">
                      {pieces.map(piece => (
                        <div
                          key={piece.id}
                          className="flex items-center gap-3 p-2.5 rounded-lg border hover:bg-muted/50 transition-colors group"
                        >
                          <div
                            className="w-4 h-4 rounded flex-shrink-0"
                            style={{ backgroundColor: piece.color || '#888' }}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">{piece.label}</div>
                            <div className="text-xs text-muted-foreground">
                              {piece.width} × {piece.height}mm · ×{piece.quantity}
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                            onClick={() => handleRemovePiece(piece.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>

            {/* Settings Section */}
            <Card className={activeTab === 'settings' || activeTab === 'results' ? '' : 'hidden'}>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Stock Sheet */}
                <div>
                  <Label className="text-sm font-medium flex items-center gap-2 mb-2">
                    <Ruler className="h-3.5 w-3.5" />
                    Stock Sheet Size
                  </Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">Width (mm)</Label>
                      <Input
                        type="number"
                        value={stockWidth}
                        onChange={e => { setStockWidth(e.target.value); if (result) setResult(null); }}
                        min="1"
                        className="h-9"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Height (mm)</Label>
                      <Input
                        type="number"
                        value={stockHeight}
                        onChange={e => { setStockHeight(e.target.value); if (result) setResult(null); }}
                        min="1"
                        className="h-9"
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Kerf */}
                <div>
                  <Label className="text-sm font-medium flex items-center gap-2 mb-2">
                    <Percent className="h-3.5 w-3.5" />
                    Kerf / Blade Width
                  </Label>
                  <div className="flex items-center gap-3">
                    <Input
                      type="number"
                      value={kerf}
                      onChange={e => setKerf(parseFloat(e.target.value) || 0)}
                      min="0"
                      step="0.5"
                      className="h-9 w-24"
                    />
                    <span className="text-sm text-muted-foreground">mm</span>
                    <p className="text-xs text-muted-foreground ml-2">
                      Material lost per cut
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Rotation Toggle */}
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-medium">Allow Rotation</Label>
                    <p className="text-xs text-muted-foreground">Rotate pieces for better fit</p>
                  </div>
                  <Switch
                    checked={allowRotation}
                    onCheckedChange={setAllowRotation}
                  />
                </div>

                <Separator />

                {/* Presets */}
                <div>
                  <Label className="text-sm font-medium mb-2 block">Quick Presets</Label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'Plywood 2440×1220', w: 2440, h: 1220 },
                      { label: 'MDF 2800×2070', w: 2800, h: 2070 },
                      { label: 'OSB 2500×1250', w: 2500, h: 1250 },
                      { label: 'Melamine 2800×1830', w: 2800, h: 1830 },
                    ].map(preset => (
                      <Button
                        key={preset.label}
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => {
                          setStockWidth(String(preset.w));
                          setStockHeight(String(preset.h));
                          if (result) setResult(null);
                        }}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Optimize Button (for mobile) */}
            <div className="lg:hidden">
              <Button
                className="w-full gap-2 h-12 text-base font-semibold shadow-lg"
                size="lg"
                onClick={handleOptimize}
                disabled={optimizing || pieces.length === 0}
              >
                <Blocks className="h-5 w-5" />
                {optimizing ? 'Optimizing...' : 'Run Optimization'}
              </Button>
            </div>
          </div>

          {/* Right Column - Results */}
          <div className={`lg:col-span-2 ${activeTab === 'results' ? '' : 'hidden lg:block'}`}>
            {!result ? (
              <Card className="h-full">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <Blocks className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Ready to Optimize</h3>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    Add your pieces and configure your stock sheet, then click Optimize to see the results.
                  </p>
                  <div className="flex gap-4 mt-6 text-xs text-muted-foreground">
                    <span>{pieces.length} piece types</span>
                    <span>{stockSheets[0]?.width}×{stockSheets[0]?.height}mm sheet</span>
                    <span>{kerf}mm kerf</span>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold text-primary">{result.totalSheets}</div>
                      <div className="text-xs text-muted-foreground mt-1">Sheets Used</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold">{result.totalPieces}</div>
                      <div className="text-xs text-muted-foreground mt-1">Pieces Cut</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold" style={{ color: result.efficiency > 75 ? '#16a34a' : result.efficiency > 60 ? '#ca8a04' : '#dc2626' }}>
                        {result.efficiency.toFixed(1)}%
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">Efficiency</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold text-destructive">{result.wastePercent.toFixed(1)}%</div>
                      <div className="text-xs text-muted-foreground mt-1">Waste</div>
                    </CardContent>
                  </Card>
                </div>

                {/* Efficiency Bar */}
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">Material Utilization</span>
                      <span className="text-sm font-bold">{result.efficiency.toFixed(1)}%</span>
                    </div>
                    <div className="h-4 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${Math.min(result.efficiency, 100)}%`,
                          background: result.efficiency > 75
                            ? 'linear-gradient(90deg, #16a34a, #22c55e)'
                            : result.efficiency > 60
                            ? 'linear-gradient(90deg, #ca8a04, #eab308)'
                            : 'linear-gradient(90deg, #dc2626, #ef4444)',
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>Waste: {result.wastePercent.toFixed(1)}% ({result.wasteArea.toLocaleString()} mm²)</span>
                      <span>Used: {result.efficiency.toFixed(1)}% ({result.usedArea.toLocaleString()} mm²)</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Sheet Visualizations */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-lg">Cut Layouts</h3>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1">
                        <Printer className="h-4 w-4" />
                        Print
                      </Button>
                    </div>
                  </div>

                  {result.sheets.map((sheet, index) => (
                    <div key={index}>
                      {renderSheetVisual(sheet, index)}
                    </div>
                  ))}
                </div>

                {/* Per-Sheet Breakdown */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Per-Sheet Detail</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-muted/30">
                            <th className="text-left p-3 font-medium">Sheet</th>
                            <th className="text-right p-3 font-medium">Pieces</th>
                            <th className="text-right p-3 font-medium">Used</th>
                            <th className="text-right p-3 font-medium">Waste</th>
                            <th className="text-right p-3 font-medium">Efficiency</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.sheets.map((sheet, i) => {
                            const sheetEff = ((sheet.usedArea) / (sheet.width * sheet.height)) * 100;
                            return (
                              <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                                <td className="p-3 font-medium">{sheet.label}</td>
                                <td className="p-3 text-right">{sheet.placedPieces.length}</td>
                                <td className="p-3 text-right">{(sheet.usedArea / 1000000).toFixed(2)} m²</td>
                                <td className="p-3 text-right text-destructive">{sheet.wastePercent.toFixed(1)}%</td>
                                <td className="p-3 text-right">
                                  <Badge variant={sheetEff > 75 ? 'default' : sheetEff > 60 ? 'secondary' : 'destructive'}>
                                    {sheetEff.toFixed(1)}%
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                {/* Cut List */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Cut List</CardTitle>
                    <CardDescription>All pieces with their positions</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-muted/30">
                            <th className="text-left p-3 font-medium">Piece</th>
                            <th className="text-right p-3 font-medium">Width</th>
                            <th className="text-right p-3 font-medium">Height</th>
                            <th className="text-left p-3 font-medium">Position</th>
                            <th className="text-center p-3 font-medium">Sheet</th>
                            <th className="text-center p-3 font-medium">Rotated</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.sheets.flatMap(sheet =>
                            sheet.placedPieces.map((piece, idx) => (
                              <tr key={`${sheet.sheetIndex}-${idx}`} className="border-b last:border-0 hover:bg-muted/30">
                                <td className="p-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 rounded" style={{ backgroundColor: piece.color }} />
                                    <span>{piece.label}</span>
                                  </div>
                                </td>
                                <td className="p-3 text-right tabular-nums">{piece.width}mm</td>
                                <td className="p-3 text-right tabular-nums">{piece.height}mm</td>
                                <td className="p-3 text-left tabular-nums text-muted-foreground">
                                  X={piece.x}, Y={piece.y}
                                </td>
                                <td className="p-3 text-center">{sheet.sheetIndex + 1}</td>
                                <td className="p-3 text-center">
                                  {piece.rotated ? (
                                    <Badge variant="outline" className="text-xs">↻</Badge>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t mt-12 py-6 text-center text-xs text-muted-foreground">
        <p>CutList Optimizer — Precision cutting layout calculator for woodworkers and fabricators</p>
      </footer>

      {/* Print Styles */}
      <style>{`
        @media print {
          header, footer, .lg\\:hidden, [data-print-hide] {
            display: none !important;
          }
          .max-w-7xl {
            max-width: 100% !important;
            padding: 0 !important;
          }
          body {
            background: white !important;
          }
          @page {
            margin: 10mm;
          }
        }
      `}</style>
    </div>
  );
}
