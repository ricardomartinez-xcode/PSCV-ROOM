/** Preserve selected dates within a month, otherwise prefer today or the first busy day. */
export function selectMobileCalendarDate(options: {
  year: number;
  month: number;
  selectedDate: string | null;
  today: string;
  firstActivityDate?: string;
}): string {
  const prefix = options.year + "-" + String(options.month + 1).padStart(2, "0") + "-";
  const inMonth = (date: string | null | undefined) =>
    Boolean(date && date.startsWith(prefix) && /^\d{4}-\d{2}-(0[1-9]|[12]\d|3[01])$/.test(date));

  if (inMonth(options.selectedDate)) return options.selectedDate!;
  if (inMonth(options.today)) return options.today;
  if (inMonth(options.firstActivityDate)) return options.firstActivityDate!;
  return prefix + "01";
}
