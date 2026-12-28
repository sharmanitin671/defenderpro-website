exports.handler = async (event) => {
  const idx = event.queryStringParameters.index || "NIFTY 50";
  const token = process.env.FEED_ACCESS_TOKEN;

  if (!token) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Token not configured on server." })
    };
  }

  const keys = {
    "NIFTY 50": "NSE_INDEX|Nifty 50",
    "BANKNIFTY": "NSE_INDEX|Nifty Bank",
    "FINNIFTY": "NSE_INDEX|Nifty Fin Service",
    "SENSEX": "BSE_INDEX|SENSEX"
  };

  const instrumentKey = encodeURIComponent(keys[idx] || keys["NIFTY 50"]);

  try {
    const res = await fetch(
      `https://api.upstox.com/v2/market-quote/ltp?instrument_key=${instrumentKey}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json"
        }
      }
    );
    const data = await res.json();
    const entry = data && data.data ? Object.values(data.data)[0] : null;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ index: idx, ltp: entry ? entry.last_price : null })
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Failed to fetch live market data." })
    };
  }
};