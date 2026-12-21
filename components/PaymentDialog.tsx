import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ConsumerRow } from "../endpoints/admin/consumers_GET.schema";
import { postAdminPayment } from "../endpoints/admin/payment_POST.schema";
import { postAdminPaymentEdit } from "../endpoints/admin/paymentEdit_POST.schema";
import { adminSession } from "../helpers/adminSession";
import type { ReceiptView } from "../helpers/ledger";
import { money } from "../helpers/money";
import { periods } from "../helpers/periods";
import type { PayMode } from "../helpers/schema";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { RadioGroup, RadioGroupItem } from "./RadioGroup";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import shared from "./AdminShared.module.css";
import { tr, useLanguage } from "../helpers/language";

interface Props {
  /** A receipt to correct; null to record a new payment. */
  editing: ReceiptView | null;
  consumers: ConsumerRow[];
  onClose: () => void;
}

const MODES: PayMode[] = ["upi", "cash", "cheque", "dd", "bank_transfer"];

export const PaymentDialog = ({ editing, consumers, onClose }: Props) => {
  const { language } = useLanguage();
  const qc = useQueryClient();
  const [plotNo, setPlotNo] = useState(editing?.plotNo ?? "");
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [payDate, setPayDate] = useState(editing?.payDate ?? periods.today());
  const [payMode, setPayMode] = useState<PayMode>(editing?.payMode ?? "upi");
  const [refNo, setRefNo] = useState(editing?.refNo ?? "");
  const [applyTo, setApplyTo] = useState<"arrears" | "current">(editing?.applyTo ?? "arrears");
  const [receiptNo, setReceiptNo] = useState(editing?.receiptNo ?? "");
  const [receiptDate, setReceiptDate] = useState(editing?.receiptDate ?? periods.today());
  const [note, setNote] = useState(editing?.note ?? "");

  const consumer = consumers.find((c) => c.plotNo === plotNo.trim().toUpperCase());

  const save = useMutation({
    mutationFn: async () => {
      if (!consumer) throw new Error(tr(language, "ఈ ప్లాట్ కనబడలేదు", "Plot not found"));
      const value = parseInt(amount, 10);
      if (!Number.isFinite(value) || value < 1) throw new Error(tr(language, "అందిన మొత్తాన్ని నమోదు చేయండి", "Enter the amount received"));
      if (!receiptNo.trim()) throw new Error(tr(language, "రసీదు నంబర్ నమోదు చేయండి", "Enter the receipt number"));
      const body = {
        consumerId: consumer.id,
        amount: value,
        payDate,
        payMode,
        refNo: payMode === "cash" ? null : refNo.trim() || null,
        applyTo,
        note: note.trim() || null,
        receiptNo: receiptNo.trim(),
        receiptDate,
      };
      return editing
        ? postAdminPaymentEdit({ receiptId: editing.receiptId, ...body }, adminSession.init())
        : postAdminPayment(body, adminSession.init());
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(tr(language, `రసీదు #${res.receipt.receiptNo} సేవ్ చేయబడింది`, `Receipt #${res.receipt.receiptNo} saved`));
      onClose();
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editing ? tr(language, `రసీదు సవరణ #${editing.receiptNo}`, `Edit receipt #${editing.receiptNo}`) : tr(language, "చెల్లింపు నమోదు", "Record payment")}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? tr(language, "సేవ్ చేసినప్పుడు పాత రసీదు లావాదేవీ సరిగ్గా వెనక్కి తీసుకుని కొత్త వివరాలు అమలవుతాయి. వేరే ప్లాట్‌కు మార్చడానికి ప్లాట్ నంబర్ మార్చండి.", "Saving reverses the old receipt exactly and applies the new details. Change the plot to move it to another plot.")
              : tr(language, "సేవ్ చేసినప్పుడు ఈ మొత్తాన్ని ప్లాట్ బకాయిలకు జమ చేసి రసీదు జారీ చేస్తుంది.", "Saving applies the money to the plot's dues and issues the receipt.")}
          </DialogDescription>
        </DialogHeader>

        <label className={shared.label} htmlFor="rp">{tr(language, "ప్లాట్", "Plot")}</label>
        <Input id="rp" value={plotNo} onChange={(e) => setPlotNo(e.target.value)} placeholder="B-075" autoComplete="off" />
        {plotNo.trim() !== "" && (
          <p className={`${shared.sub}`}>
            {consumer ? (
              <>
                {consumer.name} · {tr(language, "బకాయి", "Due")} <strong>{money.rupees(consumer.outstanding)}</strong>
                {consumer.credit > 0 && <> · {tr(language, "అడ్వాన్స్", "Advance")} {money.rupees(consumer.credit)}</>}
              </>
            ) : (
              tr(language, "ఈ ప్లాట్ కనబడలేదు", "No such plot")
            )}
          </p>
        )}

        <div className={shared.fieldGrid}>
          <div>
            <label className={shared.label} htmlFor="ra">{tr(language, "మొత్తం ₹", "Amount ₹")}</label>
            <Input id="ra" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" />
          </div>
          <div>
            <label className={shared.label} htmlFor="rd">{tr(language, "చెల్లింపు తేదీ", "Payment date")}</label>
            <Input id="rd" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          </div>
          <div>
            <label className={shared.label}>{tr(language, "చెల్లింపు విధానం", "Payment mode")}</label>
            <Select value={payMode} onValueChange={(v) => setPayMode(v as PayMode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODES.map((m) => (
                  <SelectItem key={m} value={m}>{money.mode(m, language === "te" ? "te-IN" : "en-IN")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {payMode !== "cash" && (
            <div>
              <label className={shared.label} htmlFor="rr">
                {payMode === "upi" ? "UTR" : payMode === "cheque" ? "Cheque no." : "Reference"}{" "}
                <span className={shared.sub}>({tr(language, "ఐచ్ఛికం", "optional")})</span>
              </label>
              <Input id="rr" value={refNo} onChange={(e) => setRefNo(e.target.value)} />
            </div>
          )}
        </div>

        <label className={shared.label}>{tr(language, "చెల్లింపును ఎక్కడ జమ చేయాలి", "Apply payment to")}</label>
        <RadioGroup value={applyTo} onValueChange={(v) => setApplyTo(v as "arrears" | "current")}>
          <label className={shared.radioRow}>
            <RadioGroupItem value="arrears" /> {tr(language, "ముందుగా పాత బకాయిలకు, తర్వాత పాత బిల్లులకు", "Old arrears first, then oldest bills")}
          </label>
          <label className={shared.radioRow}>
            <RadioGroupItem value="current" /> {tr(language, "ముందుగా తాజా బిల్లుకు, తర్వాత బకాయిలకు", "Latest bill first, then arrears")}
          </label>
        </RadioGroup>

        <div className={shared.fieldGrid}>
          <div>
            <label className={shared.label} htmlFor="rn">
              {tr(language, "రసీదు నంబర్", "Receipt no.")} <span className={shared.sub}>({tr(language, "రసీదు పుస్తకం ప్రకారం", "as in your receipt book")})</span>
            </label>
            <Input id="rn" value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} autoComplete="off" />
          </div>
          <div>
            <label className={shared.label} htmlFor="rdt">
              {tr(language, "రసీదు తేదీ", "Receipt date")}
            </label>
            <Input id="rdt" type="date" value={receiptDate} max={periods.today()} onChange={(e) => setReceiptDate(e.target.value)} />
          </div>
          <div>
            <label className={shared.label} htmlFor="rt">{tr(language, "గమనిక", "Note")}</label>
            <Input id="rt" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

        {save.error && <p className={shared.error}>{save.error.message}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{tr(language, "రద్దు", "Cancel")}</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !receiptNo.trim()}>
            {save.isPending ? "…" : editing ? tr(language, "మార్పులు సేవ్ చేయి", "Save changes") : tr(language, "సేవ్ చేసి రసీదు జారీ చేయి", "Save & issue receipt")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
