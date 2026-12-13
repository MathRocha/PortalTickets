const short = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const long = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" });

export const formatShort = (iso: string) => short.format(new Date(iso));
export const formatLong = (iso: string) => long.format(new Date(iso));
