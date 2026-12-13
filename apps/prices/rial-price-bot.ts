const UA =
  "Mozilla/5.0 (Linux; Android 13; SM-G981B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

interface Rates {
  usd: { sell: number; buy: number };
  eur: { sell: number; buy: number };
  at: number;
}

let cache: { value: Rates; expires: number } | undefined;

async function fetchRates(): Promise<Rates> {
  if (cache && cache.expires > Date.now()) return cache.value;

  const headers = { "user-agent": UA, cookie: "cookieconsent_status=true; st_bb=0" };

  const home = await fetch("https://bonbast.com", { headers });
  if (!home.ok) throw new Error(`bonbast home ${home.status}`);
  const token = /param\s*[=:]\s*"(.+)"/.exec(await home.text())?.[1];
  if (!token) throw new Error("bonbast token not found");

  const res = await fetch("https://bonbast.com/json", {
    method: "POST",
    headers: {
      ...headers,
      "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
      origin: "https://bonbast.com",
      referer: "https://bonbast.com/",
      "x-requested-with": "XMLHttpRequest",
    },
    body: new URLSearchParams({ param: token }).toString(),
  });
  if (!res.ok) throw new Error(`bonbast json ${res.status}`);
  const j = (await res.json()) as Record<string, string>;

  const toman = (k: string) => Math.round(Number(j[k]) * 10);
  const value: Rates = {
    usd: { sell: toman("usd1"), buy: toman("usd2") },
    eur: { sell: toman("eur1"), buy: toman("eur2") },
    at: Date.now(),
  };
  if (!value.usd.sell || !value.eur.sell) throw new Error("bonbast rate missing");

  cache = { value, expires: Date.now() + 60_000 };
  return value;
}

const n = (x: number) => x.toLocaleString("en-US");

function report(r: Rates): string {
  const line = (code: string, v: { sell: number; buy: number }) =>
    `1 ${code} = ${n(v.sell)} IRR  (sell)\n         ${n(v.buy)} IRR  (buy)`;
  return (
    `${line("USD", r.usd)}\n\n${line("EUR", r.eur)}\n\n` +
    `Free-market rate (bonbast.com) · ${new Date(r.at).toISOString().slice(0, 16).replace("T", " ")} UTC`
  );
}

export { fetchRates };
