// 台股賣出成本試算（一般現股，非當沖）
export type FeeSettings = {
  /** 手續費折扣，例如 0.6 代表 6 折；1 代表不打折 */
  feeDiscount: number;
  /** 每筆最低手續費（元），整股多數券商為 20 元 */
  minFee: number;
};

export const DEFAULT_FEE_SETTINGS: FeeSettings = { feeDiscount: 1, minFee: 20 };

export const BROKER_FEE_RATE = 0.001425;

/** ETF（代號 00 開頭）證交稅 0.1%，一般股票 0.3% */
export function taxRateFor(code: string): number {
  return code.startsWith("00") ? 0.001 : 0.003;
}

export type SellEstimate = {
  gross: number;
  fee: number;
  tax: number;
  net: number;
};

export function estimateSell(
  code: string,
  price: number,
  shares: number,
  s: FeeSettings,
): SellEstimate {
  const gross = Math.floor(price * shares);
  if (gross <= 0) return { gross: 0, fee: 0, tax: 0, net: 0 };
  const fee = Math.max(Math.floor(gross * BROKER_FEE_RATE * s.feeDiscount), s.minFee);
  const tax = Math.floor(gross * taxRateFor(code));
  return { gross, fee, tax, net: gross - fee - tax };
}
