export async function handler(event) {
  const token = process.env.FEED_ACCESS_TOKEN;
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (!token) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "FEED_ACCESS_TOKEN missing" }) };
  }

  const params = event.queryStringParameters || {};
  const mode = params.mode || "spot"; // spot | candles | option_chain | quotes | search
  const indexParam = params.index || "NIFTY 50";

  const INSTRUMENT_MAP = {
    "NIFTY 50": "NSE_INDEX|Nifty 50",
    "NIFTY": "NSE_INDEX|Nifty 50",
    "BANKNIFTY": "NSE_INDEX|Nifty Bank",
    "SENSEX": "BSE_INDEX|SENSEX",
    "FINNIFTY": "NSE_INDEX|Nifty Fin Service",
    "MIDCPNIFTY": "NSE_INDEX|NIFTY MID SELECT"
  };

  const instrumentKey = params.instrument_key || INSTRUMENT_MAP[indexParam.toUpperCase()] || "NSE_INDEX|Nifty 50";
  const authHeaders = {
    "Authorization": `Bearer ${token}`,
    "Accept": "application/json"
  };

  try {
    // 0. Universal Instrument Search (for MCX Gold, Crude Oil, NSE Stocks, etc.)
    if (mode === "search") {
      const q = (params.q || "").trim();
      if (!q) return { statusCode: 400, headers, body: JSON.stringify({ error: "Query missing" }) };

      const url = `https://api.upstox.com/v2/instruments/search?query=${encodeURIComponent(q)}&limit=10`;
      const res = await fetch(url, { headers: authHeaders });
      const json = await res.json();
      return { statusCode: 200, headers, body: JSON.stringify(json) };
    }

    // 1. Live Spot LTP
    if (mode === "spot") {
      const url = `https://api.upstox.com/v2/market-quote/ltp?instrument_key=${encodeURIComponent(instrumentKey)}`;
      const res = await fetch(url, { headers: authHeaders });
      const json = await res.json();
      const firstKey = json?.data ? Object.keys(json.data)[0] : null;
      const ltp = firstKey ? json.data[firstKey].last_price : null;
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ index: indexParam, instrument_key: instrumentKey, ltp, timestamp: new Date().toISOString() })
      };
    }

    // 2. Multi-Index Quotes
    if (mode === "quotes") {
      const keys = ["NSE_INDEX|Nifty 50", "NSE_INDEX|Nifty Bank", "BSE_INDEX|SENSEX"].join(",");
      const url = `https://api.upstox.com/v2/market-quote/quotes?instrument_key=${encodeURIComponent(keys)}`;
      const res = await fetch(url, { headers: authHeaders });
      const json = await res.json();
      return { statusCode: 200, headers, body: JSON.stringify(json) };
    }

    // 3. Intraday Historical Candles
    if (mode === "candles") {
      const interval = params.interval || "1minute";
      const url = `https://api.upstox.com/v2/historical-candle/intraday/${encodeURIComponent(instrumentKey)}/${interval}`;
      const res = await fetch(url, { headers: authHeaders });
      const json = await res.json();
      return { statusCode: 200, headers, body: JSON.stringify(json) };
    }

    // 4. Option Chain
    if (mode === "option_chain") {
      const expiry = params.expiry;
      let url = `https://api.upstox.com/v2/option/chain?instrument_key=${encodeURIComponent(instrumentKey)}`;
      if (expiry) url += `&expiry_date=${encodeURIComponent(expiry)}`;
      const res = await fetch(url, { headers: authHeaders });
      const json = await res.json();
      return { statusCode: 200, headers, body: JSON.stringify(json) };
    }

    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid mode" }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
}
