/** Billing periods are "YYYY-MM" strings in Indian time. */
const parts = (date: Date, withDay: boolean) => {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    ...(withDay ? { day: "2-digit" } : {}),
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) map[p.type] = p.value;
  return map;
};

export const periods = {
  isValid(period: string): boolean {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(period);
  },
  current(): string {
    const p = parts(new Date(), false);
    return `${p.year}-${p.month}`;
  },
  today(): string {
    const p = parts(new Date(), true);
    return `${p.year}-${p.month}-${p.day}`;
  },
};
