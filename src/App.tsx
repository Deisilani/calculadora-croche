import { useState, useRef, useEffect } from "react";
import jsPDF from "jspdf";

const PRODUCTS = [
  "Sousplat", "Pano de prato", "Tapete", "Chaveiro", "Amigurumi",
  "Saia", "Blusa", "Vestido", "Jogo americano", "Porta-copos",
];
const YARNS = [
  "Fio 6", "Fio 8", "Fio de malha", "Barroco", "Fio 4",
  "Spesso", "Amigurumi", "Cléa", "Anne", "Princesa", "Encanto",
];
const MATERIALS = ["Agulhas", "Miçangas", "Linhas"];

// ─── Types ────────────────────────────────────────────────────────────────────

type YarnUnit = "g" | "kg";

type Item = {
  id: string;
  product: string;
  yarns: string[];
  materials: string[];
  quantity: string;
  hoursPerPiece: string;
  yarnPricePerKg: string;
  yarnAmount: string;
  yarnUnit: YarnUnit;
};

function newItem(): Item {
  return {
    id: crypto.randomUUID(),
    product: "",
    yarns: [],
    materials: [],
    quantity: "",
    hoursPerPiece: "",
    yarnPricePerKg: "",
    yarnAmount: "",
    yarnUnit: "g",
  };
}

// ─── Per-item derived values ──────────────────────────────────────────────────

function calcItem(item: Item, rate: number) {
  const qty = parseFloat(item.quantity) || 0;
  const hpp = parseFloat(item.hoursPerPiece) || 0;
  const pricePerKg = parseFloat(item.yarnPricePerKg) || 0;
  const amt = parseFloat(item.yarnAmount) || 0;
  const hoursTotal = qty > 0 && hpp > 0 ? qty * hpp : 0;
  const yarnCostPerPiece = item.yarnUnit === "g" ? (amt / 1000) * pricePerKg : amt * pricePerKg;
  const yarnCostTotal = yarnCostPerPiece * (qty || 1);
  const laborCost = hoursTotal * rate;
  const baseCost = laborCost + yarnCostTotal;
  return { qty, hpp, hoursTotal, yarnCostPerPiece, yarnCostTotal, laborCost, baseCost };
}

// ─── Shared helpers ──────────────────────────────────────────────────────────

function fmt(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function fmtNum(n: number) {
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MultiSelect({ options, selected, onChange, placeholder }: {
  options: string[]; selected: string[]; onChange: (v: string[]) => void; placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fn = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);
  const toggle = (o: string) => onChange(selected.includes(o) ? selected.filter(s => s !== o) : [...selected, o]);
  const label = selected.length === 0 ? placeholder : selected.length === 1 ? selected[0] : `${selected.length} selecionados`;
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-white border border-[var(--color-border)] rounded-[var(--radius)] text-left hover:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] focus:ring-offset-1 transition-all duration-150">
        <span className={selected.length === 0 ? "text-sm text-[var(--color-muted-foreground)]" : "text-sm text-[var(--color-foreground)]"}>{label}</span>
        <svg className={`w-4 h-4 text-[var(--color-muted-foreground)] transition-transform duration-150 ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute z-50 top-full mt-1 w-full bg-white border border-[var(--color-border)] rounded-[var(--radius)] shadow-lg overflow-auto max-h-48 py-1">
          {options.map(o => {
            const checked = selected.includes(o);
            return (
              <button key={o} type="button" onClick={() => toggle(o)}
                className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-[var(--color-muted)] transition-colors duration-100">
                <span className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-colors duration-150 ${checked ? "bg-[var(--color-primary)] border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}>
                  {checked && <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 12 10" fill="none"><path d="M1 5l3.5 3.5L11 1" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/></svg>}
                </span>
                <span className="text-sm text-[var(--color-foreground)]">{o}</span>
              </button>
            );
          })}
        </div>
      )}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {selected.map(s => (
            <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 bg-[var(--color-muted)] text-[var(--color-foreground)] text-xs rounded-full">
              {s}
              <button type="button" onClick={() => toggle(s)} className="hover:text-[var(--color-primary)] transition-colors">
                <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round"/></svg>
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function CurrencyInput({ value, onChange, placeholder, id }: { value: string; onChange: (v: string) => void; placeholder?: string; id?: string }) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted-foreground)] text-sm select-none">R$</span>
      <input id={id} type="number" min="0" step="0.01" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder ?? "0,00"}
        className="w-full pl-9 pr-3 py-2.5 bg-white border border-[var(--color-border)] rounded-[var(--radius)] text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] focus:ring-offset-1 hover:border-[var(--color-primary)] transition-all duration-150" />
    </div>
  );
}

function NumInput({ value, onChange, placeholder, suffix, step = "1", id }: { value: string; onChange: (v: string) => void; placeholder?: string; suffix?: string; step?: string; id?: string }) {
  return (
    <div className="relative">
      <input id={id} type="number" min="0" step={step} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder ?? "0"}
        className="w-full px-3 py-2.5 bg-white border border-[var(--color-border)] rounded-[var(--radius)] text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] focus:ring-offset-1 hover:border-[var(--color-primary)] transition-all duration-150"
        style={suffix ? { paddingRight: "3rem" } : undefined} />
      {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted-foreground)] text-xs select-none">{suffix}</span>}
    </div>
  );
}

function Label({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-1.5">
      <span className="text-xs font-medium text-[var(--color-foreground)]">{children}</span>
      {sub && <span className="block text-xs text-[var(--color-muted-foreground)]">{sub}</span>}
    </div>
  );
}

// ─── Item Card ────────────────────────────────────────────────────────────────

function ItemCard({ item, index, rate, expanded, onToggle, onUpdate, onDelete, canDelete }: {
  item: Item; index: number; rate: number;
  expanded: boolean; onToggle: () => void;
  onUpdate: (patch: Partial<Item>) => void;
  onDelete: () => void; canDelete: boolean;
}) {
  const { qty, hpp, hoursTotal, yarnCostPerPiece, yarnCostTotal, laborCost, baseCost } = calcItem(item, rate);
  const hasData = item.product !== "" || qty > 0 || rate > 0;

  return (
    <div className={`rounded-xl border transition-all duration-200 bg-white overflow-hidden ${expanded ? "border-[var(--color-primary)]/40 shadow-md" : "border-[var(--color-border)] shadow-sm"}`}>
      {/* Card header */}
      <div role="button" tabIndex={0} onClick={onToggle} onKeyDown={e => e.key === "Enter" && onToggle()}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-[var(--color-muted)]/40 transition-colors duration-150 cursor-pointer select-none">
        <span className="w-6 h-6 rounded-full bg-[var(--color-primary)] text-white text-xs font-semibold flex items-center justify-center flex-shrink-0">
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-[var(--color-foreground)] truncate">
            {item.product || <span className="text-[var(--color-muted-foreground)] font-normal italic">Produto não selecionado</span>}
          </p>
          <p className="text-xs text-[var(--color-muted-foreground)]">
            {qty > 0 ? `${qty} peça${qty !== 1 ? "s" : ""}` : "Sem quantidade"}
            {hoursTotal > 0 ? ` · ${fmtNum(hoursTotal)}h` : ""}
          </p>
        </div>
        {hasData && baseCost > 0 && (
          <span className="text-sm font-semibold text-[var(--color-primary)] flex-shrink-0 mr-2">
            {fmt(baseCost)}
          </span>
        )}
        <div className="flex items-center gap-1 flex-shrink-0">
          {canDelete && (
            <button type="button" onClick={e => { e.stopPropagation(); onDelete(); }}
              className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 hover:text-red-500 text-[var(--color-muted-foreground)] transition-colors duration-150"
              title="Remover produto">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          )}
          <svg className={`w-4 h-4 text-[var(--color-muted-foreground)] transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* Card body */}
      {expanded && (
        <div className="px-5 pb-5 border-t border-[var(--color-border)] pt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Product */}
            <div>
              <Label>Produto</Label>
              <div className="relative">
                <select value={item.product} onChange={e => onUpdate({ product: e.target.value })}
                  className="w-full appearance-none px-3 py-2.5 bg-white border border-[var(--color-border)] rounded-[var(--radius)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] focus:ring-offset-1 hover:border-[var(--color-primary)] transition-all duration-150 cursor-pointer"
                  style={{ color: item.product ? "var(--color-foreground)" : "var(--color-muted-foreground)" }}>
                  <option value="" disabled>Selecione um produto</option>
                  {PRODUCTS.map(p => <option key={p} value={p} style={{ color: "var(--color-foreground)" }}>{p}</option>)}
                </select>
                <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-muted-foreground)] pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Quantity */}
            <div>
              <Label sub="Total de unidades">Quantidade de peças</Label>
              <NumInput value={item.quantity} onChange={v => onUpdate({ quantity: v })} placeholder="1" suffix="pçs" />
            </div>

            {/* Hours per piece */}
            <div>
              <Label sub="Horas por unidade">Tempo por peça</Label>
              <NumInput value={item.hoursPerPiece} onChange={v => onUpdate({ hoursPerPiece: v })} placeholder="1" suffix="h/pç" step="0.25" />
            </div>

            {/* Yarn price */}
            <div>
              <Label sub="Preço de compra por kg">Valor do fio por kg</Label>
              <CurrencyInput value={item.yarnPricePerKg} onChange={v => onUpdate({ yarnPricePerKg: v })} placeholder="120,00" />
            </div>

            {/* Yarn amount + unit */}
            <div className="md:col-span-2">
              <Label sub="Peso de fio por peça">Fio utilizado por peça</Label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <NumInput value={item.yarnAmount} onChange={v => onUpdate({ yarnAmount: v })} placeholder={item.yarnUnit === "g" ? "150" : "0,15"} step="0.1" />
                </div>
                <div className="flex rounded-[var(--radius)] border border-[var(--color-border)] overflow-hidden bg-white">
                  {(["g", "kg"] as const).map(u => (
                    <button key={u} type="button" onClick={() => onUpdate({ yarnUnit: u })}
                      className={`px-4 py-2.5 text-sm font-medium transition-colors duration-150 ${item.yarnUnit === u ? "bg-[var(--color-primary)] text-white" : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)]"}`}>
                      {u}
                    </button>
                  ))}
                </div>
              </div>
              {parseFloat(item.yarnPricePerKg) > 0 && parseFloat(item.yarnAmount) > 0 && (
                <p className="mt-1.5 text-xs text-[var(--color-secondary)] font-medium">
                  Custo por peça: {fmt(yarnCostPerPiece)}
                  <span className="text-[var(--color-muted-foreground)] font-normal ml-1">
                    ({item.yarnAmount}{item.yarnUnit} × {fmt(parseFloat(item.yarnPricePerKg))}/kg)
                  </span>
                </p>
              )}
            </div>

            {/* Yarns */}
            <div>
              <Label sub="Pode selecionar mais de um">Fios utilizados</Label>
              <MultiSelect options={YARNS} selected={item.yarns} onChange={v => onUpdate({ yarns: v })} placeholder="Selecione os fios…" />
            </div>

            {/* Materials */}
            <div>
              <Label sub="Materiais de acabamento">Materiais usados</Label>
              <MultiSelect options={MATERIALS} selected={item.materials} onChange={v => onUpdate({ materials: v })} placeholder="Agulhas, miçangas…" />
            </div>
          </div>

          {/* Item summary hint */}
          {hoursTotal > 0 && (
            <div className="flex items-center gap-3 px-4 py-3 bg-[var(--color-muted)] rounded-[var(--radius)] border border-[var(--color-border)]">
              <svg className="w-4 h-4 text-[var(--color-secondary)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm text-[var(--color-foreground)]">
                Tempo total:
                <span className="font-semibold text-[var(--color-primary)] ml-1">{fmtNum(hoursTotal)} {hoursTotal === 1 ? "hora" : "horas"}</span>
                <span className="text-[var(--color-muted-foreground)] ml-1">({qty} × {hpp}h/pç)</span>
                {rate > 0 && <span className="ml-2">· Mão de obra: <span className="font-semibold">{fmt(laborCost)}</span></span>}
                {yarnCostTotal > 0 && <span className="ml-2">· Fios: <span className="font-semibold">{fmt(yarnCostTotal)}</span></span>}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  const [items, setItems] = useState<Item[]>([newItem()]);
  const [expandedId, setExpandedId] = useState<string>(items[0].id);
  const [hourlyRate, setHourlyRate] = useState("");
  const [indirectPct, setIndirectPct] = useState(5);
  const [profitPct, setProfitPct] = useState(30);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fn = (e: MouseEvent) => { if (shareRef.current && !shareRef.current.contains(e.target as Node)) setShareOpen(false); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  const rate = parseFloat(hourlyRate) || 0;

  const itemsCalc = items.map(item => ({ item, ...calcItem(item, rate) }));
  const baseCostTotal = itemsCalc.reduce((s, c) => s + c.baseCost, 0);
  const indirectAmount = baseCostTotal * (indirectPct / 100);
  const subtotal = baseCostTotal + indirectAmount;
  const profitAmount = subtotal * (profitPct / 100);
  const grandTotal = subtotal + profitAmount;
  const hasValues = baseCostTotal > 0 || grandTotal > 0;

  function addItem() {
    const item = newItem();
    setItems(prev => [...prev, item]);
    setExpandedId(item.id);
  }

  function updateItem(id: string, patch: Partial<Item>) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i));
  }

  function deleteItem(id: string) {
    setItems(prev => {
      const next = prev.filter(i => i.id !== id);
      if (expandedId === id && next.length > 0) setExpandedId(next[next.length - 1].id);
      return next;
    });
  }

  function reset() {
    const first = newItem();
    setItems([first]);
    setExpandedId(first.id);
    setHourlyRate("");
    setIndirectPct(5);
    setProfitPct(30);
  }

  // ─── PDF ─────────────────────────────────────────────────────────────────

  function buildPDF() {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210, PL = 20, PR = 190;

    doc.setFillColor(181, 96, 79);
    doc.rect(0, 0, W, 38, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("Ateliê de Crochê", PL, 18);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("ORÇAMENTO", PL, 27);
    doc.text(`Data: ${new Date().toLocaleDateString("pt-BR")}`, PR, 27, { align: "right" });

    let y = 48;
    const lineH = 7;

    function sectionTitle(title: string) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(181, 96, 79);
      doc.text(title.toUpperCase(), PL, y);
      y += 2;
      doc.setDrawColor(229, 216, 208);
      doc.line(PL, y, PR, y);
      y += lineH;
      doc.setTextColor(42, 26, 20);
    }

    function row(label: string, value: string, bold = false) {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(10);
      doc.setTextColor(42, 26, 20);
      doc.text(label, PL, y);
      doc.text(value, PR, y, { align: "right" });
      y += lineH;
    }

    function subRow(text: string) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8);
      doc.setTextColor(122, 96, 89);
      doc.text(text, PL + 3, y);
      y += 5;
    }

    // Items
    itemsCalc.forEach(({ item, qty, hpp, hoursTotal, yarnCostPerPiece, yarnCostTotal, laborCost, baseCost }, idx) => {
      sectionTitle(`Produto ${idx + 1}${item.product ? ` — ${item.product}` : ""}`);
      if (item.product) row("Produto", item.product);
      if (qty > 0) row("Quantidade", `${qty} peça${qty !== 1 ? "s" : ""}`);
      if (item.yarns.length) row("Fios", item.yarns.join(", "));
      if (item.materials.length) row("Materiais", item.materials.join(", "));
      if (hoursTotal > 0) {
        row("Horas necessárias", `${fmtNum(hoursTotal)}h`);
        subRow(`${qty} peças × ${hpp}h/pç`);
      }
      if (laborCost > 0) row("Mão de obra", fmt(laborCost));
      if (yarnCostTotal > 0) {
        row("Custo dos fios", fmt(yarnCostTotal));
        if (yarnCostPerPiece > 0 && qty > 1) subRow(`${fmt(yarnCostPerPiece)}/peça × ${qty}`);
      }
      row("Subtotal do produto", fmt(baseCost), true);
      y += 3;

      if (y > 240) { doc.addPage(); y = 20; }
    });

    // Adjustments
    if (indirectPct > 0 || profitPct > 0) {
      sectionTitle("Ajustes");
      if (indirectPct > 0) {
        row(`Custos indiretos (${indirectPct}%)`, fmt(indirectAmount));
        subRow("sobre custo base total");
      }
      if (profitPct > 0) {
        row(`Margem de lucro (${profitPct}%)`, fmt(profitAmount));
        subRow("sobre subtotal com custos indiretos");
      }
      y += 3;
    }

    // Per-item value if multiple
    if (items.length > 1) {
      sectionTitle("Resumo por produto");
      itemsCalc.forEach(({ item, baseCost, qty }) => {
        const withAdjustments = grandTotal > 0 && baseCostTotal > 0 ? baseCost / baseCostTotal * grandTotal : 0;
        row(item.product || `Produto ${itemsCalc.indexOf(itemsCalc.find(c => c.item === item)!) + 1}`,
          `${fmt(withAdjustments)}${qty > 1 ? ` (${fmt(withAdjustments / qty)}/pç)` : ""}`);
      });
      y += 3;
    }

    // Total
    doc.setFillColor(181, 96, 79);
    doc.roundedRect(PL, y, PR - PL, 18, 2, 2, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text("VALOR TOTAL DO ORÇAMENTO", PL + 5, y + 7);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(fmt(grandTotal), PR - 5, y + 14, { align: "right" });
    y += 24;

    // Validity
    doc.setFillColor(245, 240, 235);
    doc.roundedRect(PL, y, PR - PL, 12, 2, 2, "F");
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 15);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(122, 96, 89);
    doc.text(`Este orçamento é válido por 15 dias (até ${validUntil.toLocaleDateString("pt-BR")}).`, W / 2, y + 8, { align: "center" });

    // Footer
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.text("Valorize o seu trabalho ✦ Ateliê de Crochê", W / 2, 287, { align: "center" });

    return doc;
  }

  function handleDownload() { buildPDF().save("orcamento-croche.pdf"); setShareOpen(false); }

  async function handleWhatsApp() {
    const doc = buildPDF();
    const blob = doc.output("blob");
    const file = new File([blob], "orcamento-croche.pdf", { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Orçamento — Ateliê de Crochê" });
    } else {
      doc.save("orcamento-croche.pdf");
      window.open(`https://wa.me/?text=${encodeURIComponent("Olá! Segue em anexo o orçamento do seu pedido. 🧶")}`, "_blank");
    }
    setShareOpen(false);
  }

  function handleEmail() {
    buildPDF().save("orcamento-croche.pdf");
    const subject = encodeURIComponent("Orçamento — Ateliê de Crochê");
    const lines = [
      "Olá!", "",
      "Segue o orçamento conforme solicitado:", "",
      ...itemsCalc.map(({ item, baseCost, qty }) =>
        `${item.product || "Produto"} (${qty} pç${qty !== 1 ? "s" : ""}): ${fmt(baseCost)}`
      ),
      "",
      indirectPct > 0 ? `Custos indiretos (${indirectPct}%): ${fmt(indirectAmount)}` : "",
      profitPct > 0 ? `Margem de lucro (${profitPct}%): ${fmt(profitAmount)}` : "",
      "─────────────────────",
      `Total: ${fmt(grandTotal)}`,
      "", "O orçamento completo está em PDF em anexo.",
    ].filter(Boolean);
    window.location.href = `mailto:?subject=${subject}&body=${encodeURIComponent(lines.join("\n"))}`;
    setShareOpen(false);
  }

  function copyQuote() {
    const lines = [
      "ORÇAMENTO — Ateliê de Crochê",
      `Data: ${new Date().toLocaleDateString("pt-BR")}`,
      "─────────────────────",
      ...itemsCalc.map(({ item, baseCost, qty, hoursTotal }) =>
        [
          `📦 ${item.product || "Produto"} — ${qty} peça${qty !== 1 ? "s" : ""}`,
          hoursTotal > 0 ? `   Horas: ${fmtNum(hoursTotal)}h` : "",
          `   Subtotal: ${fmt(baseCost)}`,
        ].filter(Boolean).join("\n")
      ),
      "─────────────────────",
      indirectPct > 0 ? `Custos indiretos (${indirectPct}%): ${fmt(indirectAmount)}` : "",
      profitPct > 0 ? `Margem de lucro (${profitPct}%): ${fmt(profitAmount)}` : "",
      `💰 TOTAL: ${fmt(grandTotal)}`,
    ].filter(Boolean).join("\n");
    navigator.clipboard.writeText(lines).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-full bg-[var(--color-background)]">
      {/* Header */}
      <header className="border-b border-[var(--color-border)] bg-white/70 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 0c0 0 3 4 3 8s-3 8-3 8M9 5.5C9 5.5 6 9 6 12s3 6.5 3 6.5" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight" style={{ fontFamily: "var(--font-display)" }}>Ateliê de Crochê</h1>
              <p className="text-xs text-[var(--color-muted-foreground)] tracking-wide uppercase">Calculadora de Orçamento</p>
            </div>
          </div>
          <button onClick={reset}
            className="text-xs text-[var(--color-muted-foreground)] hover:text-[var(--color-primary)] transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded border border-[var(--color-border)] hover:border-[var(--color-primary)]">
            <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 8a5.5 5.5 0 1 1 1.6 3.9M2.5 4v4h4" />
            </svg>
            Limpar tudo
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {/* Hero */}
        <div className="mb-10">
          <p className="text-xs font-medium tracking-[0.15em] uppercase text-[var(--color-primary)] mb-2">Precificação Inteligente</p>
          <h2 className="text-3xl md:text-4xl font-light leading-tight text-[var(--color-foreground)] mb-3" style={{ fontFamily: "var(--font-display)" }}>
            Calcule o valor justo<br />
            <em className="text-[var(--color-primary)]">do seu trabalho</em>
          </h2>
          <p className="text-[var(--color-muted-foreground)] text-sm max-w-md leading-relaxed">
            Monte a encomenda com vários produtos e gere um único orçamento completo para o cliente.
          </p>
        </div>

        <div className="flex items-center gap-4 mb-10">
          <div className="h-px flex-1 bg-[var(--color-border)]" />
          <svg className="w-5 h-5 text-[var(--color-border)]" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2z" />
          </svg>
          <div className="h-px flex-1 bg-[var(--color-border)]" />
        </div>

        <form onSubmit={e => e.preventDefault()} className="space-y-8">

          {/* Section 1 — Configurações Gerais */}
          <section>
            <div className="flex items-center gap-3 mb-5">
              <span className="w-5 h-5 rounded-full bg-[var(--color-primary)] text-white text-xs flex items-center justify-center font-medium flex-shrink-0">1</span>
              <h3 className="text-sm font-semibold tracking-widest uppercase text-[var(--color-muted-foreground)]">Configurações Gerais</h3>
            </div>

            <div className="bg-white rounded-xl border border-[var(--color-border)] p-5 space-y-6">
              <div>
                <Label sub="Aplica-se a todos os produtos">Valor por hora</Label>
                <div className="max-w-xs">
                  <CurrencyInput id="hourly-rate" value={hourlyRate} onChange={setHourlyRate} placeholder="35,00" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm font-medium text-[var(--color-foreground)]">Custos indiretos</p>
                      <p className="text-xs text-[var(--color-muted-foreground)]">luz, agulhas, embalagem…</p>
                    </div>
                    <span className="text-sm font-semibold text-[var(--color-primary)] tabular-nums">{indirectPct}%</span>
                  </div>
                  <input type="range" min={0} max={50} step={1} value={indirectPct}
                    onChange={e => setIndirectPct(Number(e.target.value))}
                    style={{ background: `linear-gradient(to right, var(--color-primary) ${indirectPct * 2}%, var(--color-border) ${indirectPct * 2}%)` }} />
                  <div className="flex justify-between mt-1 text-xs text-[var(--color-muted-foreground)]"><span>0%</span><span>50%</span></div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm font-medium text-[var(--color-foreground)]">Margem de lucro</p>
                      <p className="text-xs text-[var(--color-muted-foreground)]">percentual sobre o custo total</p>
                    </div>
                    <span className="text-sm font-semibold text-[var(--color-primary)] tabular-nums">{profitPct}%</span>
                  </div>
                  <input type="range" min={0} max={200} step={1} value={profitPct}
                    onChange={e => setProfitPct(Number(e.target.value))}
                    style={{ background: `linear-gradient(to right, var(--color-primary) ${profitPct / 2}%, var(--color-border) ${profitPct / 2}%)` }} />
                  <div className="flex justify-between mt-1 text-xs text-[var(--color-muted-foreground)]"><span>0%</span><span>200%</span></div>
                </div>
              </div>
            </div>
          </section>

          <div className="h-px bg-[var(--color-border)]" />

          {/* Section 2 — Produtos */}
          <section>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-[var(--color-primary)] text-white text-xs flex items-center justify-center font-medium flex-shrink-0">2</span>
                <h3 className="text-sm font-semibold tracking-widest uppercase text-[var(--color-muted-foreground)]">Produtos da Encomenda</h3>
              </div>
              <span className="text-xs text-[var(--color-muted-foreground)] bg-[var(--color-muted)] px-2 py-1 rounded-full">
                {items.length} {items.length === 1 ? "produto" : "produtos"}
              </span>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  index={idx}
                  rate={rate}
                  expanded={expandedId === item.id}
                  onToggle={() => setExpandedId(expandedId === item.id ? "" : item.id)}
                  onUpdate={patch => updateItem(item.id, patch)}
                  onDelete={() => deleteItem(item.id)}
                  canDelete={items.length > 1}
                />
              ))}

              <button type="button" onClick={addItem}
                className="w-full flex items-center justify-center gap-2 py-3.5 border-2 border-dashed border-[var(--color-border)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] text-[var(--color-muted-foreground)] text-sm rounded-xl transition-all duration-150">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                Adicionar produto
              </button>
            </div>
          </section>

          <div className="h-px bg-[var(--color-border)]" />

          {/* Section 3 — Orçamento */}
          <section>
            <div className="flex items-center gap-3 mb-5">
              <span className="w-5 h-5 rounded-full bg-[var(--color-accent)] text-white flex items-center justify-center flex-shrink-0" style={{ fontSize: "10px" }}>✦</span>
              <h3 className="text-sm font-semibold tracking-widest uppercase text-[var(--color-muted-foreground)]">Orçamento</h3>
            </div>

            <div className="rounded-xl border border-[var(--color-border)] overflow-hidden bg-white shadow-sm">
              <div className="px-6 py-5 border-b border-[var(--color-border)] space-y-1">
                <h4 className="text-xs font-semibold tracking-widest uppercase text-[var(--color-muted-foreground)] mb-4">Detalhamento</h4>

                {hasValues ? (
                  <div className="space-y-1">
                    {/* Per-item rows */}
                    {itemsCalc.map(({ item, baseCost, qty, hoursTotal }, idx) => (
                      <div key={item.id} className="flex justify-between items-center py-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-secondary)] flex-shrink-0" />
                          <span className="text-sm text-[var(--color-muted-foreground)] truncate">
                            {item.product || `Produto ${idx + 1}`}
                            <span className="ml-1.5 text-xs opacity-70">
                              {qty > 0 ? `(${qty} pç${qty !== 1 ? "s" : ""}` : ""}
                              {hoursTotal > 0 ? ` · ${fmtNum(hoursTotal)}h` : ""}
                              {qty > 0 ? ")" : ""}
                            </span>
                          </span>
                        </div>
                        <span className="text-sm font-medium text-[var(--color-foreground)] ml-4 flex-shrink-0">{fmt(baseCost)}</span>
                      </div>
                    ))}

                    {/* Adjustments */}
                    {(indirectPct > 0 || profitPct > 0) && (
                      <div className="pt-2 mt-2 border-t border-dashed border-[var(--color-border)] space-y-1">
                        {indirectPct > 0 && (
                          <div className="flex justify-between items-center py-1">
                            <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] flex-shrink-0" />
                              <span className="text-sm text-[var(--color-muted-foreground)]">Custos indiretos <span className="text-xs opacity-70">({indirectPct}%)</span></span>
                            </div>
                            <span className="text-sm font-medium text-[var(--color-foreground)] ml-4">{fmt(indirectAmount)}</span>
                          </div>
                        )}
                        {profitPct > 0 && (
                          <div className="flex justify-between items-center py-1">
                            <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] flex-shrink-0" />
                              <span className="text-sm text-[var(--color-muted-foreground)]">Margem de lucro <span className="text-xs opacity-70">({profitPct}%)</span></span>
                            </div>
                            <span className="text-sm font-medium text-[var(--color-foreground)] ml-4">{fmt(profitAmount)}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Per-item final values when multiple */}
                    {items.length > 1 && grandTotal > 0 && baseCostTotal > 0 && (
                      <div className="pt-2 mt-2 border-t border-dashed border-[var(--color-border)]">
                        <p className="text-xs font-semibold tracking-widest uppercase text-[var(--color-muted-foreground)] mb-2">Valor final por produto</p>
                        {itemsCalc.map(({ item, baseCost, qty }, idx) => {
                          const share = baseCost / baseCostTotal * grandTotal;
                          return (
                            <div key={item.id} className="flex justify-between items-center py-1">
                              <span className="text-sm text-[var(--color-foreground)]">{item.product || `Produto ${idx + 1}`}</span>
                              <div className="text-right">
                                <span className="text-sm font-semibold text-[var(--color-secondary)]">{fmt(share)}</span>
                                {qty > 1 && <span className="block text-xs text-[var(--color-muted-foreground)]">{fmt(share / qty)}/peça</span>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--color-muted-foreground)] italic py-2">
                    Preencha os campos acima para ver o detalhamento do orçamento.
                  </p>
                )}
              </div>

              {/* Total */}
              <div className="px-6 py-6 bg-[var(--color-primary)]">
                <p className="text-xs font-semibold tracking-widest uppercase text-white/70 mb-0.5">
                  Valor Total do Orçamento
                </p>
                <p className="text-4xl font-light text-white tabular-nums" style={{ fontFamily: "var(--font-display)" }}>
                  {fmt(grandTotal)}
                </p>
              </div>

              {/* Actions */}
              <div className="px-6 py-4 bg-white border-t border-[var(--color-border)] flex items-center justify-end gap-2">
                <button type="button" onClick={copyQuote} disabled={!hasValues}
                  className="flex items-center gap-2 px-3 py-2 border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--color-muted-foreground)] text-sm rounded-lg transition-all duration-150"
                  title="Copiar como texto">
                  {copied ? (
                    <><svg className="w-4 h-4 text-[var(--color-secondary)]" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg><span className="text-[var(--color-secondary)]">Copiado!</span></>
                  ) : (
                    <><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>Copiar texto</>
                  )}
                </button>

                <div ref={shareRef} className="relative">
                  <button type="button" onClick={() => setShareOpen(o => !o)} disabled={!hasValues}
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--color-primary)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-all duration-150">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                    Compartilhar
                  </button>

                  {shareOpen && (
                    <div className="absolute bottom-full right-0 mb-2 w-64 bg-white rounded-xl shadow-xl border border-[var(--color-border)] overflow-hidden z-50">
                      <div className="px-4 py-3 border-b border-[var(--color-border)]">
                        <p className="text-xs font-semibold tracking-widest uppercase text-[var(--color-muted-foreground)]">Exportar orçamento</p>
                      </div>
                      <div className="py-1">
                        <button type="button" onClick={handleDownload} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[var(--color-muted)] transition-colors text-left">
                          <span className="w-8 h-8 rounded-lg bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)] flex items-center justify-center flex-shrink-0">
                            <svg className="w-4 h-4 text-[var(--color-primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>
                          </span>
                          <div><p className="text-sm font-medium text-[var(--color-foreground)]">Baixar como PDF</p><p className="text-xs text-[var(--color-muted-foreground)]">Salvar no dispositivo</p></div>
                        </button>
                        <button type="button" onClick={handleWhatsApp} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[var(--color-muted)] transition-colors text-left">
                          <span className="w-8 h-8 rounded-lg bg-[#25D36615] flex items-center justify-center flex-shrink-0">
                            <svg className="w-4 h-4 text-[#25D366]" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.115.549 4.101 1.51 5.833L0 24l6.335-1.483A11.944 11.944 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.304-1.56l-.38-.226-3.756.879.918-3.658-.248-.395A9.818 9.818 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z"/></svg>
                          </span>
                          <div><p className="text-sm font-medium text-[var(--color-foreground)]">Compartilhar no WhatsApp</p><p className="text-xs text-[var(--color-muted-foreground)]">Envia como PDF</p></div>
                        </button>
                        <button type="button" onClick={handleEmail} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[var(--color-muted)] transition-colors text-left">
                          <span className="w-8 h-8 rounded-lg bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] flex items-center justify-center flex-shrink-0">
                            <svg className="w-4 h-4 text-[var(--color-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                          </span>
                          <div><p className="text-sm font-medium text-[var(--color-foreground)]">Enviar por e-mail</p><p className="text-xs text-[var(--color-muted-foreground)]">Abre o aplicativo de e-mail</p></div>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs text-[var(--color-muted-foreground)] flex items-start gap-2">
              <svg className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-[var(--color-accent)]" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <span>O orçamento inclui mão de obra, fios, custos indiretos e margem de lucro. Lembre-se de considerar deslocamento e embalagem conforme necessário.</span>
            </p>
          </section>
        </form>
      </main>

      <footer className="mt-16 border-t border-[var(--color-border)] py-8">
        <div className="max-w-4xl mx-auto px-6 flex items-center justify-between">
          <p className="text-xs text-[var(--color-muted-foreground)]">Feito com carinho para artesãs do crochê ✦</p>
          <p className="text-xs text-[var(--color-muted-foreground)] italic" style={{ fontFamily: "var(--font-display)" }}>Valorize o seu trabalho</p>
        </div>
      </footer>
    </div>
  );
}
