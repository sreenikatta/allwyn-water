import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, UserX, UserCheck } from "lucide-react";
import { getAdminTeam } from "../endpoints/admin/admins_GET.schema";
import { postAdminCreate } from "../endpoints/admin/adminCreate_POST.schema";
import { postAdminActive } from "../endpoints/admin/adminActive_POST.schema";
import { adminSession } from "../helpers/adminSession";
import { toast } from "../helpers/toast";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { Skeleton } from "./Skeleton";
import shared from "./AdminShared.module.css";
import { tr, useLanguage } from "../helpers/language";

export const AdminTeam = () => {
  const { language } = useLanguage();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"treasurer" | "secretary">("treasurer");
  const q = useQuery({ queryKey: ["admin", "team"], queryFn: () => getAdminTeam(adminSession.init()) });
  const create = useMutation({
    mutationFn: () => postAdminCreate({ name, password, role }, adminSession.init()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "team"] }); setOpen(false); setName(""); setPassword(""); toast.success(tr(language, "కమిటీ ఖాతా సృష్టించబడింది", "Committee account created")); },
  });
  const toggle = useMutation({
    mutationFn: (v: { id: number; active: boolean }) => postAdminActive(v, adminSession.init()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "team"] }); toast.success(tr(language, "కమిటీ యాక్సెస్ నవీకరించబడింది", "Committee access updated")); },
  });
  return (
    <div className={shared.stack}>
      <div className={shared.toolbar}>
        <p className={shared.sub}>{tr(language, "కమిటీ ఖాతాలను సృష్టించడం లేదా నిలిపివేయడం సూపర్ అడ్మిన్ మాత్రమే చేయగలరు.", "Only the Super Admin can create or disable committee accounts.")}</p>
        <Button onClick={() => setOpen(true)}><UserPlus size={16} /> {tr(language, "సబ్-అడ్మిన్ జోడించు", "Add sub-admin")}</Button>
      </div>
      {q.error && <p className={shared.error}>{q.error.message}</p>}
      {q.isLoading && <Skeleton style={{ height: 140 }} />}
      {q.data && <div className={shared.tableWrap}><table className={shared.table}>
        <thead><tr><th>{tr(language, "పేరు", "Name")}</th><th>{tr(language, "పాత్ర", "Role")}</th><th>{tr(language, "స్థితి", "Status")}</th><th /></tr></thead>
        <tbody>{q.data.admins.map((a) => <tr key={a.id}>
          <td><strong>{a.name}</strong></td><td>{a.role === "super_admin" ? "Super Admin" : a.role === "treasurer" ? tr(language, "కోశాధికారి", "Treasurer") : tr(language, "కార్యదర్శి", "Secretary")}</td>
          <td><Badge variant={a.active ? "success" : "secondary"}>{a.active ? tr(language, "క్రియాశీలం", "Active") : tr(language, "నిలిపివేశారు", "Disabled")}</Badge></td>
          <td>{a.role !== "super_admin" && <Button size="sm" variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: a.id, active: !a.active })}>{a.active ? <><UserX size={14} /> {tr(language, "నిలిపివేయి", "Disable")}</> : <><UserCheck size={14} /> {tr(language, "ప్రారంభించు", "Enable")}</>}</Button>}</td>
        </tr>)}</tbody>
      </table></div>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent><DialogHeader><DialogTitle>{tr(language, "కమిటీ ఖాతా సృష్టించు", "Create committee account")}</DialogTitle><DialogDescription>{tr(language, "లాగిన్ కోసం సిబ్బంది పేరు లేదా 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి. కనీసం 10 అక్షరాల బలమైన పాస్‌వర్డ్ వాడండి. ప్రతి అడ్మిన్‌కు వేరే పాస్వర్డ్ ఉండాలి.", "Enter the staff member's name or 10-digit mobile number as their login ID. Use a strong password of at least 10 characters. Every admin needs a different password, because the password decides who signs in.")}</DialogDescription></DialogHeader>
          <label className={shared.label} htmlFor="team-name">{tr(language, "పేరు లేదా మొబైల్ నంబర్", "Name or Mobile Number")}</label><Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr(language, "పేరు లేదా 10 అంకెల మొబైల్ నంబర్", "Name or 10-digit mobile number")} autoComplete="username" />
          <label className={shared.label}>{tr(language, "పాత్ర", "Role")}</label><Select value={role} onValueChange={(v) => setRole(v as "treasurer" | "secretary")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="treasurer">{tr(language, "కోశాధికారి", "Treasurer")}</SelectItem><SelectItem value="secretary">{tr(language, "కార్యదర్శి", "Secretary")}</SelectItem></SelectContent></Select>
          <label className={shared.label} htmlFor="team-password">{tr(language, "తాత్కాలిక పాస్‌వర్డ్", "Temporary password")}</label><Input id="team-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {create.error && <p className={shared.error}>{create.error.message}</p>}
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>{tr(language, "రద్దు", "Cancel")}</Button><Button disabled={create.isPending || name.trim().length < 2 || password.length < 10} onClick={() => create.mutate()}>{tr(language, "ఖాతా సృష్టించు", "Create account")}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
