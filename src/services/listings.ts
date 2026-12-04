export const listingTypes = [
  { key: "sell", label: "Продажа" },
  { key: "buy", label: "Покупка" },
  { key: "service", label: "Услуги" },
];

export function formatListingPrice(price: string | number | null) {
  if (price === null || price === "") return "Договорная";
  const amount = Number(price);
  return (
    amount.toLocaleString("ru-RU", {
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }) + " ₽"
  );
}
