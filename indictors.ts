/**
 * indicators.ts
 *
 * Simple EMA implementation named EMA20 (accepts a `period` parameter).
 * - period: number of periods to use for EMA (default 20)
 * - prices: array of price values (most recent last)
 * Returns an array of same length where values before the first EMA are null.
 */

import type { Candlestick } from "./lighter-sdk-ts/generated/models/Candlestick.ts";

export function getEMA(period: number, prices: number[]): number[] {

    const multiplier = 2 / (period + 1);
    const smaInterval = prices.length - period;

    if (prices.length < period) {
        throw new Error("Not enough prices provided");
    }

    let sma = 0;
    for(let i=0; i<period; i++) {
        sma += (prices[i] ?? 0);
    }
    sma = sma/period;

    const emas = [sma];

    for (let i=period; i<prices.length; i++){
        const ema_yesterday = emas[emas.length - 1] ?? 0;
        const price_today = prices[i] ?? 0; // for first n elements we calc sma then for n+i or n+i+1 elements we calc ema
        const ema_today = (price_today * multiplier) + (ema_yesterday * (1 - multiplier));
        emas.push(ema_today);
    }

    return emas;
}

export function getMidPrices(candlesticks: Candlestick[]): number[] {
    const midPrices =  candlesticks.map(({open,close}) => Number(((open + close) / 2).toFixed(2)));
    return midPrices;
}

// macd => ema26 - ema12

export function getMACD(candlesticks: Candlestick[]): number[] {
    const midPrices = getMidPrices(candlesticks);
    const ema26 = getEMA(26, midPrices);
    let ema12 = getEMA(12, midPrices);

    // since ema12 is > ema26 in length, we need to align both
    ema12 = ema12.slice(-ema26.length);
    const macd: number[] = [];
    for (let i = 0; i < ema26.length; i++) {
        macd.push((ema26[i] ?? 0) - (ema12[i] ?? 0));
    }

    return macd;
}