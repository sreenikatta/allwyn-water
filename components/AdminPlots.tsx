import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, KeyRound, MessageCircle, Pencil, Plus, Trash2, Upload } from "lucide-react";
import type { z } from "zod";
import { getAdminConsumers, type ConsumerRow } from "../endpoints/admin/consumers_GET.schema";
import { postAdminConsumer } from "../endpoints/admin/consumer_POST.schema";
import { postAdminConsumerCodeReset } from "../endpoints/admin/consumerCodeReset_POST.schema";
import { postAdminConsumerDelete } from "../endpoints/admin/consumerDelete_POST.schema";
import { postOpeningBalance } from "../endpoints/admin/openingBalance_POST.schema";
import { postAdminConsumersImport, rowSchema } from "../endpoints/admin/consumersImport_POST.schema";
import { adminSession } from "../helpers/adminSession";
import { csvText } from "../helpers/csvText";
import { money } from "../helpers/money";
import { toast } from "../helpers/toast";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { CsvPreviewDialog } from "./CsvPreviewDialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { Skeleton } from "./Skeleton";
import { Switch } from "./Switch";
import shared from "./AdminShared.module.css";
import styles from "./AdminPlots.module.css";
import { tr, useLanguage } from "../helpers/language";

type ImportRow = z.infer<typeof rowSchema>;

const SHOW_LIMIT = 200;

const HEADERS: Record<string, string> = {
  plotno: "plotNo",
  plot: "plotNo",
  plotnumber: "plotNo",
  hno: "plotNo",
  name: "name",
  ownername: "name",
  owner: "name",
  phone: "phone",
  phoneno: "phone",
  mobile: "phone",
  openingarrears: "openingArrears",
  openingbalance: "openingArrears",
  arrears: "openingArrears",
  oldarrears: "openingArrears",
  monthlybill: "monthlyTariff",
  monthlytariff: "monthlyTariff",
  tariff: "monthlyTariff",
  bill: "monthlyTariff",
};

async function readSheet(file: File): Promise<{ rows: ImportRow[]; problems: string[] }> {
  const isExcel = /\.(xlsx|xls)$/i.test(file.name);
  let table: string[][];
  if (isExcel) {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const first = workbook.Sheets[workbook.SheetNames[0]];
    table = XLSX.utils.sheet_to_json<string[]>(first, { header: 1, raw: false }) as string[][];
  } else {
    table = csvText.parse(await file.text());
  }
  if (table.length < 2) return { rows: [], problems: ["The file has no data rows"] };
  const keys = table[0].map((h) => HEADERS[h.toLowerCase().replace(/[^a-z]/g, "")] ?? "");
  if (!keys.includes("plotNo") || !keys.includes("name")) {
    return { rows: [], problems: ["The first row must have PlotNo and Name columns"] };
  }
  const num = (v?: string) => {
    const digits = (v ?? "").replace(/[^\d]/g, "");
    return digits ? parseInt(digits, 10) : undefined;
  };
  const rows: ImportRow[] = [];
  const problems: string[] = [];
  table.slice(1).forEach((cells, i) => {
    const raw: Record<string, string> = {};
    keys.forEach((k, j) => {
      if (k) raw[k] = (cells[j] ?? "").trim();
    });
    const parsed = rowSchema.safeParse({
      plotNo: raw.plotNo ?? "",
      name: raw.name ?? "",
      phone: raw.phone ? raw.phone : null,
      monthlyTariff: num(raw.monthlyTariff),
      openingArrears: num(raw.openingArrears),
    });
    if (parsed.success) rows.push(parsed.data);
    else problems.push(`Row ${i + 2} (${raw.plotNo || "no plot"}): ${parsed.error.issues[0]?.message ?? "invalid"}`);
  });
  return { rows, problems };
}

function waLink(phone: string | null, message: string): string | null {
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? `https://wa.me/91${digits}?text=${encodeURIComponent(message)}` : null;
}

const codeMessage = (plotNo: string, name: string, code: string, language: "te" | "en") => language === "te"
  ? `నమస్కారం ${name} గారు,\nఆల్విన్ కాలనీ ఫేజ్ 2 నీటి బిల్లు చూడటానికి:\n${window.location.origin}\nప్లాట్: ${plotNo}\nసెక్యూరిటీ కోడ్: ${code}`
  : `Dear ${name}, open ${window.location.origin} and enter plot ${plotNo} with security code ${code} to view your water bill.`;

function PlotDialog({ editing, onClose }: { editing: ConsumerRow | null; onClose: () => void }) {
  const { language } = useLanguage();
  const qc = useQueryClient();
  const [plotNo, setPlotNo] = useState(editing?.plotNo ?? "");
  const [name, setName] = useState(editing?.name ?? "");
  const [phone, setPhone] = useState(editing?.phone ?? "");
  const [loginCode, setLoginCode] = useState("");
  const [tariff, setTariff] = useState(String(editing?.monthlyTariff ?? 300));
  const [arrears, setArrears] = useState("");
  const [active, setActive] = useState(editing?.active ?? true);
  const [created, setCreated] = useState<{ plotNo: string; name: string; phone: string; code: string } | null>(null);

  const save = useMutation({
    mutationFn: () =>
      postAdminConsumer(
        {
          id: editing?.id,
          plotNo,
          name,
          phone: phone.trim() || null,
          loginCode: loginCode.trim() || undefined,
          monthlyTariff: parseInt(tariff, 10),
          active,
          openingArrears: editing ? undefined : arrears ? parseInt(arrears, 10) : undefined,
        },
        adminSession.init(),
      ),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(res.created ? tr(language, "ప్లాట్ చేర్చబడింది", "Plot added") : tr(language, "మార్పులు సేవ్ అయ్యాయి", "Changes saved"));
      if (res.created) setCreated({ plotNo: plotNo.trim().toUpperCase(), name, phone, code: res.loginCode });
      else onClose();
    },
  });

  if (created) {
    const link = waLink(created.phone, codeMessage(created.plotNo, created.name, created.code, language));
    return (
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{created.plotNo} · {created.name}</DialogTitle>
            <DialogDescription>{tr(language, "సెక్యూరిటీ కోడ్", "Security code")}</DialogDescription>
          </DialogHeader>
          <div className={styles.codeBox}>
            <p className={styles.codeBig}>{created.code}</p>
          </div>
          <DialogFooter>
            {link && (
              <Button asChild variant="secondary">
                <a href={link} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} /> WhatsApp
                </a>
              </Button>
            )}
            <Button onClick={onClose}>{tr(language, "పూర్తి", "Done")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? tr(language, `ప్లాట్ మార్చు ${editing.plotNo}`, `Edit plot ${editing.plotNo}`) : tr(language, "కొత్త ప్లాట్ జోడించు", "Add plot")}</DialogTitle>
          <DialogDescription>
            {editing ? tr(language, "సెక్యూరిటీ కోడ్ మార్చాలనుకుంటే కొత్త కోడ్ నమోదు చేయండి; ఖాళీగా ఉంచితే ప్రస్తుత కోడ్ అలాగే ఉంటుంది.", "Enter a new code only if you want to change it; leave blank to keep the current code.") : tr(language, "ఖాళీగా ఉంచితే సెక్యూరిటీ కోడ్ ఆటోమేటిక్‌గా రూపొందుతుంది. కావాలంటే మీరే నమోదు చేయవచ్చు.", "Leave blank to generate a security code automatically, or enter your own.")}
          </DialogDescription>
        </DialogHeader>
        <label className={shared.label} htmlFor="pl">{tr(language, "ప్లాట్ నంబర్", "Plot no.")}</label>
        <Input id="pl" value={plotNo} onChange={(e) => setPlotNo(e.target.value)} placeholder="B-075" disabled={!!editing} />
        <label className={shared.label} htmlFor="pn">{tr(language, "యజమాని పేరు", "Owner name")}</label>
        <Input id="pn" value={name} onChange={(e) => setName(e.target.value)} />
        <label className={shared.label} htmlFor="pp">{tr(language, "ఫోన్ నంబర్", "Phone")}</label>
        <Input id="pp" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="9XXXXXXXXX" />
        <label className={shared.label} htmlFor="pcode">{tr(language, "సభ్యుల లాగిన్ సెక్యూరిటీ కోడ్ (ఐచ్ఛికం)", "Member login security code (optional)")}</label>
        <Input id="pcode" value={loginCode} onChange={(e) => setLoginCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))} placeholder={editing ? tr(language, "మార్చకపోతే ఖాళీగా ఉంచండి", "Leave blank to keep current code") : tr(language, "ఆటోమేటిక్ కోసం ఖాళీగా ఉంచండి", "Leave blank for auto-generated code")} autoComplete="off" />
        <p className={shared.sub}>{tr(language, "4–12 అక్షరాలు లేదా సంఖ్యలు. ఒకే మొబైల్ నంబర్‌కు అనుసంధానమైన అన్ని ప్లాట్లకు ఒకే కోడ్ వర్తిస్తుంది.", "Use 4–12 letters or numbers. All plots linked to the same mobile number will share this code.")}</p>
        <div className={shared.fieldGrid}>
          <div>
            <label className={shared.label} htmlFor="pt">{tr(language, "నెలవారీ బిల్లు ₹", "Monthly bill ₹")}</label>
            <Input id="pt" value={tariff} onChange={(e) => setTariff(e.target.value)} inputMode="numeric" />
          </div>
          {!editing && (
            <div>
              <label className={shared.label} htmlFor="pa">{tr(language, "పాత బకాయి ₹", "Old arrears ₹")}</label>
              <Input id="pa" value={arrears} onChange={(e) => setArrears(e.target.value)} inputMode="numeric" placeholder="0" />
            </div>
          )}
        </div>
        {editing && (
          <div className={styles.switchRow}>
            <Switch checked={active} onCheckedChange={setActive} id="pact" />
            <label htmlFor="pact">{tr(language, "క్రియాశీలం (ప్రతి నెల బిల్లు వస్తుంది)", "Active (billed each month)")}</label>
          </div>
        )}
        {save.error && <p className={shared.error}>{save.error.message}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{tr(language, "రద్దు", "Cancel")}</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "…" : tr(language, "సేవ్ చేయి", "Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const AdminPlots = ({ role }: { role: "super_admin" | "treasurer" | "secretary" }) => {
  const { language } = useLanguage();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<{ editing: ConsumerRow | null } | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [sheet, setSheet] = useState<{ fileName: string; rows: ImportRow[]; problems: string[] } | null>(null);
  const [codeTarget, setCodeTarget] = useState<ConsumerRow | null>(null);
  const [replacementCode, setReplacementCode] = useState("");
  const [openingTarget, setOpeningTarget] = useState<ConsumerRow | null>(null);
  const [openingAmount, setOpeningAmount] = useState("");
  const [openingReason, setOpeningReason] = useState("");
  const [removing, setRemoving] = useState<ConsumerRow | null>(null);

  const q = useQuery({
    queryKey: ["admin", "consumers"],
    queryFn: () => getAdminConsumers(adminSession.init()),
  });

  const importing = useMutation({
    mutationFn: (rows: ImportRow[]) => postAdminConsumersImport({ rows }, adminSession.init()),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(tr(language, `${r.created} కొత్తవి, ${r.updated} నవీకరించబడ్డాయి`, `${r.created} new, ${r.updated} updated`), {
        description: tr(language, `పాత బకాయిలు జోడించబడ్డాయి: ${r.arrearsAdded}${r.arrearsSkipped ? ` · ${r.arrearsSkipped} వదిలివేయబడ్డాయి` : ""}`, `Old arrears added: ${r.arrearsAdded}${r.arrearsSkipped ? ` · skipped ${r.arrearsSkipped}` : ""}`),
      });
      setSheet(null);
    },
  });

  const resetCode = useMutation({
    mutationFn: ({ consumerId, loginCode }: { consumerId: number; loginCode?: string }) => postAdminConsumerCodeReset({ consumerId, loginCode }, adminSession.init()),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "consumers"] });
      toast.success(tr(language, "కొత్త సెక్యూరిటీ కోడ్ సిద్ధంగా ఉంది", "New member code created"), {
        description: `${res.loginCode} · ${tr(language, `${res.affectedPlots} ప్లాట్లు అనుసంధానించబడ్డాయి. సభ్యునికి సురక్షితంగా పంపండి.`, `${res.affectedPlots} linked plot(s). Share it securely with the member.`)}`,
      });
      setCodeTarget(null);
      setReplacementCode("");
    },
    onError: (error) => toast.error(tr(language, "కోడ్ రీసెట్ విఫలమైంది", "Code reset failed"), { description: error.message }),
  });

  const correctOpening = useMutation({
    mutationFn: () => postOpeningBalance({ consumerId: openingTarget!.id, amount: Number(openingAmount), reason: openingReason.trim() }, adminSession.init()),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(tr(language, "ప్రారంభ బకాయి సరిచేయబడింది", "Opening balance corrected"), {
        description: `${money.rupees(res.oldAmount)} → ${money.rupees(res.newAmount)} · ${tr(language, "పాత చెల్లింపుల రికార్డులు అలాగే ఉంచబడ్డాయి", "Existing payment records were preserved")}`,
      });
      setOpeningTarget(null);
      setOpeningReason("");
    },
    onError: (error) => toast.error(tr(language, "ప్రారంభ బకాయి సవరణ విఫలమైంది", "Opening balance correction failed"), { description: error.message }),
  });

  const removePlot = useMutation({
    mutationFn: (consumerId: number) => postAdminConsumerDelete({ consumerId }, adminSession.init()),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(tr(language, `ప్లాట్ ${res.plotNo} తొలగించబడింది`, `Plot ${res.plotNo} removed`));
      setRemoving(null);
    },
  });

  const all = q.data?.consumers ?? [];
  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    if (!t) return all;
    return all.filter(
      (c) => c.plotNo.toLowerCase().includes(t) || c.name.toLowerCase().includes(t) || (c.phone ?? "").includes(t),
    );
  }, [all, search]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const parsed = await readSheet(file);
    setSheet({ fileName: file.name, ...parsed });
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className={shared.stack}>
      <div className={shared.toolbar}>
        <Input
          className={styles.search}
          placeholder={tr(language, "ప్లాట్, పేరు లేదా ఫోన్ వెతకండి", "Search plot, name or phone")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {role === "super_admin" && <>
          <Button onClick={() => setDialog({ editing: null })}>
            <Plus size={16} /> {tr(language, "కొత్త ప్లాట్", "Add plot")}
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> {tr(language, "Excel / CSV అప్‌లోడ్", "Upload Excel / CSV")}
          </Button>
        </>}
        <Button variant="outline" onClick={() => setCsvOpen(true)} disabled={all.length === 0}>
          <Download size={16} /> {tr(language, "ఎగుమతి", "Export")}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className={styles.hidden}
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>
      <p className={`${shared.muted} ${shared.sub}`}>
        {tr(language, "Excel / CSV కాలమ్‌లు: PlotNo, Name, Phone, OpeningArrears, MonthlyBill. ఖాళీగా ఉంటే నెలవారీ బిల్లు ₹300.", "Excel / CSV columns: PlotNo, Name, Phone, OpeningArrears, MonthlyBill. Default monthly bill is ₹300 when blank.")}
      </p>

      {q.error && <p className={shared.error}>{q.error.message}</p>}
      {q.isLoading && <Skeleton style={{ height: 160 }} />}
      {q.data && (
        <div className={shared.tableWrap}>
          {filtered.length === 0 ? (
            <p className={shared.empty}>{tr(language, "ఇంకా ప్లాట్లు లేవు. CSV అప్‌లోడ్ చేయండి లేదా ప్లాట్ జోడించండి.", "No plots yet. Upload a CSV or add one.")}</p>
          ) : (
            <table className={shared.table}>
              <thead>
                <tr>
                  <th>{tr(language, "ప్లాట్", "Plot")}</th>
                  <th>{tr(language, "పేరు", "Name")}</th>
                  <th>{tr(language, "ఫోన్", "Phone")}</th>
                  <th>{tr(language, "కోడ్", "Code")}</th>
                  <th className={shared.num}>{tr(language, "బిల్లు", "Bill")}</th>
                  <th className={shared.num}>{tr(language, "బకాయి", "Due")}</th>
                  <th className={shared.num}>{tr(language, "అడ్వాన్స్", "Advance")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, SHOW_LIMIT).map((c) => {
                  const link = waLink(c.phone, codeMessage(c.plotNo, c.name, c.loginCode, language));
                  return (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.plotNo}</strong> {!c.active && <Badge variant="secondary">{tr(language, "నిష్క్రియం", "Inactive")}</Badge>}
                      </td>
                      <td>{c.name}</td>
                      <td className={shared.muted}>{c.phone ?? "—"}</td>
                      <td className={styles.code}>{c.loginCode}</td>
                      <td className={shared.num}>{money.rupees(c.monthlyTariff)}</td>
                      <td className={`${shared.num} ${c.outstanding > 0 ? shared.attention : ""}`}>
                        {money.rupees(c.outstanding)}
                      </td>
                      <td className={shared.num}>{c.credit > 0 ? money.rupees(c.credit) : "—"}</td>
                      <td>
                        <div className={shared.actions}>
                          {role === "super_admin" && <Button size="icon-sm" variant="ghost" aria-label={tr(language, `${c.plotNo} మార్చు`, `Edit ${c.plotNo}`)} onClick={() => setDialog({ editing: c })}>
                            <Pencil size={14} />
                          </Button>}
                          {role === "super_admin" && <Button size="icon-sm" variant="ghost" aria-label={tr(language, `${c.plotNo} ప్రారంభ బకాయి సవరించు`, `Correct opening balance for ${c.plotNo}`)} onClick={() => { setOpeningTarget(c); setOpeningAmount(String(c.openingBalance)); setOpeningReason(""); }}>
                            <span aria-hidden="true">₹</span>
                          </Button>}
                          {role === "super_admin" && <Button size="icon-sm" variant="ghost" aria-label={tr(language, `${c.plotNo} సెక్యూరిటీ కోడ్ మార్చు`, `Change security code for ${c.plotNo}`)} disabled={resetCode.isPending} onClick={() => setCodeTarget(c)}>
                            <KeyRound size={14} />
                          </Button>}
                          {role === "super_admin" && <Button size="icon-sm" variant="ghost" aria-label={tr(language, `${c.plotNo} తొలగించు`, `Remove ${c.plotNo}`)} onClick={() => { removePlot.reset(); setRemoving(c); }}>
                            <Trash2 size={14} />
                          </Button>}
                          {link && (
                            <Button asChild size="icon-sm" variant="ghost">
                              <a href={link} target="_blank" rel="noopener noreferrer" aria-label={tr(language, `${c.plotNo}కు కోడ్ పంపండి`, `Send code to ${c.plotNo}`)}>
                                <MessageCircle size={14} />
                              </a>
                            </Button>
                          )}
                          {c.phone && c.outstanding > 0 && <Button asChild size="icon-sm" variant="ghost">
                            <a href={`https://wa.me/91${c.phone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(language === "te" ? `నమస్కారం ${c.name} గారు, మీ ప్లాట్ ${c.plotNo} నీటి బిల్లు బకాయి ${money.rupees(c.outstanding)} ఉంది. దయచేసి చెల్లించండి.` : `Dear ${c.name}, your water bill outstanding for plot ${c.plotNo} is ${money.rupees(c.outstanding)}. Kindly pay at the earliest.`)}`} target="_blank" rel="noopener noreferrer" aria-label={tr(language, `${c.plotNo} బకాయి గుర్తు చేయండి`, `Remind ${c.plotNo}`)}>
                              <MessageCircle size={14} />
                            </a>
                          </Button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
      {filtered.length > SHOW_LIMIT && (
        <p className={shared.sub}>{tr(language, `మొదటి ${SHOW_LIMIT} / ${filtered.length} చూపిస్తున్నాం. మరింత కుదించడానికి వెతకండి.`, `Showing first ${SHOW_LIMIT} of ${filtered.length}. Search to narrow down.`)}</p>
      )}

      {dialog && <PlotDialog key={dialog.editing?.id ?? "new"} editing={dialog.editing} onClose={() => setDialog(null)} />}

      <Dialog open={!!codeTarget} onOpenChange={(open) => { if (!open) { setCodeTarget(null); setReplacementCode(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr(language, "సభ్యుల సెక్యూరిటీ కోడ్ మార్చండి", "Change member security code")}</DialogTitle>
            <DialogDescription>{codeTarget ? `${codeTarget.plotNo} · ${codeTarget.name}` : ""}. {tr(language, "కొత్త కోడ్ నమోదు చేయండి లేదా ఖాళీగా ఉంచి ఆటోమేటిక్ కోడ్ రూపొందించండి. అదే మొబైల్‌కు చెందిన అన్ని ప్లాట్లకు ఇది వర్తిస్తుంది.", "Enter a custom code, or leave it blank to generate one automatically. This applies to all plots linked to the same mobile number.")}</DialogDescription>
          </DialogHeader>
          <label className={shared.label} htmlFor="replacement-code">{tr(language, "కొత్త కోడ్ (4–12 అక్షరాలు/సంఖ్యలు)", "New code (4–12 letters/numbers)")}</label>
          <Input id="replacement-code" value={replacementCode} onChange={(e) => setReplacementCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))} placeholder={tr(language, "ఆటోమేటిక్ కోడ్ కోసం ఖాళీగా ఉంచండి", "Leave blank for auto-generated code")} autoComplete="off" />
          {resetCode.error && <p className={shared.error}>{resetCode.error.message}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCodeTarget(null); setReplacementCode(""); }}>{tr(language, "రద్దు", "Cancel")}</Button>
            <Button disabled={!codeTarget || resetCode.isPending || (replacementCode.length > 0 && replacementCode.length < 4)} onClick={() => codeTarget && resetCode.mutate({ consumerId: codeTarget.id, loginCode: replacementCode.trim() || undefined })}>{resetCode.isPending ? "…" : tr(language, "కోడ్ సేవ్ చేయి", "Save code")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!openingTarget} onOpenChange={(open) => { if (!open) { setOpeningTarget(null); setOpeningReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr(language, "ప్రారంభ బకాయి సవరించండి", "Correct opening balance")}</DialogTitle>
            <DialogDescription>{openingTarget ? `${openingTarget.plotNo} · ${openingTarget.name}` : ""}. {tr(language, "ప్రస్తుత ప్రారంభ బకాయి", "Current opening balance")}: {money.rupees(openingTarget?.openingBalance ?? 0)}. {tr(language, "కొత్త సరైన మొత్తాన్ని నమోదు చేసి కారణం రాయండి. చెల్లింపు రసీదులు తొలగించబడవు.", "Enter the correct amount and a reason. Payment receipts are not deleted.")}</DialogDescription>
          </DialogHeader>
          <label className={shared.label} htmlFor="opening-amount">{tr(language, "సరైన ప్రారంభ బకాయి ₹", "Correct opening balance ₹")}</label>
          <Input id="opening-amount" value={openingAmount} onChange={(e) => setOpeningAmount(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" />
          <label className={shared.label} htmlFor="opening-reason">{tr(language, "సవరణకు కారణం (తప్పనిసరి)", "Reason for correction (required)")}</label>
          <Input id="opening-reason" value={openingReason} onChange={(e) => setOpeningReason(e.target.value)} placeholder={tr(language, "ఉదా: తప్పుగా నమోదు చేసిన మొత్తం", "e.g. Amount entered incorrectly")} />
          {correctOpening.error && <p className={shared.error}>{correctOpening.error.message}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpeningTarget(null)}>{tr(language, "రద్దు", "Cancel")}</Button>
            <Button disabled={!openingTarget || openingAmount === "" || !openingReason.trim() || openingReason.trim().length < 3 || correctOpening.isPending} onClick={() => correctOpening.mutate()}>{correctOpening.isPending ? "…" : tr(language, "బకాయి సవరించు", "Save correction")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!removing} onOpenChange={(open) => { if (!open) setRemoving(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr(language, "ప్లాట్ తొలగించాలా?", "Remove plot?")}</DialogTitle>
            <DialogDescription>
              {removing ? `${removing.plotNo} · ${removing.name}. ` : ""}
              {tr(language, "ఈ ప్లాట్‌ను, దాని బిల్లులు మరియు బకాయి రికార్డులతో సహా శాశ్వతంగా తొలగిస్తుంది; తిరిగి తెచ్చుకోలేరు. రసీదులు ఉంటే ముందు వాటిని రద్దు చేయండి, లేదా ప్లాట్‌ను నిష్క్రియంగా మార్చండి.", "This permanently deletes the plot with its bills and dues records and cannot be undone. If it has receipts, void them first, or mark the plot inactive instead.")}
            </DialogDescription>
          </DialogHeader>
          {removePlot.error && <p className={shared.error}>{removePlot.error.message}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>{tr(language, "వద్దు", "Keep")}</Button>
            <Button variant="destructive" disabled={!removing || removePlot.isPending} onClick={() => removing && removePlot.mutate(removing.id)}>
              {removePlot.isPending ? "…" : tr(language, "తొలగించు", "Remove plot")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!sheet} onOpenChange={(o) => !o && setSheet(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr(language, "అప్‌లోడ్ తనిఖీ", "Check upload")}</DialogTitle>
            <DialogDescription>{sheet?.fileName}</DialogDescription>
          </DialogHeader>
          {sheet && (
            <>
              <p>
                {tr(language, `${sheet.rows.length} వరుసలు సిద్ధంగా ఉన్నాయి`, `${sheet.rows.length} rows ready`)}
                {sheet.problems.length > 0 && <> · {tr(language, `${sheet.problems.length} సమస్యలతో ఉన్నాయి (వదిలివేయబడతాయి)`, `${sheet.problems.length} with problems (skipped)`)}.</>}
              </p>
              <p className={shared.sub}>
                {tr(language, "ఇప్పటికే ఉన్న ప్లాట్ల కోడ్ అలాగే ఉంటుంది; పాత బకాయిలు లేని ప్లాట్లకే జోడించబడతాయి.", "Existing plots keep their code; old arrears are only added to plots that have none yet.")}
              </p>
              {sheet.problems.length > 0 && (
                <ul className={styles.problems}>
                  {sheet.problems.slice(0, 6).map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                  {sheet.problems.length > 6 && <li>{tr(language, `మరియు మరో ${sheet.problems.length - 6}`, `…and ${sheet.problems.length - 6} more`)}</li>}
                </ul>
              )}
              {importing.error && <p className={shared.error}>{importing.error.message}</p>}
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSheet(null)}>{tr(language, "రద్దు", "Cancel")}</Button>
            <Button onClick={() => sheet && importing.mutate(sheet.rows)} disabled={!sheet?.rows.length || importing.isPending}>
              {importing.isPending ? "…" : tr(language, `${sheet?.rows.length ?? 0} దిగుమతి చేయి`, `Import ${sheet?.rows.length ?? 0}`)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CsvPreviewDialog
        open={csvOpen}
        onOpenChange={setCsvOpen}
        title={tr(language, "ప్లాట్ల జాబితా", "Plots list")}
        filename="ahcwa-plots.csv"
        header={["Plot", "Name", "Phone", "Code", "MonthlyBill", "Due", "Advance", "Active"]}
        rows={all.map((c) => [
          c.plotNo,
          c.name,
          c.phone ?? "",
          c.loginCode,
          c.monthlyTariff,
          c.outstanding,
          c.credit,
          c.active ? "Yes" : "No",
        ])}
      />
    </div>
  );
};
