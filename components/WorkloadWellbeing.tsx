"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Heart,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

type Task = {
  id: string;
  title: string;
  subject: string;
  category: string;
  dueDate: string;
  hours: number;
  done: boolean;
  createdAt: number;
};

type CheckIn = {
  id: string;
  date: string;
  energy: number;
  stress: number;
  note: string;
};

type Reflection = {
  id: string;
  date: string;
  understood: string;
  difficult: string;
  nextStep: string;
};

// Legacy storage key kept as-is so tasks already saved in a browser keep loading.
const TASKS_KEY = "tracelearn:ib-tasks:v1";
const CHECKINS_KEY = "tracelearn:wellbeing-checkins:v1";
const REFLECTIONS_KEY = "tracelearn:reflections:v1";

const formatLocalDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function readList<T>(key: string): T[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

function saveList<T>(key: string, value: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The current session remains usable if browser storage is unavailable.
  }
}

function daysUntil(date: string, referenceDate: string) {
  if (!date || !referenceDate) return 0;
  const target = new Date(`${date}T12:00:00`).getTime();
  const current = new Date(`${referenceDate}T12:00:00`).getTime();
  return Math.ceil((target - current) / 86_400_000);
}

function priority(task: Task, referenceDate: string) {
  const days = daysUntil(task.dueDate, referenceDate);
  if (days < 0) return 4;
  if (days <= 1) return 4;
  if (days <= 3) return 3;
  if (days <= 7) return 2;
  return 1;
}

const priorityLabel = (task: Task, referenceDate: string) => {
  const level = priority(task, referenceDate);
  return level >= 4 ? "Urgent" : level === 3 ? "Soon" : level === 2 ? "Upcoming" : "Planned";
};

export function WorkloadWellbeing() {
  const [currentDate, setCurrentDate] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [reflections, setReflections] = useState<Reflection[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<"workload" | "wellbeing">("workload");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Other");
  const [category, setCategory] = useState("Assessment");
  const [dueDate, setDueDate] = useState("");
  const [hours, setHours] = useState("2");
  const [energy, setEnergy] = useState(3);
  const [stress, setStress] = useState(3);
  const [checkNote, setCheckNote] = useState("");
  const [understood, setUnderstood] = useState("");
  const [difficult, setDifficult] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [survivalMode, setSurvivalMode] = useState(false);
  const [selectedMinutes, setSelectedMinutes] = useState(25);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const todayStr = formatLocalDate(new Date());
      setCurrentDate(todayStr);
      setDueDate((prev) => prev || todayStr);
      setTasks(readList<Task>(TASKS_KEY));
      setCheckIns(readList<CheckIn>(CHECKINS_KEY));
      setReflections(readList<Reflection>(REFLECTIONS_KEY));
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveList(TASKS_KEY, tasks);
  }, [tasks, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveList(CHECKINS_KEY, checkIns);
  }, [checkIns, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveList(REFLECTIONS_KEY, reflections);
  }, [reflections, hydrated]);

  const activeTasks = useMemo(
    () =>
      tasks
        .filter((task) => !task.done)
        .sort(
          (a, b) =>
            priority(b, currentDate) - priority(a, currentDate) ||
            a.dueDate.localeCompare(b.dueDate),
        ),
    [tasks, currentDate],
  );
  const completed = tasks.filter((task) => task.done).length;
  const dueSoon = activeTasks.filter((task) => daysUntil(task.dueDate, currentDate) <= 7).length;
  const totalHours = activeTasks.reduce((sum, task) => sum + task.hours, 0);
  const latestCheckIn = checkIns[0];
  const averageEnergy = checkIns.length
    ? (
        checkIns.slice(0, 7).reduce((sum, item) => sum + item.energy, 0) /
        Math.min(7, checkIns.length)
      ).toFixed(1)
    : "—";

  function addTask(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !dueDate) return;
    setTasks((current) => [
      ...current,
      {
        id: uid(),
        title: title.trim(),
        subject,
        category,
        dueDate,
        hours: Math.max(0.5, Number(hours) || 1),
        done: false,
        createdAt: Date.now(),
      },
    ]);
    setTitle("");
    setHours("2");
  }

  function addCheckIn(event: FormEvent) {
    event.preventDefault();
    const entryDate = currentDate || formatLocalDate(new Date());
    const item = { id: uid(), date: entryDate, energy, stress, note: checkNote.trim() };
    setCheckIns((current) => [item, ...current].slice(0, 30));
    setCheckNote("");
  }

  function addReflection(event: FormEvent) {
    event.preventDefault();
    if (!understood.trim() && !difficult.trim() && !nextStep.trim()) return;
    const entryDate = currentDate || formatLocalDate(new Date());
    const item = {
      id: uid(),
      date: entryDate,
      understood: understood.trim(),
      difficult: difficult.trim(),
      nextStep: nextStep.trim(),
    };
    setReflections((current) => [item, ...current].slice(0, 50));
    setUnderstood("");
    setDifficult("");
    setNextStep("");
  }

  const recommendation = latestCheckIn
    ? latestCheckIn.energy <= 2 || latestCheckIn.stress >= 4
      ? "Keep the next session small: choose one urgent task and work on a single manageable step. Consider a break before continuing."
      : latestCheckIn.energy >= 4 && latestCheckIn.stress <= 2
        ? "You reported having some energy and feeling less pressured. This may be a good time for one focused session on a priority task."
        : "Aim for one focused session, then reassess how you're feeling before deciding what comes next."
    : "An optional check-in can help TraceLearn suggest a study session that fits how you're feeling today.";

  const survivalPlan = activeTasks.slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-fuchsia-50 p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">Student Workload</p>
          <h3 className="mt-1 text-xl font-bold tracking-tight">Your workload, with room to breathe.</h3>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Organize your commitments and reflect on your well-being. Your entries stay in this browser.
          </p>
        </div>
        <div className="flex rounded-xl border border-violet-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("workload")}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === "workload" ? "bg-slate-900 text-white" : "text-slate-600"}`}
          >
            <CalendarDays className="mr-1 inline h-4 w-4" /> Workload
          </button>
          <button
            type="button"
            onClick={() => setTab("wellbeing")}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === "wellbeing" ? "bg-slate-900 text-white" : "text-slate-600"}`}
          >
            <Heart className="mr-1 inline h-4 w-4" /> Well-being
          </button>
        </div>
      </div>

      {tab === "workload" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label="Open commitments" value={activeTasks.length} detail={`${completed} completed`} />
            <Metric label="Due in 7 days" value={dueSoon} detail="Across all subjects" />
            <Metric label="Estimated work remaining" value={`${totalHours}h`} detail="Your own time estimates" />
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Plus className="h-5 w-5 text-violet-700" />
                <h4 className="font-bold">Add a commitment</h4>
              </div>
              <form onSubmit={addTask} className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">
                  Task or assignment
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    required
                    placeholder="e.g. Chemistry periodicity test"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">
                    Subject
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                    >
                      {["Biology", "Chemistry", "Physics", "History", "English", "Mathematics", "Project", "Other"].map(
                        (s) => (
                          <option key={s}>{s}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Type
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                    >
                      {["Assessment", "Project", "Essay", "Presentation", "Homework", "Revision", "Other"].map(
                        (s) => (
                          <option key={s}>{s}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Due date
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      min={currentDate || undefined}
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                    />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Estimated effort (hours)
                    <input
                      type="number"
                      min="0.5"
                      max="100"
                      step="0.5"
                      value={hours}
                      onChange={(e) => setHours(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                >
                  Add to workload
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-violet-700" />
                  <h4 className="font-bold">Survival Mode</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSurvivalMode((v) => !v)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${survivalMode ? "bg-violet-700 text-white" : "bg-violet-50 text-violet-800"}`}
                >
                  {survivalMode ? "On" : "Build my plan"}
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                A practical starting sequence based on the deadlines and effort estimates you entered. Adjust it to fit your actual day.
              </p>
              {survivalMode ? (
                survivalPlan.length ? (
                  <ol className="mt-4 space-y-3">
                    {survivalPlan.map((task, index) => {
                      const days = daysUntil(task.dueDate, currentDate);
                      return (
                        <li key={task.id} className="flex gap-3 rounded-xl bg-violet-50 p-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-700 text-xs font-bold text-white">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-900">{task.title}</p>
                            <p className="text-xs text-slate-600">
                              {task.subject} · {task.hours}h estimate ·{" "}
                              {days < 0 ? "Overdue" : days === 0 ? "Due today" : `${days} days left`}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                    Add a few commitments to generate a priority sequence.
                  </p>
                )
              ) : (
                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                  <p className="font-semibold text-slate-800">Your plan is based on:</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    <li>How soon each task is due</li>
                    <li>Your estimated effort</li>
                    <li>Whether the task is complete</li>
                  </ul>
                </div>
              )}
              <p className="mt-3 text-xs text-slate-500">
                This is a prioritization aid, not an AI-generated schedule. You remain in control of your time and breaks.
              </p>
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h4 className="font-bold">Your commitments</h4>
              <span className="text-xs text-slate-500">{tasks.length} total</span>
            </div>
            {activeTasks.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-600">
                No open commitments yet. Add an assessment, project milestone, or assignment above.
              </div>
            ) : (
              <ul className="space-y-2">
                {activeTasks.map((task) => {
                  const days = daysUntil(task.dueDate, currentDate);
                  const level = priority(task, currentDate);
                  return (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 p-3"
                    >
                      <button
                        type="button"
                        aria-label={`Mark ${task.title} complete`}
                        onClick={() =>
                          setTasks((items) =>
                            items.map((item) => (item.id === task.id ? { ...item, done: true } : item)),
                          )
                        }
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-400 hover:border-emerald-500 hover:text-emerald-600"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{task.title}</p>
                        <p className="text-xs text-slate-500">
                          {task.subject} · {task.category} · {task.hours}h
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${level >= 4 ? "bg-rose-50 text-rose-700" : level === 3 ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}
                      >
                        {priorityLabel(task, currentDate)}
                      </span>
                      <span className="w-24 text-right text-xs text-slate-500">
                        {days < 0 ? "Overdue" : days === 0 ? "Today" : `${days}d left`}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => setTasks((items) => items.filter((item) => item.id !== task.id))}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {tasks.some((task) => task.done) && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Completed</p>
                <ul className="space-y-2">
                  {tasks
                    .filter((task) => task.done)
                    .map((task) => (
                      <li key={task.id} className="flex items-center gap-2 text-sm text-slate-500">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <span className="line-through">{task.title}</span>
                        <button
                          type="button"
                          aria-label={`Reopen ${task.title}`}
                          onClick={() =>
                            setTasks((items) =>
                              items.map((item) => (item.id === task.id ? { ...item, done: false } : item)),
                            )
                          }
                          className="ml-auto text-xs font-semibold text-violet-700"
                        >
                          Reopen
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label="Latest energy" value={latestCheckIn ? `${latestCheckIn.energy}/5` : "—"} detail="Self-reported" />
            <Metric label="Latest stress" value={latestCheckIn ? `${latestCheckIn.stress}/5` : "—"} detail="Self-reported" />
            <Metric label="Recent average energy" value={averageEnergy} detail="Up to 7 check-ins" />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <Heart className="h-5 w-5 text-rose-500" />
                <h4 className="font-bold">A quick check-in</h4>
              </div>
              <p className="mb-4 text-sm text-slate-600">
                Optional and private to this browser. These are personal reflections, not clinical measurements.
              </p>
              <form onSubmit={addCheckIn} className="space-y-4">
                <Range label="Energy" value={energy} onChange={setEnergy} low="Very low" high="High" />
                <Range label="Feeling overwhelmed" value={stress} onChange={setStress} low="Not much" high="A lot" />
                <label className="block text-sm font-medium text-slate-700">
                  Anything you want to note? (optional)
                  <textarea
                    value={checkNote}
                    onChange={(e) => setCheckNote(e.target.value)}
                    maxLength={500}
                    rows={2}
                    placeholder="e.g. Lots of deadlines this week..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                >
                  Save check-in
                </button>
              </form>
              <div className="mt-4 rounded-xl border border-violet-100 bg-violet-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-violet-800">A gentle suggestion</p>
                <p className="mt-1 text-sm text-slate-700">{recommendation}</p>
              </div>
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <Clock3 className="h-5 w-5 text-violet-700" />
                <h4 className="font-bold">Sustainable study</h4>
              </div>
              <p className="text-sm text-slate-600">
                Choose a session length that feels manageable. You can stop, pause, or change your plan at any time.
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[15, 25, 40].map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => setSelectedMinutes(minutes)}
                    className={`rounded-xl border px-3 py-4 text-center ${selectedMinutes === minutes ? "border-violet-500 bg-violet-50 ring-2 ring-violet-100" : "border-slate-200 bg-slate-50 hover:border-violet-400 hover:bg-violet-50"}`}
                  >
                    <span className="block text-xl font-bold">{minutes}</span>
                    <span className="text-xs text-slate-500">minutes</span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-slate-600">
                Selected suggestion: <strong>{selectedMinutes} minutes</strong>. Session length is a suggestion, not a target. Breaks are always okay.
              </p>
              <div className="mt-5 rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Recent check-ins</p>
                {checkIns.length ? (
                  <ul className="mt-2 space-y-2">
                    {checkIns.slice(0, 5).map((item) => (
                      <li key={item.id} className="flex justify-between gap-3 text-sm">
                        <span className="text-slate-600">
                          {item.date}
                          {item.note ? ` · ${item.note}` : ""}
                        </span>
                        <span className="shrink-0 text-xs text-slate-500">
                          Energy {item.energy}/5 · Stress {item.stress}/5
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">Your saved check-ins will appear here.</p>
                )}
              </div>
            </section>
          </div>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-violet-700" />
              <h4 className="font-bold">Learning reflection</h4>
            </div>
            <p className="mb-4 text-sm text-slate-600">
              A private space to notice what is working and what you want to try next.
            </p>
            <form onSubmit={addReflection} className="grid gap-3 md:grid-cols-3">
              <label className="text-sm font-medium text-slate-700">
                What did you understand?
                <textarea
                  value={understood}
                  onChange={(e) => setUnderstood(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
                  placeholder="A concept that makes more sense now..."
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                What was difficult?
                <textarea
                  value={difficult}
                  onChange={(e) => setDifficult(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
                  placeholder="Something I still want to work on..."
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                What&apos;s your next step?
                <textarea
                  value={nextStep}
                  onChange={(e) => setNextStep(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"
                  placeholder="One manageable next action..."
                />
              </label>
              <button
                type="submit"
                className="w-fit rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 md:col-span-3"
              >
                Save reflection
              </button>
            </form>
            <div className="mt-5 space-y-3">
              {reflections.slice(0, 5).map((item) => (
                <article key={item.id} className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-violet-700">{item.date}</p>
                  {item.understood && (
                    <p className="mt-2 text-sm">
                      <strong>Understood:</strong> {item.understood}
                    </p>
                  )}
                  {item.difficult && (
                    <p className="mt-1 text-sm">
                      <strong>Still difficult:</strong> {item.difficult}
                    </p>
                  )}
                  {item.nextStep && (
                    <p className="mt-1 text-sm">
                      <strong>Next step:</strong> {item.nextStep}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>
        </>
      )}
      <p className="flex items-start gap-2 text-xs text-slate-500">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        Well-being tools are optional self-reflection supports, not medical or mental-health assessments. Data is stored locally in this browser and is not synced to an account.
      </p>
    </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

function Range({
  label,
  value,
  onChange,
  low,
  high,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  low: string;
  high: string;
}) {
  return (
    <div>
      <div className="flex justify-between text-sm font-medium">
        <label>{label}</label>
        <span className="text-violet-700">{value}/5</span>
      </div>
      <input
        type="range"
        min="1"
        max="5"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-violet-700"
      />
      <div className="flex justify-between text-xs text-slate-500">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}