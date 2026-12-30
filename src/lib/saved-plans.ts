export type SavedPlanMeta = {
  id: string;
  name: string;
  patient_name: string | null;
  updated_at: string;
  expires_at: string;
  /** "true" when the plan is kept as a sample (stored inside `data`). */
  is_sample?: string | null;
};

export type SavedPlan = SavedPlanMeta & { data: unknown };

// Plans are stored in this browser only; nothing is sent to a server.
const KEY = "dentalclinic:saved-plans";

type Row = Omit<SavedPlan, "is_sample">;

function readAll(): Row[] {
  const raw = localStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Row[]) : [];
}

function writeAll(rows: Row[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(rows));
  } catch {
    throw new Error("This browser's storage is full. Delete some saved plans and try again.");
  }
}

function patch(id: string, change: (row: Row) => Partial<Row>): void {
  const rows = readAll();
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error("This plan is no longer available.");
  Object.assign(row, change(row), { updated_at: new Date().toISOString() });
  writeAll(rows);
}

const isSample = (row: Row) => (row.data as { isSample?: boolean } | null)?.isSample === true;

export async function listSavedPlans(): Promise<SavedPlanMeta[]> {
  return readAll()
    .map(({ data: _data, ...meta }) => ({ ...meta, is_sample: isSample({ ...meta, data: _data }) ? "true" : null }))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function loadSavedPlan(id: string): Promise<SavedPlan> {
  const row = readAll().find((r) => r.id === id);
  if (!row) throw new Error("This plan is no longer available.");
  return row;
}

export async function createSavedPlan(name: string, patientName: string, data: unknown): Promise<string> {
  const id = crypto.randomUUID();
  writeAll([
    ...readAll(),
    { id, name, patient_name: patientName, data, updated_at: new Date().toISOString(), expires_at: "" },
  ]);
  return id;
}

export async function updateSavedPlan(id: string, name: string, patientName: string, data: unknown): Promise<void> {
  patch(id, (row) => ({
    name,
    patient_name: patientName,
    data: isSample(row) ? { ...(data as object), isSample: true } : data,
  }));
}

export async function renameSavedPlan(id: string, name: string): Promise<void> {
  patch(id, () => ({ name }));
}

export async function setSampleSavedPlan(id: string, sample: boolean): Promise<void> {
  patch(id, (row) => ({ data: { ...(row.data as object), isSample: sample } }));
}

export async function getSavedPlanUpdatedAt(id: string): Promise<number | null> {
  const row = readAll().find((r) => r.id === id);
  return row ? new Date(row.updated_at).getTime() : null;
}

export async function deleteSavedPlan(id: string): Promise<void> {
  writeAll(readAll().filter((r) => r.id !== id));
}
