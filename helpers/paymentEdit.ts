/** Fields that change the ledger balance when a receipt is edited. */
export function paymentEditChangesBalance(
  oldPayment: { consumerId: number; amount: number; applyTo: "arrears" | "current" | null },
  nextPayment: { consumerId: number; amount: number; applyTo: "arrears" | "current" },
): boolean {
  return oldPayment.consumerId !== nextPayment.consumerId ||
    oldPayment.amount !== nextPayment.amount ||
    oldPayment.applyTo !== nextPayment.applyTo;
}
