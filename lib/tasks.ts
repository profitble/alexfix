const STORAGE_KEY = "kanban.board.v1";
const TASK_KEY_ID = "TASK";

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

interface Column {
  id: string;
  title: string;
  tasks: Task[];
}

interface BoardState {
  columns: Column[];
}

function generateTaskId(): string {
  if (typeof window === "undefined") return `${TASK_KEY_ID}-${Date.now()}`;
  const key = "kanban.task.counter";
  const saved = localStorage.getItem(key);
  const next = saved ? Number.parseInt(saved, 10) + 1 : 1;
  localStorage.setItem(key, String(next));
  return `${TASK_KEY_ID}-${String(next).padStart(3, "0")}`;
}

function loadBoard(): BoardState {
  if (typeof window === "undefined") {
    return {
      columns: [
        { id: "todo", title: "To Do", tasks: [] },
        { id: "in-progress", title: "In Progress", tasks: [] },
        { id: "done", title: "Done", tasks: [] },
      ],
    };
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return {
      columns: [
        { id: "todo", title: "To Do", tasks: [] },
        { id: "in-progress", title: "In Progress", tasks: [] },
        { id: "done", title: "Done", tasks: [] },
      ],
    };
  }
  try {
    return JSON.parse(raw) as BoardState;
  } catch {
    return {
      columns: [
        { id: "todo", title: "To Do", tasks: [] },
        { id: "in-progress", title: "In Progress", tasks: [] },
        { id: "done", title: "Done", tasks: [] },
      ],
    };
  }
}

function saveBoard(board: BoardState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
}

export function addTaskForCreator(creatorId: string, creatorName: string): boolean {
  if (typeof window === "undefined") return false;
  
  const board = loadBoard();
  const todoColumn = board.columns.find((col) => col.id === "todo");
  if (!todoColumn) return false;

  const taskTitle = `Get ${creatorName} to post`;
  const existingTask = board.columns.some((column) =>
    column.tasks.some((task) => task.title === taskTitle)
  );

  if (existingTask) {
    return false;
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(23, 59, 59, 999);

  const newTask: Task = {
    id: generateTaskId(),
    title: taskTitle.toLowerCase(),
    priority: "high",
    dueDate: tomorrow.toISOString(),
    status: "todo",
    labels: ["creator", "attention"],
    createdAt: new Date().toISOString(),
  };

  todoColumn.tasks.unshift(newTask);
  saveBoard(board);
  return true;
}

export function removeTaskForCreator(creatorId: string, creatorName: string): void {
  if (typeof window === "undefined") return;
  
  const board = loadBoard();
  const taskTitle = `Get ${creatorName} to post`;
  
  board.columns.forEach((column) => {
    column.tasks = column.tasks.filter(
      (task) => task.title !== taskTitle
    );
  });
  
  saveBoard(board);
}

