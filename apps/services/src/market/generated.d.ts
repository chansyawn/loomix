declare module "*.market.json" {
  const index: import("@loomix/schema/market/catalog").MarketIndex;
  export default index;
}
