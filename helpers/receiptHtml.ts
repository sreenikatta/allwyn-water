import type { ReceiptView } from "./ledger";
import { money } from "./money";
import type { AppLanguage } from "./language";

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const below100 = (n: number) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ""));
const below1000 = (n: number) =>
  n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${below100(n % 100)}` : ""}` : below100(n);

function inWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${below1000(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

const TE_ONES = ["శూన్యం", "ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు", "ఆరు", "ఏడు", "ఎనిమిది", "తొమ్మిది", "పది", "పదకొండు", "పన్నెండు", "పదమూడు", "పద్నాలుగు", "పదిహేను", "పదహారు", "పదిహేడు", "పద్దెనిమిది", "పంతొమ్మిది"];
const TE_TENS = ["", "", "ఇరవై", "ముప్పై", "నలభై", "యాభై", "అరవై", "డెబ్బై", "ఎనభై", "తొంభై"];
const teBelow100 = (n: number) => n < 20 ? TE_ONES[n] : `${TE_TENS[Math.floor(n / 10)]}${n % 10 ? ` ${TE_ONES[n % 10]}` : ""}`;
const teBelow1000 = (n: number) => n >= 100 ? `${TE_ONES[Math.floor(n / 100)]} వంద${n % 100 ? ` ${teBelow100(n % 100)}` : "లు"}` : teBelow100(n);
function inWordsTelugu(n: number): string {
  if (n === 0) return TE_ONES[0];
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${teBelow1000(crore)} కోట్లు`);
  if (lakh) parts.push(`${teBelow100(lakh)} లక్షలు`);
  if (thousand) parts.push(`${teBelow100(thousand)} వేలు`);
  if (rest) parts.push(teBelow1000(rest));
  return parts.join(" ");
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Builds the printable receipt page. With autoPrint the browser print dialog opens by itself (Save as PDF works from it). */
export function buildReceiptHtml(r: ReceiptView, language: AppLanguage = "en", autoPrint = false): string {
  const t = (te: string, en: string) => language === "te" ? te : en;
  const lines = r.allocations
    .map((a) => `<tr><td>${esc(money.head(a.label, language === "te" ? "te-IN" : "en-IN"))}</td><td class="n">${money.rupees(a.amount)}</td></tr>`)
    .concat(r.advance > 0 ? [`<tr><td>${t("అడ్వాన్స్ నిల్వ", "Advance balance")}</td><td class="n">${money.rupees(r.advance)}</td></tr>`] : [])
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(r.receiptNo)}</title>
<style>
  body{font-family:Georgia,'Noto Serif',serif;margin:0;padding:24px;color:#1d2433}
  .sheet{max-width:640px;margin:0 auto;border:1.5px solid #1d2433;padding:20px 24px;position:relative}
  h1{font-size:18px;margin:0;text-align:center}
  .sub{text-align:center;font-size:12px;margin:2px 0 12px}
  .title{text-align:center;font-weight:700;letter-spacing:.2em;border-top:1px solid #1d2433;border-bottom:1px solid #1d2433;padding:4px 0;margin:8px 0 14px}
  .row{display:flex;justify-content:space-between;margin:6px 0;font-size:14px}
  table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}
  td{padding:4px 0;border-bottom:1px dotted #999}.n{text-align:right;font-variant-numeric:tabular-nums}
  .total{font-size:18px;font-weight:700;margin-top:10px;text-align:right}
  .sign{margin-top:40px;text-align:right;font-size:12px}
  .void{position:absolute;top:40%;left:20%;font-size:72px;color:rgba(180,51,43,.25);transform:rotate(-20deg);font-weight:700}
  .bar{max-width:640px;margin:0 auto 14px;text-align:center}
  .bar button{font-size:16px;padding:10px 20px;border-radius:8px;border:0;background:#1f4e5f;color:#fff}
  @media print{.bar{display:none}body{padding:0}}
</style></head><body><div class="bar"><button onclick="window.print()">${t("ప్రింట్ / PDF గా సేవ్", "Print / Save as PDF")}</button></div><div class="sheet">
${r.voided ? `<div class="void">${t("రద్దు", "VOID")}</div>` : ""}
<h1>${t("ఆల్విన్ హౌసింగ్ కాలనీ వెల్ఫేర్ అసోసియేషన్", "Allwyn Housing Colony Welfare Association")}</h1>
<div class="sub">${t("రిజి. నం. 3248 · ఆల్విన్ కాలనీ, ఫేజ్-II, కూకట్‌పల్లి, హైదరాబాద్", "Regd. No. 3248 · Allwyn Colony, Phase-II, Kukatpally, Hyderabad")}</div>
<div class="title">${t("రసీదు", "RECEIPT")}</div>
<div class="row"><span>${t("నంబర్", "No.")} <b>${esc(r.receiptNo)}</b></span><span>${t("తేదీ", "Date")}: <b>${money.date(r.receiptDate)}</b></span></div>
<div class="row"><span>${t("ఇంటి నంబర్", "House No.")}: <b>${esc(r.plotNo)}</b></span></div>
<div class="row"><span>${t("చెల్లించినవారు", "Received from")} <b>${esc(r.name)}</b></span></div>
<div class="row"><span>${t("అక్షరాలా రూపాయలు", "A sum of Rupees")} <b>${language === "te" ? inWordsTelugu(r.amount) : inWords(r.amount)} ${t("మాత్రమే", "only")}</b></span></div>
<div class="row"><span>${t("చెల్లింపు తేదీ", "Payment date")}: <b>${money.date(r.payDate)}</b></span></div>
<div class="row"><span>${t("చెల్లింపు విధానం", "By")} ${esc(money.mode(r.payMode, language === "te" ? "te-IN" : "en-IN"))}${r.refNo ? ` · Ref. ${esc(r.refNo)}` : ""}</span></div>
<div class="row"><span>${t("నీటి బిల్లు నిమిత్తం", "Towards water bill")}</span></div>
${r.note ? `<div class="row"><span>${t("గమనిక", "Note")}: <b>${esc(r.note)}</b></span></div>` : ""}
<table>${lines}</table>
<div class="total">Rs. ${r.amount.toLocaleString("en-IN")}/-</div>
<div class="sign">${t("ఆల్విన్ హౌసింగ్ కాలనీ వెల్ఫేర్ అసోసియేషన్ తరఫున", "For Allwyn Housing Colony Welfare Association")}</div>
</div>${autoPrint ? `<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},500)})</script>` : ""}</body></html>`;
}
