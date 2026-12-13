const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

function createDebtStore(filePath, storage = null) {
  let queue = Promise.resolve();

  async function readDebts() {
    if (storage) return storage.read();
    try {
      const debts = JSON.parse(await fs.readFile(filePath, "utf8"));
      if (!Array.isArray(debts)) throw new Error("Debt data must be a JSON array.");
      return debts;
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }

  async function writeDebts(debts) {
    if (storage) return storage.write(debts);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.tmp`;
    await fs.writeFile(temporaryPath, `${JSON.stringify(debts, null, 2)}\n`, "utf8");
    await fs.rename(temporaryPath, filePath);
  }

  function serialize(debt) {
    const paidCents = debt.payments.reduce((sum, payment) => sum + payment.amountCents, 0);
    const remainingCents = debt.amountCents - paidCents;
    const { amountCents, payments, ...fields } = debt;
    return {
      ...fields,
      amount: amountCents / 100,
      paidAmount: paidCents / 100,
      remainingAmount: remainingCents / 100,
      status: remainingCents === 0 ? "settled" : paidCents > 0 ? "partially-paid" : "unpaid",
      payments: payments.map(({ amountCents: paymentCents, ...payment }) => ({
        ...payment,
        amount: paymentCents / 100,
      })),
    };
  }

  function runExclusive(operation) {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }

  return {
    async list() {
      return (await readDebts())
        .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
        .map(serialize);
    },

    async create(fields) {
      return runExclusive(async () => {
        const now = new Date().toISOString();
        const debt = {
          id: randomUUID(),
          ...fields,
          payments: [],
          createdAt: now,
          updatedAt: now,
        };
        const debts = await readDebts();
        debts.push(debt);
        await writeDebts(debts);
        return serialize(debt);
      });
    },

    async addPayment(id, fields) {
      return runExclusive(async () => {
        const debts = await readDebts();
        const debt = debts.find((entry) => entry.id === id);
        if (!debt) return null;

        if (fields.date < debt.date) {
          const error = new Error("Payment date cannot be before the debt record date.");
          error.statusCode = 400;
          throw error;
        }

        const paidCents = debt.payments.reduce((sum, payment) => sum + payment.amountCents, 0);
        if (fields.amountCents > debt.amountCents - paidCents) {
          const error = new Error("Payment cannot exceed the remaining balance.");
          error.statusCode = 400;
          throw error;
        }

        const now = new Date().toISOString();
        debt.payments.push({
          id: randomUUID(),
          ...fields,
          createdAt: now,
        });
        debt.updatedAt = now;
        await writeDebts(debts);
        return serialize(debt);
      });
    },

    async remove(id) {
      return runExclusive(async () => {
        const debts = await readDebts();
        const remaining = debts.filter((debt) => debt.id !== id);
        if (remaining.length === debts.length) return false;
        await writeDebts(remaining);
        return true;
      });
    },
  };
}

module.exports = { createDebtStore };
