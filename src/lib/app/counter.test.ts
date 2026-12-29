import assert from "node:assert/strict";
import { test } from "node:test";

import { cartBillLines, cartTotal, foldGalla, notesFor, planSale, saleItems, soldGoods, withItemsReturned, withOne, type GallaEvent } from "./core/counter.ts";
import type { SavedProduct } from "./core/small.ts";
import { withSold } from "./core/stock.ts";

const p = (id: string, name: string, rate: string, stock: string) => ({ id, name, details: "", kind: "goods", category: "", hsn: "", unit: "PCS", pricing: "rate", rate, gstRate: "0", customRate: "", uses: 1, stock, updatedAt: "" }) as SavedProduct;
const goods = [p("a", "Parle G", "10", "40"), p("b", "Oil", "155", "12")];

test("S152: a counter sale takes goods out of stock, and taking it back returns exactly those", () => {
  const cart = withOne(withOne(withOne({}, "a"), "a"), "b"); assert.equal(cartTotal(cart, goods), 17500);
  const lines = cartBillLines(cart, goods); const items = saleItems(lines, 17500);
  const left = withSold(goods, lines); assert.deepEqual(left.map((x) => x.stock), ["38", "11"]);
  assert.deepEqual(withItemsReturned(left, soldGoods(items)).products.map((x: SavedProduct) => x.stock), ["40", "12"]);
  assert.deepEqual(planSale({ mode: "udhaar", amountPaise: 17500, accountId: null, customerId: "c1", categoryId: null, note: "" }), { type: "lend", amount: 17500, borrowLendId: "c1", tags: ["book:shop", "cust:c1"], note: undefined });
  assert.deepEqual(planSale({ mode: "cash", amountPaise: 17500, accountId: null, customerId: null, categoryId: null, note: "" }), { problem: "account" });
  assert.deepEqual(notesFor(17500), [20000, 50000]);
});

test("S152: the day's account counts the till: sales, udhaar that came back, costs and home money", () => {
  const e = (type: string, amount: number, accountType: string | null, tags = "book:shop", borrowLendId: string | null = null): GallaEvent => ({ type, amount, accountType, counterAccountType: null, tags, borrowLendId });
  const day = foldGalla([e("income", 100000, "cash"), e("income", 50000, "bank"), e("lend", 30000, null, "book:shop", "c1"), e("lend_repayment", 20000, "cash", "book:shop", "c1"), e("expense", 15000, "cash"), e("expense", 5000, "cash", "")], new Set(["c1"]));
  assert.deepEqual([day.totalSales, day.sales.cash, day.udhaarGiven, day.udhaarBack.cash, day.homeFromCash, day.cashChange], [180000, 100000, 30000, 20000, 5000, 100000]);
});
