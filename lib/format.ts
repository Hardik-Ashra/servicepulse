export const number = (value: number | null) =>
  value === null ? "N/A" : value.toLocaleString("en-US");
export const money = (value: number | null) =>
  value === null
    ? "N/A"
    : value.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const rate = (value: number | null) =>
  value === null ? "N/A" : `${value.toFixed(2)}%`;
