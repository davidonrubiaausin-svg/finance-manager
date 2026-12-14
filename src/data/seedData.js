// Datos iniciales precargados de ejemplo ficticios (cartera demo, opciones y dividendos ficticios + serie simulada desde 01/01/2027)
export const INITIAL_SEED_DATA = {
  "meta": {
    "version": "1.0.0",
    "baseCurrency": "EUR",
    "displayCurrency": "EUR",
    "usdToEur": 0.92421,
    "fxOfficialDate": "2026-12-11",
    "fxSource": "BCE Oficial (12:00 CET)",
    "theme": "dark",
    "irpfOptionsRate": 0.21,
    "benchmarkHorizon": "2027",
    "incomeRefYear": "YTD"
  },
  "equities": [
    {
      "id": "eq-bn",
      "ticker": "BN",
      "name": "Brookfield Corporation",
      "sector": "Financiero y Gestión de Activos",
      "shares": 885,
      "avgPrice": 31.68,
      "currentPrice": 41.59,
      "prevCloseDate": "2026-12-11",
      "currency": "USD",
      "broker": "Interactive Brokers",
      "purchaseDate": null,
      "pre2027": true,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": null,
          "pre2027": true,
          "shares": 885,
          "price": 31.68,
          "currency": "USD",
          "broker": "Interactive Brokers"
        }
      ]
    },
    {
      "id": "eq-googl",
      "ticker": "GOOGL",
      "name": "Alphabet Inc.",
      "sector": "Tecnología y Comunicación",
      "shares": 200,
      "avgPrice": 170.88,
      "currentPrice": 268.85,
      "prevCloseDate": "2026-12-11",
      "currency": "USD",
      "broker": "Interactive Brokers",
      "purchaseDate": null,
      "pre2027": true,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": null,
          "pre2027": true,
          "shares": 200,
          "price": 170.88,
          "currency": "USD",
          "broker": "Interactive Brokers"
        }
      ]
    },
    {
      "id": "eq-bam",
      "ticker": "BAM",
      "name": "Brookfield Asset Management",
      "sector": "Financiero y Gestión de Activos",
      "shares": 600,
      "avgPrice": 46.2,
      "currentPrice": 51.21,
      "prevCloseDate": "2026-12-11",
      "currency": "USD",
      "broker": "Interactive Brokers",
      "purchaseDate": null,
      "pre2027": true,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": null,
          "pre2027": true,
          "shares": 600,
          "price": 46.2,
          "currency": "USD",
          "broker": "Interactive Brokers"
        }
      ]
    },
    {
      "id": "eq-mc",
      "ticker": "MC.PA",
      "name": "LVMH Moët Hennessy Louis Vuitton",
      "sector": "Consumo Discrecional y Lujo",
      "shares": 44,
      "avgPrice": 385.75,
      "currentPrice": 386.7,
      "prevCloseDate": "2026-12-11",
      "currency": "EUR",
      "broker": "DEGIRO",
      "purchaseDate": null,
      "pre2027": true,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": null,
          "pre2027": true,
          "shares": 44,
          "price": 385.75,
          "currency": "EUR",
          "broker": "DEGIRO"
        }
      ]
    },
    {
      "id": "eq-rms",
      "ticker": "RMS.PA",
      "name": "Hermès International SCA",
      "sector": "Consumo Discrecional y Lujo",
      "shares": 10,
      "avgPrice": 1274,
      "currentPrice": 1214,
      "prevCloseDate": "2026-12-11",
      "currency": "EUR",
      "broker": "DEGIRO",
      "purchaseDate": null,
      "pre2027": true,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": null,
          "pre2027": true,
          "shares": 10,
          "price": 1274,
          "currency": "EUR",
          "broker": "DEGIRO"
        }
      ]
    },
    {
      "id": "eq-msft",
      "ticker": "MSFT",
      "name": "Microsoft Corporation",
      "sector": "Tecnología y Software",
      "shares": 35,
      "avgPrice": 412.5,
      "currentPrice": 439.91,
      "prevCloseDate": "2026-12-11",
      "currency": "USD",
      "broker": "Interactive Brokers",
      "purchaseDate": "2027-02-10",
      "pre2027": false,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": "2027-02-10",
          "pre2027": false,
          "shares": 35,
          "price": 412.5,
          "currency": "USD",
          "broker": "Interactive Brokers"
        }
      ]
    },
    {
      "id": "eq-asml",
      "ticker": "ASML.AS",
      "name": "ASML Holding N.V.",
      "sector": "Semiconductores",
      "shares": 18,
      "avgPrice": 665,
      "currentPrice": 1214.8,
      "prevCloseDate": "2026-12-11",
      "currency": "EUR",
      "broker": "DEGIRO",
      "purchaseDate": "2027-01-18",
      "pre2027": false,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": "2027-01-18",
          "pre2027": false,
          "shares": 18,
          "price": 665,
          "currency": "EUR",
          "broker": "DEGIRO"
        }
      ]
    },
    {
      "id": "eq-plx",
      "ticker": "PLX.PA",
      "name": "Pluxee N.V.",
      "sector": "Servicios Empresariales",
      "shares": 400,
      "avgPrice": 11.9,
      "currentPrice": 12.32,
      "prevCloseDate": "2026-12-11",
      "currency": "EUR",
      "broker": "Interactive Brokers",
      "purchaseDate": null,
      "pre2027": true,
      "realizedPnlLocal": 0,
      "lots": [
        {
          "date": null,
          "pre2027": true,
          "shares": 400,
          "price": 11.9,
          "currency": "EUR",
          "broker": "Interactive Brokers"
        }
      ]
    }
  ],
  "bitcoin": {
    "spotEur": 44945.77,
    "spotHourTs": "2026-12-13T06:00:00.000Z",
    "spotSource": "Coinbase Exchange (Vela 1h)",
    "transactions": [
      {
        "id": "btc-1",
        "type": "BUY",
        "date": null,
        "pre2027": true,
        "amountBtc": 0.45,
        "unitPrice": 42800,
        "currency": "EUR",
        "fxToEur": 1,
        "fee": 28.5,
        "custody": "Cold Wallet (Ledger)",
        "notes": "Acumulación principal largo plazo"
      },
      {
        "id": "btc-2",
        "type": "BUY",
        "date": null,
        "pre2027": true,
        "amountBtc": 0.3,
        "unitPrice": 61500,
        "currency": "USD",
        "fxToEur": 0.92,
        "fee": 22,
        "custody": "Kraken Pro",
        "notes": "Compra en corrección en USD"
      },
      {
        "id": "btc-3",
        "type": "SELL",
        "date": "2027-02-14",
        "pre2027": false,
        "amountBtc": 0.1,
        "unitPrice": 88200,
        "currency": "EUR",
        "fxToEur": 1,
        "fee": 15,
        "custody": "Kraken Pro",
        "notes": "Toma parcial de beneficios"
      },
      {
        "id": "btc-4",
        "type": "BUY",
        "date": "2027-03-22",
        "pre2027": false,
        "amountBtc": 0.2,
        "unitPrice": 81400,
        "currency": "EUR",
        "fxToEur": 1,
        "fee": 24,
        "custody": "Cold Wallet (Ledger)",
        "notes": "Recompra en soporte técnico"
      }
    ]
  },
  "liquidity": [
    {
      "id": "cash-ib-usd",
      "broker": "Interactive Brokers",
      "accountName": "Cuenta Margen — Efectivo USD",
      "currency": "USD",
      "balance": 28500,
      "apy": 3.85,
      "lastUpdated": "2026-12-11",
      "notes": "Colateral manual en USD (independiente de opciones)"
    },
    {
      "id": "cash-ib-eur",
      "broker": "Interactive Brokers",
      "accountName": "Cuenta Margen — Efectivo EUR",
      "currency": "EUR",
      "balance": 11200,
      "apy": 2.6,
      "lastUpdated": "2026-12-11",
      "notes": "Liquidez operativa EUR"
    },
    {
      "id": "cash-degiro-eur",
      "broker": "DEGIRO",
      "accountName": "Cuenta Efectivo Flatex",
      "currency": "EUR",
      "balance": 4650,
      "apy": 0,
      "lastUpdated": "2026-12-05",
      "notes": "Efectivo disponible acciones europeas"
    },
    {
      "id": "cash-myinv-eur",
      "broker": "MyInvestor",
      "accountName": "Cuenta Remunerada / Reserva",
      "currency": "EUR",
      "balance": 18500,
      "apy": 2.75,
      "lastUpdated": "2026-12-01",
      "notes": "Fondo de reserva y liquidez estratégica"
    }
  ],
  "options": {
    "lastUploadName": "Option_Tracker_Demo.xlsx (Ejemplo)",
    "lastUploadAt": "2026-12-14",
    "currency": "USD",
    "columns": [
      [
        "B",
        "Open date"
      ],
      [
        "C",
        "Ticker"
      ],
      [
        "D",
        "Ticker Name"
      ],
      [
        "E",
        "Strategy"
      ],
      [
        "F",
        "Call / Put"
      ],
      [
        "G",
        "Buy / Sell"
      ],
      [
        "H",
        "Expiration Date"
      ],
      [
        "I",
        "Premium"
      ],
      [
        "J",
        "Fees"
      ],
      [
        "K",
        "Strike"
      ],
      [
        "L",
        "Qty"
      ],
      [
        "M",
        "Entry Yield"
      ],
      [
        "N",
        "Entry Anualizated Return"
      ],
      [
        "O",
        "Days to Maturity\n(θ ind.)"
      ],
      [
        "P",
        "Days from Open to Expiration"
      ],
      [
        "Q",
        "Spot"
      ],
      [
        "R",
        "Multip"
      ],
      [
        "S",
        "Moneyness at entry"
      ],
      [
        "T",
        "Status"
      ],
      [
        "U",
        "Date Closing"
      ],
      [
        "V",
        "Total closing cost"
      ],
      [
        "W",
        "Credit"
      ],
      [
        "X",
        "Debit"
      ],
      [
        "Y",
        "Profit (Loss)"
      ],
      [
        "Z",
        "Capital at risk"
      ],
      [
        "AA",
        "Capital at risk excl. Covered Calls"
      ],
      [
        "AB",
        "Yield"
      ],
      [
        "AC",
        "Days Held"
      ],
      [
        "AD",
        "Anualizated Return"
      ],
      [
        "AE",
        "Comment"
      ],
      [
        "AI",
        "Date of Assignment"
      ],
      [
        "AJ",
        "Ticker"
      ],
      [
        "AK",
        "Ticker Name"
      ],
      [
        "AL",
        "Number of Shares"
      ],
      [
        "AM",
        "Assignment Price"
      ],
      [
        "AN",
        "Total Assignment Cost"
      ],
      [
        "AO",
        "Called Date"
      ],
      [
        "AP",
        "Closing Price"
      ],
      [
        "AQ",
        "Total Closing Price"
      ],
      [
        "AR",
        "Current Stock Price"
      ],
      [
        "AS",
        "P&L"
      ]
    ],
    "rows": [
      {
        "B": "2026-09-10",
        "C": "MSFT",
        "D": "Microsoft Corp.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-10-16",
        "I": 4.2,
        "J": -1.15,
        "K": 400,
        "L": 1,
        "M": 0.0105,
        "N": 0.1065,
        "O": "Expired",
        "P": 36,
        "Q": 422.5,
        "R": 100,
        "S": 0.0532,
        "T": null,
        "U": "2026-10-16",
        "V": null,
        "W": 420,
        "X": -1.15,
        "Y": 418.85,
        "Z": 39580,
        "AA": 39580,
        "AB": 0.0106,
        "AC": 36,
        "AD": 0.1073,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-09-18",
        "C": "AAPL",
        "D": "Apple Inc.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-10-16",
        "I": 2.65,
        "J": -1.1,
        "K": 215,
        "L": 2,
        "M": 0.0123,
        "N": 0.1604,
        "O": "Closed",
        "P": 28,
        "Q": 226.4,
        "R": 100,
        "S": 0.0504,
        "T": null,
        "U": "2026-10-08",
        "V": 0.45,
        "W": 530,
        "X": -91.1,
        "Y": 438.9,
        "Z": 42470,
        "AA": 42470,
        "AB": 0.0103,
        "AC": 20,
        "AD": 0.1886,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-10-02",
        "C": "GOOGL",
        "D": "Alphabet Inc.",
        "E": "Covered Call",
        "F": "Call",
        "G": "Sell",
        "H": "2026-11-06",
        "I": 3.1,
        "J": -1.2,
        "K": 195,
        "L": 2,
        "M": 0.0159,
        "N": 0.1658,
        "O": "Expired",
        "P": 35,
        "Q": 184.2,
        "R": 100,
        "S": 0.0586,
        "T": null,
        "U": "2026-11-06",
        "V": null,
        "W": 620,
        "X": -1.2,
        "Y": 618.8,
        "Z": 38380,
        "AA": null,
        "AB": 0.0161,
        "AC": 35,
        "AD": 0.1681,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-10-12",
        "C": "AMZN",
        "D": "Amazon.com Inc.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-11-20",
        "I": 3.85,
        "J": -1.08,
        "K": 190,
        "L": 1,
        "M": 0.0203,
        "N": 0.1897,
        "O": "Closed",
        "P": 39,
        "Q": 201.3,
        "R": 100,
        "S": 0.0561,
        "T": null,
        "U": "2026-11-05",
        "V": 0.7,
        "W": 385,
        "X": -71.08,
        "Y": 313.92,
        "Z": 18615,
        "AA": 18615,
        "AB": 0.0169,
        "AC": 24,
        "AD": 0.2564,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-10-20",
        "C": "JPM",
        "D": "JPMorgan Chase & Co.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-11-20",
        "I": 2.15,
        "J": -1.05,
        "K": 220,
        "L": 1,
        "M": 0.0098,
        "N": 0.1151,
        "O": "Expired",
        "P": 31,
        "Q": 231.8,
        "R": 100,
        "S": 0.0509,
        "T": null,
        "U": "2026-11-20",
        "V": null,
        "W": 215,
        "X": -1.05,
        "Y": 213.95,
        "Z": 21785,
        "AA": 21785,
        "AB": 0.0098,
        "AC": 31,
        "AD": 0.1156,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-10-27",
        "C": "META",
        "D": "Meta Platforms Inc.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-11-20",
        "I": 5.4,
        "J": -1.3,
        "K": 540,
        "L": 1,
        "M": 0.01,
        "N": 0.1521,
        "O": "Closed",
        "P": 24,
        "Q": 568,
        "R": 100,
        "S": 0.0493,
        "T": null,
        "U": "2026-11-12",
        "V": 6.1,
        "W": 540,
        "X": -611.3,
        "Y": -71.3,
        "Z": 53460,
        "AA": 53460,
        "AB": -0.0013,
        "AC": 16,
        "AD": -0.0304,
        "AE": "Cierre defensivo por volatilidad",
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-11-04",
        "C": "MSFT",
        "D": "Microsoft Corp.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-12-04",
        "I": 3.95,
        "J": -1.12,
        "K": 410,
        "L": 1,
        "M": 0.0096,
        "N": 0.1172,
        "O": "Expired",
        "P": 30,
        "Q": 431.4,
        "R": 100,
        "S": 0.0496,
        "T": null,
        "U": "2026-12-04",
        "V": null,
        "W": 395,
        "X": -1.12,
        "Y": 393.88,
        "Z": 40605,
        "AA": 40605,
        "AB": 0.0097,
        "AC": 30,
        "AD": 0.118,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-11-10",
        "C": "AAPL",
        "D": "Apple Inc.",
        "E": "Covered Call",
        "F": "Call",
        "G": "Sell",
        "H": "2026-12-11",
        "I": 1.9,
        "J": -1.05,
        "K": 240,
        "L": 2,
        "M": 0.0079,
        "N": 0.0932,
        "O": "Expired",
        "P": 31,
        "Q": 229.1,
        "R": 100,
        "S": 0.0476,
        "T": null,
        "U": "2026-12-11",
        "V": null,
        "W": 380,
        "X": -1.05,
        "Y": 378.95,
        "Z": 47620,
        "AA": null,
        "AB": 0.008,
        "AC": 31,
        "AD": 0.0937,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-11-18",
        "C": "GOOGL",
        "D": "Alphabet Inc.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-12-11",
        "I": 2.35,
        "J": -1.1,
        "K": 180,
        "L": 2,
        "M": 0.0131,
        "N": 0.2072,
        "O": "Closed",
        "P": 23,
        "Q": 191.5,
        "R": 100,
        "S": 0.0601,
        "T": null,
        "U": "2026-12-04",
        "V": 0.35,
        "W": 470,
        "X": -71.1,
        "Y": 398.9,
        "Z": 35530,
        "AA": 35530,
        "AB": 0.0112,
        "AC": 16,
        "AD": 0.2561,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-11-24",
        "C": "AAPL",
        "D": "Apple Inc.",
        "E": "Covered Call",
        "F": "Call",
        "G": "Sell",
        "H": "2026-12-19",
        "I": 1.45,
        "J": -1.04,
        "K": 245,
        "L": 2,
        "M": 0.0059,
        "N": 0.0864,
        "O": 5,
        "P": 25,
        "Q": 234.8,
        "R": 100,
        "S": 0.0434,
        "T": null,
        "U": null,
        "V": null,
        "W": 290,
        "X": -1.04,
        "Y": 288.96,
        "Z": 48710,
        "AA": null,
        "AB": 0.0059,
        "AC": null,
        "AD": null,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-11-26",
        "C": "MSFT",
        "D": "Microsoft Corp.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2026-12-26",
        "I": 3.4,
        "J": -1.1,
        "K": 415,
        "L": 1,
        "M": 0.0082,
        "N": 0.0997,
        "O": 12,
        "P": 30,
        "Q": 438.2,
        "R": 100,
        "S": 0.0529,
        "T": null,
        "U": null,
        "V": null,
        "W": 340,
        "X": -1.1,
        "Y": 338.9,
        "Z": 41160,
        "AA": 41160,
        "AB": 0.0082,
        "AC": null,
        "AD": null,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-12-02",
        "C": "AMZN",
        "D": "Amazon.com Inc.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2027-01-11",
        "I": 4.1,
        "J": -1.15,
        "K": 195,
        "L": 2,
        "M": 0.021,
        "N": 0.1918,
        "O": 28,
        "P": 40,
        "Q": 207.9,
        "R": 100,
        "S": 0.062,
        "T": null,
        "U": null,
        "V": null,
        "W": 820,
        "X": -1.15,
        "Y": 818.85,
        "Z": 38180,
        "AA": 38180,
        "AB": 0.0214,
        "AC": null,
        "AD": null,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-12-05",
        "C": "JPM",
        "D": "JPMorgan Chase & Co.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2027-02-17",
        "I": 4.65,
        "J": -1.08,
        "K": 225,
        "L": 1,
        "M": 0.0207,
        "N": 0.102,
        "O": 65,
        "P": 74,
        "Q": 239.4,
        "R": 100,
        "S": 0.0602,
        "T": null,
        "U": null,
        "V": null,
        "W": 465,
        "X": -1.08,
        "Y": 463.92,
        "Z": 22035,
        "AA": 22035,
        "AB": 0.0211,
        "AC": null,
        "AD": null,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      },
      {
        "B": "2026-12-08",
        "C": "GOOGL",
        "D": "Alphabet Inc.",
        "E": "Short Put",
        "F": "Put",
        "G": "Sell",
        "H": "2027-04-11",
        "I": 6.8,
        "J": -1.12,
        "K": 185,
        "L": 1,
        "M": 0.0368,
        "N": 0.1082,
        "O": 118,
        "P": 124,
        "Q": 198.6,
        "R": 100,
        "S": 0.0685,
        "T": null,
        "U": null,
        "V": null,
        "W": 680,
        "X": -1.12,
        "Y": 678.88,
        "Z": 17820,
        "AA": 17820,
        "AB": 0.0381,
        "AC": null,
        "AD": null,
        "AE": null,
        "AI": null,
        "AJ": null,
        "AK": null,
        "AL": null,
        "AM": null,
        "AN": null,
        "AO": null,
        "AP": null,
        "AQ": null,
        "AR": null,
        "AS": null
      }
    ]
  },
  "dividends": {
    "lastUploadName": "Dividend_Tracker_Demo.xlsx (Ejemplo)",
    "lastUploadAt": "2026-12-14",
    "columns": [
      [
        "B",
        "Ticker"
      ],
      [
        "C",
        "Company Name"
      ],
      [
        "D",
        "In Portfolio"
      ],
      [
        "E",
        "Broker"
      ],
      [
        "F",
        "Dividend Type"
      ],
      [
        "G",
        "Shares"
      ],
      [
        "H",
        "Avg. Purchase Price"
      ],
      [
        "I",
        "Ex-Dividend Date"
      ],
      [
        "J",
        "Payment Date"
      ],
      [
        "K",
        "Dividend Stage"
      ],
      [
        "L",
        "Confirmation"
      ],
      [
        "M",
        "Currency"
      ],
      [
        "N",
        "Dividend per Share"
      ],
      [
        "O",
        "Gross Dividend (Local)"
      ],
      [
        "P",
        "Origin Withholding (%)"
      ],
      [
        "Q",
        "Origin Withholding (Local)"
      ],
      [
        "R",
        "Destination Withholding (Local)"
      ],
      [
        "S",
        "Net Dividend (Local)"
      ],
      [
        "T",
        "FX Rate (to EUR)"
      ],
      [
        "U",
        "Gross Dividend (€)"
      ],
      [
        "V",
        "Origin Withholding (€)"
      ],
      [
        "W",
        "Net Dividend (€)"
      ],
      [
        "X",
        "Yield on Cost (YoC %)"
      ],
      [
        "Y",
        "Source"
      ],
      [
        "Z",
        "Comments"
      ]
    ],
    "rows": [
      {
        "B": "MC.PA",
        "C": "LVMH Moet Hennessy (Demo)",
        "D": "Yes",
        "E": "DEGIRO",
        "F": "Ordinary",
        "G": 40,
        "H": 610,
        "I": "2026-12-01",
        "J": "2026-12-04",
        "K": "Paid",
        "L": "Official",
        "M": "EUR",
        "N": 5.5,
        "O": 220,
        "P": 0.25,
        "Q": 55,
        "R": 0,
        "S": 165,
        "T": 1,
        "U": 220,
        "V": 55,
        "W": 165,
        "X": 0.009,
        "Y": "Ejemplo precargado",
        "Z": "Dividendo a cuenta ficticio de demostración"
      },
      {
        "B": "IBE.MC",
        "C": "Iberdrola S.A. (Demo)",
        "D": "Yes",
        "E": "MyInvestor",
        "F": "Ordinary",
        "G": 500,
        "H": 11.4,
        "I": "2026-12-08",
        "J": "2026-12-22",
        "K": "Ex-Div Passed (Awaiting Pay)",
        "L": "Official",
        "M": "EUR",
        "N": 0.35,
        "O": 175,
        "P": 0.19,
        "Q": 33.25,
        "R": 0,
        "S": 141.75,
        "T": 1,
        "U": 175,
        "V": 33.25,
        "W": 141.75,
        "X": 0.0307,
        "Y": "Ejemplo precargado",
        "Z": "Dividendo semestral ficticio de demostración"
      },
      {
        "B": "MSFT",
        "C": "Microsoft Corp. (Demo)",
        "D": "Yes",
        "E": "Interactive Brokers",
        "F": "Ordinary",
        "G": 120,
        "H": 365,
        "I": "2026-11-19",
        "J": "2026-12-10",
        "K": "Paid",
        "L": "Official",
        "M": "USD",
        "N": 0.91,
        "O": 109.2,
        "P": 0.15,
        "Q": 16.38,
        "R": 0,
        "S": 92.82,
        "T": 0.9242,
        "U": 100.92,
        "V": 15.14,
        "W": 85.78,
        "X": 0.0025,
        "Y": "Ejemplo precargado",
        "Z": "Dividendo trimestral Q4 ficticio (W-8BEN 15%)"
      },
      {
        "B": "ASML.AS",
        "C": "ASML Holding N.V. (Demo)",
        "D": "Yes",
        "E": "DEGIRO",
        "F": "Ordinary",
        "G": 25,
        "H": 680,
        "I": "2026-11-02",
        "J": "2026-11-12",
        "K": "Paid",
        "L": "Official",
        "M": "EUR",
        "N": 2.9,
        "O": 72.5,
        "P": 0.15,
        "Q": 10.88,
        "R": 0,
        "S": 61.62,
        "T": 1,
        "U": 72.5,
        "V": 10.88,
        "W": 61.62,
        "X": 0.0043,
        "Y": "Ejemplo precargado",
        "Z": "Dividendo trimestral ficticio (Países Bajos 15%)"
      },
      {
        "B": "JNJ",
        "C": "Johnson & Johnson (Demo)",
        "D": "Yes",
        "E": "Interactive Brokers",
        "F": "Ordinary",
        "G": 55,
        "H": 154,
        "I": "2026-12-16",
        "J": "2026-12-29",
        "K": "Upcoming Ex-Div",
        "L": "Official",
        "M": "USD",
        "N": 1.3,
        "O": 71.5,
        "P": 0.15,
        "Q": 10.73,
        "R": 0,
        "S": 60.77,
        "T": 0.9242,
        "U": 66.08,
        "V": 9.91,
        "W": 56.17,
        "X": 0.0084,
        "Y": "Ejemplo precargado",
        "Z": "Dividendo trimestral ficticio pendiente de cobro"
      },
      {
        "B": "AAPL",
        "C": "Apple Inc. (Demo)",
        "D": "Yes",
        "E": "Interactive Brokers",
        "F": "Ordinary",
        "G": 180,
        "H": 178,
        "I": "2026-11-09",
        "J": "2026-11-14",
        "K": "Paid",
        "L": "Official",
        "M": "USD",
        "N": 0.26,
        "O": 46.8,
        "P": 0.15,
        "Q": 7.02,
        "R": 0,
        "S": 39.78,
        "T": 0.9242,
        "U": 43.25,
        "V": 6.49,
        "W": 36.76,
        "X": 0.0015,
        "Y": "Ejemplo precargado",
        "Z": "Dividendo trimestral ficticio de demostración"
      },
      {
        "B": "PG",
        "C": "Procter & Gamble (Watchlist)",
        "D": "No",
        "E": "Watchlist",
        "F": "Ordinary",
        "G": 0,
        "H": null,
        "I": "2026-12-18",
        "J": "2027-01-15",
        "K": "Upcoming Ex-Div",
        "L": "Official",
        "M": "USD",
        "N": 1.06,
        "O": 0,
        "P": 0.15,
        "Q": 0,
        "R": 0,
        "S": 0,
        "T": 0.9242,
        "U": 0,
        "V": 0,
        "W": 0,
        "X": 0,
        "Y": "Watchlist demo",
        "Z": "Excluido del cómputo por In Portfolio = No"
      },
      {
        "B": "KO",
        "C": "The Coca-Cola Company (Watchlist)",
        "D": "No",
        "E": "Watchlist",
        "F": "Ordinary",
        "G": 0,
        "H": null,
        "I": "2026-12-01",
        "J": "2026-12-15",
        "K": "Ex-Div Passed (Awaiting Pay)",
        "L": "Official",
        "M": "USD",
        "N": 0.51,
        "O": 0,
        "P": 0.15,
        "Q": 0,
        "R": 0,
        "S": 0,
        "T": 0.9242,
        "U": 0,
        "V": 0,
        "W": 0,
        "X": 0,
        "Y": "Watchlist demo",
        "Z": "Excluido del cómputo por In Portfolio = No"
      },
      {
        "B": "V",
        "C": "Visa Inc. (Watchlist)",
        "D": "No",
        "E": "Watchlist",
        "F": "Ordinary",
        "G": 0,
        "H": null,
        "I": "2026-11-12",
        "J": "2026-12-02",
        "K": "Paid",
        "L": "Official",
        "M": "USD",
        "N": 0.59,
        "O": 0,
        "P": 0.15,
        "Q": 0,
        "R": 0,
        "S": 0,
        "T": 0.9242,
        "U": 0,
        "V": 0,
        "W": 0,
        "X": 0,
        "Y": "Watchlist demo",
        "Z": "Excluido del cómputo por In Portfolio = No"
      },
      {
        "B": "NVDA",
        "C": "NVIDIA Corporation (Watchlist)",
        "D": "No",
        "E": "Watchlist",
        "F": "Ordinary",
        "G": 0,
        "H": null,
        "I": "2026-12-04",
        "J": "2026-12-26",
        "K": "Ex-Div Passed (Awaiting Pay)",
        "L": "Official",
        "M": "USD",
        "N": 0.01,
        "O": 0,
        "P": 0.15,
        "Q": 0,
        "R": 0,
        "S": 0,
        "T": 0.9242,
        "U": 0,
        "V": 0,
        "W": 0,
        "X": 0,
        "Y": "Watchlist demo",
        "Z": "Excluido del cómputo por In Portfolio = No"
      }
    ]
  },
  "cashFlows2027": [
    {
      "date": "2027-01-18",
      "amountEur": 11970,
      "note": "Aportación compra ASML.AS"
    },
    {
      "date": "2027-02-10",
      "amountEur": 13282.5,
      "note": "Aportación compra MSFT"
    },
    {
      "date": "2027-02-14",
      "amountEur": -8805,
      "note": "Retirada venta parcial BTC"
    }
  ],
  "performanceSeries": [
    {
      "date": "2027-01-01",
      "portfolio": 100,
      "equities": 100,
      "sp500": 100,
      "msciWorld": 100,
      "nasdaq100": 100
    },
    {
      "date": "2027-01-08",
      "portfolio": 101.0313,
      "equities": 100.7666,
      "sp500": 100.8493,
      "msciWorld": 101.4271,
      "nasdaq100": 101.4543
    },
    {
      "date": "2027-01-15",
      "portfolio": 101.634,
      "equities": 101.242,
      "sp500": 101.2343,
      "msciWorld": 101.8861,
      "nasdaq100": 102.0991
    },
    {
      "date": "2027-01-22",
      "portfolio": 101.6194,
      "equities": 102.1746,
      "sp500": 100.9153,
      "msciWorld": 102.1454,
      "nasdaq100": 102.8843
    },
    {
      "date": "2027-01-29",
      "portfolio": 103.807,
      "equities": 104.2982,
      "sp500": 103.4678,
      "msciWorld": 104.4857,
      "nasdaq100": 106.7201
    },
    {
      "date": "2027-02-05",
      "portfolio": 105.0916,
      "equities": 106.5478,
      "sp500": 105.8167,
      "msciWorld": 106.2618,
      "nasdaq100": 109.9082
    },
    {
      "date": "2027-02-12",
      "portfolio": 108.2368,
      "equities": 109.5823,
      "sp500": 108.0497,
      "msciWorld": 107.9784,
      "nasdaq100": 112.0191
    },
    {
      "date": "2027-02-19",
      "portfolio": 110.17,
      "equities": 111.6139,
      "sp500": 110.8252,
      "msciWorld": 109.8994,
      "nasdaq100": 115.4042
    },
    {
      "date": "2027-02-26",
      "portfolio": 109.4425,
      "equities": 109.6359,
      "sp500": 108.9233,
      "msciWorld": 107.5245,
      "nasdaq100": 113.1597
    },
    {
      "date": "2027-03-05",
      "portfolio": 109.0348,
      "equities": 108.8111,
      "sp500": 108.5916,
      "msciWorld": 106.3962,
      "nasdaq100": 111.624
    },
    {
      "date": "2027-03-12",
      "portfolio": 110.7613,
      "equities": 110.3462,
      "sp500": 109.805,
      "msciWorld": 107.2428,
      "nasdaq100": 112.9729
    },
    {
      "date": "2027-03-19",
      "portfolio": 105.6436,
      "equities": 104.4815,
      "sp500": 104.2402,
      "msciWorld": 102.7185,
      "nasdaq100": 105.6725
    },
    {
      "date": "2027-03-26",
      "portfolio": 102.5754,
      "equities": 100.804,
      "sp500": 101.0365,
      "msciWorld": 100.4671,
      "nasdaq100": 102.5767
    },
    {
      "date": "2027-04-02",
      "portfolio": 104.2352,
      "equities": 102.5353,
      "sp500": 103.0644,
      "msciWorld": 101.9626,
      "nasdaq100": 104.2561
    },
    {
      "date": "2027-04-09",
      "portfolio": 101.68,
      "equities": 99.8737,
      "sp500": 100.4795,
      "msciWorld": 99.3044,
      "nasdaq100": 101.3576
    },
    {
      "date": "2027-04-16",
      "portfolio": 101.4167,
      "equities": 100.002,
      "sp500": 100.0266,
      "msciWorld": 98.9136,
      "nasdaq100": 100.9239
    },
    {
      "date": "2027-04-23",
      "portfolio": 98.0577,
      "equities": 95.6572,
      "sp500": 97.2004,
      "msciWorld": 96.4062,
      "nasdaq100": 96.6707
    },
    {
      "date": "2027-04-30",
      "portfolio": 97.6237,
      "equities": 95.721,
      "sp500": 96.1325,
      "msciWorld": 95.1117,
      "nasdaq100": 94.5887
    },
    {
      "date": "2027-05-07",
      "portfolio": 98.9631,
      "equities": 97.3162,
      "sp500": 97.0697,
      "msciWorld": 95.292,
      "nasdaq100": 95.3797
    },
    {
      "date": "2027-05-14",
      "portfolio": 100.4821,
      "equities": 98.421,
      "sp500": 97.3411,
      "msciWorld": 95.1495,
      "nasdaq100": 97.4281
    },
    {
      "date": "2027-05-21",
      "portfolio": 99.9483,
      "equities": 97.6926,
      "sp500": 96.7312,
      "msciWorld": 94.2684,
      "nasdaq100": 97.3106
    },
    {
      "date": "2027-05-28",
      "portfolio": 98.7373,
      "equities": 96.4888,
      "sp500": 95.4558,
      "msciWorld": 92.8181,
      "nasdaq100": 95.6219
    },
    {
      "date": "2027-06-04",
      "portfolio": 102.5313,
      "equities": 99.7599,
      "sp500": 97.5017,
      "msciWorld": 94.7387,
      "nasdaq100": 99.7255
    },
    {
      "date": "2027-06-11",
      "portfolio": 104.1072,
      "equities": 101.4462,
      "sp500": 98.7847,
      "msciWorld": 96.2845,
      "nasdaq100": 101.748
    },
    {
      "date": "2027-06-18",
      "portfolio": 102.5856,
      "equities": 98.8594,
      "sp500": 97.7725,
      "msciWorld": 95.3138,
      "nasdaq100": 100.4347
    },
    {
      "date": "2027-06-25",
      "portfolio": 103.8318,
      "equities": 100.239,
      "sp500": 99.365,
      "msciWorld": 97.1022,
      "nasdaq100": 102.1082
    },
    {
      "date": "2027-07-02",
      "portfolio": 103.4621,
      "equities": 100.3089,
      "sp500": 98.923,
      "msciWorld": 97.1848,
      "nasdaq100": 100.1383
    },
    {
      "date": "2027-07-09",
      "portfolio": 102.2173,
      "equities": 98.8088,
      "sp500": 98.2494,
      "msciWorld": 96.5468,
      "nasdaq100": 99.0437
    },
    {
      "date": "2027-07-16",
      "portfolio": 102.1201,
      "equities": 99.1518,
      "sp500": 96.9178,
      "msciWorld": 95.6995,
      "nasdaq100": 98.2675
    },
    {
      "date": "2027-07-23",
      "portfolio": 103.6386,
      "equities": 101.4527,
      "sp500": 98.7732,
      "msciWorld": 97.2982,
      "nasdaq100": 101.2477
    },
    {
      "date": "2027-07-30",
      "portfolio": 101.3289,
      "equities": 99.496,
      "sp500": 96.9792,
      "msciWorld": 95.9111,
      "nasdaq100": 100.274
    },
    {
      "date": "2027-08-06",
      "portfolio": 103.2949,
      "equities": 101.0597,
      "sp500": 97.8983,
      "msciWorld": 97.8404,
      "nasdaq100": 102.2976
    },
    {
      "date": "2027-08-13",
      "portfolio": 101.3001,
      "equities": 98.3686,
      "sp500": 95.2672,
      "msciWorld": 95.2563,
      "nasdaq100": 98.7769
    },
    {
      "date": "2027-08-20",
      "portfolio": 103.8769,
      "equities": 101.0028,
      "sp500": 97.3427,
      "msciWorld": 97.3155,
      "nasdaq100": 100.7024
    },
    {
      "date": "2027-08-27",
      "portfolio": 104.975,
      "equities": 102.7289,
      "sp500": 98.8591,
      "msciWorld": 98.4139,
      "nasdaq100": 102.0938
    },
    {
      "date": "2027-09-03",
      "portfolio": 105.4111,
      "equities": 103.0533,
      "sp500": 98.8119,
      "msciWorld": 98.8013,
      "nasdaq100": 102.8534
    },
    {
      "date": "2027-09-10",
      "portfolio": 107.4615,
      "equities": 105.0104,
      "sp500": 101.6242,
      "msciWorld": 100.7468,
      "nasdaq100": 105.8992
    },
    {
      "date": "2027-09-17",
      "portfolio": 109.095,
      "equities": 107.3941,
      "sp500": 103.1045,
      "msciWorld": 102.4799,
      "nasdaq100": 108.054
    },
    {
      "date": "2027-09-24",
      "portfolio": 109.2707,
      "equities": 107.568,
      "sp500": 102.9315,
      "msciWorld": 101.9755,
      "nasdaq100": 107.862
    },
    {
      "date": "2027-10-01",
      "portfolio": 109.2,
      "equities": 108.2473,
      "sp500": 103.9975,
      "msciWorld": 102.5875,
      "nasdaq100": 109.2436
    },
    {
      "date": "2027-10-08",
      "portfolio": 109.3036,
      "equities": 108.6995,
      "sp500": 104.6803,
      "msciWorld": 103.2293,
      "nasdaq100": 111.6859
    },
    {
      "date": "2027-10-15",
      "portfolio": 108.6508,
      "equities": 106.8624,
      "sp500": 102.9852,
      "msciWorld": 101.3964,
      "nasdaq100": 109.706
    },
    {
      "date": "2027-10-22",
      "portfolio": 106.4983,
      "equities": 104.8216,
      "sp500": 100.433,
      "msciWorld": 99.6468,
      "nasdaq100": 107.2639
    },
    {
      "date": "2027-10-29",
      "portfolio": 106.0545,
      "equities": 104.4587,
      "sp500": 99.0845,
      "msciWorld": 98.7976,
      "nasdaq100": 105.443
    },
    {
      "date": "2027-11-05",
      "portfolio": 105.9648,
      "equities": 103.8404,
      "sp500": 99.585,
      "msciWorld": 98.9341,
      "nasdaq100": 105.3763
    },
    {
      "date": "2027-11-12",
      "portfolio": 106.1229,
      "equities": 103.8039,
      "sp500": 99.0723,
      "msciWorld": 98.1755,
      "nasdaq100": 105.9873
    },
    {
      "date": "2027-11-19",
      "portfolio": 106.6749,
      "equities": 104.1252,
      "sp500": 98.2991,
      "msciWorld": 97.4388,
      "nasdaq100": 104.1634
    },
    {
      "date": "2027-11-26",
      "portfolio": 107.6881,
      "equities": 105.7033,
      "sp500": 100.6028,
      "msciWorld": 98.0344,
      "nasdaq100": 105.8709
    },
    {
      "date": "2027-12-03",
      "portfolio": 110.4718,
      "equities": 108.1271,
      "sp500": 101.2028,
      "msciWorld": 99.1374,
      "nasdaq100": 108.9115
    },
    {
      "date": "2027-12-10",
      "portfolio": 112.3199,
      "equities": 110.97,
      "sp500": 103.1527,
      "msciWorld": 100.9018,
      "nasdaq100": 111.5689
    },
    {
      "date": "2027-12-17",
      "portfolio": 113.097,
      "equities": 111.1257,
      "sp500": 103.0935,
      "msciWorld": 101.7733,
      "nasdaq100": 112.0808
    },
    {
      "date": "2027-12-24",
      "portfolio": 113.8183,
      "equities": 111.7035,
      "sp500": 103.0652,
      "msciWorld": 101.6575,
      "nasdaq100": 111.6923
    },
    {
      "date": "2027-12-31",
      "portfolio": 113.0746,
      "equities": 110.3804,
      "sp500": 102.2474,
      "msciWorld": 100.5537,
      "nasdaq100": 109.7329
    },
    {
      "date": "2028-01-07",
      "portfolio": 112.688,
      "equities": 109.6702,
      "sp500": 101.3669,
      "msciWorld": 99.9142,
      "nasdaq100": 108.3379
    },
    {
      "date": "2028-01-14",
      "portfolio": 111.0113,
      "equities": 107.9232,
      "sp500": 99.6427,
      "msciWorld": 98.304,
      "nasdaq100": 105.5135
    },
    {
      "date": "2028-01-21",
      "portfolio": 112.0918,
      "equities": 109.4014,
      "sp500": 100.8836,
      "msciWorld": 99.4519,
      "nasdaq100": 107.977
    },
    {
      "date": "2028-01-28",
      "portfolio": 111.4143,
      "equities": 108.7119,
      "sp500": 101.4319,
      "msciWorld": 99.4092,
      "nasdaq100": 107.972
    },
    {
      "date": "2028-02-04",
      "portfolio": 109.3283,
      "equities": 105.6792,
      "sp500": 98.2755,
      "msciWorld": 97.0804,
      "nasdaq100": 105.6984
    },
    {
      "date": "2028-02-11",
      "portfolio": 110.4908,
      "equities": 106.3088,
      "sp500": 98.8899,
      "msciWorld": 97.6114,
      "nasdaq100": 105.8505
    },
    {
      "date": "2028-02-18",
      "portfolio": 109.8135,
      "equities": 105.2169,
      "sp500": 98.3166,
      "msciWorld": 96.4256,
      "nasdaq100": 105.3232
    },
    {
      "date": "2028-02-25",
      "portfolio": 107.6163,
      "equities": 103.3842,
      "sp500": 96.1155,
      "msciWorld": 94.5731,
      "nasdaq100": 102.6057
    },
    {
      "date": "2028-03-03",
      "portfolio": 105.8861,
      "equities": 101.5493,
      "sp500": 95.4612,
      "msciWorld": 93.676,
      "nasdaq100": 101.382
    },
    {
      "date": "2028-03-10",
      "portfolio": 105.6172,
      "equities": 102.469,
      "sp500": 95.9139,
      "msciWorld": 93.724,
      "nasdaq100": 101.8327
    },
    {
      "date": "2028-03-17",
      "portfolio": 103.3361,
      "equities": 100.0249,
      "sp500": 94.6797,
      "msciWorld": 92.3912,
      "nasdaq100": 100.5373
    },
    {
      "date": "2028-03-24",
      "portfolio": 102.7746,
      "equities": 99.0712,
      "sp500": 94.3547,
      "msciWorld": 91.9638,
      "nasdaq100": 100.8565
    },
    {
      "date": "2028-03-31",
      "portfolio": 105.8265,
      "equities": 102.1088,
      "sp500": 96.3039,
      "msciWorld": 94.0015,
      "nasdaq100": 103.017
    },
    {
      "date": "2028-04-07",
      "portfolio": 103.4764,
      "equities": 99.601,
      "sp500": 94.4299,
      "msciWorld": 92.0183,
      "nasdaq100": 99.3914
    },
    {
      "date": "2028-04-14",
      "portfolio": 102.5731,
      "equities": 98.4255,
      "sp500": 94.1972,
      "msciWorld": 91.8591,
      "nasdaq100": 99.7141
    },
    {
      "date": "2028-04-21",
      "portfolio": 101.9632,
      "equities": 97.9182,
      "sp500": 93.9102,
      "msciWorld": 91.1847,
      "nasdaq100": 99.7915
    },
    {
      "date": "2028-04-28",
      "portfolio": 100.3444,
      "equities": 95.9137,
      "sp500": 92.3955,
      "msciWorld": 90.0731,
      "nasdaq100": 98.075
    },
    {
      "date": "2028-05-05",
      "portfolio": 99.7208,
      "equities": 94.6962,
      "sp500": 91.7293,
      "msciWorld": 89.3952,
      "nasdaq100": 96.1898
    },
    {
      "date": "2028-05-12",
      "portfolio": 98.6637,
      "equities": 93.1044,
      "sp500": 90.6419,
      "msciWorld": 87.6216,
      "nasdaq100": 94.2392
    },
    {
      "date": "2028-05-19",
      "portfolio": 99.6914,
      "equities": 94.0348,
      "sp500": 92.085,
      "msciWorld": 89.175,
      "nasdaq100": 95.3021
    },
    {
      "date": "2028-05-26",
      "portfolio": 100.0177,
      "equities": 94.0495,
      "sp500": 92.2198,
      "msciWorld": 88.39,
      "nasdaq100": 94.6265
    },
    {
      "date": "2028-06-02",
      "portfolio": 96.987,
      "equities": 90.3812,
      "sp500": 89.0277,
      "msciWorld": 86.5104,
      "nasdaq100": 92.6379
    },
    {
      "date": "2028-06-09",
      "portfolio": 94.3887,
      "equities": 88.0501,
      "sp500": 86.7441,
      "msciWorld": 85.5876,
      "nasdaq100": 90.4098
    },
    {
      "date": "2028-06-16",
      "portfolio": 92.8497,
      "equities": 86.2708,
      "sp500": 85.1094,
      "msciWorld": 83.9876,
      "nasdaq100": 89.6581
    },
    {
      "date": "2028-06-23",
      "portfolio": 90.7711,
      "equities": 84.0206,
      "sp500": 82.1214,
      "msciWorld": 81.9986,
      "nasdaq100": 87.2343
    },
    {
      "date": "2028-06-30",
      "portfolio": 91.4037,
      "equities": 85.2525,
      "sp500": 82.6686,
      "msciWorld": 82.5333,
      "nasdaq100": 87.8786
    },
    {
      "date": "2028-07-07",
      "portfolio": 90.5056,
      "equities": 83.7288,
      "sp500": 80.427,
      "msciWorld": 81.0047,
      "nasdaq100": 86.0788
    },
    {
      "date": "2028-07-14",
      "portfolio": 88.9033,
      "equities": 81.8682,
      "sp500": 79.1692,
      "msciWorld": 79.373,
      "nasdaq100": 83.6402
    },
    {
      "date": "2028-07-21",
      "portfolio": 88.687,
      "equities": 81.7394,
      "sp500": 79.2019,
      "msciWorld": 79.1113,
      "nasdaq100": 83.7765
    },
    {
      "date": "2028-07-28",
      "portfolio": 85.327,
      "equities": 78.8528,
      "sp500": 77.1304,
      "msciWorld": 77.3277,
      "nasdaq100": 80.4264
    },
    {
      "date": "2028-08-04",
      "portfolio": 85.7958,
      "equities": 79.0196,
      "sp500": 77.1544,
      "msciWorld": 77.501,
      "nasdaq100": 81.4744
    },
    {
      "date": "2028-08-11",
      "portfolio": 87.4202,
      "equities": 80.1364,
      "sp500": 77.0894,
      "msciWorld": 77.1946,
      "nasdaq100": 81.893
    },
    {
      "date": "2028-08-18",
      "portfolio": 86.2308,
      "equities": 78.5334,
      "sp500": 75.505,
      "msciWorld": 75.8537,
      "nasdaq100": 80.4971
    },
    {
      "date": "2028-08-25",
      "portfolio": 86.6313,
      "equities": 78.3239,
      "sp500": 75.2722,
      "msciWorld": 75.3924,
      "nasdaq100": 80.1107
    },
    {
      "date": "2028-09-01",
      "portfolio": 86.9506,
      "equities": 78.787,
      "sp500": 75.3869,
      "msciWorld": 75.7557,
      "nasdaq100": 79.9897
    },
    {
      "date": "2028-09-08",
      "portfolio": 84.9712,
      "equities": 77.3799,
      "sp500": 75.3211,
      "msciWorld": 74.9932,
      "nasdaq100": 79.0312
    },
    {
      "date": "2028-09-15",
      "portfolio": 86.0756,
      "equities": 78.809,
      "sp500": 76.7978,
      "msciWorld": 76.5697,
      "nasdaq100": 80.9534
    },
    {
      "date": "2028-09-22",
      "portfolio": 85.5504,
      "equities": 78.6083,
      "sp500": 76.4331,
      "msciWorld": 76.1293,
      "nasdaq100": 80.1443
    },
    {
      "date": "2028-09-29",
      "portfolio": 85.2608,
      "equities": 77.9183,
      "sp500": 75.3661,
      "msciWorld": 75.6742,
      "nasdaq100": 79.8417
    },
    {
      "date": "2028-10-06",
      "portfolio": 85.7712,
      "equities": 78.1365,
      "sp500": 75.6181,
      "msciWorld": 75.8618,
      "nasdaq100": 80.389
    },
    {
      "date": "2028-10-13",
      "portfolio": 84.9424,
      "equities": 77.2759,
      "sp500": 74.7648,
      "msciWorld": 74.7188,
      "nasdaq100": 79.4924
    },
    {
      "date": "2028-10-20",
      "portfolio": 84.6449,
      "equities": 76.9613,
      "sp500": 74.7577,
      "msciWorld": 75.276,
      "nasdaq100": 79.8898
    },
    {
      "date": "2028-10-27",
      "portfolio": 86.4419,
      "equities": 78.7316,
      "sp500": 76.5351,
      "msciWorld": 77.3279,
      "nasdaq100": 82.4137
    },
    {
      "date": "2028-11-03",
      "portfolio": 87.1407,
      "equities": 79.3461,
      "sp500": 77.2903,
      "msciWorld": 77.6189,
      "nasdaq100": 82.0565
    },
    {
      "date": "2028-11-10",
      "portfolio": 87.878,
      "equities": 80.7128,
      "sp500": 78.1131,
      "msciWorld": 78.6296,
      "nasdaq100": 82.9567
    },
    {
      "date": "2028-11-17",
      "portfolio": 87.8055,
      "equities": 80.3353,
      "sp500": 77.2044,
      "msciWorld": 78.0789,
      "nasdaq100": 82.7366
    },
    {
      "date": "2028-11-24",
      "portfolio": 87.5912,
      "equities": 79.9078,
      "sp500": 77.3573,
      "msciWorld": 77.6025,
      "nasdaq100": 82.5161
    },
    {
      "date": "2028-12-01",
      "portfolio": 87.0962,
      "equities": 79.3039,
      "sp500": 77.3786,
      "msciWorld": 77.4208,
      "nasdaq100": 82.2691
    },
    {
      "date": "2028-12-08",
      "portfolio": 88.7915,
      "equities": 80.8436,
      "sp500": 78.8432,
      "msciWorld": 79.4629,
      "nasdaq100": 84.3585
    },
    {
      "date": "2028-12-15",
      "portfolio": 90.2949,
      "equities": 82.1748,
      "sp500": 79.8468,
      "msciWorld": 79.8576,
      "nasdaq100": 85.4967
    },
    {
      "date": "2028-12-22",
      "portfolio": 90.5244,
      "equities": 82.2969,
      "sp500": 80.065,
      "msciWorld": 80.2573,
      "nasdaq100": 86.9101
    },
    {
      "date": "2028-12-29",
      "portfolio": 92.7717,
      "equities": 84.6464,
      "sp500": 82.3734,
      "msciWorld": 82.2503,
      "nasdaq100": 88.9628
    },
    {
      "date": "2029-01-05",
      "portfolio": 94.4492,
      "equities": 85.6911,
      "sp500": 84.0294,
      "msciWorld": 83.1892,
      "nasdaq100": 90.7279
    },
    {
      "date": "2029-01-12",
      "portfolio": 93.2042,
      "equities": 83.797,
      "sp500": 83.4184,
      "msciWorld": 82.5775,
      "nasdaq100": 89.5522
    },
    {
      "date": "2029-01-19",
      "portfolio": 92.559,
      "equities": 82.8717,
      "sp500": 82.3775,
      "msciWorld": 81.6253,
      "nasdaq100": 88.7674
    },
    {
      "date": "2029-01-26",
      "portfolio": 92.7404,
      "equities": 83.0269,
      "sp500": 82.1197,
      "msciWorld": 81.9948,
      "nasdaq100": 88.2116
    },
    {
      "date": "2029-02-02",
      "portfolio": 94.4983,
      "equities": 85.1556,
      "sp500": 83.3436,
      "msciWorld": 83.2444,
      "nasdaq100": 89.5026
    },
    {
      "date": "2029-02-09",
      "portfolio": 93.8766,
      "equities": 84.3628,
      "sp500": 82.9281,
      "msciWorld": 83.056,
      "nasdaq100": 88.8638
    },
    {
      "date": "2029-02-16",
      "portfolio": 95.579,
      "equities": 85.7647,
      "sp500": 84.2595,
      "msciWorld": 84.4728,
      "nasdaq100": 89.9617
    },
    {
      "date": "2029-02-23",
      "portfolio": 94.9257,
      "equities": 84.68,
      "sp500": 83.5088,
      "msciWorld": 83.7317,
      "nasdaq100": 89.9223
    },
    {
      "date": "2029-03-02",
      "portfolio": 97.2236,
      "equities": 87.084,
      "sp500": 85.6076,
      "msciWorld": 85.9012,
      "nasdaq100": 92.146
    },
    {
      "date": "2029-03-09",
      "portfolio": 99.7756,
      "equities": 88.6216,
      "sp500": 86.8613,
      "msciWorld": 87.181,
      "nasdaq100": 94.0989
    },
    {
      "date": "2029-03-16",
      "portfolio": 98.8749,
      "equities": 88.504,
      "sp500": 85.6655,
      "msciWorld": 86.0126,
      "nasdaq100": 92.1331
    },
    {
      "date": "2029-03-23",
      "portfolio": 101.8715,
      "equities": 91.6173,
      "sp500": 88.1173,
      "msciWorld": 88.2152,
      "nasdaq100": 95.9656
    },
    {
      "date": "2029-03-30",
      "portfolio": 104.065,
      "equities": 94.1461,
      "sp500": 89.9505,
      "msciWorld": 90.7184,
      "nasdaq100": 98.5879
    },
    {
      "date": "2029-04-06",
      "portfolio": 106.1112,
      "equities": 96.0489,
      "sp500": 91.7403,
      "msciWorld": 92.1951,
      "nasdaq100": 100.4004
    },
    {
      "date": "2029-04-13",
      "portfolio": 107.233,
      "equities": 96.8674,
      "sp500": 92.8621,
      "msciWorld": 92.6354,
      "nasdaq100": 101.8304
    },
    {
      "date": "2029-04-20",
      "portfolio": 107.1159,
      "equities": 96.5601,
      "sp500": 91.6454,
      "msciWorld": 92.3631,
      "nasdaq100": 100.6025
    },
    {
      "date": "2029-04-27",
      "portfolio": 104.9204,
      "equities": 94.58,
      "sp500": 90.8909,
      "msciWorld": 91.2533,
      "nasdaq100": 99.0782
    },
    {
      "date": "2029-05-04",
      "portfolio": 104.008,
      "equities": 93.7357,
      "sp500": 91.231,
      "msciWorld": 90.4978,
      "nasdaq100": 98.8286
    },
    {
      "date": "2029-05-11",
      "portfolio": 104.1631,
      "equities": 93.7283,
      "sp500": 90.1859,
      "msciWorld": 89.7697,
      "nasdaq100": 97.9017
    },
    {
      "date": "2029-05-18",
      "portfolio": 103.467,
      "equities": 92.9344,
      "sp500": 88.5191,
      "msciWorld": 88.8537,
      "nasdaq100": 96.1324
    },
    {
      "date": "2029-05-25",
      "portfolio": 104.5253,
      "equities": 93.6857,
      "sp500": 89.2334,
      "msciWorld": 89.0132,
      "nasdaq100": 96.8404
    },
    {
      "date": "2029-06-01",
      "portfolio": 104.8524,
      "equities": 93.4674,
      "sp500": 89.3571,
      "msciWorld": 89.1196,
      "nasdaq100": 98.0506
    },
    {
      "date": "2029-06-08",
      "portfolio": 106.0486,
      "equities": 94.7821,
      "sp500": 90.957,
      "msciWorld": 90.4835,
      "nasdaq100": 100.73
    },
    {
      "date": "2029-06-15",
      "portfolio": 104.7296,
      "equities": 94.1149,
      "sp500": 90.4522,
      "msciWorld": 89.0959,
      "nasdaq100": 100.123
    },
    {
      "date": "2029-06-22",
      "portfolio": 103.1148,
      "equities": 92.3898,
      "sp500": 89.3663,
      "msciWorld": 87.6875,
      "nasdaq100": 97.6554
    },
    {
      "date": "2029-06-29",
      "portfolio": 102.8471,
      "equities": 91.921,
      "sp500": 88.7932,
      "msciWorld": 86.9159,
      "nasdaq100": 97.1995
    },
    {
      "date": "2029-07-06",
      "portfolio": 102.455,
      "equities": 91.3251,
      "sp500": 88.5151,
      "msciWorld": 86.3338,
      "nasdaq100": 96.6725
    },
    {
      "date": "2029-07-13",
      "portfolio": 103.7552,
      "equities": 91.7312,
      "sp500": 88.2931,
      "msciWorld": 85.8175,
      "nasdaq100": 95.4049
    },
    {
      "date": "2029-07-20",
      "portfolio": 102.535,
      "equities": 90.8242,
      "sp500": 87.3411,
      "msciWorld": 85.0167,
      "nasdaq100": 94.8673
    },
    {
      "date": "2029-07-27",
      "portfolio": 102.737,
      "equities": 90.3993,
      "sp500": 87.2557,
      "msciWorld": 84.7199,
      "nasdaq100": 93.9709
    },
    {
      "date": "2029-08-03",
      "portfolio": 102.9036,
      "equities": 90.8033,
      "sp500": 87.5614,
      "msciWorld": 84.6148,
      "nasdaq100": 94.2167
    },
    {
      "date": "2029-08-10",
      "portfolio": 101.777,
      "equities": 88.9964,
      "sp500": 85.8205,
      "msciWorld": 83.0568,
      "nasdaq100": 93.1136
    },
    {
      "date": "2029-08-17",
      "portfolio": 101.4286,
      "equities": 88.5845,
      "sp500": 86.0634,
      "msciWorld": 82.6795,
      "nasdaq100": 92.2866
    },
    {
      "date": "2029-08-24",
      "portfolio": 102.4094,
      "equities": 89.3374,
      "sp500": 86.3278,
      "msciWorld": 83.4498,
      "nasdaq100": 92.7268
    },
    {
      "date": "2029-08-31",
      "portfolio": 104.8481,
      "equities": 91.8477,
      "sp500": 88.2243,
      "msciWorld": 84.6481,
      "nasdaq100": 95.4897
    },
    {
      "date": "2029-09-07",
      "portfolio": 103.0613,
      "equities": 89.3761,
      "sp500": 85.5637,
      "msciWorld": 82.5732,
      "nasdaq100": 92.7532
    },
    {
      "date": "2029-09-14",
      "portfolio": 106.8707,
      "equities": 92.863,
      "sp500": 88.6613,
      "msciWorld": 84.9481,
      "nasdaq100": 96.0972
    },
    {
      "date": "2029-09-21",
      "portfolio": 107.0426,
      "equities": 93.9009,
      "sp500": 88.8009,
      "msciWorld": 85.6576,
      "nasdaq100": 95.8823
    },
    {
      "date": "2029-09-28",
      "portfolio": 108.6092,
      "equities": 95.4389,
      "sp500": 91.1393,
      "msciWorld": 87.8418,
      "nasdaq100": 98.1118
    },
    {
      "date": "2029-10-05",
      "portfolio": 109.7934,
      "equities": 96.5938,
      "sp500": 92.1749,
      "msciWorld": 88.7619,
      "nasdaq100": 99.6152
    },
    {
      "date": "2029-10-12",
      "portfolio": 111.8027,
      "equities": 98.3839,
      "sp500": 93.0276,
      "msciWorld": 90.2794,
      "nasdaq100": 100.3524
    },
    {
      "date": "2029-10-19",
      "portfolio": 112.9233,
      "equities": 99.4547,
      "sp500": 93.7752,
      "msciWorld": 91.6438,
      "nasdaq100": 101.3189
    },
    {
      "date": "2029-10-26",
      "portfolio": 114.3825,
      "equities": 101.2532,
      "sp500": 95.4032,
      "msciWorld": 91.9237,
      "nasdaq100": 102.939
    },
    {
      "date": "2029-11-02",
      "portfolio": 113.534,
      "equities": 100.7039,
      "sp500": 96.072,
      "msciWorld": 92.0364,
      "nasdaq100": 101.9732
    },
    {
      "date": "2029-11-09",
      "portfolio": 112.4397,
      "equities": 98.4978,
      "sp500": 95.1846,
      "msciWorld": 90.9422,
      "nasdaq100": 100.1642
    },
    {
      "date": "2029-11-16",
      "portfolio": 111.956,
      "equities": 98.2876,
      "sp500": 94.7158,
      "msciWorld": 91.4076,
      "nasdaq100": 100.7575
    },
    {
      "date": "2029-11-23",
      "portfolio": 113.1429,
      "equities": 99.8563,
      "sp500": 95.5497,
      "msciWorld": 91.8227,
      "nasdaq100": 102.57
    },
    {
      "date": "2029-11-30",
      "portfolio": 111.854,
      "equities": 98.091,
      "sp500": 95.3617,
      "msciWorld": 90.3414,
      "nasdaq100": 101.178
    },
    {
      "date": "2029-12-07",
      "portfolio": 112.4818,
      "equities": 99.0223,
      "sp500": 96.7213,
      "msciWorld": 91.2493,
      "nasdaq100": 102.4834
    },
    {
      "date": "2029-12-14",
      "portfolio": 115.4256,
      "equities": 102.1177,
      "sp500": 99.8093,
      "msciWorld": 93.9327,
      "nasdaq100": 106.7243
    },
    {
      "date": "2029-12-21",
      "portfolio": 122.322,
      "equities": 108.7253,
      "sp500": 105.2651,
      "msciWorld": 98.8891,
      "nasdaq100": 113.8354
    },
    {
      "date": "2029-12-28",
      "portfolio": 120.8485,
      "equities": 107.0053,
      "sp500": 103.7669,
      "msciWorld": 97.0642,
      "nasdaq100": 112.1573
    },
    {
      "date": "2030-01-04",
      "portfolio": 121.2719,
      "equities": 109.003,
      "sp500": 104.9367,
      "msciWorld": 98.2006,
      "nasdaq100": 113.6895
    },
    {
      "date": "2030-01-11",
      "portfolio": 120.4462,
      "equities": 107.6312,
      "sp500": 103.4205,
      "msciWorld": 97.3568,
      "nasdaq100": 113.361
    },
    {
      "date": "2030-01-18",
      "portfolio": 119.1779,
      "equities": 106.8282,
      "sp500": 103.7075,
      "msciWorld": 97.1521,
      "nasdaq100": 113.2026
    },
    {
      "date": "2030-01-25",
      "portfolio": 120.2573,
      "equities": 107.9708,
      "sp500": 104.6475,
      "msciWorld": 97.1899,
      "nasdaq100": 114.2066
    },
    {
      "date": "2030-02-01",
      "portfolio": 118.6909,
      "equities": 107.0702,
      "sp500": 104.4023,
      "msciWorld": 97.3976,
      "nasdaq100": 114.2351
    },
    {
      "date": "2030-02-08",
      "portfolio": 119.8377,
      "equities": 108.0211,
      "sp500": 104.7304,
      "msciWorld": 97.6103,
      "nasdaq100": 113.9014
    },
    {
      "date": "2030-02-15",
      "portfolio": 116.2283,
      "equities": 103.5957,
      "sp500": 102.7282,
      "msciWorld": 95.8125,
      "nasdaq100": 109.7927
    },
    {
      "date": "2030-02-22",
      "portfolio": 115.6847,
      "equities": 103.3835,
      "sp500": 102.4778,
      "msciWorld": 95.606,
      "nasdaq100": 109.2099
    },
    {
      "date": "2030-03-01",
      "portfolio": 113.6433,
      "equities": 101.8371,
      "sp500": 100.6946,
      "msciWorld": 93.7923,
      "nasdaq100": 105.6261
    },
    {
      "date": "2030-03-08",
      "portfolio": 115.5107,
      "equities": 103.7484,
      "sp500": 102.0631,
      "msciWorld": 94.9563,
      "nasdaq100": 107.6724
    },
    {
      "date": "2030-03-15",
      "portfolio": 115.1372,
      "equities": 103.4567,
      "sp500": 102.5602,
      "msciWorld": 95.2987,
      "nasdaq100": 108.0835
    },
    {
      "date": "2030-03-22",
      "portfolio": 115.6792,
      "equities": 104.0172,
      "sp500": 102.7522,
      "msciWorld": 95.4173,
      "nasdaq100": 106.7553
    },
    {
      "date": "2030-03-29",
      "portfolio": 114.7671,
      "equities": 103.1313,
      "sp500": 101.8184,
      "msciWorld": 95.2208,
      "nasdaq100": 105.3382
    },
    {
      "date": "2030-04-05",
      "portfolio": 116.6461,
      "equities": 104.5092,
      "sp500": 103.6704,
      "msciWorld": 96.8649,
      "nasdaq100": 109.0918
    },
    {
      "date": "2030-04-12",
      "portfolio": 116.7023,
      "equities": 104.4138,
      "sp500": 103.768,
      "msciWorld": 96.8131,
      "nasdaq100": 109.6658
    },
    {
      "date": "2030-04-19",
      "portfolio": 118.6328,
      "equities": 107.1936,
      "sp500": 105.1083,
      "msciWorld": 98.4941,
      "nasdaq100": 113.2842
    },
    {
      "date": "2030-04-26",
      "portfolio": 120.1174,
      "equities": 107.9132,
      "sp500": 105.3751,
      "msciWorld": 99.1556,
      "nasdaq100": 113.6246
    },
    {
      "date": "2030-05-03",
      "portfolio": 117.3538,
      "equities": 105.7948,
      "sp500": 101.7366,
      "msciWorld": 96.5596,
      "nasdaq100": 110.5338
    },
    {
      "date": "2030-05-10",
      "portfolio": 117.3799,
      "equities": 105.5529,
      "sp500": 101.8527,
      "msciWorld": 96.4504,
      "nasdaq100": 110.3521
    },
    {
      "date": "2030-05-17",
      "portfolio": 117.4916,
      "equities": 104.9652,
      "sp500": 101.8235,
      "msciWorld": 96.1637,
      "nasdaq100": 109.473
    },
    {
      "date": "2030-05-24",
      "portfolio": 116.9747,
      "equities": 103.9038,
      "sp500": 101.0526,
      "msciWorld": 95.034,
      "nasdaq100": 107.3996
    },
    {
      "date": "2030-05-31",
      "portfolio": 116.2206,
      "equities": 103.4471,
      "sp500": 100.3078,
      "msciWorld": 93.7258,
      "nasdaq100": 105.7992
    },
    {
      "date": "2030-06-07",
      "portfolio": 114.2379,
      "equities": 101.7517,
      "sp500": 99.1585,
      "msciWorld": 92.9674,
      "nasdaq100": 104.4698
    },
    {
      "date": "2030-06-14",
      "portfolio": 116.2985,
      "equities": 103.4509,
      "sp500": 100.828,
      "msciWorld": 94.0869,
      "nasdaq100": 104.9712
    },
    {
      "date": "2030-06-21",
      "portfolio": 118.4294,
      "equities": 105.5312,
      "sp500": 101.5729,
      "msciWorld": 95.0741,
      "nasdaq100": 106.8769
    },
    {
      "date": "2030-06-28",
      "portfolio": 118.2289,
      "equities": 105.1125,
      "sp500": 101.4768,
      "msciWorld": 94.3796,
      "nasdaq100": 105.4356
    },
    {
      "date": "2030-07-05",
      "portfolio": 119.734,
      "equities": 106.6121,
      "sp500": 102.4107,
      "msciWorld": 95.7877,
      "nasdaq100": 106.8126
    },
    {
      "date": "2030-07-12",
      "portfolio": 118.4888,
      "equities": 104.6146,
      "sp500": 101.2326,
      "msciWorld": 94.6504,
      "nasdaq100": 104.0866
    },
    {
      "date": "2030-07-19",
      "portfolio": 121.0556,
      "equities": 107.277,
      "sp500": 103.8911,
      "msciWorld": 96.4146,
      "nasdaq100": 106.5509
    },
    {
      "date": "2030-07-26",
      "portfolio": 121.3099,
      "equities": 107.0358,
      "sp500": 103.9583,
      "msciWorld": 96.509,
      "nasdaq100": 107.4571
    },
    {
      "date": "2030-08-02",
      "portfolio": 121.5657,
      "equities": 107.8631,
      "sp500": 105.8165,
      "msciWorld": 97.3138,
      "nasdaq100": 109.0334
    },
    {
      "date": "2030-08-09",
      "portfolio": 123.1707,
      "equities": 109.5401,
      "sp500": 107.1392,
      "msciWorld": 98.2054,
      "nasdaq100": 110.6935
    },
    {
      "date": "2030-08-16",
      "portfolio": 127.8109,
      "equities": 114.5382,
      "sp500": 110.9132,
      "msciWorld": 101.7403,
      "nasdaq100": 116.2565
    },
    {
      "date": "2030-08-23",
      "portfolio": 126.7138,
      "equities": 113.8355,
      "sp500": 109.3679,
      "msciWorld": 100.5922,
      "nasdaq100": 114.899
    },
    {
      "date": "2030-08-30",
      "portfolio": 126.9242,
      "equities": 114.083,
      "sp500": 109.499,
      "msciWorld": 100.5338,
      "nasdaq100": 115.9594
    },
    {
      "date": "2030-09-06",
      "portfolio": 129.0601,
      "equities": 116.4969,
      "sp500": 111.4264,
      "msciWorld": 101.8377,
      "nasdaq100": 117.1389
    },
    {
      "date": "2030-09-13",
      "portfolio": 130.0347,
      "equities": 117.9964,
      "sp500": 111.8311,
      "msciWorld": 102.0194,
      "nasdaq100": 116.0717
    },
    {
      "date": "2030-09-20",
      "portfolio": 132.6341,
      "equities": 121.3705,
      "sp500": 114.8538,
      "msciWorld": 103.8352,
      "nasdaq100": 119.5155
    },
    {
      "date": "2030-09-27",
      "portfolio": 132.2851,
      "equities": 121.0477,
      "sp500": 114.3955,
      "msciWorld": 103.2596,
      "nasdaq100": 119.0273
    },
    {
      "date": "2030-10-04",
      "portfolio": 134.6114,
      "equities": 123.9814,
      "sp500": 116.8086,
      "msciWorld": 105.0858,
      "nasdaq100": 122.3019
    },
    {
      "date": "2030-10-11",
      "portfolio": 135.3239,
      "equities": 125.4803,
      "sp500": 118.3006,
      "msciWorld": 104.7509,
      "nasdaq100": 122.1323
    },
    {
      "date": "2030-10-18",
      "portfolio": 133.3757,
      "equities": 123.0689,
      "sp500": 117.2719,
      "msciWorld": 102.2222,
      "nasdaq100": 117.7801
    },
    {
      "date": "2030-10-25",
      "portfolio": 135.1339,
      "equities": 124.3196,
      "sp500": 117.622,
      "msciWorld": 103.3716,
      "nasdaq100": 119.8159
    },
    {
      "date": "2030-11-01",
      "portfolio": 132.4471,
      "equities": 121.1812,
      "sp500": 113.7881,
      "msciWorld": 100.6161,
      "nasdaq100": 115.6194
    },
    {
      "date": "2030-11-08",
      "portfolio": 134.649,
      "equities": 123.5401,
      "sp500": 114.9903,
      "msciWorld": 101.8252,
      "nasdaq100": 116.8399
    },
    {
      "date": "2030-11-15",
      "portfolio": 136.4925,
      "equities": 125.4643,
      "sp500": 116.8556,
      "msciWorld": 103.4404,
      "nasdaq100": 117.5849
    },
    {
      "date": "2030-11-22",
      "portfolio": 136.8748,
      "equities": 125.8643,
      "sp500": 115.4767,
      "msciWorld": 103.8301,
      "nasdaq100": 116.6916
    },
    {
      "date": "2030-11-29",
      "portfolio": 137.0394,
      "equities": 125.7956,
      "sp500": 115.1052,
      "msciWorld": 103.3492,
      "nasdaq100": 116.535
    },
    {
      "date": "2030-12-06",
      "portfolio": 136.5352,
      "equities": 125.4276,
      "sp500": 115.5977,
      "msciWorld": 103.328,
      "nasdaq100": 117.5867
    },
    {
      "date": "2030-12-13",
      "portfolio": 137.2341,
      "equities": 126.973,
      "sp500": 118.1869,
      "msciWorld": 104.2959,
      "nasdaq100": 120.691
    },
    {
      "date": "2030-12-20",
      "portfolio": 136.1885,
      "equities": 126.3101,
      "sp500": 118.399,
      "msciWorld": 103.7313,
      "nasdaq100": 119.1537
    },
    {
      "date": "2030-12-27",
      "portfolio": 136.6073,
      "equities": 126.7775,
      "sp500": 118.6709,
      "msciWorld": 104.327,
      "nasdaq100": 118.1478
    },
    {
      "date": "2031-01-03",
      "portfolio": 136.4604,
      "equities": 127.0629,
      "sp500": 118.5166,
      "msciWorld": 104.6864,
      "nasdaq100": 120.04
    },
    {
      "date": "2031-01-10",
      "portfolio": 136.9742,
      "equities": 127.9783,
      "sp500": 119.1027,
      "msciWorld": 105.3485,
      "nasdaq100": 120.9508
    },
    {
      "date": "2031-01-17",
      "portfolio": 138.402,
      "equities": 129.0957,
      "sp500": 120.931,
      "msciWorld": 107.1736,
      "nasdaq100": 123.8937
    },
    {
      "date": "2031-01-24",
      "portfolio": 139.6641,
      "equities": 130.1776,
      "sp500": 121.541,
      "msciWorld": 107.7329,
      "nasdaq100": 127.2967
    },
    {
      "date": "2031-01-31",
      "portfolio": 141.3189,
      "equities": 131.9212,
      "sp500": 121.2086,
      "msciWorld": 107.6008,
      "nasdaq100": 127.7272
    },
    {
      "date": "2031-02-07",
      "portfolio": 143.0205,
      "equities": 133.9963,
      "sp500": 122.8168,
      "msciWorld": 108.3442,
      "nasdaq100": 127.9818
    },
    {
      "date": "2031-02-14",
      "portfolio": 142.624,
      "equities": 133.4681,
      "sp500": 123.1869,
      "msciWorld": 108.4504,
      "nasdaq100": 126.5773
    },
    {
      "date": "2031-02-21",
      "portfolio": 141.0661,
      "equities": 132.5493,
      "sp500": 122.2509,
      "msciWorld": 107.8549,
      "nasdaq100": 125.1878
    },
    {
      "date": "2031-02-28",
      "portfolio": 138.0223,
      "equities": 128.7184,
      "sp500": 119.0294,
      "msciWorld": 105.7525,
      "nasdaq100": 121.3924
    },
    {
      "date": "2031-03-07",
      "portfolio": 136.8196,
      "equities": 127.1457,
      "sp500": 118.1693,
      "msciWorld": 104.5364,
      "nasdaq100": 121.5071
    },
    {
      "date": "2031-03-14",
      "portfolio": 134.7366,
      "equities": 124.547,
      "sp500": 117.6834,
      "msciWorld": 103.4525,
      "nasdaq100": 119.2909
    },
    {
      "date": "2031-03-21",
      "portfolio": 134.4336,
      "equities": 123.4136,
      "sp500": 117.6139,
      "msciWorld": 102.5004,
      "nasdaq100": 117.9739
    },
    {
      "date": "2031-03-28",
      "portfolio": 133.7058,
      "equities": 123.2885,
      "sp500": 115.492,
      "msciWorld": 100.814,
      "nasdaq100": 116.2149
    },
    {
      "date": "2031-04-04",
      "portfolio": 136.3609,
      "equities": 125.5059,
      "sp500": 116.5489,
      "msciWorld": 103.3708,
      "nasdaq100": 119.3309
    },
    {
      "date": "2031-04-11",
      "portfolio": 135.4276,
      "equities": 123.6881,
      "sp500": 115.004,
      "msciWorld": 102.179,
      "nasdaq100": 116.7493
    },
    {
      "date": "2031-04-18",
      "portfolio": 131.7355,
      "equities": 120.0646,
      "sp500": 112.382,
      "msciWorld": 99.4423,
      "nasdaq100": 112.0373
    },
    {
      "date": "2031-04-25",
      "portfolio": 136.7011,
      "equities": 125.7475,
      "sp500": 116.6427,
      "msciWorld": 103.4243,
      "nasdaq100": 118.216
    },
    {
      "date": "2031-05-02",
      "portfolio": 139.8477,
      "equities": 128.8847,
      "sp500": 119.6639,
      "msciWorld": 106.2516,
      "nasdaq100": 122.9047
    },
    {
      "date": "2031-05-09",
      "portfolio": 141.1172,
      "equities": 130.7875,
      "sp500": 120.9331,
      "msciWorld": 108.1833,
      "nasdaq100": 124.614
    },
    {
      "date": "2031-05-16",
      "portfolio": 141.8761,
      "equities": 131.4945,
      "sp500": 121.7081,
      "msciWorld": 109.4959,
      "nasdaq100": 126.1785
    },
    {
      "date": "2031-05-23",
      "portfolio": 142.4115,
      "equities": 131.3321,
      "sp500": 121.7149,
      "msciWorld": 109.3875,
      "nasdaq100": 125.5769
    },
    {
      "date": "2031-05-30",
      "portfolio": 147.0147,
      "equities": 136.3468,
      "sp500": 126.8003,
      "msciWorld": 111.9058,
      "nasdaq100": 131.7491
    },
    {
      "date": "2031-06-06",
      "portfolio": 149.9854,
      "equities": 139.8003,
      "sp500": 128.5904,
      "msciWorld": 113.4903,
      "nasdaq100": 134.526
    },
    {
      "date": "2031-06-13",
      "portfolio": 146.8184,
      "equities": 136.9115,
      "sp500": 126.318,
      "msciWorld": 112.0154,
      "nasdaq100": 132.2315
    },
    {
      "date": "2031-06-20",
      "portfolio": 144.6462,
      "equities": 135.4721,
      "sp500": 124.7726,
      "msciWorld": 111.0852,
      "nasdaq100": 132.1537
    },
    {
      "date": "2031-06-27",
      "portfolio": 146.458,
      "equities": 138.3085,
      "sp500": 126.1439,
      "msciWorld": 112.5637,
      "nasdaq100": 132.3091
    },
    {
      "date": "2031-07-04",
      "portfolio": 146.7548,
      "equities": 138.9039,
      "sp500": 127.8533,
      "msciWorld": 113.5897,
      "nasdaq100": 134.0035
    },
    {
      "date": "2031-07-11",
      "portfolio": 149.4421,
      "equities": 141.8757,
      "sp500": 130.1428,
      "msciWorld": 114.4702,
      "nasdaq100": 136.7791
    },
    {
      "date": "2031-07-18",
      "portfolio": 147.3006,
      "equities": 139.9858,
      "sp500": 129.5453,
      "msciWorld": 113.1246,
      "nasdaq100": 133.81
    },
    {
      "date": "2031-07-25",
      "portfolio": 146.4792,
      "equities": 139.0929,
      "sp500": 130.4979,
      "msciWorld": 113.3293,
      "nasdaq100": 134.8113
    },
    {
      "date": "2031-08-01",
      "portfolio": 145.805,
      "equities": 138.499,
      "sp500": 129.1872,
      "msciWorld": 112.5687,
      "nasdaq100": 134.6254
    },
    {
      "date": "2031-08-08",
      "portfolio": 145.6459,
      "equities": 137.9688,
      "sp500": 129.2861,
      "msciWorld": 112.8933,
      "nasdaq100": 134.3196
    },
    {
      "date": "2031-08-15",
      "portfolio": 148.6829,
      "equities": 142.0496,
      "sp500": 132.4462,
      "msciWorld": 115.0392,
      "nasdaq100": 139.4405
    },
    {
      "date": "2031-08-22",
      "portfolio": 146.7703,
      "equities": 140.9463,
      "sp500": 130.6746,
      "msciWorld": 113.2516,
      "nasdaq100": 137.7237
    },
    {
      "date": "2031-08-29",
      "portfolio": 146.094,
      "equities": 138.662,
      "sp500": 129.7563,
      "msciWorld": 112.3064,
      "nasdaq100": 136.4706
    },
    {
      "date": "2031-09-05",
      "portfolio": 145.9802,
      "equities": 138.7719,
      "sp500": 130.7991,
      "msciWorld": 113.5207,
      "nasdaq100": 137.6176
    },
    {
      "date": "2031-09-12",
      "portfolio": 145.2054,
      "equities": 138.0515,
      "sp500": 130.2004,
      "msciWorld": 112.7029,
      "nasdaq100": 136.1288
    },
    {
      "date": "2031-09-19",
      "portfolio": 145.6727,
      "equities": 139.4285,
      "sp500": 131.9391,
      "msciWorld": 113.6469,
      "nasdaq100": 136.5748
    },
    {
      "date": "2031-09-26",
      "portfolio": 147.1423,
      "equities": 140.8827,
      "sp500": 134.486,
      "msciWorld": 115.7866,
      "nasdaq100": 142.3828
    },
    {
      "date": "2031-10-03",
      "portfolio": 144.1306,
      "equities": 136.6942,
      "sp500": 132.5959,
      "msciWorld": 113.6717,
      "nasdaq100": 139.1873
    },
    {
      "date": "2031-10-10",
      "portfolio": 143.4421,
      "equities": 135.3936,
      "sp500": 133.4639,
      "msciWorld": 113.4049,
      "nasdaq100": 138.196
    },
    {
      "date": "2031-10-17",
      "portfolio": 144.8838,
      "equities": 136.3845,
      "sp500": 135.2755,
      "msciWorld": 113.8042,
      "nasdaq100": 140.3562
    },
    {
      "date": "2031-10-24",
      "portfolio": 145.7098,
      "equities": 136.9177,
      "sp500": 135.7514,
      "msciWorld": 113.3202,
      "nasdaq100": 141.3518
    },
    {
      "date": "2031-10-31",
      "portfolio": 147.4095,
      "equities": 139.3055,
      "sp500": 136.8265,
      "msciWorld": 114.8847,
      "nasdaq100": 144.6346
    },
    {
      "date": "2031-11-07",
      "portfolio": 146.747,
      "equities": 139.3789,
      "sp500": 136.4836,
      "msciWorld": 115.7421,
      "nasdaq100": 146.8897
    },
    {
      "date": "2031-11-14",
      "portfolio": 150.6482,
      "equities": 143.22,
      "sp500": 138.2416,
      "msciWorld": 117.1002,
      "nasdaq100": 150.4011
    },
    {
      "date": "2031-11-21",
      "portfolio": 147.9025,
      "equities": 139.3189,
      "sp500": 136.893,
      "msciWorld": 115.1405,
      "nasdaq100": 147.6339
    },
    {
      "date": "2031-11-28",
      "portfolio": 148.0152,
      "equities": 138.7941,
      "sp500": 135.644,
      "msciWorld": 114.656,
      "nasdaq100": 147.3628
    },
    {
      "date": "2031-12-05",
      "portfolio": 148.4637,
      "equities": 139.2861,
      "sp500": 137.4051,
      "msciWorld": 116.5063,
      "nasdaq100": 149.8082
    },
    {
      "date": "2031-12-12",
      "portfolio": 152.748,
      "equities": 144.5823,
      "sp500": 143.473,
      "msciWorld": 119.8232,
      "nasdaq100": 156.384
    },
    {
      "date": "2031-12-19",
      "portfolio": 154.2966,
      "equities": 145.9502,
      "sp500": 145.8705,
      "msciWorld": 121.1438,
      "nasdaq100": 158.8416
    },
    {
      "date": "2031-12-26",
      "portfolio": 160.5378,
      "equities": 152.7274,
      "sp500": 152.1485,
      "msciWorld": 124.1374,
      "nasdaq100": 166.6728
    },
    {
      "date": "2032-01-02",
      "portfolio": 159.0208,
      "equities": 151.912,
      "sp500": 150.052,
      "msciWorld": 123.9143,
      "nasdaq100": 164.9007
    }
  ]
};
