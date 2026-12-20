import { Download } from "lucide-react";
import * as XLSX from "xlsx";
import { csvText } from "../helpers/csvText";
import { Button } from "./Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./Dialog";
import styles from "./CsvPreviewDialog.module.css";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  filename: string;
  header: string[];
  rows: (string | number)[][];
}

const PREVIEW_ROWS = 40;

/** Shows the data first; the file is only created when the admin presses Download. */
export const CsvPreviewDialog = ({ open, onOpenChange, title, filename, header, rows }: Props) => {
  const download = () => {
    const blob = new Blob(["\uFEFF" + csvText.stringify([header, ...rows])], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onOpenChange(false);
  };

  const downloadExcel = () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
    XLSX.utils.book_append_sheet(workbook, sheet, "Statement");
    XLSX.writeFile(workbook, filename.replace(/\.csv$/i, ".xlsx"));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent style={{ maxWidth: "min(960px, 94vw)" }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            డౌన్‌లోడ్ చేసే ముందు వివరాలు చూడండి · Check the data, then download.
          </DialogDescription>
        </DialogHeader>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                {header.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, PREVIEW_ROWS).map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.count}>
          {rows.length} rows{rows.length > PREVIEW_ROWS ? ` (first ${PREVIEW_ROWS} shown, all are downloaded)` : ""} · {filename}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            రద్దు · Cancel
          </Button>
          <Button onClick={download} disabled={rows.length === 0}>
            <Download size={16} /> డౌన్‌లోడ్ · Download
          </Button>
          <Button variant="outline" onClick={downloadExcel} disabled={rows.length === 0}>
            <Download size={16} /> Excel (.xlsx)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
