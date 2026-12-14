# Panduan Screener Bicara Krypto Pulse

Bicara Krypto Pulse ni screener market. Dia scan semua trading pair kat exchange yang kami support, lepas tu tunjuk yang match dengan apa yang korang cari je. Sekarang kami support Binance, Bybit dan Gate, dan lebih banyak exchange akan ditambah nanti. Term trading macam RSI, Open Interest dan funding rate kekal dalam English sebab itulah yang korang nampak kat screen dan exchange.

> **Penting:** Strategy cuma cari coin yang ikut pattern tertentu. Ia bukan signal beli atau jual, dan bukan nasihat kewangan. Selalu check chart dan jaga risk korang sendiri.

**Mula ikut level korang:**

| Level | Baca kalau | Korang akan belajar |
| --- | --- | --- |
| **Bahagian 1: Beginner** | Korang baru dengan screener ni atau dengan indicator. | Cara guna page, strategy siap, 6 indicator penting dan column asas. |
| **Bahagian 2: Intermediate** | Korang dah tahu RSI dan EMA, dan nak guna data futures. | Open Interest dan funding, strategy intermediate, dan buat strategy sendiri. |
| **Bahagian 3: Advanced** | Korang nak kawalan penuh dan nombor tepat. | Semua condition, nilai custom, setup multi-timeframe, table threshold dan cara data berfungsi. |

# Bahagian 1: Beginner

## 1.1 Cara mula

Boleh jumpa setup pertama dalam 5 langkah: pilih exchange, pilih strategy, tapis market, baca list, lepas tu klik pair untuk tengok chart.

1. **Pilih exchange** kat atas. List akan tunjuk semua pair kat exchange tu.
2. **Pilih strategy** dari dropdown **Strategy**. Mula dengan Quick filter macam **High Volume**, atau strategy beginner macam **Buy the dip**. List akan tunjuk pair yang match je. Boleh pilih lebih dari satu.
3. **Tapis market** kat row kedua:
   - **Market:** spot, futures, atau semua.
   - **Asset class** dan **Quote** (contoh, pair USDT je).
   - **24h volume:** set minimum dan maximum. **$10M+** permulaan yang bagus untuk buang coin kecil yang susah nak jual beli.
4. **Baca list.** Nombor kat kanan (contoh "12 of 1,472 markets") tunjuk berapa pair yang lepas. Guna **Search** untuk cari coin.
5. **Klik pair** untuk buka snapshot: harga, 24h change, 24h volume dan chart 1h. Dari situ boleh terus buka pair tu kat exchange.

Butang lain:

- Setiap strategy yang aktif ada chip dengan **✕** untuk buang yang tu je. **Clear all** buang semua strategy dan tunjuk list penuh balik.
- **Reset all** keluar bila korang ubah filter, dan set balik semua filter ke default.
- Icon bintang tambah pair ke watchlist.

## 1.2 Strategy siap

Strategy ni set condition yang dah siap. Bila pilih satu, list akan tunjuk pair yang match je. Kalau pilih banyak, pair akan keluar kalau dia match **mana-mana satu**, jadi list jadi makin panjang, bukan makin pendek.

Setiap strategy ada tag:

- **Buy / Long idea:** harga mungkin naik.
- **Sell / Short idea:** harga mungkin turun.
- **Watch:** ada benda tengah jadi, tapi arah belum jelas.
- **Avoid:** tanda bahaya.

**Quick filters** (list sekali klik):

| Strategy | Apa yang dia cari |
| --- | --- |
| **High Volume** | Pair yang paling banyak diniagakan: top 20% ikut volume 24 jam. |
| **OI Spike** | Futures yang ramai orang baru buka posisi. |
| **Big Movers** | Pair yang bergerak besar, naik atau turun. |
| **High Funding** | Futures yang satu pihak (long atau short) dah terlalu ramai. |

**Strategy beginner:**

| Strategy | Tag | Apa yang dia cari |
| --- | --- | --- |
| **Ride the trend** | Buy / Long idea | Uptrend yang kuat dan sihat, tapi belum overbought. |
| **Buy the dip** | Buy / Long idea | Coin dalam uptrend yang tengah turun sikit, peluang masuk harga lebih murah. |
| **Oversold bounce** | Buy / Long idea | Coin yang dah kena jual teruk dan mula nak pusing naik. Risk lebih tinggi sebab lawan trend. |
| **Volume breakout** | Buy / Long idea | Harga pecah paras tertinggi baru dengan belian yang kuat. |
| **Calm before the move** | Watch | Coin yang tengah senyap, selalunya akan bergerak besar tak lama lagi. Arah belum tahu. |
| **Trend turning down** | Sell / Short idea | Downtrend sambung turun lepas bounce sekejap. Futures je. |

## 1.3 6 indicator yang beginner kena tahu

Strategy beginner dibina dari enam indicator ni. Belajar ni dulu.

| Indicator | Apa dia tunjuk | Cara baca |
| --- | --- | --- |
| **EMA** (moving average) | Harga purata dalam satu tempoh. | Harga atas EMA = uptrend. Bawah = downtrend. EMA 200 = jangka panjang, EMA 20 = jangka pendek. |
| **RSI (14)** | Momentum, dari 0 hingga 100. | Bawah 30 = oversold (dah kena jual terlalu banyak). Atas 70 = overbought (dah naik terlalu banyak). Atas 50 = pembeli lebih kuat. |
| **ADX (14)** | Kekuatan trend, bukan arah. | Atas 25 = trend kuat. Bawah 20 = sideways, takde trend jelas. |
| **SuperTrend** | Signal trend yang mudah. | Hijau (bullish) = uptrend. Merah (bearish) = downtrend. |
| **Bollinger Bands** | Berapa sempit atau luas pergerakan harga. | **Squeeze** (band sangat sempit) selalunya datang sebelum pergerakan besar. |
| **RVOL** | Volume berbanding biasa. | 2x = dua kali ganda dari biasa. Ramai orang tengah perhati. |

## 1.4 Column asas

| Column | Apa maksudnya |
| --- | --- |
| **24h trend** | Chart kecil pergerakan harga terkini. |
| **Symbol** | Nama pair dan jenis market (spot atau futures). Klik untuk buka snapshot. |
| **Price** | Harga terkini (live). |
| **CHG % (period)** | Perubahan harga dalam % untuk tempoh tu, contoh **CHG % (1H)** = sejam terakhir. |
| **VOL (period)** | Jumlah duit yang diniagakan dalam tempoh tu, dalam USD. |

Buka **Columns** untuk tunjuk atau sorok column.

## 1.5 Mistake beginner

- **Anggap match = signal beli.** Strategy cuma tunjuk coin yang ikut pattern, dan pattern selalu gagal. Buka chart dan plan stop loss sebelum masuk.
- **Tak letak filter volume.** Coin kecil senang melonjak dengan trade kecil dan susah nak jual. Set **24h volume** sekurang-kurangnya **$5M–$10M** kecuali korang faham risikonya.
- **Harap result berubah setiap beberapa saat.** Indicator update bila candle tutup, jadi strategy 1h berubah sejam sekali. Tengok **Updated at**.

# Bahagian 2: Intermediate

## 2.1 Asas data futures

Data futures tunjuk **siapa yang tengah pegang posisi dan berapa ramai**, benda yang chart harga je tak boleh bagitahu. Data ni untuk futures je, jadi strategy yang guna data ni takkan tunjuk spot pair.

| Term | Apa maksudnya | Cara baca |
| --- | --- | --- |
| **Open Interest (OI)** | Jumlah kontrak futures yang masih terbuka. | OI naik = duit baru masuk. OI turun = orang tengah tutup posisi. |
| **Funding rate** | Bayaran antara long dan short untuk kekalkan posisi, ditunjuk ikut sejam. | Positif = terlalu ramai long (long bayar short). Negatif = terlalu ramai short. |
| **Premium / basis** | Beza harga futures dengan harga spot (index). | Premium = orang sanggup bayar lebih untuk long. Discount = sebaliknya. |
| **Long/short ratio** | Nisbah akaun yang long berbanding short. | Atas 1.5 = kebanyakan long. Bawah 0.7 = kebanyakan short. |

**Market positioning** gabungkan harga dan OI dalam satu jawapan mudah:

| Harga | OI | Nama | Apa maksudnya |
| --- | --- | --- | --- |
| Naik | Naik | **New longs** | Pembeli baru tengah buka posisi. Pergerakan yang kuat. |
| Turun | Naik | **New shorts** | Penjual baru tengah buka posisi. |
| Naik | Turun | **Short covering** | Short tengah tutup posisi. Selalunya pergerakan sementara je. |
| Turun | Turun | **Long liquidation** | Long tengah keluar atau kena liquidate. |

## 2.2 Strategy intermediate (semua futures je)

| Strategy | Tag | Apa yang dia cari |
| --- | --- | --- |
| **Breakout with new money** | Buy / Long idea | Pecah paras tertinggi 20 candle, volume tinggi, OI naik, dan harga atas trend EMA. Breakout yang disokong duit baru masuk, jadi lebih berpeluang untuk bertahan. |
| **Short squeeze watch** | Buy / Long idea | Funding negatif (terlalu ramai short), OI naik, dan RSI baru lepas 50 ke atas. Short mungkin terpaksa beli balik, harga boleh melonjak laju. |
| **Overheated longs** | Sell / Short idea | RSI atas 75, funding tinggi (terlalu ramai long), dan OI naik banyak. Sikit turun je boleh trigger liquidation berantai. |
| **Fake pump warning** | Avoid | Harga naik mendadak dengan volume sangat tinggi tapi OI turun. Naik sebab short tutup posisi, bukan pembeli baru, dan selalu tak tahan lama. Jangan kejar. |
| **Strong trend, healthy leverage** | Buy / Long idea | SuperTrend bullish, OI naik, dan funding antara 0 dan 0.003% sejam. Uptrend yang belum terlalu ramai. |

## 2.3 Customize dan buat strategy sendiri

Korang boleh ubah mana-mana strategy built-in atau buat sendiri dari kosong. Setiap condition check satu indicator pada satu timeframe.

1. Klik **Customize** pada strategy built-in untuk mula dari copy, atau **Create strategy** untuk mula dari kosong.
2. Bagi **nama** dan **type** (Buy / Long idea, Sell / Short idea, Watch, Avoid).
3. Tambah condition. Untuk setiap satu, pilih **indicator**, **timeframe**, dan **choice** siap dalam ayat mudah, contoh **Oversold (below 30)**.
4. Pilih **Match all** (pair kena lepas semua condition) atau **Match any** (lepas satu pun dah cukup).
5. Baca ayat kat atas untuk check logic korang, contoh "Find coins where RSI on 1h is oversold (below 30) AND SuperTrend on 4h just turned bullish". List akan tunjuk result terus.
6. Klik **Save**. Strategy akan keluar bawah **My strategies**, dengan **Edit** dan **Delete**.

Buat simple dulu: mula dengan **2–3 condition**. Dengan Match all, setiap condition tambahan buang lebih banyak coin, dan list selalu jadi kosong.

Strategy yang disave ada **dalam browser ni je**. Takkan keluar kat device lain, dan kalau clear browser data, strategy akan hilang.

## 2.4 Column tambahan

| Column | Apa maksudnya |
| --- | --- |
| **OI $** | Nilai semua posisi futures yang masih terbuka, dalam USD. |
| **OI CHG % (period)** | Perubahan bilangan kontrak terbuka dalam %. Naik = duit baru masuk. |
| **Funding/h** | Kadar funding sejam. Positif = long bayar short. |
| **RVOL** | Volume terkini berbanding biasa. |
| **VLT (period)** | Volatility: julat harga tinggi ke rendah dalam % harga. Makin tinggi, makin liar. |
| **TRADES (period)** | Bilangan transaksi dalam tempoh tu. Bukan semua exchange bagi data ni. |
| **MCAP** | Market cap, kalau exchange ada bagi. Kalau takde, keluar **N/A**. |

**OI $ vs OI CHG %:** OI $ ni nilai dalam dollar, jadi dia naik bila harga naik walaupun takde orang buka posisi baru. **OI CHG %** kira bilangan kontrak, jadi dia tunjuk posisi baru yang betul. Guna OI CHG % untuk tengok duit baru masuk ke tak.

# Bahagian 3: Advanced

## 3.1 Semua condition

Semua condition guna **candle yang dah tutup je**, jadi nilai tak berubah-ubah masa candle tengah terbentuk. "Just crossed" maksudnya cross tu berlaku dalam 3 candle terakhir (5m hingga 4h) atau 2 candle terakhir (8h hingga 1d).

**Trend: arah ke mana?**

| Condition | Apa dia tunjuk | Pilihan |
| --- | --- | --- |
| **Price vs EMA** (20, 50, 100, 200) | Harga atas atau bawah purata. | Above, Below, Just crossed above, Just crossed below |
| **EMA cross** (9/21, 20/50, 50/200) | EMA laju potong EMA perlahan = trend bertukar. 50/200 = golden cross / death cross. | Bullish (fast above slow), Bearish, Just crossed up, Just crossed down |
| **Trend direction (+DI / −DI)** | Pembeli atau penjual yang tengah kawal. | Buyers in control, Sellers in control |
| **ADX (14)** | Kekuatan trend, bukan arah. | Strong trend (>25), Very strong (>40), Choppy (<20), Custom |
| **SuperTrend (10, 3)** | Arah trend berdasarkan volatility. | Bullish, Bearish, Just turned bullish, Just turned bearish |
| **Distance from EMA %** | Berapa jauh harga dah lari dari purata. | Stretched above (>10%), Stretched below (<−10%), Custom |

**Momentum: dah terlebih atau tengah laju?**

| Condition | Apa dia tunjuk | Pilihan |
| --- | --- | --- |
| **RSI (14)** | Momentum, 0 hingga 100. | Oversold (<30), Pulled back (<40), Bullish (>50), Overbought (>70), Just crossed above 50, Just crossed below 50, Custom |
| **Stoch RSI** | RSI yang lebih laju, untuk timing masuk. | Oversold (%K<20), Overbought (%K>80), Turning up (%K potong ke atas %D), Turning down, Custom |
| **MACD (12, 26, 9)** | Momentum bertambah atau makin lemah. Takde nombor mentah sebab MACD ikut unit harga dan tak boleh dibanding antara coin. | Bullish (above signal), Bearish, Just turned bullish, Just turned bearish |
| **Price change %** | Pergerakan harga dalam timeframe tu; saiz "besar" ikut timeframe (3.3). | Big move up, Big move down, Big move either way, Custom |
| **Consecutive candles** | Candle hijau atau merah berturut-turut. | 3+ green in a row, 3+ red in a row, Custom |

**Volatility: ada pergerakan besar nak datang?**

| Condition | Apa dia tunjuk | Pilihan |
| --- | --- | --- |
| **Bollinger Bands (20, 2)** | Squeeze = band sempit sebelum pergerakan. Tutup luar band = tolakan kuat. | Squeeze, Breaking above upper band, Breaking below lower band |
| **ATR % (14)** | Purata pergerakan setiap candle dalam % harga; paras ikut timeframe (3.3). | Calm, Active, Very volatile, Custom |
| **Range breakout** (20, 50, 100 candle) | Tutup paling tinggi atau paling rendah berbanding N candle sebelum. | New high, New low |
| **Distance from 24h high %** | Berapa dekat harga dengan paras tertinggi 24 jam. | Near the high (within 2%), Custom |
| **Distance from 24h low %** | Berapa dekat harga dengan paras terendah 24 jam. | Near the low (within 2%), Custom |

**Volume: pergerakan ni betul ke?**

| Condition | Apa dia tunjuk | Pilihan |
| --- | --- | --- |
| **Quote volume (USD)** | Jumlah duit yang diniagakan. | Custom amount |
| **RVOL (20)** | Volume candle terakhir ÷ purata 20 candle sebelum. | Above normal (≥1.5x), Unusual (≥2x), Extreme (≥3x), Custom |
| **Taker buy ratio (%)** | Peratus volume dari pembeli agresif. Bukan semua exchange ada (3.5). | Buyers dominant (>55%), Sellers dominant (<45%), Custom |
| **VWAP (daily)** | Harga purata ikut volume sejak 00:00 UTC (8 pagi waktu Malaysia). Untuk 5m, 15m dan 1h je. | Price above, Price below, Custom distance |

**Derivatives: siapa yang tengah pegang posisi? (futures je)**

| Condition | Apa dia tunjuk | Pilihan |
| --- | --- | --- |
| **OI change %** | Perubahan kontrak terbuka; paras ikut timeframe (3.3). | Rising, Falling, Spike, Custom |
| **Funding per hour %** | Funding live, dikira ikut sejam. | Crowded longs (>0.005%/h), Crowded shorts (<−0.002%/h), Neutral (−0.002% hingga 0.005%/h), Custom |
| **Market positioning** | Arah harga + OI (2.1). | New longs, New shorts, Short covering, Long liquidation |
| **Long/short ratio** | Akaun long berbanding short. Bukan semua exchange ada (3.5). | More longs (>1.5), More shorts (<0.7), Custom |
| **Premium / basis %** | (harga mark − harga index) ÷ harga index × 100. | Futures at premium (>0.05%), Futures at discount (<−0.05%), Custom |

## 3.2 Nilai custom dan setup multi-timeframe

**Custom** bagi korang taip nombor sendiri, guna perkataan mudah: **is above**, **is below**, **is between**, dan **moved more than (up or down)** untuk nilai yang boleh negatif. Nilai yang tak masuk akal, macam RSI 150 atau julat yang nilai rendah lebih tinggi dari nilai tinggi, akan keluar mesej dan tak boleh save.

Timeframe setiap condition boleh jadi **Selected timeframe** (ikut default, 1h) atau tetap pada satu timeframe. Bila tetapkan timeframe, korang boleh gabung banyak timeframe: guna **timeframe besar untuk arah** dan **timeframe kecil untuk timing**.

- Price above EMA 200 on **4h** AND RSI just crossed above 50 on **1h**: uptrend, dan momentum baru pusing naik.
- SuperTrend bullish on **1d** AND Stoch RSI turning up on **1h**: uptrend harian, masuk ikut timing jangka pendek.
- Bollinger squeeze on **4h** AND Market positioning: New longs on **1h**: market tengah mampat dan long baru mula masuk.

## 3.3 Nombor untuk setiap timeframe

Sesetengah pilihan berubah ikut timeframe, sebab naik 3% dalam 5 minit tu besar, tapi dalam sehari biasa je.

| Timeframe | Big move (±) | Price jump | OI naik (kecil) | OI naik (sederhana) | OI spike (besar) | OI turun | Trend EMA | Tempoh "Just crossed" |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5m | 1% | 2% | 0.5% | 1% | 1.5% | −1% | 200 | 3 candle |
| 15m | 1.5% | 3% | 1% | 1.5% | 2% | −1% | 200 | 3 candle |
| 1h | 3% | 5% | 2% | 3% | 4% | −2% | 200 | 3 candle |
| 4h | 5% | 8% | 3% | 5% | 7% | −3% | 200 | 3 candle |
| 8h | 7% | 10% | 4% | 7% | 9% | −4% | 50 | 2 candle |
| 12h | 8% | 12% | 4% | 8% | 11% | −4% | 50 | 2 candle |
| 1d | 10% | 15% | 5% | 10% | 15% | −5% | 50 | 2 candle |

Pilihan ATR % ikut timeframe:

| Timeframe | Calm (bawah) | Active (atas) | Very volatile (atas) |
| --- | --- | --- | --- |
| 5m | 0.2% | 0.4% | 0.9% |
| 15m | 0.35% | 0.75% | 1.5% |
| 1h | 0.7% | 1.5% | 3% |
| 4h | 1.4% | 3% | 6% |
| 8h | 2% | 4.2% | 8.5% |
| 12h | 2.4% | 5.2% | 10% |
| 1d | 3.5% | 7% | 15% |

Strategy built-in guna nombor ni: "trend EMA" ialah EMA 200 untuk 5m hingga 4h dan EMA 50 untuk 8h hingga 1d; "OI naik" guna paras sederhana; OI Spike dan Overheated longs guna paras besar; Big Movers guna Big move; Fake pump warning guna Price jump dan OI turun.

## 3.4 Column lain

| Column | Apa maksudnya |
| --- | --- |
| **CHG $ (period)** | Perubahan harga dalam dollar untuk tempoh tu. |
| **OI CHG $ (period)** | Perubahan nilai Open Interest dalam USD. |
| **VOL Δ (period)** | Volume tempoh ni tolak volume tempoh sebelum. |
| **VOL CHG % (period)** | Perubahan volume dalam % berbanding tempoh sebelum. |
| **BTC CORR (period)** | Berapa rapat coin ni bergerak ikut BTC, dari −1 (terbalik) hingga +1 (sama). Dekat 0 = gerak sendiri. Perlukan history yang cukup. |

## 3.5 Cara data berfungsi

Page refresh lebih kurang setiap **30 saat**, tapi condition indicator hanya berubah bila candle tutup. Harga dan funding adalah live. RSI, EMA dan indicator lain guna candle yang dah tutup. **Updated at** tunjuk bila candle terakhir tutup.

Dash atau **N/A** maksudnya data tengah loading, coin tu baru listing dan history belum cukup, atau exchange tak bagi data tu. Data yang takde takkan lepas mana-mana condition.

Bukan semua exchange bagi semua data. Sokongan sekarang:

| Data | Binance | Bybit | Gate |
| --- | --- | --- | --- |
| Taker buy ratio | Ada | Takde | Takde |
| Long/short ratio | Ada | Takde | Takde |
| Strategy Volume breakout | Penuh | Jalan tanpa check taker buy | Jalan tanpa check taker buy |
| Open Interest, funding, premium | Futures je | Futures je | Futures je |

Table ni akan bertambah bila kami tambah exchange baru.

**Ketersediaan exchange:** sesetengah exchange tak terima pengguna dari semua negara. Guna VPN untuk elak sekatan ni selalunya langgar terms of service exchange, dan exchange boleh freeze akaun, termasuk duit dalam tu, bila dia detect. Check dulu exchange tu terima pengguna dari negara korang ke tak sebelum daftar dan deposit.
