import assert from "node:assert/strict";
import { test } from "node:test";
import { hasPhotos, MAX_PHOTOS, movePhotos, NAME_OK, ownerOf, photoFile, photosOf, withoutPhoto, withPhoto } from "./photos.ts";
import { withRenewed } from "./vehicles.ts";
import { needsOf } from "./overview.ts";
import { position } from "./position.ts";

const p = (file: string) => ({ id: file, file, addedAt: "2026-12-28T00:00:00.000Z" });
test("S118: photos are kept under the phone's own keys and names", () => {
  const owner = ownerOf("txn", "ab-1"); assert.equal(owner, "txn:ab-1");
  assert.equal(photoFile("veh:BR25/GA", "x1"), "veh_BR25_GA-x1.jpg"); assert.ok(NAME_OK.test(photoFile(ownerOf("trip", "मtrip"), "x")));
  const one = withPhoto(null, owner, p("a.jpg")); const two = withPhoto(one, owner, p("b.jpg"));
  assert.deepEqual(photosOf(two, owner).map((x) => x.file), ["a.jpg", "b.jpg"]);
  assert.deepEqual(withPhoto(two, owner, p("a.jpg")), two);
  assert.deepEqual(withoutPhoto(withoutPhoto(two, owner, "a.jpg"), owner, "b.jpg"), {});
  let full: unknown = {}; for (let i = 0; i < MAX_PHOTOS + 3; i += 1) full = withPhoto(full, owner, p(`${i}.jpg`));
  assert.equal(photosOf(full, owner).length, MAX_PHOTOS);
  assert.deepEqual(photosOf({ [owner]: [null, 5, { file: "../x" }, { file: "ok.jpg" }] }, owner), [{ id: "ok.jpg", file: "ok.jpg", addedAt: "" }]);
});
test("S118: a corrected entry keeps its photos", () => {
  const raw = { "txn:old": [p("a.jpg")], "trip:t": [p("c.jpg")] };
  assert.deepEqual(movePhotos(raw, [["old", "new"], ["none", "x"]]), { "trip:t": [p("c.jpg")], "txn:new": [p("a.jpg")] });
  assert.ok(hasPhotos(raw, ["old"]) && !hasPhotos(raw, ["t"]));
});
test("S118: a renewed paper changes that date only, and home stops warning", () => {
  const file = [{ id: "V1", number: "V1", insuranceUntil: "2026-12-24", taxUntil: "2027-01-21", wheels: "12", emiAmount: "88000" }, { id: "V2", number: "V2" }];
  const need = (f: unknown) => needsOf("transport", (n) => (n === "vehicles.json" ? f : null), [], {}, "2026-12-28").filter((x) => x.key.startsWith("papers")).map((x) => [x.key, x.count]);
  assert.deepEqual(need(file), [["papersOver", 1], ["papersSoon", 1]]);
  const next = withRenewed(file, "V1", "insuranceUntil", "2027-12-24") as Array<Record<string, unknown>>;
  assert.deepEqual(next, [{ ...file[0], insuranceUntil: "2027-12-24" }, file[1]]); assert.deepEqual(need(next), [["papersSoon", 1]]);
});
test("S118: salary not paid yet is what the owner owes", () => {
  const s = position({ accounts: [{ type: "cash", balancePaise: 100 }], customerBalances: [], supplierDues: [], salaryDues: [4500000, 0], stockPaise: 0, file: { owned: [], loans: [] } });
  assert.deepEqual(s.owe, [{ label: "Salary to pay (1 person)", paise: 4500000 }]); assert.equal(s.ownPaise, 100 - 4500000);
});
