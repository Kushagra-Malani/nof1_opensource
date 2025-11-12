import { CandlestickApi, OrderApi, IsomorphicFetchHttpLibrary, ServerConfiguration } from "./lighter-sdk-ts/generated";
import { getEMA, getMidPrices, getMACD } from "./indictors.ts";
const BASE_URL = "https://mainnet.zklighter.elliot.ai"
const SOL_MARKET_ID = 2 // 2 for SOL & 0 for ETH

const klinesApi = new CandlestickApi({
    baseServer: new ServerConfiguration<{  }>(BASE_URL, {  }),
    httpApi: new IsomorphicFetchHttpLibrary(),
    middleware: [],
    authMethods: {}
});

const orderApi = new OrderApi({
    baseServer: new ServerConfiguration<{  }>(BASE_URL, {  }),
    httpApi: new IsomorphicFetchHttpLibrary(),
    middleware: [],
    authMethods: {}
});

export async function getMarketPrice(marketId: number) {
    try {
        // Fetch market info using InfoApi
        const trades = await orderApi.recentTrades(marketId,1);
        const rawPrice = trades.trades[0]?.price;

        // Convert to number if it's not already a number
        const marketPrice = typeof rawPrice === "number" ? rawPrice : Number(rawPrice);

        if (isNaN(marketPrice)) {
            throw new Error(`Invalid price data for market ${marketId}`);
        }
        
        console.log(`Market Price for SOL: $${marketPrice}`);
        return marketPrice;
    } catch (error) {
        console.error(`Error fetching market price for ${marketId}:`, error);
        throw new Error(`Failed to get market price for market ${marketId}`);
    }
}

export async function getIndicators(marketId: number, interval: "5m" | "4h") {

    const klines = await klinesApi.candlesticks(marketId, interval, Date.now() - 1000 * 60 * 60 * (interval === "5m" ? 2 : 96), Date.now(), 50, false);
    const midPrices = getMidPrices(klines.candlesticks);
    const ema20 = getEMA(20, midPrices);
    const macd = getMACD(klines.candlesticks);

    /*
    console.log(`POSITIONS (${interval.toUpperCase()})`);
    console.log("Mid prices");
    console.log(midPrices.slice(-10)); // Print last(i.e latest) 10 mid prices
    console.log("EMA20");
    console.log(ema20.slice(-10)); // Print last(i.e latest) 10 ema20 values
    console.log("MACD");
    console.log(macd.slice(-10)); // Print last(i.e latest) 10 macd values
    */

    return {
        midPrices: midPrices.slice(-10),
        ema20: ema20.slice(-10),
        macd: macd.slice(-10)
    }

}

// await getIndicators(SOL_MARKET_ID, "5m");
// await getIndicators(SOL_MARKET_ID, "4h");
// const mprice = await getMarketPrice(SOL_MARKET_ID);
// console.log("Market Price:", mprice);