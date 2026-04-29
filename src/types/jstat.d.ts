declare module "jstat" {
  type NormalFn = (x: number, mean: number, stdev: number) => number;
  export const jStat: {
    normal: { cdf: NormalFn; pdf: NormalFn };
  };
}
