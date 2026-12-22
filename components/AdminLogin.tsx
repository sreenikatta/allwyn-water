import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { postAuthBootstrap } from "../endpoints/auth/bootstrap_POST.schema";
import { postAuthLogin } from "../endpoints/auth/login_POST.schema";
import { adminSession } from "../helpers/adminSession";
import { Button } from "./Button";
import { Input } from "./Input";
import shared from "./AdminShared.module.css";
import styles from "./AdminLogin.module.css";
import { tr, useLanguage } from "../helpers/language";

interface Props {
  /** False on the very first visit: the person who opens it creates the Super Admin. */
  hasAdmin: boolean;
  onAuthed: () => void;
}

export const AdminLogin = ({ hasAdmin, onAuthed }: Props) => {
  const { language } = useLanguage();
  const [name, setName] = useState(hasAdmin ? "admin" : "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const submit = useMutation({
    mutationFn: async () => {
      if (!hasAdmin) {
        if (password !== confirm) throw new Error(tr(language, "పాస్‌వర్డ్‌లు సరిపోలలేదు", "Passwords do not match"));
        return postAuthBootstrap({ name, password });
      }
      return postAuthLogin({ name, password });
    },
    onSuccess: (res) => {
      adminSession.set(res.token);
      onAuthed();
    },
  });

  return (
    <div className={`${shared.panel} ${styles.wrap}`}>
      <h1 className={styles.title}>{tr(language, hasAdmin ? "కమిటీ లాగిన్" : "మొదటి సెటప్", hasAdmin ? "Committee login" : "First-time setup")}</h1>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          submit.mutate();
        }}
      >
        <label className={shared.label} htmlFor="an">
          {hasAdmin ? tr(language, "యూజర్ నేమ్", "Username") : tr(language, "అడ్మిన్ పేరు", "Admin name")}
        </label>
        <Input id="an" value={name} onChange={(e) => setName(e.target.value)} readOnly={hasAdmin} placeholder={tr(language, "అడ్మిన్ పేరు నమోదు చేయండి", "Enter admin name")} autoComplete="username" />
        <label className={shared.label} htmlFor="ap">
          {tr(language, "పాస్‌వర్డ్", "Password")} {!hasAdmin && <span className={shared.sub}>{tr(language, "(కనీసం 8 అక్షరాలు)", "(min 8 characters)")}</span>}
        </label>
        <Input
          id="ap"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={hasAdmin ? "current-password" : "new-password"}
        />
        {!hasAdmin && (
          <>
            <label className={shared.label} htmlFor="ac">
              {tr(language, "పాస్‌వర్డ్ మళ్ళీ నమోదు చేయండి", "Confirm password")}
            </label>
            <Input
              id="ac"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </>
        )}
        {hasAdmin && <p className={shared.sub} style={{ marginTop: 8 }}>{tr(language, "మీ పాస్వర్డ్ ఆధారంగా మీ అధికారాలు (సూపర్ అడ్మిన్ / కోశాధికారి / కార్యదర్శి) నిర్ణయమవుతాయి.", "Your password decides your access (Super Admin / Treasurer / Secretary).")}</p>}
        {submit.error && <p className={shared.error}>{submit.error.message}</p>}
        <Button type="submit" size="lg" disabled={submit.isPending || !name.trim() || !password} style={{ marginTop: 12 }}>
          {submit.isPending ? "…" : tr(language, hasAdmin ? "లాగిన్" : "సూపర్ అడ్మిన్ సృష్టించండి", hasAdmin ? "Sign in" : "Create Super Admin")}
        </Button>
      </form>
      {!hasAdmin && (
        <p className={styles.hint}>
          {tr(language, "ఈ పాస్‌వర్డ్ మీరే ఎంచుకుంటారు; ఇది ఎవరికీ తెలియదు.", "You choose this password yourself; nobody else sees it.")}
        </p>
      )}
    </div>
  );
};
