import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Copy, Lock, LogOut, MessageCircle } from "lucide-react";
import { postConsumerLookup, type PlotView } from "../endpoints/consumer/lookup_POST.schema";
import { getAuthStatus } from "../endpoints/auth/status_GET.schema";
import { adminSession } from "../helpers/adminSession";
import { money } from "../helpers/money";
import { toast } from "../helpers/toast";
import { AdminLogin } from "../components/AdminLogin";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { ReceiptCard } from "../components/ReceiptCard";
import { Skeleton } from "../components/Skeleton";
import styles from "./_index.module.css";
import { LanguageSwitch, tr, useLanguage } from "../helpers/language";

const UPI_ID = "allwy93969@barodampay";
const HELPLINE = "919885581555";
const WARN_AT = 900;

const SAVED_KEY = "ahcwa_member_login";
const STAY_KEY = "ahcwa-stay-members";
type SavedLogin = { query: string; code: string };

function loadSavedLogin(): SavedLogin | null {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return typeof v?.query === "string" && typeof v?.code === "string" ? v : null;
  } catch {
    return null;
  }
}
function saveLogin(query: string, code: string) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ query, code }));
  } catch {
    /* storage unavailable */
  }
}
function clearSavedLogin() {
  try {
    localStorage.removeItem(SAVED_KEY);
  } catch {
    /* storage unavailable */
  }
}

function DueRow({ label, amount, outstanding, language }: { label: string; amount: number; outstanding: number; language: "te" | "en" }) {
  const paid = outstanding === 0;
  const part = !paid && outstanding < amount;
  return (
    <li className={styles.row}>
      <div>
        <div className={styles.rowLabel}>{label}</div>
        {part && <div className={styles.rowSub}>{tr(language, "మిగిలింది", "Balance")} {money.rupees(outstanding)}</div>}
      </div>
      <div className={styles.rowRight}>
        <span className={styles.num}>{money.rupees(amount)}</span>
        {paid ? (
          <Badge variant="success">{tr(language, "చెల్లించబడింది", "Paid")}</Badge>
        ) : part ? (
          <Badge variant="warning">{tr(language, "కొంత చెల్లింపు", "Part paid")}</Badge>
        ) : (
          <Badge variant="destructive">{tr(language, "బకాయి", "Due")}</Badge>
        )}
      </div>
    </li>
  );
}

function PlotSection({ plot, language }: { plot: PlotView; language: "te" | "en" }) {
  return (
    <section className={styles.plot}>
      <div className={styles.plotHead}>
        <div>
          <h2 className={styles.plotNo}>{plot.plotNo}</h2>
          <p className={styles.owner}>{plot.name}</p>
        </div>
        <div className={styles.due}>
          <span className={styles.dueLabel}>{tr(language, "మొత్తం బకాయి", "Total due")}</span>
          <strong className={plot.totalDue > 0 ? styles.dueAmount : styles.dueClear}>
            {money.rupees(plot.totalDue)}
          </strong>
        </div>
      </div>
      {plot.credit > 0 && (
        <p className={styles.advance}>{tr(language, "అడ్వాన్స్ నిల్వ", "Advance balance")} {money.rupees(plot.credit)}</p>
      )}

      <h3 className={styles.sectionTitle}>{tr(language, "బిల్లులు", "Bills")}</h3>
      {!plot.opening && plot.bills.length === 0 ? (
        <p className={styles.empty}>{tr(language, "ఇంకా బిల్లులు లేవు", "No bills yet")}</p>
      ) : (
        <ul className={styles.rows}>
          {plot.opening && (
            <DueRow
              label={tr(language, "పాత బకాయి", "Opening arrears")}
              amount={plot.opening.amount}
              outstanding={plot.opening.outstanding}
              language={language}
            />
          )}
          {plot.bills.map((b) => (
            <DueRow
              key={b.period}
              label={money.period(b.period, language === "te" ? "te-IN" : "en-IN")}
              amount={b.amount}
              outstanding={b.outstanding}
              language={language}
            />
          ))}
        </ul>
      )}

      <h3 className={styles.sectionTitle}>{tr(language, "చెల్లింపు రసీదులు", "Payment receipts")}</h3>
      {plot.receipts.length === 0 ? (
        <p className={styles.empty}>{tr(language, "ఇంకా రసీదులు లేవు", "No receipts yet")}</p>
      ) : (
        <div className={styles.receipts}>
          {plot.receipts.map((r) => (
            <ReceiptCard key={r.receiptId} receipt={r} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function IndexPage() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [saved] = useState(loadSavedLogin);
  const [query, setQuery] = useState(saved?.query ?? "");
  const [code, setCode] = useState(saved?.code ?? "");
  const [adminMode, setAdminMode] = useState(false);
  const authStatus = useQuery({ queryKey: ["auth", "status"], queryFn: () => getAuthStatus(), enabled: adminMode });

  // A signed-in admin goes straight to the committee screen when the app opens.
  useEffect(() => {
    let stay = false;
    try {
      stay = !!sessionStorage.getItem(STAY_KEY);
    } catch {
      /* storage unavailable */
    }
    if (adminSession.get() && !stay) navigate("/admin", { replace: true });
  }, [navigate]);

  const lookup = useMutation({
    mutationFn: async () => {
      if (query.trim().length < 3 || code.trim().length < 4) {
        throw new Error(tr(language, "ప్లాట్ / ఫోన్ మరియు కోడ్ నమోదు చేయండి", "Enter plot or phone, and your code"));
      }
      return postConsumerLookup({ query, code });
    },
    onSuccess: () => saveLogin(query, code),
    onError: (e: Error) => {
      if (/wrong/i.test(e.message)) clearSavedLogin();
    },
  });

  // Members who signed in before are signed in again automatically, until they tap Logout.
  useEffect(() => {
    if (saved && !adminSession.get()) lookup.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plots = lookup.data?.plots;
  const totalDue = plots?.reduce((s, p) => s + p.totalDue, 0) ?? 0;

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      toast.success(tr(language, "UPI ID కాపీ అయింది", "UPI ID copied"));
    } catch {
      toast(tr(language, "పైన ఉన్న UPI IDని మీరే కాపీ చేయండి", "Please copy the UPI ID shown above"));
    }
  };

  const openAdmin = () => {
    if (adminSession.get()) {
      try {
        sessionStorage.removeItem(STAY_KEY);
      } catch {
        /* storage unavailable */
      }
      navigate("/admin");
    } else {
      setAdminMode(true);
    }
  };

  const logout = () => {
    clearSavedLogin();
    lookup.reset();
    setQuery("");
    setCode("");
  };

  return (
    <div className={styles.page}>
      <title>నీటి బిల్లు · Water bill · Allwyn Colony Phase 2</title>
      <meta name="description" content="Allwyn Colony Phase 2 water bills and receipts" />

      <header className={styles.top}>
        <img src="/logo.png" alt="" width={56} height={56} style={{ display: "block", margin: "0 auto 8px", borderRadius: "50%", background: "#fff", objectFit: "contain" }} />
        <p className={styles.org}>{tr(language, "ఆల్విన్ హౌసింగ్ కాలనీ వెల్ఫేర్ అసోసియేషన్", "Allwyn Housing Colony Welfare Association · Phase 2")}</p>
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 8 }}>
          <LanguageSwitch />
          <Button size="sm" variant="outline" onClick={openAdmin}>
            <Lock size={14} /> {tr(language, "అడ్మిన్", "Admin")}
          </Button>
        </div>
      </header>

      <main className={styles.main}>
        {adminMode && (
          <>
            <Button variant="ghost" onClick={() => setAdminMode(false)} style={{ alignSelf: "flex-start" }}>
              ← {tr(language, "సభ్యుల లాగిన్", "Member login")}
            </Button>
            {authStatus.data ? (
              <AdminLogin hasAdmin={authStatus.data.hasAdmin} onAuthed={() => navigate("/admin")} />
            ) : authStatus.error ? (
              <p className={styles.error}>{authStatus.error.message}</p>
            ) : (
              <Skeleton style={{ height: 200 }} />
            )}
          </>
        )}
        {!adminMode && !plots && (
          <form
            className={styles.login}
            onSubmit={(e) => {
              e.preventDefault();
              lookup.mutate();
            }}
          >
            <h1 className={styles.title}>{tr(language, "నీటి బిల్లు", "Water bill")}</h1>
            <label className={styles.label} htmlFor="q">
              {tr(language, "ప్లాట్ నంబర్ లేదా ఫోన్ నంబర్", "Plot or phone number")}
            </label>
            <Input
              id="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="B-075 / 9XXXXXXXXX"
              autoComplete="off"
            />
            <label className={styles.label} htmlFor="c">
              {tr(language, "సెక్యూరిటీ కోడ్", "Security code")}
            </label>
            <Input
              id="c"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              autoComplete="off"
              maxLength={12}
              className={styles.codeInput}
            />
            {lookup.error && <p className={styles.error}>{lookup.error.message}</p>}
            <Button type="submit" size="lg" disabled={lookup.isPending}>
              {lookup.isPending ? "…" : tr(language, "చూడండి", "View")}
            </Button>
            <p className={styles.hint}>
              {tr(language, "కోడ్ మీకు వాట్సాప్‌లో పంపబడింది. రాకపోతే కమిటీని అడగండి.", "Your code was sent on WhatsApp. If you don’t have it, ask the committee.")}
            </p>
          </form>
        )}

        {!adminMode && plots && (
          <>
            {totalDue >= WARN_AT && (
              <div className={styles.warn} role="alert">
                <div className={styles.marquee}>
                  <span>
                    {tr(language, `⚠ మీ మొత్తం బకాయి ${money.rupees(totalDue)} — ₹${WARN_AT} దాటింది. నీటి కనెక్షన్ నిలిపివేయబడవచ్చు. దయచేసి వెంటనే చెల్లించండి.`, `⚠ Your total dues of ${money.rupees(totalDue)} have crossed ₹${WARN_AT}. The water connection may be disconnected. Please pay at once.`)}
                  </span>
                </div>
              </div>
            )}

            {plots.map((p) => (
              <PlotSection key={p.consumerId} plot={p} language={language} />
            ))}

            <section className={styles.pay}>
              <h3 className={styles.sectionTitle}>{tr(language, "ఎలా చెల్లించాలి", "How to pay")}</h3>
              <p>
                UPI ID: <strong className={styles.upi}>{UPI_ID}</strong>
              </p>
              <p>
                <strong>{tr(language, `చెల్లించాల్సిన మొత్తం: ${money.rupees(totalDue)}`, `Amount to pay: ${money.rupees(totalDue)}`)}</strong>
              </p>
              <p className={styles.hint}>
                {tr(language, "పై UPI IDని కాపీ చేసి, మీ UPI యాప్‌లో (PhonePe, Google Pay, Paytm మొదలైనవి) \"UPI IDకి చెల్లించండి\" ఎంచుకుని చెల్లించండి. చెల్లించిన తర్వాత UTR / స్క్రీన్‌షాట్‌ను కమిటీకి వాట్సాప్ చేయండి. బ్యాంక్ ఖాతాలో నిర్ధారించుకున్న తర్వాత కమిటీ రసీదు జారీ చేస్తుంది; అది ఇక్కడ కనిపిస్తుంది.", "Copy the UPI ID above and pay it from any UPI app (PhonePe, Google Pay, Paytm, etc.) using \"Pay to UPI ID\". Then WhatsApp the UTR / screenshot to the committee. The committee issues your receipt after confirming the payment in the bank account, and it will appear here.")}
              </p>
              <div className={styles.payActions}>
                <Button size="lg" onClick={copyUpi}>
                  <Copy size={16} /> {tr(language, "UPI ID కాపీ చేయి", "Copy UPI ID")}
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`https://wa.me/${HELPLINE}?text=${encodeURIComponent("Hello AHCWA committee, I have paid my water bill. UTR: ")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={14} /> {tr(language, "కమిటీకి వాట్సాప్ చేయండి", "WhatsApp committee")}
                  </a>
                </Button>
              </div>
            </section>

            <Button variant="ghost" onClick={logout} className={styles.logout}>
              <LogOut size={16} /> {tr(language, "లాగ్ అవుట్", "Logout")}
            </Button>
          </>
        )}
      </main>

    </div>
  );
}
