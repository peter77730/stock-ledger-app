export type PriceType = "realtime" | "bid" | "prevClose" | "close";

export type Quote = {
  code: string;
  name: string;
  price: number | null;
  priceType: PriceType | null;
  market: "tse" | "otc";
  /** 報價時間（台北時間字串），沒有就是 null */
  time: string | null;
};

export const PRICE_TYPE_LABEL: Record<PriceType, string> = {
  realtime: "成交價",
  bid: "委買價",
  prevClose: "昨收",
  close: "收盤價",
};

export const CODE_PATTERN = /^[0-9]{4}[0-9A-Z]{0,2}$/;
