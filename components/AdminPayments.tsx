import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Download, MessageCircle, Pencil, Plus } from "lucide-react";
import { getAdminConsumers } from "../endpoints/admin/consumers_GET.schema";
import { getAdminReceipts } from "../endpoints/admin/receipts_GET.schema";
import { postAdminPaymentVoid } from "../endpoints/admin/paymentVoid_POST.schema";
import { adminSession } from "../helpers/adminSession";
import type { ReceiptView } from "../helpers/ledger";
import { money } from "../helpers/money";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import { CsvPreviewDialog } from "./CsvPreviewDialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { PaymentDialog } from "./PaymentDialog";
import { ReceiptCard } from "./ReceiptCard";
import { Skeleton } from "./Skeleton";
import shared from "./AdminShared.module.css";
import styles from "./AdminPayments.module.css";
import { tr, useLanguage } from "../helpers/language";

const SHOW_LIMIT = 100;

export const AdminPayments = ({ role }: { role: "super_admin" | "treasurer" | "secretary" }) => {
  const { language } = useLanguage();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<{ editing: ReceiptView | null } | null>(null);
  const [voiding, setVoiding] = useState<ReceiptView | null>(null);
  const [reason, setReason] = useState("");
  const [csvOpen, setCsvOpen] = useState(false);

  const consumers = useQuery({
    queryKey: ["admin", "consumers"],
    queryFn: () => getAdminConsumers(adminSession.init()),
  });
  const receipts = useQuery({
    queryKey: ["admin", "receipts"],
    queryFn: () => getAdminReceipts({ includeVoid: true, limit: 500 }, adminSession.init()),
  });

  const voidIt = useMutation({
    mutationFn: () => postAdminPaymentVoid({ receiptId: voiding!.receiptId, reason }, adminSession.init()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(tr(language, `రసీదు #${voiding?.receiptNo} రద్దు చేయబడింది; బకాయిలు పునరుద్ధరించబడ్డాయి`, `Receipt #${voiding?.receiptNo} voided; balances restored`));
      setVoiding(null);
      setReason("");
    },
  });

  const all = receipts.data?.receipts ?? [];
  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    if (!t) return all;
    return all.filter(
      (r) =>
        r.receiptNo.toLowerCase().includes(t) ||
        r.plotNo.toLowerCase().includes(t) ||
        r.name.toLowerCase().includes(t) ||
        (r.refNo ?? "").toLowerCase().includes(t),
    );
  }, [all, search]);

  return (
    <div className={shared.stack}>
      <div className={shared.toolbar}>
        <Input
          className={styles.search}
          placeholder={tr(language, "రసీదు నంబర్, ప్లాట్, పేరు లేదా UTR వెతకండి", "Search receipt no., plot, name or UTR")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button onClick={() => setDialog({ editing: null })} disabled={!consumers.data}>
          <Plus size={16} /> {tr(language, "చెల్లింపు నమోదు", "Record payment")}
        </Button>
        <Button variant="outline" onClick={() => setCsvOpen(true)} disabled={filtered.length === 0}>
          <Download size={16} /> {tr(language, "ఎగుమతి", "Export")}
        </Button>
      </div>

      {receipts.error && <p className={shared.error}>{receipts.error.message}</p>}
      {receipts.isLoading && <Skeleton style={{ height: 160 }} />}
      {receipts.data && filtered.length === 0 && (
        <p className={shared.empty}>{tr(language, "ఇంకా రసీదులు లేవు", "No receipts yet.")}</p>
      )}

      <div className={styles.cards}>
        {filtered.slice(0, SHOW_LIMIT).map((r) => (
          <ReceiptCard
            key={r.receiptId}
            receipt={r}
            actions={
              !r.voided && (
                <>
                  {(() => {
                    const phone = consumers.data?.consumers.find((c) => c.id === r.consumerId)?.phone;
                    const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
                    const locale = language === "te" ? "te-IN" : "en-IN";
                    const allocationText = r.allocations.map((a) => `${money.head(a.label, locale)}: ${money.rupees(a.amount)}`).join("\n");
                    const message = language === "te"
                      ? `*ఆల్విన్ హౌసింగ్ కాలనీ వెల్ఫేర్ అసోసియేషన్*\n*నీటి బిల్లు చెల్లింపు రసీదు*\nరసీదు నంబర్: ${r.receiptNo}\nరసీదు తేదీ: ${money.date(r.receiptDate)}\nచెల్లింపు తేదీ: ${money.date(r.payDate)}\nప్లాట్: ${r.plotNo}\nపేరు: ${r.name}\nమొత్తం: ${money.rupees(r.amount)}\nవిధానం: ${money.mode(r.payMode, locale)}${r.refNo ? `\nరిఫరెన్స్: ${r.refNo}` : ""}\nజమ చేసిన వివరాలు:\n${allocationText}${r.advance > 0 ? `\nఅడ్వాన్స్: ${money.rupees(r.advance)}` : ""}${r.note ? `\nగమనిక: ${r.note}` : ""}

ధన్యవాదాలు.
AHCWA Phase 2`
                      : `*Allwyn Housing Colony Welfare Association*\n*Water Bill Payment Receipt*\nReceipt No: ${r.receiptNo}\nReceipt date: ${money.date(r.receiptDate)}\nPayment date: ${money.date(r.payDate)}\nPlot: ${r.plotNo}\nName: ${r.name}\nAmount: ${money.rupees(r.amount)}\nMode: ${money.mode(r.payMode, locale)}${r.refNo ? `\nReference: ${r.refNo}` : ""}\nApplied to:\n${allocationText}${r.advance > 0 ? `\nAdvance: ${money.rupees(r.advance)}` : ""}${r.note ? `\nNote: ${r.note}` : ""}

Thank you.
AHCWA Phase 2`;
                    return digits.length === 10 ? <Button asChild variant="outline" size="sm"><a href={`https://wa.me/91${digits}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> {tr(language, "వాట్సాప్ రసీదు", "WhatsApp receipt")}</a></Button> : null;
                  })()}
                  {role === "super_admin" && <>
                    <Button variant="outline" size="sm" onClick={() => setDialog({ editing: r })}>
                      <Pencil size={14} /> {tr(language, "సవరించు", "Edit")}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => setVoiding(r)}>
                      <Ban size={14} /> {tr(language, "రద్దు", "Void")}
                    </Button>
                  </>}
                </>
              )
            }
          />
        ))}
      </div>
      {filtered.length > SHOW_LIMIT && (
        <p className={shared.sub}>{tr(language, `చివరి ${SHOW_LIMIT} / ${filtered.length} రసీదులు చూపిస్తున్నాం. పాత రసీదుల కోసం వెతకండి.`, `Showing the latest ${SHOW_LIMIT} of ${filtered.length}. Search to find older ones.`)}</p>
      )}

      {dialog && consumers.data && (
        <PaymentDialog
          key={dialog.editing?.receiptId ?? "new"}
          editing={dialog.editing}
          consumers={consumers.data.consumers}
          onClose={() => setDialog(null)}
        />
      )}

      <Dialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr(language, `రసీదు #${voiding?.receiptNo} రద్దు`, `Void receipt #${voiding?.receiptNo}`)}</DialogTitle>
            <DialogDescription>
              {tr(language, `${voiding?.plotNo} ఖాతా నుంచి చెల్లింపు వెనక్కి తీసుకుని, బకాయిలు మునుపటి స్థితికి వస్తాయి. రసీదు రద్దయినదిగా రికార్డులో ఉంటుంది.`, `The payment is taken back from ${voiding?.plotNo}'s account and its dues return exactly as they were. The receipt stays on record as Void.`)}
            </DialogDescription>
          </DialogHeader>
          <label className={shared.label} htmlFor="vr">{tr(language, "కారణం", "Reason")}</label>
          <Input id="vr" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tr(language, "ఉదా: తప్పు ప్లాట్‌లో నమోదు చేశారు", "e.g. entered on the wrong plot")} />
          {voidIt.error && <p className={shared.error}>{voidIt.error.message}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setVoiding(null)}>{tr(language, "వద్దు", "Keep")}</Button>
            <Button variant="destructive" onClick={() => voidIt.mutate()} disabled={voidIt.isPending || reason.trim().length < 3}>
              {voidIt.isPending ? "…" : tr(language, "రద్దు చేయి", "Void")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CsvPreviewDialog
        open={csvOpen}
        onOpenChange={setCsvOpen}
        title={tr(language, "రసీదుల జాబితా", "Receipts")}
        filename="ahcwa-receipts.csv"
        header={["Receipt no", "Receipt date", "Plot", "Name", "Pay date", "Mode", "Reference", "Amount", "Applied to", "Advance", "Status", "Approved by", "Void reason"]}
        rows={filtered.map((r) => [
          r.receiptNo,
          r.receiptDate,
          r.plotNo,
          r.name,
          r.payDate,
          money.mode(r.payMode),
          r.refNo ?? "",
          r.amount,
          r.allocations.map((a) => `${money.head(a.label)} ${a.amount}`).join("; "),
          r.advance,
          r.voided ? "Void" : "Valid",
          r.approvedByName,
          r.voidReason ?? "",
        ])}
      />
    </div>
  );
};
