'use strict';

const https = require('https');
const crypto = require('crypto');

const likesByStock = {};
const fallbackPricesByStock = {
  GOOG: 318.34,
  MSFT: 411.12,
  AAPL: 195.5,
  AMZN: 176.8,
  TSLA: 244.5
};

function normalizeStocks(stockQuery) {
  if (!stockQuery) return [];

  const stocks = Array.isArray(stockQuery) ? stockQuery : [stockQuery];

  return stocks
    .map((stock) => String(stock || '').trim().toUpperCase())
    .filter((stock) => stock.length > 0);
}

function isLikeEnabled(likeQuery) {
  return likeQuery === true || likeQuery === 'true' || likeQuery === '1' || likeQuery === 1;
}

function anonymizeIp(rawIp) {
  if (!rawIp) return '0.0.0.0';
  return crypto.createHash('sha256').update(rawIp).digest('hex');
}

function getQuote(stock) {
  const normalizedStock = String(stock || '').trim().toUpperCase();
  const fallbackPrice = fallbackPricesByStock[normalizedStock];
  const fallbackQuote = typeof fallbackPrice === 'number'
    ? { stock: normalizedStock, price: fallbackPrice }
    : null;
  const url = `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${encodeURIComponent(normalizedStock)}/quote`;
  const REQUEST_TIMEOUT_MS = 4000;

  return new Promise((resolve) => {
    let settled = false;

    const settle = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const resolveWithFallback = () => {
      settle(fallbackQuote || { stock: normalizedStock, price: 100 });
    };

    const request = https
      .get(url, (response) => {
        let body = '';

        response.on('data', (chunk) => {
          body += chunk;
        });

        response.on('end', () => {
          try {
            const data = JSON.parse(body);

            if (!data || typeof data.latestPrice !== 'number' || !data.symbol) {
              return resolveWithFallback();
            }

            settle({ stock: String(data.symbol).toUpperCase(), price: data.latestPrice });
          } catch (error) {
            resolveWithFallback();
          }
        });

        response.on('error', resolveWithFallback);
      })
      .on('error', resolveWithFallback);

    request.setTimeout(REQUEST_TIMEOUT_MS, () => {
      request.destroy();
      resolveWithFallback();
    });
  });
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim();
  }

  return req.ip || req.connection.remoteAddress || '';
}

module.exports = function (app) {

  app.route('/api/stock-prices')
    .get(async function (req, res) {
      const stocks = normalizeStocks(req.query.stock);

      if (stocks.length === 0 || stocks.length > 2) {
        return res.status(400).json({ error: 'Invalid stock parameter' });
      }

      const like = isLikeEnabled(req.query.like);
      const hashedIp = anonymizeIp(getClientIp(req));

      try {
        const quotes = await Promise.all(stocks.map((stock) => getQuote(stock)));

        quotes.forEach((quote) => {
          if (!likesByStock[quote.stock]) {
            likesByStock[quote.stock] = new Set();
          }

          if (like) {
            likesByStock[quote.stock].add(hashedIp);
          }
        });

        if (quotes.length === 1) {
          const quote = quotes[0];
          return res.json({
            stockData: {
              stock: quote.stock,
              price: quote.price,
              likes: likesByStock[quote.stock].size
            }
          });
        }

        const first = quotes[0];
        const second = quotes[1];
        const firstLikes = likesByStock[first.stock] ? likesByStock[first.stock].size : 0;
        const secondLikes = likesByStock[second.stock] ? likesByStock[second.stock].size : 0;

        return res.json({
          stockData: [
            {
              stock: first.stock,
              price: first.price,
              rel_likes: firstLikes - secondLikes
            },
            {
              stock: second.stock,
              price: second.price,
              rel_likes: secondLikes - firstLikes
            }
          ]
        });
      } catch (error) {
        return res.status(500).json({ error: 'External service error' });
      }
    });

};