import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAdminSummary } from "../endpoints/admin/summary_GET.schema";
import { adminSession } from "../helpers/adminSession";
import { money } from "../helpers/money";
import { periods } from "../helpers/periods";
import { Input } from "./Input";
import { Skeleton } from "./Skeleton";
import shared from "./AdminShared.module.css";
import { tr, useLanguage } from "../helpers/language";

const Stat = ({ label, value, attention }: { label: string; value: string; attention?: boolean }) => (
  <div className={shared.stat}>
    <p className={shared.statLabel}>{label}</p>
    <p className={`${shared.statValue} ${attention ? shared.attention : ""}`}>{value}</p>
  </div>
);

export const AdminSummary = () => {
  const { language } = useLanguage();
  const [period, setPeriod] = useState(periods.current());
  const valid = periods.isValid(period);
  const q = useQuery({
    queryKey: ["admin", "summary", period],
    queryFn: () => getAdminSummary({ period }, adminSession.init()),
    enabled: valid,
  });
  const s = q.data;

  return (
    <div className={shared.stack}>
      <div className={shared.toolbar}>
        <label htmlFor="sp" className={shared.sub}>
          {tr(language, "నెల", "Month")}
        </label>
        <Input id="sp" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ maxWidth: 200 }} />
      </div>
      {q.error && <p className={shared.error}>{q.error.message}</p>}
      {!s && !q.error && <Skeleton style={{ height: 120 }} />}
      {s && (
        <>
          <div className={shared.stats}>
            <Stat label={tr(language, "ఈ నెల బిల్లులు", "Billed this month")} value={money.rupees(s.billedAmount)} />
            <Stat label={tr(language, "బిల్లుల సంఖ్య", "Bills")} value={String(s.billedCount)} />
            <Stat label={tr(language, "వసూలు", "Collected")} value={money.rupees(s.collectedAmount)} />
            <Stat label={tr(language, "రసీదులు", "Receipts")} value={String(s.receiptCount)} />
          </div>
          <div className={shared.stats}>
            <Stat label={tr(language, "మొత్తం బకాయి", "Total outstanding")} value={money.rupees(s.outstandingTotal)} attention />
            <Stat label={tr(language, "బకాయి ఉన్న ప్లాట్లు", "Plots with dues")} value={String(s.consumersWithDues)} attention />
            <Stat label={tr(language, "అడ్వాన్స్ నిల్వ", "Advance held")} value={money.rupees(s.creditTotal)} />
            <Stat label={tr(language, "మొత్తం ప్లాట్లు", "Total plots")} value={String(s.consumerCount)} />
          </div>
        </>
      )}
    </div>
  );
};
