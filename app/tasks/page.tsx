"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Text, Button, Dialog, AlertDialog } from "frosted-ui";
import {
  Plus,
  EllipsisVertical,
  CalendarDays,
  CalendarIcon,
} from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Input } from "@/components/shadcn/input";
import { Button as ShadcnButton } from "@/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Calendar } from "@/components/shadcn/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn/popover";
import { cn } from "@/lib/utils";
import type { DragEndEvent } from "@/components/kanban";
import {
  KanbanBoard,
  KanbanCard,
  KanbanCards,
  KanbanHeader,
  KanbanProvider,
} from "@/components/kanban";

interface Task {
  id: string;
  title: string;
  description?: string;
  priority?: "low" | "medium" | "high";
  assignee?: {
    id: string;
    name: string;
    avatar?: string;
  };
  dueDate?: Date | number | string;
  status?: string;
  labels?: string[];
  createdAt: Date | number | string;
}

type NewTask = Omit<Task, "id" | "assignee" | "createdAt">;

interface Column {
  id: string;
  title: string;
  tasks: Task[];
}

interface BoardState {
  columns: Column[];
}

const STORAGE_KEY = "kanban.board.v1";
const TASK_KEY_ID = "TASK";

const priorityMeta: Record<Exclude<Task["priority"], undefined>, { label: string; style: React.CSSProperties }> = {
  low: {
    label: "Low",
    style: {
      backgroundColor: "#22c55e",
      borderColor: "#22c55e",
      color: "#ffffff",
    },
  },
  medium: {
    label: "Medium",
    style: {
      backgroundColor: "#f97316",
      borderColor: "#f97316",
      color: "#ffffff",
    },
  },
  high: {
    label: "High",
    style: {
      backgroundColor: "#ea2258",
      borderColor: "#ea2258",
      color: "#ffffff",
    },
  },
};

const getColumnColor = (columnId: string): string => {
  if (columnId === "todo") return "#e5484d";
  if (columnId === "in-progress") return "#6B7280";
  if (columnId === "done") return "#28954a";
  return "#6B7280";
};

const PulsatingDot = ({ color }: { color: string }) => {
  return (
    <div className="relative flex items-center justify-center">
      <motion.div
        className="absolute rounded-full"
        style={{
          backgroundColor: color,
          width: 8,
          height: 8,
        }}
        animate={{
          scale: [1, 1.5, 1],
          opacity: [1, 0.5, 1],
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <div
        className="relative rounded-full"
        style={{
          backgroundColor: color,
          width: 8,
          height: 8,
        }}
      />
    </div>
  );
};

const defaultBoard: BoardState = {
  columns: [
    { id: "todo", title: "To Do", tasks: [] },
    { id: "in-progress", title: "In Progress", tasks: [] },
    { id: "done", title: "Done", tasks: [] },
  ],
};

function generateTaskId(): string {
  if (typeof window === "undefined") return `${TASK_KEY_ID}-${Date.now()}`;
  const key = "kanban.task.counter";
  const saved = localStorage.getItem(key);
  const next = saved ? Number.parseInt(saved, 10) + 1 : 1;
  localStorage.setItem(key, String(next));
  return `${TASK_KEY_ID}-${String(next).padStart(3, "0")}`;
}

function loadBoard(): BoardState {
  if (typeof window === "undefined") return defaultBoard;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return defaultBoard;
  try {
    return JSON.parse(raw) as BoardState;
  } catch {
    return defaultBoard;
  }
}

function saveBoard(board: BoardState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
}

function formatRelativeTime(value?: Date | number | string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const diffMs = date.getTime() - Date.now();
  const absMs = Math.abs(diffMs);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  if (absMs < 60_000) {
    return formatter.format(Math.round(diffMs / 1000), "second");
  }
  if (absMs < 3_600_000) {
    return formatter.format(Math.round(diffMs / 60_000), "minute");
  }
  if (absMs < 86_400_000) {
    return formatter.format(Math.round(diffMs / 3_600_000), "hour");
  }
  if (absMs < 604_800_000) {
    return formatter.format(Math.round(diffMs / 86_400_000), "day");
  }
  if (absMs < 2_592_000_000) {
    return formatter.format(Math.round(diffMs / 604_800_000), "week");
  }
  return formatter.format(Math.round(diffMs / 2_592_000_000), "month");
}

function formatAbsoluteDate(value?: Date | number | string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export default function TasksPage(): React.ReactElement {
  const [board, setBoard] = useState<BoardState>(() => loadBoard());
  const [showTaskDialog, setShowTaskDialog] = useState<{
    type: "create" | "edit";
    open: boolean;
    columnId: string | null;
    taskId?: string | null;
  }>({ type: "create", open: false, columnId: null });
  const [newTask, setNewTask] = useState<NewTask>({
    title: "",
    priority: undefined,
    dueDate: undefined,
    status: "",
    labels: undefined,
  });
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTaskDialog, setDeleteTaskDialog] = useState<{
    open: boolean;
    columnId: string | null;
    taskId: string | null;
    taskTitle: string | null;
  }>({ open: false, columnId: null, taskId: null, taskTitle: null });

  const totalCards = useMemo(
    () => board.columns.reduce((acc, col) => acc + col.tasks.length, 0),
    [board.columns]
  );

  const lastActivity = useMemo(() => {
    const timestamps = board.columns
      .flatMap((col) => col.tasks)
      .map((task) => new Date(task.createdAt).getTime())
      .filter((ms) => !Number.isNaN(ms));
    if (timestamps.length === 0) return "No activity yet";
    const latest = Math.max(...timestamps);
    const relative = formatRelativeTime(latest);
    return relative ? `Updated ${relative}` : "Recently updated";
  }, [board.columns]);

  const kanbanColumns = useMemo(() => {
    return board.columns.map((col) => ({
      id: col.id,
      name: col.title,
    }));
  }, [board.columns]);

  const kanbanData = useMemo(() => {
    return board.columns.flatMap((col) =>
      col.tasks.map((task) => ({
        id: task.id,
        name: task.title,
        column: col.id,
        task: task,
      }))
    );
  }, [board.columns]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over) {
      return;
    }

    const targetColumn = board.columns.find((col) => col.id === over.id);
    if (!targetColumn) {
      const overItem = kanbanData.find((item) => item.id === over.id);
      if (!overItem) return;
      
      const targetColumnFromItem = board.columns.find((col) => col.id === overItem.column);
      if (!targetColumnFromItem) return;
      
      const taskId = active.id as string;
      const sourceColumn = board.columns.find((col) =>
        col.tasks.some((task) => task.id === taskId)
      );

      if (!sourceColumn || sourceColumn.id === targetColumnFromItem.id) {
        return;
      }

      const task = sourceColumn.tasks.find((t) => t.id === taskId);
      if (!task) return;

      const next: BoardState = {
        ...board,
        columns: board.columns.map((col) => {
          if (col.id === sourceColumn.id) {
            return {
              ...col,
              tasks: col.tasks.filter((t) => t.id !== taskId),
            };
          }
          if (col.id === targetColumnFromItem.id) {
            return {
              ...col,
              tasks: [{ ...task, status: targetColumnFromItem.id }, ...col.tasks],
            };
          }
          return col;
        }),
      };
      persistBoard(next);
      return;
    }

    const taskId = active.id as string;
    const sourceColumn = board.columns.find((col) =>
      col.tasks.some((task) => task.id === taskId)
    );

    if (!sourceColumn || sourceColumn.id === targetColumn.id) {
      return;
    }

    const task = sourceColumn.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const next: BoardState = {
      ...board,
      columns: board.columns.map((col) => {
        if (col.id === sourceColumn.id) {
          return {
            ...col,
            tasks: col.tasks.filter((t) => t.id !== taskId),
          };
        }
        if (col.id === targetColumn.id) {
          return {
            ...col,
            tasks: [{ ...task, status: targetColumn.id }, ...col.tasks],
          };
        }
        return col;
      }),
    };
    persistBoard(next);
  };

  const persistBoard = (next: BoardState) => {
    setBoard(next);
    saveBoard(next);
  };

  const addTask = (columnId: string, payload: NewTask) => {
    const next: BoardState = {
      ...board,
      columns: board.columns.map((column) =>
        column.id === columnId
          ? {
              ...column,
              tasks: [
                {
                  id: generateTaskId(),
                  createdAt: new Date().toISOString(),
                  ...payload,
                },
                ...column.tasks,
              ],
            }
          : column
      ),
    };
    persistBoard(next);
  };

  const updateTask = (columnId: string, taskId: string, patch: Partial<Task>) => {
    const next: BoardState = {
      ...board,
      columns: board.columns.map((col) =>
        col.id === columnId
          ? {
              ...col,
              tasks: col.tasks.map((task) =>
                task.id === taskId ? { ...task, ...patch } : task
              ),
            }
          : col
      ),
    };
    persistBoard(next);
  };

  const removeTask = (columnId: string, taskId: string) => {
    const next: BoardState = {
      ...board,
      columns: board.columns.map((col) =>
        col.id === columnId
          ? {
              ...col,
              tasks: col.tasks.filter((task) => task.id !== taskId),
            }
          : col
      ),
    };
    persistBoard(next);
  };

  const openTaskDialog = (columnId: string, type: "create" | "edit", task?: Task) => {
    if (type === "create") {
    setNewTask({
      title: "",
      priority: undefined,
      status: columnId,
      dueDate: undefined,
      labels: undefined,
    });
      setDueDate(undefined);
      setShowTaskDialog({ type, open: true, columnId });
      return;
    }

    if (!task) return;

    setNewTask({
      title: task.title.toLowerCase(),
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      labels: task.labels,
    });
    if (task.dueDate) {
      const due = new Date(task.dueDate);
      if (!Number.isNaN(due.getTime())) {
        setDueDate(due);
      } else {
        setDueDate(undefined);
      }
    } else {
      setDueDate(undefined);
    }
    setShowTaskDialog({ type, open: true, columnId, taskId: task.id });
  };

  const closeDialog = () => {
    setShowTaskDialog({ type: "create", open: false, columnId: null });
    setDueDate(undefined);
    setIsSubmitting(false);
  };

  const handleSubmitTask = async () => {
    if (
      !showTaskDialog.columnId ||
      !newTask.title.trim() ||
      !newTask.priority ||
      !dueDate ||
      isSubmitting
    )
      return;

    setIsSubmitting(true);

    try {
      if (showTaskDialog.type === "create") {
        addTask(showTaskDialog.columnId, {
          ...newTask,
          title: newTask.title.trim().toLowerCase(),
          priority: newTask.priority,
          dueDate: dueDate.toISOString(),
        });
      } else if (showTaskDialog.taskId) {
        updateTask(showTaskDialog.columnId, showTaskDialog.taskId, {
          ...newTask,
          title: newTask.title.trim().toLowerCase(),
          priority: newTask.priority,
          dueDate: dueDate.toISOString(),
        });
      }
      closeDialog();
    } catch (error) {
      console.error("Error submitting task:", error);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="space-y-3">
              <Text size="4" weight="bold" className="text-gray-12">
                Kanban Board
              </Text>
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-11">
                <span>{board.columns.length} views</span>
                <span className="text-gray-9">•</span>
                <span>{totalCards} cards</span>
                <span className="text-gray-9">•</span>
                <span>{lastActivity}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto pb-8">
            <KanbanProvider columns={kanbanColumns} data={kanbanData} onDragEnd={handleDragEnd} className="!grid-flow-col !auto-cols-[320px] gap-6">
            {(column: { id: string; name: string }) => {
              const columnData = board.columns.find((col) => col.id === column.id);
              const isEmpty = !columnData || columnData.tasks.length === 0;
              return (
                <KanbanBoard key={column.id} id={column.id} className="group/column w-[320px] flex-shrink-0 flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-sm transition-transform duration-200 hover:shadow-md !divide-y-0 !ring-0 !ring-transparent">
                    <KanbanHeader className="!p-0 rounded-2xl bg-white px-4 py-4 shadow-none">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <PulsatingDot color={getColumnColor(column.id)} />
                          <Text size="2" weight="medium" className="text-gray-12">
                            {column.name}
                          </Text>
                          <Badge
                            variant="secondary"
                            className="rounded-full border border-gray-300 bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-12 min-h-[20px]"
                          >
                            {columnData?.tasks.length || 0}
                          </Badge>
                        </div>
                        <button
                          type="button"
                          onClick={() => openTaskDialog(column.id, "create")}
                          className="flex items-center gap-2 rounded-xl border-2 border-dashed border-gray-400 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-12 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 min-h-[44px]"
                        >
                          <Plus className="size-4" />
                          Add card
                        </button>
                      </div>
                    </KanbanHeader>
                    {isEmpty ? (
                      <div className="mt-3 flex-1 flex items-center justify-center p-3">
                        <div className="flex h-32 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 text-center text-sm p-6">
                          <Text size="2" className="font-medium text-gray-11">
                            No cards yet
                          </Text>
                        </div>
                      </div>
                    ) : (
                      <KanbanCards id={column.id} className="mt-3 flex-1">
                        {(item: { id: string; name: string; column: string; task: Task }) => {
                          const task = item.task;
                          const priority = task.priority ? priorityMeta[task.priority] : null;
                          const absoluteDue = formatAbsoluteDate(task.dueDate);
                          return (
                            <KanbanCard
                              column={column.name}
                              id={item.id}
                              key={item.id}
                              name={item.name}
                              className="rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm transition-all duration-150 hover:border-gray-300 hover:shadow-md [&>div>div]:!p-0 [&>div>div]:!shadow-none [&>div>div]:!border-0"
                            >
                              <div className="flex items-start justify-between gap-4">
                                <Text size="2" weight="medium" className="text-gray-12 flex-1">
                                  {task.title}
                                </Text>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      size="1"
                                      variant="ghost"
                                      className="min-w-[44px] min-h-[44px] rounded-full text-gray-11 hover:bg-gray-100 hover:text-gray-12 focus-visible:ring-2 focus-visible:ring-blue-500 flex items-center justify-center"
                                      aria-label="Task actions"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <EllipsisVertical className="size-5" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-48">
                                    <DropdownMenuItem onClick={() => openTaskDialog(column.id, "edit", task)}>
                                      Edit card
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-red-600 focus:bg-red-50 focus:text-red-700"
                                      onClick={() => {
                                        setDeleteTaskDialog({
                                          open: true,
                                          columnId: column.id,
                                          taskId: task.id,
                                          taskTitle: task.title,
                                        });
                                      }}
                                    >
                                      Delete card
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>

                              <div className="mt-4 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  {absoluteDue && (
                                    <span className="flex items-center gap-1.5 text-xs text-gray-11">
                                      <CalendarDays className="size-4" />
                                      {absoluteDue}
                                    </span>
                                  )}
                                </div>
                                {priority && (
                                  <span
                                    className="rounded-full border px-2.5 py-1 text-[11px] font-medium min-h-[20px] flex items-center"
                                    style={priority.style}
                                  >
                                    {priority.label}
                                  </span>
                                )}
                              </div>
                            </KanbanCard>
                          );
                        }}
                      </KanbanCards>
                    )}
                  </KanbanBoard>
              );
            }}
          </KanbanProvider>
        </div>

        </div>
        <Dialog.Root
          open={showTaskDialog.open}
          onOpenChange={(open) => {
            if (!open) {
              closeDialog();
            } else {
              setShowTaskDialog((prev) => ({ ...prev, open }));
            }
          }}
        >
          <Dialog.Content className="max-w-lg p-8" data-tasks-dialog>
            <Dialog.Title>
              <Text size="4" weight="bold" className="text-gray-12">
                {showTaskDialog.type === "create" ? "New Card" : "Edit Card"}
              </Text>
            </Dialog.Title>
            <div className="mt-8 space-y-6">
              <div>
                <label htmlFor="task-title" className="block text-sm font-medium text-gray-11 mb-2">
                  Title <span className="text-red-500">*</span>
                </label>
                <Input
                  id="task-title"
                  value={newTask.title}
                  onChange={(event) =>
                    setNewTask((prev) => ({ ...prev, title: event.target.value }))
                  }
                  placeholder="Write a clear, action-oriented title"
                  autoFocus
                  disabled={isSubmitting}
                  required
                  className="min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label htmlFor="task-priority" className="block text-sm font-medium text-gray-11 mb-2">
                    Priority <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={newTask.priority ?? ""}
                    onValueChange={(value) =>
                      setNewTask((prev) => ({
                        ...prev,
                        priority: value as Task["priority"],
                      }))
                    }
                    disabled={isSubmitting}
                    required
                  >
                    <SelectTrigger id="task-priority" className="w-full min-h-[44px]">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label htmlFor="task-due-date" className="block text-sm font-medium text-gray-11 mb-2">
                    Due date <span className="text-red-500">*</span>
                  </label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <ShadcnButton
                        id="task-due-date"
                        variant="outline"
                        disabled={isSubmitting}
                        className={cn(
                          "w-full justify-start text-left font-normal min-h-[44px]",
                          !dueDate && "text-gray-11"
                        )}
                      >
                        <CalendarIcon className="mr-2 size-5" />
                        {dueDate ? (
                          dueDate.toLocaleDateString()
                        ) : (
                          <span>Select date</span>
                        )}
                      </ShadcnButton>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start" data-tasks-dialog>
                      <Calendar
                        mode="single"
                        selected={dueDate}
                        onSelect={setDueDate}
                        className="rounded-lg border shadow-sm"
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="flex justify-end gap-4 pt-4">
                <Button
                  variant="ghost"
                  onClick={closeDialog}
                  disabled={isSubmitting}
                  className="min-h-[44px] px-6"
                >
                  Cancel
                </Button>
                <Button
                  color="blue"
                  onClick={handleSubmitTask}
                  disabled={!newTask.title.trim() || !newTask.priority || !dueDate || isSubmitting}
                  className="min-h-[44px] px-6"
                >
                  {isSubmitting
                    ? "Saving..."
                    : showTaskDialog.type === "create"
                    ? "Create Card"
                    : "Save changes"}
                </Button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Root>

        <AlertDialog.Root
          open={deleteTaskDialog.open}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTaskDialog({ open: false, columnId: null, taskId: null, taskTitle: null });
            }
          }}
        >
          <AlertDialog.Content size="3" style={{ maxWidth: 450 }}>
            <AlertDialog.Title>
              Delete Task
            </AlertDialog.Title>
            <AlertDialog.Description>
              Are you sure you want to delete &quot;{deleteTaskDialog.taskTitle}&quot;? This action cannot be undone.
            </AlertDialog.Description>
            <div className="flex gap-3 justify-end mt-4">
              <AlertDialog.Cancel>
                <Button color="gray" variant="soft">
                  Cancel
                </Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action>
                <Button
                  color="red"
                  variant="classic"
                  onClick={() => {
                    if (deleteTaskDialog.columnId && deleteTaskDialog.taskId) {
                      removeTask(deleteTaskDialog.columnId, deleteTaskDialog.taskId);
                      setDeleteTaskDialog({ open: false, columnId: null, taskId: null, taskTitle: null });
                    }
                  }}
                >
                  Delete
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Root>
      </div>
    </div>
  );
}

