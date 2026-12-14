# Bicara Krypto Pulse Screener Guide

Bicara Krypto Pulse is a market screener: it scans every trading pair on our supported exchanges and shows you only the ones that fit what you are looking for. We currently support Binance, Bybit and Gate, with more exchanges coming.

> **Important:** Strategies find coins that fit a pattern. They are not buy or sell signals, and nothing in the screener is financial advice. Always check the chart and manage your risk.

**Start at your level:**

| Level | Read this if | You will learn |
| --- | --- | --- |
| **Part 1: Beginner** | You are new to the screener or to indicators. | How to use the page, the ready-made strategies, the 6 key indicators and the basic columns. |
| **Part 2: Intermediate** | You know RSI and EMA and want to use futures data. | Open Interest and funding, the intermediate strategies, and building your own strategy. |
| **Part 3: Advanced** | You want full control and exact numbers. | Every condition, custom values, multi-timeframe setups, the threshold tables and how the data works. |

# Part 1: Beginner

## 1.1 Quick start

You can find your first setups in five steps: pick an exchange, pick a strategy, narrow the markets, read the list, then click a pair for its chart.

1. **Pick an exchange** at the top. The list shows every pair on that exchange.
2. **Pick a strategy** from the **Strategy** dropdown. Start with a Quick filter such as **High Volume** or a beginner strategy such as **Buy the dip**. The list now shows only pairs that match. You can select more than one.
3. **Narrow the markets** in the second row:
   - **Market:** spot, futures, or all.
   - **Asset class** and **Quote** (for example USDT pairs only).
   - **24h volume:** set a minimum and maximum. **$10M+** is a good start to remove tiny coins that are hard to buy and sell.
4. **Read the list.** The count on the right (for example "12 of 1,472 markets") shows how many pairs passed. Use **Search** to find a coin.
5. **Click a pair** to open its snapshot: price, 24h change, 24h volume and a 1h chart. From there you can open the pair on the exchange.

Other buttons:

- Each active strategy shows as a chip with **✕** to remove only that one. **Clear all** removes every strategy and shows the full list again.
- **Reset all** appears when you change a filter and puts every filter back to default.
- The star icon adds a pair to your watchlist.

## 1.2 Ready-made strategies

A strategy is a saved set of conditions; choosing one shows only the pairs that match. When you select several, a pair shows if it matches **any** of them, so the list gets longer, not shorter.

Each strategy has a tag:

- **Buy / Long idea:** price may go up.
- **Sell / Short idea:** price may go down.
- **Watch:** something is happening, but the direction is unclear.
- **Avoid:** a warning sign.

**Quick filters** (one-click lists):

| Strategy | What it finds |
| --- | --- |
| **High Volume** | The most traded pairs: top 20% by 24h volume. |
| **OI Spike** | Futures where many traders just opened new positions. |
| **Big Movers** | Pairs that moved a lot, up or down. |
| **High Funding** | Futures where one side (longs or shorts) is crowded. |

**Beginner strategies:**

| Strategy | Tag | What it finds |
| --- | --- | --- |
| **Ride the trend** | Buy / Long idea | A strong, healthy uptrend that isn't overheated yet. |
| **Buy the dip** | Buy / Long idea | A coin in an uptrend that pulled back, so you can enter cheaper. |
| **Oversold bounce** | Buy / Long idea | A coin that sold off hard and is starting to turn up. Riskier, because it goes against the trend. |
| **Volume breakout** | Buy / Long idea | Price breaking out to a new high with strong buying. |
| **Calm before the move** | Watch | A quiet coin that often moves big soon. Direction unknown. |
| **Trend turning down** | Sell / Short idea | A downtrend continuing after a short bounce. Futures only. |

## 1.3 The 6 indicators beginners need

The beginner strategies are built from these six. Learn them first.

| Indicator | What it tells you | How to read it |
| --- | --- | --- |
| **EMA** (moving average) | The average price over time. | Price above EMA = uptrend. Below = downtrend. EMA 200 = long-term, EMA 20 = short-term. |
| **RSI (14)** | Momentum, from 0 to 100. | Below 30 = oversold (sold too much). Above 70 = overbought (bought too much). Above 50 = buyers stronger. |
| **ADX (14)** | How strong the trend is, not its direction. | Above 25 = strong trend. Below 20 = choppy, no clear trend. |
| **SuperTrend** | A simple trend signal. | Green (bullish) = uptrend. Red (bearish) = downtrend. |
| **Bollinger Bands** | How tight or wide price swings are. | A **squeeze** (very tight bands) often comes before a big move. |
| **RVOL** | Volume compared with normal. | 2x = twice the usual volume. People are paying attention. |

## 1.4 Basic columns

| Column | What it means |
| --- | --- |
| **24h trend** | Small chart of recent price movement. |
| **Symbol** | The pair and market type (spot or futures). Click it to open the snapshot. |
| **Price** | Latest live price. |
| **CHG % (period)** | Price change in % over the period, for example **CHG % (1H)** = last hour. |
| **VOL (period)** | Money traded over the period, in USD. |

Open **Columns** to show or hide columns.

## 1.5 Beginner mistakes

- **Treating a match as a buy signal.** A strategy only shows coins that fit a pattern, and patterns fail often. Open the chart and plan your stop loss before entering.
- **No volume filter.** Tiny coins jump on small trades and can be hard to sell. Set **24h volume** to at least **$5M–$10M** unless you understand the risk.
- **Expecting results to change every few seconds.** Indicators update when a candle closes, so a 1h strategy changes once an hour. Check **Updated at**.

# Part 2: Intermediate

## 2.1 Futures data basics

Futures data shows **who is positioned and how crowded they are**, which price charts alone can't tell you. This data exists for futures only, so strategies that use it never show spot pairs.

| Term | What it means | How to read it |
| --- | --- | --- |
| **Open Interest (OI)** | The number of futures contracts still open. | OI rising = new money entering. OI falling = positions closing. |
| **Funding rate** | What longs and shorts pay each other to keep positions open, shown per hour. | Positive = longs crowded (longs pay shorts). Negative = shorts crowded. |
| **Premium / basis** | Futures price compared with spot (index) price. | Premium = traders paying extra to be long. Discount = the opposite. |
| **Long/short ratio** | How many accounts are long vs short. | Above 1.5 = mostly long. Below 0.7 = mostly short. |

**Market positioning** combines price and OI into one plain answer:

| Price | OI | Name | What it means |
| --- | --- | --- | --- |
| Up | Up | **New longs** | New buyers are opening positions. Strong move. |
| Down | Up | **New shorts** | New sellers are opening positions. |
| Up | Down | **Short covering** | Shorts are closing. The move is often temporary. |
| Down | Down | **Long liquidation** | Longs are exiting or getting liquidated. |

## 2.2 Intermediate strategies (all futures only)

| Strategy | Tag | What it finds |
| --- | --- | --- |
| **Breakout with new money** | Buy / Long idea | New 20-candle high, high volume, rising OI, and price above the trend EMA. New positions back the breakout, so it's more likely to hold. |
| **Short squeeze watch** | Buy / Long idea | Negative funding (shorts crowded), rising OI, and RSI just crossed above 50. Shorts may be forced to buy back, pushing price up fast. |
| **Overheated longs** | Sell / Short idea | RSI above 75, high funding (longs crowded), and a large OI rise. A small drop can trigger a chain of liquidations. |
| **Fake pump warning** | Avoid | Big price jump with extreme volume while OI falls. The move came from shorts closing, not new buyers, and often fades. Don't chase. |
| **Strong trend, healthy leverage** | Buy / Long idea | SuperTrend bullish, rising OI, and funding between 0 and 0.003% per hour. An uptrend that isn't crowded. |

## 2.3 Customize and create your own strategy

You can change any built-in strategy or build your own from scratch; each condition checks one indicator on one timeframe.

1. Click **Customize** on a built-in strategy to start from a copy, or **Create strategy** to start empty.
2. Give it a **name** and a **type** (Buy / Long idea, Sell / Short idea, Watch, Avoid).
3. Add conditions. For each one, pick the **indicator**, the **timeframe**, and a ready-made **choice** in plain words, such as **Oversold (below 30)**.
4. Choose **Match all** (a pair must pass every condition) or **Match any** (one is enough).
5. Read the sentence at the top to check your logic, for example "Find coins where RSI on 1h is oversold (below 30) AND SuperTrend on 4h just turned bullish". The list previews results live.
6. Click **Save**. It appears under **My strategies**, with **Edit** and **Delete**.

Keep it simple: start with **2–3 conditions**. With Match all, every extra condition removes more coins, and the list is often empty.

Saved strategies live **in this browser only**. They won't appear on another device, and clearing your browser data removes them.

## 2.4 More columns

| Column | What it means |
| --- | --- |
| **OI $** | Total value of open futures positions, in USD. |
| **OI CHG % (period)** | Change in the number of open contracts, in %. Rising = new money in. |
| **Funding/h** | Current funding rate per hour. Positive = longs pay shorts. |
| **RVOL** | Recent volume vs its usual level. |
| **VLT (period)** | Volatility: high-to-low range as % of price. Higher = moves more. |
| **TRADES (period)** | Number of trades in the period. Not every exchange provides it. |
| **MCAP** | Market cap, when the exchange provides it; otherwise **N/A**. |

**OI $ vs OI CHG %:** OI $ is a dollar value, so it rises when price rises even if nobody opens a new position. **OI CHG %** counts contracts, so it shows real new positions. Use OI CHG % to judge whether new money is entering.

# Part 3: Advanced

## 3.1 Every condition

All conditions use **completed candles only**, so values don't change while a candle is still forming. "Just crossed" means the cross happened in the last 3 candles (5m to 4h) or the last 2 candles (8h to 1d).

**Trend: which way is it moving?**

| Condition | What it tells you | Choices |
| --- | --- | --- |
| **Price vs EMA** (20, 50, 100, 200) | Price above or below its average. | Above, Below, Just crossed above, Just crossed below |
| **EMA cross** (9/21, 20/50, 50/200) | A fast average crossing a slow one = trend changing. 50/200 = golden cross / death cross. | Bullish (fast above slow), Bearish, Just crossed up, Just crossed down |
| **Trend direction (+DI / −DI)** | Whether buyers or sellers are in control. | Buyers in control, Sellers in control |
| **ADX (14)** | Trend strength, not direction. | Strong trend (>25), Very strong (>40), Choppy (<20), Custom |
| **SuperTrend (10, 3)** | Volatility-based trend direction. | Bullish, Bearish, Just turned bullish, Just turned bearish |
| **Distance from EMA %** | How far price has stretched from its average. | Stretched above (>10%), Stretched below (<−10%), Custom |

**Momentum: is it stretched or speeding up?**

| Condition | What it tells you | Choices |
| --- | --- | --- |
| **RSI (14)** | Momentum, 0 to 100. | Oversold (<30), Pulled back (<40), Bullish (>50), Overbought (>70), Just crossed above 50, Just crossed below 50, Custom |
| **Stoch RSI** | A faster RSI, for timing entries. | Oversold (%K<20), Overbought (%K>80), Turning up (%K crosses above %D), Turning down, Custom |
| **MACD (12, 26, 9)** | Momentum building or fading. No raw numbers, because MACD is in price units and can't be compared across coins. | Bullish (above signal), Bearish, Just turned bullish, Just turned bearish |
| **Price change %** | Price move over the timeframe; "big" depends on the timeframe (3.3). | Big move up, Big move down, Big move either way, Custom |
| **Consecutive candles** | Green or red candles in a row. | 3+ green in a row, 3+ red in a row, Custom |

**Volatility: is a big move coming?**

| Condition | What it tells you | Choices |
| --- | --- | --- |
| **Bollinger Bands (20, 2)** | Squeeze = tight bands before a move. Closing outside = strong push. | Squeeze, Breaking above upper band, Breaking below lower band |
| **ATR % (14)** | Average move per candle as % of price; levels depend on the timeframe (3.3). | Calm, Active, Very volatile, Custom |
| **Range breakout** (20, 50, 100 candles) | Close at a new high or low vs the last N candles. | New high, New low |
| **Distance from 24h high %** | How close price is to its 24h high. | Near the high (within 2%), Custom |
| **Distance from 24h low %** | How close price is to its 24h low. | Near the low (within 2%), Custom |

**Volume: is the move real?**

| Condition | What it tells you | Choices |
| --- | --- | --- |
| **Quote volume (USD)** | Money traded. | Custom amount |
| **RVOL (20)** | Last closed candle's volume ÷ average of the previous 20. | Above normal (≥1.5x), Unusual (≥2x), Extreme (≥3x), Custom |
| **Taker buy ratio (%)** | Share of volume from aggressive buyers. Not available on every exchange (3.5). | Buyers dominant (>55%), Sellers dominant (<45%), Custom |
| **VWAP (daily)** | Volume-weighted average price since 00:00 UTC (8am Malaysia time). 5m, 15m and 1h only. | Price above, Price below, Custom distance |

**Derivatives: who is positioned? (futures only)**

| Condition | What it tells you | Choices |
| --- | --- | --- |
| **OI change %** | Change in open contracts; levels depend on the timeframe (3.3). | Rising, Falling, Spike, Custom |
| **Funding per hour %** | Live funding, normalised per hour. | Crowded longs (>0.005%/h), Crowded shorts (<−0.002%/h), Neutral (−0.002% to 0.005%/h), Custom |
| **Market positioning** | Price + OI direction (2.1). | New longs, New shorts, Short covering, Long liquidation |
| **Long/short ratio** | Accounts long vs short. Not available on every exchange (3.5). | More longs (>1.5), More shorts (<0.7), Custom |
| **Premium / basis %** | (mark price − index price) ÷ index price × 100. | Futures at premium (>0.05%), Futures at discount (<−0.05%), Custom |

## 3.2 Custom values and multi-timeframe setups

**Custom** lets you type your own number, using plain words: **is above**, **is below**, **is between**, and **moved more than (up or down)** for values that can be negative. Invalid values, such as RSI 150 or a range whose low is above its high, show a message and can't be saved.

Each condition's timeframe can be **Selected timeframe** (follows the default, 1h) or pinned to a fixed one. Pinning lets you combine timeframes: use a **bigger timeframe for direction** and a **smaller one for timing**.

- Price above EMA 200 on **4h** AND RSI just crossed above 50 on **1h**: uptrend, momentum just turned up.
- SuperTrend bullish on **1d** AND Stoch RSI turning up on **1h**: daily uptrend, short-term entry.
- Bollinger squeeze on **4h** AND Market positioning: New longs on **1h**: a coiled market where new longs are starting to open.

## 3.3 Numbers behind each timeframe

Some choices scale with the timeframe, because a 3% move means a lot in 5 minutes but little in a day.

| Timeframe | Big move (±) | Price jump | OI rising (small) | OI rising (medium) | OI spike (large) | OI falling | Trend EMA | "Just crossed" window |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5m | 1% | 2% | 0.5% | 1% | 1.5% | −1% | 200 | 3 candles |
| 15m | 1.5% | 3% | 1% | 1.5% | 2% | −1% | 200 | 3 candles |
| 1h | 3% | 5% | 2% | 3% | 4% | −2% | 200 | 3 candles |
| 4h | 5% | 8% | 3% | 5% | 7% | −3% | 200 | 3 candles |
| 8h | 7% | 10% | 4% | 7% | 9% | −4% | 50 | 2 candles |
| 12h | 8% | 12% | 4% | 8% | 11% | −4% | 50 | 2 candles |
| 1d | 10% | 15% | 5% | 10% | 15% | −5% | 50 | 2 candles |

ATR % choices by timeframe:

| Timeframe | Calm (below) | Active (above) | Very volatile (above) |
| --- | --- | --- | --- |
| 5m | 0.2% | 0.4% | 0.9% |
| 15m | 0.35% | 0.75% | 1.5% |
| 1h | 0.7% | 1.5% | 3% |
| 4h | 1.4% | 3% | 6% |
| 8h | 2% | 4.2% | 8.5% |
| 12h | 2.4% | 5.2% | 10% |
| 1d | 3.5% | 7% | 15% |

The built-in strategies use these: "trend EMA" is EMA 200 on 5m to 4h and EMA 50 on 8h to 1d; "OI rising" uses the medium level; OI Spike and Overheated longs use the large level; Big Movers uses Big move; Fake pump warning uses Price jump and OI falling.

## 3.4 Remaining columns

| Column | What it means |
| --- | --- |
| **CHG $ (period)** | Price change in dollars over the period. |
| **OI CHG $ (period)** | Change in Open Interest value, in USD. |
| **VOL Δ (period)** | Volume this period minus the period before. |
| **VOL CHG % (period)** | Volume change in % vs the period before. |
| **BTC CORR (period)** | How closely the coin moves with BTC, from −1 (opposite) to +1 (same). Near 0 = moves on its own. Needs enough history. |

## 3.5 How the data works

The page refreshes about every **30 seconds**, but indicator conditions only change when a candle closes. Price and funding are live; RSI, EMA and the other indicators use completed candles. **Updated at** shows the last candle close.

A dash or **N/A** means the value is still loading, the coin doesn't have enough history yet (new listings), or the exchange doesn't provide it. A missing value never passes a condition.

Not every exchange provides every data point. Current support:

| Data | Binance | Bybit | Gate |
| --- | --- | --- | --- |
| Taker buy ratio | Yes | No | No |
| Long/short ratio | Yes | No | No |
| Volume breakout strategy | Full | Runs without the taker buy check | Runs without the taker buy check |
| Open Interest, funding, premium | Futures only | Futures only | Futures only |

As we add exchanges, this table will grow.

**Exchange availability:** some exchanges don't serve every country. Using a VPN to get around this usually breaks the exchange's terms of service, and exchanges can freeze accounts, with funds inside, when they detect it. Check whether an exchange accepts users from your country before you sign up and deposit.
