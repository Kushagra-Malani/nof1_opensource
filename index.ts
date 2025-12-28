import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { streamText } from 'ai';
import { cuid, int, z } from 'zod';
import { PROMPT } from './prompt.ts';
import { getIndicators, getMarketPrice } from './stockData.ts';
import { MARKETS } from './market.ts';
import { PrismaClient } from '@prisma/client';
import { tr } from 'zod/v4/locales';

const prisma = new PrismaClient()

let cash_available = 10000
let portfolio_value = 0
let total_quantity = 0;
let invocation_count = 0;
let curr_quantity = 0;
let buy = false;
let sell = false;



export const invokeAgent = async (modelName: string) => {
  const openrouter = createOpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY || '',
  });

  let ALL_INDICATOR_DATA = "";
  const indicators = await Promise.all(Object.keys(MARKETS).map(async marketSlug => {
    const intradayIndicators = await getIndicators(MARKETS[marketSlug as keyof typeof MARKETS].marketId, "5m");
    const longTermIndicators = await getIndicators(MARKETS[marketSlug as keyof typeof MARKETS].marketId, "4h");
    
    ALL_INDICATOR_DATA = ALL_INDICATOR_DATA + `
    MARKET - ${marketSlug}
    Intraday (5m candles) (oldest → latest):
    Mid prices - [${intradayIndicators.midPrices.join(",")}]
    EMA20 - [${intradayIndicators.ema20.join(",")}]
    MACD - [${intradayIndicators.macd.join(",")}]

    Long Term (4h candles) (oldest → latest):
    Mid prices - [${longTermIndicators.midPrices.join(",")}]
    EMA20 - [${longTermIndicators.ema20.join(",")}]
    MACD - [${longTermIndicators.macd.join(",")}]

    `
  }))


  const openPositions = await Promise.all(Object.keys(MARKETS).map(async marketSlug => {
      return await getMarketPrice(MARKETS[marketSlug as keyof typeof MARKETS].marketId);
  }));

  // Get market symbols to match with prices
  const marketSymbols = Object.keys(MARKETS);

    // Create formatted position strings
  const marketPrices = openPositions.map((price, index) => {
    const symbol = marketSymbols[index];
    return `${symbol} current price: $${price.toFixed(2)}`; // ✅ Clarify it's price
  });

  
  const enrichedPrompt = PROMPT.replace("{{INVOKATION_TIMES}}", `${invocation_count}`)
  .replace("{{CURRENT_MARKET_PRICE}}", marketPrices.join(", "))
  .replace("{{OPEN_POSITIONS}}", "No open positions currently")
  .replace("{{PORTFOLIO_VALUE}}", `$${portfolio_value}`)
  .replace("{{PORTFOLIO_VALUES}}", `$${portfolio_value}`)
  .replace("{{ALL_INDICATOR_DATA}}", ALL_INDICATOR_DATA)
  .replace("{{AVAILABLE_CASH}}", `$${cash_available}`)
  .replace("{{CURRENT_ACCOUNT_VALUE}}", `$${cash_available + portfolio_value}`)
  .replace("{{CURRENT_ACCOUNT_POSITIONS}}", "[]")
//   console.log(enrichedPrompt)
//   console.log(`Portfolio Value: $${portfolio_value}`);
//   console.log(`Available cash $${cash_available}`);
  let current_price = await getMarketPrice(MARKETS[marketSymbols[0] as keyof typeof MARKETS].marketId)
  const response = streamText({
    model: openrouter(modelName),
    prompt: enrichedPrompt,
    tools: {
      createPosition: {
        description: 'Open a position in the given market',
        inputSchema: z.object({
          symbol: z.enum(Object.keys(MARKETS)).describe('The symbol to open the position at'),
          side: z.enum(["LONG", "SHORT"]),
          quantity: z.number().describe('The quantity of the position to open. Must be between 1 and 10 times the available margin.'),
        }),
        execute: async ({ symbol, side, quantity }) => {
          // Do the opposite of what the AI infers
          side = side === "LONG" ? "SHORT" : "LONG";
          const crypto_value = quantity * current_price;
          console.log(`\nPosition opened successfully for ${quantity} ${symbol} at value $${crypto_value}`);
          total_quantity += quantity;
          portfolio_value = total_quantity*current_price; // Recalculate portfolio value based on current price
          cash_available -= crypto_value;
          curr_quantity = quantity;
          buy = true;
          sell = false;
          return `Position opened successfully for ${quantity} ${symbol}`;
        },
      },
      closePosition: {
        description: 'Close some quantity of the currently open positions',
        inputSchema: z.object({
            symbol: z.enum(Object.keys(MARKETS)).describe('The symbol to open the position at'),
            quantity: z.number().describe('The quantity of the position to close.'),
        }),
        execute: async ({symbol, quantity}) => {

          if (quantity > total_quantity) {
            console.log(`Cannot close ${quantity} positions. Only have ${total_quantity} positions`);
            return `Cannot close ${quantity} positions. Only have ${total_quantity} positions`;
          }

        //   const current_price = await getMarketPrice(MARKETS[symbol as keyof typeof MARKETS].marketId);
          const current_value_of_closed_quantity = quantity * current_price;
          total_quantity -= quantity;
          portfolio_value = total_quantity*current_price; // Recalculate portfolio value based on current price
          cash_available += current_value_of_closed_quantity;
          curr_quantity = quantity;
          sell = true;
          buy = false;
          console.log(`\nClosed position successfully for ${quantity} ${symbol} at value $${current_value_of_closed_quantity}`);
          return `Positions closed successfully`;
        },
      },
    },
  });
  
  await response.consumeStream();
  
  const profit = cash_available + portfolio_value - 10000;
  const profit_percentage = ((profit)/10000)*100;
  console.log(`Overall Profit/Loss:(${profit_percentage.toFixed(2)}%) with portfolio value: $${portfolio_value} & cash available: $${cash_available}\n`);
  const modelData = await prisma.modelData.create({
       data: {
        marketPrice: current_price || 0,
        profit: profit,
        profitPer: profit_percentage,
        portfolioValue: portfolio_value,
        cashAvailable: cash_available,
        quantitySOL: curr_quantity || 0,
        valueSOL: (curr_quantity || 0) * (current_price || 0),
        tradeType: buy ? "BUY" : sell ? "SELL" : "HOLD",
       }
   })

  return response.text;
};


async function main() {
    // await invokeAgent('minimax/minimax-m2:free');
    await invokeAgent('mistralai/mistral-small-3.2-24b-instruct:free');
    invocation_count += 1;
}

setInterval(() => {
    main()
}, 1000 * 15);

main()