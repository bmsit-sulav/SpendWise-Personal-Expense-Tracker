const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

function addPeriod(dateValue, frequency) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (frequency === "weekly") date.setUTCDate(date.getUTCDate() + 7);
  else {
    const originalDay = day;
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 1);
    const daysInMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(originalDay, daysInMonth));
  }
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function createRecurringExpenseStore(filePath, storage = null) {
  let queue = Promise.resolve();

  async function readSchedules() {
    if (storage) return storage.read();
    try {
      const schedules = JSON.parse(await fs.readFile(filePath, "utf8"));
      if (!Array.isArray(schedules)) throw new Error("Recurring expense data must be a JSON array.");
      return schedules;
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }

  async function writeSchedules(schedules) {
    if (storage) return storage.write(schedules);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.tmp`;
    await fs.writeFile(temporaryPath, `${JSON.stringify(schedules, null, 2)}\n`, "utf8");
    await fs.rename(temporaryPath, filePath);
  }

  function serialize(schedule) {
    const { amountCents, ...fields } = schedule;
    return { ...fields, amount: amountCents / 100 };
  }

  function runExclusive(operation) {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }

  return {
    async list() {
      return (await readSchedules())
        .sort((a, b) => a.nextDate.localeCompare(b.nextDate) || a.category.localeCompare(b.category))
        .map(serialize);
    },

    async create(fields) {
      return runExclusive(async () => {
        const now = new Date().toISOString();
        const schedule = {
          id: randomUUID(),
          ...fields,
          nextDate: fields.startDate,
          createdAt: now,
          updatedAt: now,
        };
        const schedules = await readSchedules();
        schedules.push(schedule);
        await writeSchedules(schedules);
        return serialize(schedule);
      });
    },

    async update(id, fields) {
      return runExclusive(async () => {
        const schedules = await readSchedules();
        const index = schedules.findIndex((schedule) => schedule.id === id);
        if (index === -1) return null;
        schedules[index] = {
          ...schedules[index],
          ...fields,
          nextDate: fields.startDate,
          updatedAt: new Date().toISOString(),
        };
        await writeSchedules(schedules);
        return serialize(schedules[index]);
      });
    },

    async remove(id) {
      return runExclusive(async () => {
        const schedules = await readSchedules();
        const remaining = schedules.filter((schedule) => schedule.id !== id);
        if (remaining.length === schedules.length) return false;
        await writeSchedules(remaining);
        return true;
      });
    },

    async setActive(id, active) {
      return runExclusive(async () => {
        const schedules = await readSchedules();
        const schedule = schedules.find((item) => item.id === id);
        if (!schedule) return null;
        schedule.active = active;
        schedule.updatedAt = new Date().toISOString();
        await writeSchedules(schedules);
        return serialize(schedule);
      });
    },

    async process(today, generate) {
      return runExclusive(async () => {
        const schedules = await readSchedules();
        let generated = 0;
        for (const schedule of schedules) {
          if (!schedule.active) continue;
          while (schedule.nextDate <= today && (!schedule.endDate || schedule.nextDate <= schedule.endDate)) {
            await generate(schedule, schedule.nextDate);
            schedule.nextDate = addPeriod(schedule.nextDate, schedule.frequency);
            schedule.updatedAt = new Date().toISOString();
            generated += 1;
          }
        }
        await writeSchedules(schedules);
        return { generated, schedules: schedules.map(serialize) };
      });
    },
  };
}

module.exports = { createRecurringExpenseStore, addPeriod };
