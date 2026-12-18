
const EXCHANGES = {
  Binance: {
    url: "https://api.binance.com/api/v3/ticker/24hr",
    normalize: (data) => data.map(x => ({
      symbol: x.symbol,
      last: Number(x.lastPrice),
      bid: Number(x.bidPrice),
      ask: Number(x.askPrice),
      bidQty: Number(x.bidQty),
      askQty: Number(x.askQty),
      volume: Number(x.quoteVolume)
    }))
  },

  MEXC: {
    url: "https://api.mexc.com/api/v3/ticker/24hr",
    normalize: (data) => data.map(x => ({
      symbol: x.symbol,
      last: Number(x.lastPrice),
      bid: Number(x.bidPrice),
      ask: Number(x.askPrice),
      bidQty: Number(x.bidQty) || 0,
      askQty: Number(x.askQty) || 0,
      volume: Number(x.quoteVolume) ||
        (Number(x.volume) * Number(x.lastPrice))
    }))
  },

  Bitget: {
    url: "https://api.bitget.com/api/v3/market/tickers?category=SPOT",
    normalize: (data) => data.data.map(x => ({
      symbol: x.symbol,
      last: Number(x.lastPrice),
      bid: Number(x.bid1Price),
      ask: Number(x.ask1Price),
      bidQty: Number(x.bid1Size),
      askQty: Number(x.ask1Size),
      volume: Number(x.turnover24h)
    }))
  },

  WEEX: {
    url: "https://api-spot.weex.com/api/v3/market/ticker/24hr",
    normalize: (data) => data.map(x => ({
      symbol: x.symbol,
      last: Number(x.lastPrice),
      bid: Number(x.bidPrice),
      ask: Number(x.askPrice),
      bidQty: Number(x.bidQty),
      askQty: Number(x.askQty),
      volume: Number(x.quoteVolume)
    }))
  }
};

async function fetchExchange(name, config) {
  try {
    const response = await fetch(config.url, {
      headers: { "Accept": "application/json" },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const markets = config.normalize(data);

    return {
      exchange: name,
      status: "online",
      markets: markets
        .filter(x =>
          x.symbol &&
          x.symbol.endsWith("USDT") &&
          x.bid > 0 &&
          x.ask > 0 &&
          x.volume >= 0
        )
        .map(x => ({
          ...x,
          exchange: name
        }))
    };
  } catch (error) {
    return {
      exchange: name,
      status: "error",
      error: error.message,
      markets: []
    };
  }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const results = await Promise.all(
    Object.entries(EXCHANGES).map(([name, config]) =>
      fetchExchange(name, config)
    )
  );

  const markets = results.flatMap(x => x.markets);

  return res.status(200).json({
    updatedAt: new Date().toISOString(),
    exchanges: results.map(x => ({
      exchange: x.exchange,
      status: x.status,
      marketCount: x.markets.length,
      error: x.error || null
    })),
    markets
  });
};
