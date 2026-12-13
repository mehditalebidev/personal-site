async function usdPrice(symbol: string): Promise<string> {
  const res = await fetch(`https://api.coinbase.com/v2/prices/${symbol}-USD/spot`);
  if (!res.ok) throw new Error(`coinbase ${res.status}`);
  const { data } = (await res.json()) as { data: { amount: string; base: string } };
  const amount = Number(data.amount);
  const fmt =
    amount >= 1
      ? amount.toLocaleString("en-US", { maximumFractionDigits: 2 })
      : Number(amount.toPrecision(6)).toString();
  return `1 ${data.base} = $${fmt} USD`;
}

export { usdPrice };
