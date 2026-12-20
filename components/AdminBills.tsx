import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { getAdminBillsProposal } from "../endpoints/admin/billsProposal_GET.schema";
import { postAdminBillsApprove } from "../endpoints/admin/billsApprove_POST.schema";
import { adminSession } from "../helpers/adminSession";
import { money } from "../helpers/money";
import { periods } from "../helpers/periods";
import { toast } from "../helpers/toast";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { Skeleton } from "./Skeleton";
import shared from "./AdminShared.module.css";
import { tr, useLanguage } from "../helpers/language";

const SHOW_LIMIT = 150;

export const AdminBills = () => {
  const { language } = useLanguage();
  const qc = useQueryClient();
  const [period, setPeriod] = useState(periods.current());
  const [confirm, setConfirm] = useState(false);
  const valid = periods.isValid(period);

  const q = useQuery({
    queryKey: ["admin", "proposal", period],
    queryFn: () => getAdminBillsProposal({ period }, adminSession.init()),
    enabled: valid,
  });

  const approve = useMutation({
    mutationFn: () => postAdminBillsApprove({ period, expectedTotal: q.data?.total ?? 0 }, adminSession.init()),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(tr(language, `${r.count} బిల్లులు ఆమోదించబడ్డాయి`, `${r.count} bills approved`), {
        description: `${money.rupees(r.total)}${r.creditApplied ? ` · advance applied on ${r.creditApplied} plot${r.creditApplied === 1 ? "" : "s"}` : ""}`,
      });
      setConfirm(false);
    },
  });

  const data = q.data;
  const approved = !!data?.approvedAt;

  return (
    <div className={shared.stack}>
      <div className={shared.toolbar}>
        <label htmlFor="bp" className={shared.sub}>{tr(language, "నెల", "Month")}</label>
        <Input id="bp" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ maxWidth: 200 }} />
      </div>

      {q.error && <p className={shared.error}>{q.error.message}</p>}
      {!data && !q.error && <Skeleton style={{ height: 140 }} />}

      {data && (
        <section className={shared.panel}>
          <h2 className={shared.panelTitle}>
            {money.period(period, language === "te" ? "te-IN" : "en-IN")}
          </h2>
          {approved && (
            <p>
              <Badge variant="success"><CheckCircle2 size={14} /> {tr(language, "ఆమోదించబడింది", "Approved")}</Badge>
            </p>
          )}
          <p>
            {approved ? tr(language, "ఈ నెల ఇంకా బిల్లు లేని ప్లాట్లు", "Plots still without a bill this month") : tr(language, "ప్రతిపాదిత బిల్లులు", "Proposed bills")}:{" "}
            <strong>{data.rows.length}</strong> · <strong>{money.rupees(data.total)}</strong>
          </p>
          {!approved && (
            <p className={shared.sub}>
              {tr(language, "మీరు ఆమోదించే వరకు ఏ ఖాతాలోనూ బిల్లు చేరదు.", "Nothing is added to any account until you approve.")}
            </p>
          )}

          {data.rows.length > 0 && (
            <div className={shared.tableWrap} style={{ marginTop: 12 }}>
              <table className={shared.table}>
                <thead>
                  <tr>
                    <th>{tr(language, "ప్లాట్", "Plot")}</th>
                    <th>{tr(language, "పేరు", "Name")}</th>
                    <th className={shared.num}>{tr(language, "మొత్తం", "Amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.slice(0, SHOW_LIMIT).map((r) => (
                    <tr key={r.consumerId}>
                      <td><strong>{r.plotNo}</strong></td>
                      <td>{r.name}</td>
                      <td className={shared.num}>{money.rupees(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.rows.length > SHOW_LIMIT && (
            <p className={shared.sub}>{tr(language, `మొదటి ${SHOW_LIMIT} / ${data.rows.length} చూపిస్తున్నాం. అన్నీ కలిపి ఆమోదించబడతాయి.`, `Showing first ${SHOW_LIMIT} of ${data.rows.length}. All are approved together.`)}</p>
          )}

          {!approved && (
            <div className={shared.actions} style={{ marginTop: 16 }}>
              <Button onClick={() => setConfirm(true)} disabled={data.rows.length === 0}>
                <CheckCircle2 size={16} /> {tr(language, "బిల్లులు ఆమోదించు", "Approve bills")}
              </Button>
            </div>
          )}
        </section>
      )}

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr(language, "బిల్లులు ఆమోదించాలా?", "Approve bills?")}</DialogTitle>
            <DialogDescription>
              {tr(language, `${data?.rows.length} బిల్లులు, మొత్తం ${money.rupees(data?.total ?? 0)}, ప్రతి ఖాతాలో జమ అవుతాయి.`, `${data?.rows.length} bills totalling ${money.rupees(data?.total ?? 0)} for ${money.period(period)} will be added to every account.`)}
            </DialogDescription>
          </DialogHeader>
          {approve.error && <p className={shared.error}>{approve.error.message}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>{tr(language, "రద్దు", "Cancel")}</Button>
            <Button onClick={() => approve.mutate()} disabled={approve.isPending}>
              {approve.isPending ? "…" : tr(language, "ఆమోదించు", "Approve")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
