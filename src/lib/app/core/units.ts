/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Tools
File : features/tools/lib/units.ts
Purpose : S101: one spelling per unit. Bills use the GST unit codes (PCS,
          KGS, PAC) while the purchase form let the owner type "pcs", "kg"
          or "packet", and the two never matched: the same item was kept
          twice. This reads what people write as the code; a word it does
          not know is kept, in capitals. Pure.
Version : 1.0
======================================
*/
const WRITTEN: Readonly<Record<string, string>> = {
    PC: "PCS", PIECE: "PCS", PIECES: "PCS", NO: "NOS", NUMBER: "NOS", NUMBERS: "NOS",
    KG: "KGS", KILO: "KGS", KILOGRAM: "KGS", KILOGRAMS: "KGS", G: "GMS", GM: "GMS", GRAM: "GMS", GRAMS: "GMS",
    L: "LTR", LT: "LTR", LITRE: "LTR", LITRES: "LTR", LITER: "LTR", LITERS: "LTR", ML: "MLT",
    PKT: "PAC", PKTS: "PAC", PACK: "PAC", PACKS: "PAC", PACKET: "PAC", PACKETS: "PAC",
    BAGS: "BAG", BORI: "BAG", BOXES: "BOX", PETI: "BOX", DOZEN: "DOZ", DOZENS: "DOZ", DARJAN: "DOZ",
    BOTTLE: "BTL", BOTTLES: "BTL", CARTON: "CTN", CARTONS: "CTN", QUINTAL: "QTL", TIN: "CAN", TINS: "CAN",
};

export function unitCode(written: string): string {
    const word = String(written ?? "").trim().toUpperCase().replace(/\.$/, "");
    return WRITTEN[word] ?? word;
}
