import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet } from "lucide-react";
import { getAdminStatement } from "../endpoints/admin/statement_GET.schema";
import { postAdminExportLink } from "../endpoints/admin/exportLink_POST.schema";
import { adminSession } from "../helpers/adminSession";
import { money } from "../helpers/money";
import { periods } from "../helpers/periods";
import { toast } from "../helpers/toast";
import { tr, useLanguage } from "../helpers/language";
import { Button } from "./Button";
import { Input } from "./Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { Skeleton } from "./Skeleton";
import shared from "./AdminShared.module.css";

type Preset = "thisMonth" | "lastMonth" | "thisFY" | "lastFY" | "thisYear" | "custom";
type By = "receipt" | "payment";

const SHOW_LIMIT = 150;

const addMonths = (period: string, n: number) => {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

const presetRange = (preset: Preset): { from: string; to: string } | null => {
  const now = periods.current();
  const [y, m] = now.split("-").map(Number);
  const fyStart = m >= 4 ? y : y - 1;
  switch (preset) {
    case "thisMonth":
      return { from: now, to: now };
    case "lastMonth": {
      const p = addMonths(now, -1);
      return { from: p, to: p };
    }
    case "thisFY":
      return { from: `${fyStart}-04`, to: now };
    case "lastFY":
      return { from: `${fyStart - 1}-04`, to: `${fyStart}-03` };
    case "thisYear":
      return { from: `${y}-01`, to: now };
    default:
      return null;
  }
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className={shared.stat}>
    <p className={shared.statLabel}>{label}</p>
    <p className={shared.statValue}>{value}</p>
  </div>
);

export const AdminStatement = () => {
  const { language } = useLanguage();
  const initial = presetRange("thisMonth")!;
  const [preset, setPreset] = useState<Preset>("thisMonth");
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [by, setBy] = useState<By>("receipt");
  const valid = periods.isValid(from) && periods.isValid(to) && from <= to;

  const choosePreset = (value: Preset) => {
    setPreset(value);
    const range = presetRange(value);
    if (range) {
      setFrom(range.from);
      setTo(range.to);
    }
  };

  const q = useQuery({
    queryKey: ["admin", "statement", from, to, by],
    queryFn: () => getAdminStatement({ from, to, by }, adminSession.init()),
    enabled: valid,
  });

  const download = useMutation({
    mutationFn: (format: "csv" | "xlsx") => postAdminExportLink({ kind: "statement", from, to, by, format }, adminSession.init()),
    onSuccess: ({ url }) => {
      const opened = window.open(url, "_blank");
      if (!opened) window.location.assign(url);
    },
    onError: (e: Error) => toast.error(tr(language, "ఫైల్ సిద్ధం కాలేదు", "Could not prepare the file"), { description: e.message }),
  });

  const rows = q.data?.rows ?? [];
  const total = rows.reduce(
    (t, r) => ({
      ob: t.ob + r.openingBalance,
      billed: t.billed + r.billed,
      collected: t.collected + r.collected,
      pay: t.pay + Math.max(r.closingBalance, 0),
      adv: t.adv + Math.max(-r.closingBalance, 0),
    }),
    { ob: 0, billed: 0, collected: 0, pay: 0, adv: 0 },
  );
  const bal = (n: number) => (n < 0 ? `${money.rupees(-n)} ${tr(language, "అడ్వాన్స్", "adv.")}` : money.rupees(n));

  return (
    <div className={shared.stack}>
      <div className={shared.toolbar}>
        <div className={shared.grow}>
          <label className={shared.label} style={{ marginTop: 0 }}>{tr(language, "కాలం", "Period")}</label>
          <Select value={preset} onValueChange={(v) => choosePreset(v as Preset)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="thisMonth">{tr(language, "ఈ నెల", "This month")}</SelectItem>
              <SelectItem value="lastMonth">{tr(language, "గత నెల", "Last month")}</SelectItem>
              <SelectItem value="thisFY">{tr(language, "ఈ ఆర్థిక సంవత్సరం (ఏప్రిల్ నుండి)", "This financial year (from April)")}</SelectItem>
              <SelectItem value="lastFY">{tr(language, "గత ఆర్థిక సంవత్సరం", "Last financial year")}</SelectItem>
              <SelectItem value="thisYear">{tr(language, "ఈ క్యాలెండర్ సంవత్సరం", "This calendar year")}</SelectItem>
              <SelectItem value="custom">{tr(language, "ఇష్టమైన కాలం", "Custom months")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className={shared.grow}>
          <label className={shared.label} style={{ marginTop: 0 }}>{tr(language, "వసూళ్లు ఏ తేదీ ప్రకారం", "Count payments by")}</label>
          <Select value={by} onValueChange={(v) => setBy(v as By)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="receipt">{tr(language, "రసీదు తేదీ", "Receipt date")}</SelectItem>
              <SelectItem value="payment">{tr(language, "చెల్లింపు తేదీ", "Payment date")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {preset === "custom" && (
        <div className={shared.fieldGrid}>
          <div>
            <label className={shared.label} htmlFor="st-from">{tr(language, "ఈ నెల నుండి", "From month")}</label>
            <Input id="st-from" type="month" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className={shared.label} htmlFor="st-to">{tr(language, "ఈ నెల వరకు", "To month")}</label>
            <Input id="st-to" type="month" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      {!valid && <p className={shared.error}>{tr(language, "ప్రారంభ నెల ముగింపు నెల కంటే ముందు ఉండాలి", "The starting month must not be after the ending month")}</p>}
      {q.error && <p className={shared.error}>{q.error.message}</p>}
      {valid && !q.data && !q.error && <Skeleton style={{ height: 140 }} />}

      {q.data && (
        <>
          <p className={shared.sub}>
            {money.period(from, language === "te" ? "te-IN" : "en-IN")}
            {from !== to ? ` – ${money.period(to, language === "te" ? "te-IN" : "en-IN")}` : ""} · {rows.length} {tr(language, "ప్లాట్లు", "plots")}
          </p>
          <div className={shared.stats}>
            <Stat label={tr(language, "ప్రారంభ బకాయి (OB)", "Opening balance (OB)")} value={money.rupees(total.ob)} />
            <Stat label={tr(language, "బిల్లు చేసినది", "Billed")} value={money.rupees(total.billed)} />
            <Stat label={tr(language, "వసూలైనది", "Collected")} value={money.rupees(total.collected)} />
            <Stat label={tr(language, "చెల్లించాల్సిన బకాయి", "Balance payable")} value={money.rupees(total.pay)} />
          </div>

          <div className={shared.actions}>
            <Button onClick={() => download.mutate("xlsx")} disabled={download.isPending || rows.length === 0}>
              <FileSpreadsheet size={16} /> {tr(language, "Excel డౌన్‌లోడ్", "Download Excel")}
            </Button>
            <Button variant="outline" onClick={() => download.mutate("csv")} disabled={download.isPending || rows.length === 0}>
              <Download size={16} /> CSV
            </Button>
          </div>

          <div className={shared.tableWrap}>
            <table className={shared.table}>
              <thead>
                <tr>
                  <th>{tr(language, "ప్లాట్", "Plot")}</th>
                  <th>{tr(language, "పేరు", "Name")}</th>
                  <th>{tr(language, "మొబైల్", "Mobile")}</th>
                  <th className={shared.num}>OB</th>
                  <th className={shared.num}>{tr(language, "బిల్లు", "Billed")}</th>
                  <th className={shared.num}>{tr(language, "వసూలు", "Collected")}</th>
                  <th className={shared.num}>{tr(language, "బకాయి", "Balance")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, SHOW_LIMIT).map((r) => (
                  <tr key={r.plotNo}>
                    <td><strong>{r.plotNo}</strong></td>
                    <td>{r.name}</td>
                    <td className={shared.muted}>{r.phone ?? "—"}</td>
                    <td className={shared.num}>{bal(r.openingBalance)}</td>
                    <td className={shared.num}>{money.rupees(r.billed)}</td>
                    <td className={shared.num}>{money.rupees(r.collected)}</td>
                    <td className={`${shared.num} ${r.closingBalance > 0 ? shared.attention : ""}`}>{bal(r.closingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > SHOW_LIMIT && (
            <p className={shared.sub}>{tr(language, `మొదటి ${SHOW_LIMIT} చూపిస్తున్నాం. ఫైల్‌లో అన్నీ ఉంటాయి.`, `Showing the first ${SHOW_LIMIT}. The file has every plot.`)}</p>
          )}
        </>
      )}
    </div>
  );
};
