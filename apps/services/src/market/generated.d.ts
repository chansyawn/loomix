declare module "*.market.json" {
  const index: import("./catalog.ts").MarketIndex;
  export default index;
}
