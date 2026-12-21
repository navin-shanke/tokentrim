import { expect, it } from "vitest";
import { findModels } from "./model-finder";
const base = { task: "chat", quality: "good_enough", users: 1000, calls: 10, input: 2000, output: 500, budget: "" };
it("estimates standard spend without a baseline or savings", () => {
  const result = findModels(base);
  expect(result.monthlyRequests).toBe(10000);
  expect(result.options?.[0].monthly).toBe(2.88);
  expect(result.options?.[0].perUser).toBeCloseTo(0.00288, 6);
  expect(result).not.toHaveProperty("savings");
  expect(result).toEqual(findModels(base));
});
it("respects purpose and quality and uses peak prices and excludes legacy plans", () => {
  expect(findModels({...base,task:"code"}).options?.[0].monthly).toBe(1.15);
  const options = findModels({...base,quality:"frontier"}).options!;
  expect(options[0].monthly).toBe(46.2);
  for(const {model} of options) {
    expect(model.taskSupport.chat).toBe("frontier");
    expect(model.baselineOnly).toBeFalsy();
  }
});
it("distinguishes zero budget, absent budget and oversized contexts", () => {
  expect(findModels({...base,budget:"0"}).options).toEqual([]);
  expect(findModels(base).options).toHaveLength(3);
  expect(findModels({...base,input:2000000,output:200000}).options).toEqual([]);
});
it("blocks incomplete, invalid and excessive estimates", () => {
  for(const changes of [{users:""},{calls:0},{calls:1.2},{input:-1},{users:100000000},{task:"unknown"},{budget:-1}])
    expect(findModels({...base,...changes})).toHaveProperty("error");
});
