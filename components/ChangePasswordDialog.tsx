import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { postAdminPasswordChange } from "../endpoints/admin/passwordChange_POST.schema";
import { adminSession } from "../helpers/adminSession";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import shared from "./AdminShared.module.css";
import { tr, useLanguage } from "../helpers/language";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ChangePasswordDialog = ({ open, onOpenChange }: Props) => {
  const { language } = useLanguage();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      if (next !== again) throw new Error(tr(language, "కొత్త పాస్‌వర్డ్‌లు సరిపోలలేదు", "The two new passwords do not match"));
      return postAdminPasswordChange({ currentPassword: current, newPassword: next }, adminSession.init());
    },
    onSuccess: () => {
      toast.success(tr(language, "పాస్‌వర్డ్ మార్చబడింది", "Password changed"));
      setCurrent("");
      setNext("");
      setAgain("");
      onOpenChange(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tr(language, "పాస్‌వర్డ్ మార్చు", "Change password")}</DialogTitle>
          <DialogDescription>
            {tr(language, "మీ ఖాతాతో లాగిన్ అయిన ఇతర పరికరాలు లాగ్ అవుట్ అవుతాయి. కనీసం 10 అక్షరాలు వాడండి.", "Other devices signed in as you will be signed out. Use at least 10 characters.")}
          </DialogDescription>
        </DialogHeader>
        <label className={shared.label} htmlFor="cp0">{tr(language, "ప్రస్తుత పాస్‌వర్డ్", "Current password")}</label>
        <Input id="cp0" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        <label className={shared.label} htmlFor="cp1">{tr(language, "కొత్త పాస్‌వర్డ్", "New password")}</label>
        <Input id="cp1" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        <label className={shared.label} htmlFor="cp2">{tr(language, "మళ్ళీ నమోదు చేయండి", "Repeat new password")}</label>
        <Input id="cp2" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
        {save.error && <p className={shared.error}>{save.error.message}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{tr(language, "రద్దు", "Cancel")}</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !current || next.length < 10}>
            {save.isPending ? "…" : tr(language, "మార్చు", "Change")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
