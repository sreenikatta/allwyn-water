import type { ReactNode } from "react";
import { Printer } from "lucide-react";
import type { ReceiptView } from "../helpers/ledger";
import { money } from "../helpers/money";
import { printReceipt } from "../helpers/printReceipt";
import { Badge } from "./Badge";
import { Button } from "./Button";
import styles from "./ReceiptCard.module.css";
import { tr, useLanguage } from "../helpers/language";

interface Props {
  receipt: ReceiptView;
  /** Extra buttons (edit, void) shown beside Print. */
  actions?: ReactNode;
  className?: string;
}

export const ReceiptCard = ({ receipt, actions, className }: Props) => {
  const { language } = useLanguage();
  return (
  <article className={`${styles.card} ${receipt.voided ? styles.void : ""} ${className || ""}`}>
    <div className={styles.head}>
      <div>
        <span className={styles.no}>{tr(language, `రసీదు #${receipt.receiptNo}`, `Receipt #${receipt.receiptNo}`)}</span>
        <span className={styles.date}>{money.date(receipt.receiptDate)}</span>
      </div>
      <div className={styles.amount}>{money.rupees(receipt.amount)}</div>
    </div>
    <p className={styles.meta}>
      {receipt.plotNo} · {receipt.name} · {money.mode(receipt.payMode, language === "te" ? "te-IN" : "en-IN")}
      {receipt.refNo ? ` · ${receipt.refNo}` : ""}
      {receipt.payDate !== receipt.receiptDate ? ` · ${tr(language, "చెల్లింపు తేదీ", "Paid on")} ${money.date(receipt.payDate)}` : ""}
    </p>
    {receipt.note && (
      <p className={styles.meta}>{tr(language, "గమనిక", "Note")}: {receipt.note}</p>
    )}
    <ul className={styles.alloc}>
      {receipt.allocations.map((a, i) => (
        <li key={i}>
          <span>{money.head(a.label, language === "te" ? "te-IN" : "en-IN")}</span>
          <span className={styles.num}>{money.rupees(a.amount)}</span>
        </li>
      ))}
      {receipt.advance > 0 && (
        <li>
          <span>{tr(language, "అడ్వాన్స్", "Advance")}</span>
          <span className={styles.num}>{money.rupees(receipt.advance)}</span>
        </li>
      )}
    </ul>
    {receipt.voided && (
      <Badge variant="destructive" className={styles.badge}>
        {tr(language, "రద్దు", "Void")}{receipt.voidReason ? ` · ${receipt.voidReason}` : ""}
      </Badge>
    )}
    <div className={styles.actions}>
      <Button variant="outline" size="sm" onClick={() => printReceipt(receipt, language)}>
        <Printer size={14} /> {tr(language, "ప్రింట్ / PDF", "Print / PDF")}
      </Button>
      {actions}
    </div>
  </article>
  );
};
