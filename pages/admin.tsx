import { Link } from "react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut } from "lucide-react";
import { getAuthStatus } from "../endpoints/auth/status_GET.schema";
import { getAdminMe } from "../endpoints/admin/me_GET.schema";
import { adminSession } from "../helpers/adminSession";
import { AdminBills } from "../components/AdminBills";
import { AdminLogin } from "../components/AdminLogin";
import { AdminPayments } from "../components/AdminPayments";
import { AdminPlots } from "../components/AdminPlots";
import { AdminSummary } from "../components/AdminSummary";
import { AdminTeam } from "../components/AdminTeam";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { ChangePasswordDialog } from "../components/ChangePasswordDialog";
import { Skeleton } from "../components/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/Tabs";
import styles from "./admin.module.css";
import { LanguageSwitch, tr, useLanguage } from "../helpers/language";

const ROLE: Record<string, string> = {
  super_admin: "Super Admin",
  treasurer: "Treasurer",
  secretary: "Secretary",
};

export default function AdminPage() {
  const { language } = useLanguage();
  const qc = useQueryClient();
  const [pwOpen, setPwOpen] = useState(false);
  const [hasToken, setHasToken] = useState(() => !!adminSession.get());

  const status = useQuery({ queryKey: ["auth", "status"], queryFn: () => getAuthStatus() });
  const me = useQuery({
    queryKey: ["admin", "me"],
    queryFn: async () => {
      try {
        return await getAdminMe(adminSession.init());
      } catch (e) {
        adminSession.clear();
        throw e;
      }
    },
    enabled: hasToken,
    retry: false,
  });

  const admin = me.data?.admin;

  const afterAuth = () => {
    // The token is stored by AdminLogin; update React state so the protected
    // admin/me query becomes enabled immediately after a successful login.
    setHasToken(true);
    qc.invalidateQueries({ queryKey: ["admin"] });
    qc.invalidateQueries({ queryKey: ["auth"] });
  };

  const logout = () => {
    adminSession.clear();
    setHasToken(false);
    qc.removeQueries({ queryKey: ["admin"] });
    qc.invalidateQueries({ queryKey: ["auth"] });
    window.location.assign("/admin");
  };

  const loading = status.isLoading || (hasToken && me.isLoading);

  return (
    <div className={styles.page}>
      <title>{tr(language, "కమిటీ · ఆల్విన్ కాలనీ నీటి బిల్లు", "Committee · Allwyn Colony water bill")}</title>
      <meta name="robots" content="noindex" />

      <header className={styles.top}>
        <div>
          <p className={styles.org}>{tr(language, "ఆల్విన్ కాలనీ కమిటీ", "Allwyn Colony Phase 2 · Water bill admin")}</p>
        </div>
        <LanguageSwitch />
        {admin && (
          <div className={styles.who}>
            <span>{admin.name}</span>
            <Badge variant="secondary">{ROLE[admin.role] ?? admin.role}</Badge>
            <Button variant="ghost" size="sm" onClick={() => setPwOpen(true)} style={{ color: "inherit" }}>
              <KeyRound size={14} /> {tr(language, "పాస్‌వర్డ్", "Password")}
            </Button>
            <Button variant="ghost" size="sm" onClick={logout} style={{ color: "inherit" }}>
              <LogOut size={14} /> {tr(language, "లాగ్ అవుట్", "Logout")}
            </Button>
          </div>
        )}
      </header>
      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />

      <main className={styles.main}>
        {loading && <Skeleton style={{ height: 200 }} />}

        {!loading && !admin && status.data && (
          <AdminLogin hasAdmin={status.data.hasAdmin} onAuthed={afterAuth} />
        )}
        {!loading && status.error && <p>{status.error.message}</p>}

        {admin && (
          <Tabs defaultValue="summary" className={styles.tabs}>
            <TabsList>
              <TabsTrigger value="summary">{tr(language, "సారాంశం", "Summary")}</TabsTrigger>
              <TabsTrigger value="plots">{tr(language, "ప్లాట్లు", "Plots")}</TabsTrigger>
              {admin.role === "super_admin" && <TabsTrigger value="bills">{tr(language, "బిల్లులు", "Bills")}</TabsTrigger>}
              <TabsTrigger value="receipts">{tr(language, "రసీదులు", "Payments")}</TabsTrigger>
              {admin.role === "super_admin" && <TabsTrigger value="team">{tr(language, "కమిటీ", "Team")}</TabsTrigger>}
            </TabsList>
            <TabsContent value="summary">
              <AdminSummary />
            </TabsContent>
            <TabsContent value="plots">
              <AdminPlots role={admin.role} />
            </TabsContent>
            {admin.role === "super_admin" && <TabsContent value="bills"><AdminBills /></TabsContent>}
            <TabsContent value="receipts">
              <AdminPayments role={admin.role} />
            </TabsContent>
            {admin.role === "super_admin" && <TabsContent value="team"><AdminTeam /></TabsContent>}
          </Tabs>
        )}
      </main>

      <Link to="/" className={styles.back}>
        ← {tr(language, "సభ్యుల పేజీ", "Members’ page")}
      </Link>
    </div>
  );
}
