"use client";

import { useReducer, useMemo, useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
  type Table as TanStackTable,
  type Row,
} from "@tanstack/react-table";
import {
  Button,
  Card,
  Text,
  Table,
  Dialog,
  Spinner,
  TextField,
  Select,
  Checkbox,
  AlertDialog,
} from "frosted-ui";
import {
  ChevronLeft16,
  ChevronRight16,
  Plus16,
  Trash20,
} from "@frosted-ui/icons";
import { CheckCircle2, Heart, ExternalLink } from "lucide-react";
import { FaInstagram, FaTiktok } from "react-icons/fa";
import type { DateRange, CommentAssignment } from "@/lib/types";
import { Stats } from "@/components/stats";
import { constants } from "@/lib/tokens";
import { createErrorHandler } from "@/lib/error-handler";
import { loadCreatorsFromSupabase } from "@/lib/supabase";
import { getPanelServices, type PanelService } from "@/lib/comments";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/shadcn/avatar";
import Image from "next/image";

interface UIState {
  rowSelection: Record<string, boolean>;
  sorting: SortingState;
  isRemoveDialogOpen: boolean;
  isCheckDialogOpen: boolean;
  isBotLikesDialogOpen: boolean;
  isAutoAssigning: boolean;
  dateRange: DateRange;
  selectedAssignmentId: string | null;
  platformFilter: 'all' | 'tiktok' | 'instagram';
  statusFilter: 'all' | 'pending' | 'assigned' | 'commented' | 'verified' | 'likes_botted';
}

type UIAction =
  | { type: 'SET_ROW_SELECTION'; payload: Record<string, boolean> }
  | { type: 'SET_SORTING'; payload: SortingState }
  | { type: 'SET_IS_REMOVE_DIALOG_OPEN'; payload: boolean }
  | { type: 'SET_IS_CHECK_DIALOG_OPEN'; payload: boolean }
  | { type: 'SET_IS_BOT_LIKES_DIALOG_OPEN'; payload: boolean }
  | { type: 'SET_IS_AUTO_ASSIGNING'; payload: boolean }
  | { type: 'SET_DATE_RANGE'; payload: DateRange }
  | { type: 'SET_PLATFORM_FILTER'; payload: 'all' | 'tiktok' | 'instagram' }
  | { type: 'SET_STATUS_FILTER'; payload: 'all' | 'pending' | 'assigned' | 'commented' | 'verified' | 'likes_botted' }
  | { type: 'SET_SELECTED_ASSIGNMENT_ID'; payload: string | null };

function uiReducer(state: UIState, action: UIAction): UIState {
  switch (action.type) {
    case 'SET_ROW_SELECTION':
      return { ...state, rowSelection: action.payload };
    case 'SET_SORTING':
      return { ...state, sorting: action.payload };
    case 'SET_IS_REMOVE_DIALOG_OPEN':
      return { ...state, isRemoveDialogOpen: action.payload };
    case 'SET_IS_CHECK_DIALOG_OPEN':
      return { ...state, isCheckDialogOpen: action.payload };
    case 'SET_IS_BOT_LIKES_DIALOG_OPEN':
      return { ...state, isBotLikesDialogOpen: action.payload };
    case 'SET_IS_AUTO_ASSIGNING':
      return { ...state, isAutoAssigning: action.payload };
    case 'SET_DATE_RANGE':
      return { ...state, dateRange: action.payload };
    case 'SET_PLATFORM_FILTER':
      return { ...state, platformFilter: action.payload };
    case 'SET_STATUS_FILTER':
      return { ...state, statusFilter: action.payload };
    case 'SET_SELECTED_ASSIGNMENT_ID':
      return { ...state, selectedAssignmentId: action.payload };
    default:
      return state;
  }
}

const initialState: UIState = {
  rowSelection: {},
  sorting: [],
  isRemoveDialogOpen: false,
  isCheckDialogOpen: false,
  isBotLikesDialogOpen: false,
  isAutoAssigning: false,
  dateRange: 'this-week',
  selectedAssignmentId: null,
  platformFilter: 'all',
  statusFilter: 'all',
};

const columnHelper = createColumnHelper<CommentAssignment>();

function useAssignmentColumns() {
  return useMemo(
    () => [
      {
        id: "select",
        header: ({ table }: { table: TanStackTable<CommentAssignment> }) => (
          <Checkbox
            checked={table.getIsAllRowsSelected()}
            onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
          />
        ),
        cell: ({ row }: { row: Row<CommentAssignment> }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
          />
        ),
        enableSorting: false,
        size: 50,
        minSize: 50,
        maxSize: 50,
      },
      columnHelper.display({
        id: "creator",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Creator
          </Text>
        ),
        size: 180,
        minSize: 150,
        maxSize: 220,
        cell: (info) => {
          const assignment = info.row.original;
          // We'll need to load creator data separately or join it
          return (
            <Text size="2" className="text-gray-12">
              {assignment.creatorId}
            </Text>
          );
        },
      }),
      columnHelper.display({
        id: "video",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Video
          </Text>
        ),
        size: 200,
        minSize: 180,
        maxSize: 250,
        cell: (info) => {
          const assignment = info.row.original;
          return (
            <a
              href={assignment.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-blue-600 hover:underline"
            >
              <ExternalLink size={14} />
              <Text size="2" className="truncate max-w-[150px]">
                {assignment.videoId || 'View'}
              </Text>
            </a>
          );
        },
      }),
      columnHelper.display({
        id: "platform",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Platform
          </Text>
        ),
        size: 100,
        minSize: 90,
        maxSize: 120,
        cell: (info) => {
          const assignment = info.row.original;
          return (
            <div className="flex items-center gap-2">
              {assignment.platform === 'instagram' ? (
                <FaInstagram size={16} className="text-pink-600" />
              ) : (
                <FaTiktok size={16} className="text-black" />
              )}
              <Text size="2" className="text-gray-12 capitalize">
                {assignment.platform}
              </Text>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "fakeAccount",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Fake Account
          </Text>
        ),
        size: 150,
        minSize: 130,
        maxSize: 180,
        cell: (info) => {
          const assignment = info.row.original;
          return (
            <Text size="2" className="text-gray-12">
              @{assignment.fakeAccountUsername}
            </Text>
          );
        },
      }),
      columnHelper.display({
        id: "status",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Status
          </Text>
        ),
        size: 140,
        minSize: 120,
        maxSize: 160,
        cell: (info) => {
          const assignment = info.row.original;
          const statusColors: Record<string, { bg: string; text: string }> = {
            pending: { bg: 'bg-gray-3', text: 'text-gray-11' },
            assigned: { bg: 'bg-blue-3', text: 'text-blue-11' },
            commented: { bg: 'bg-yellow-3', text: 'text-yellow-11' },
            verified: { bg: 'bg-green-3', text: 'text-green-11' },
            likes_botted: { bg: 'bg-purple-3', text: 'text-purple-11' },
          };
          const colors = statusColors[assignment.status] || statusColors.pending;
          return (
            <span className={`px-2 py-1 rounded text-xs font-medium ${colors.bg} ${colors.text}`}>
              {assignment.status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
            </span>
          );
        },
      }),
      columnHelper.display({
        id: "assignedAt",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Assigned At
          </Text>
        ),
        size: 150,
        minSize: 130,
        maxSize: 180,
        cell: (info) => {
          const assignment = info.row.original;
          const date = new Date(assignment.assignedAt);
          return (
            <Text size="2" className="text-gray-11">
              {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          );
        },
      }),
      columnHelper.display({
        id: "actions",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Actions
          </Text>
        ),
        size: 180,
        minSize: 160,
        maxSize: 200,
        cell: (info) => {
          const assignment = info.row.original;
          return (
            <div className="flex items-center gap-2">
              <Button
                size="1"
                variant="ghost"
                onClick={() => {
                  // Handle check comments
                }}
                disabled={assignment.status === 'verified' || assignment.status === 'likes_botted'}
              >
                <CheckCircle2 size={14} />
              </Button>
              <Button
                size="1"
                variant="ghost"
                onClick={() => {
                  // Handle bot likes
                }}
                disabled={assignment.status !== 'verified'}
              >
                <Heart size={14} />
              </Button>
            </div>
          );
        },
      }),
    ],
    []
  );
}

export default function Comments() {
  const [uiState, dispatch] = useReducer(uiReducer, initialState);
  const [assignments, setAssignments] = useState<CommentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [creators, setCreators] = useState<any[]>([]);
  const [checkingAssignment, setCheckingAssignment] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<any>(null);
  const [panelServices, setPanelServices] = useState<PanelService[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [likesQuantity, setLikesQuantity] = useState<string>('10');
  const errorHandler = useMemo(() => createErrorHandler({ component: 'Comments' }), []);

  // Load assignments
  useEffect(() => {
    const loadAssignments = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (uiState.statusFilter !== 'all') {
          params.append('status', uiState.statusFilter);
        }
        if (uiState.platformFilter !== 'all') {
          params.append('platform', uiState.platformFilter);
        }
        params.append('date_range', uiState.dateRange);

        const res = await fetch(`/api/comment-assignments?${params.toString()}`);
        const data = await res.json();
        setAssignments(data.assignments || []);
      } catch (error) {
        errorHandler.handle(error);
        toast.error('Failed to load assignments', { icon: null });
      } finally {
        setLoading(false);
      }
    };
    loadAssignments();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(loadAssignments, 30000);
    return () => clearInterval(interval);
  }, [uiState.statusFilter, uiState.platformFilter, uiState.dateRange, errorHandler]);

  // Load creators for display
  useEffect(() => {
    const loadCreators = async () => {
      try {
        const loaded = await loadCreatorsFromSupabase();
        setCreators(loaded);
      } catch (error) {
        console.error('Failed to load creators:', error);
      }
    };
    loadCreators();
  }, []);

  // Load panel services
  useEffect(() => {
    const loadServices = async () => {
      try {
        const services = await getPanelServices();
        setPanelServices(services);
        // Find likes/comments service
        const likesService = services.find(s => 
          s.name.toLowerCase().includes('like') || s.name.toLowerCase().includes('comment')
        );
        if (likesService) {
          setSelectedServiceId(likesService.service);
        }
      } catch (error) {
        console.error('Failed to load panel services:', error);
      }
    };
    loadServices();
  }, []);

  const creatorMap = useMemo(() => {
    const map = new Map();
    creators.forEach(c => map.set(c.id, c));
    return map;
  }, [creators]);

  // Calculate stats
  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];

    const totalAssignments = assignments.length;
    const pendingCount = assignments.filter(a => a.status === 'pending' || a.status === 'assigned').length;
    const verifiedToday = assignments.filter(a => {
      if (a.status !== 'verified' && a.status !== 'likes_botted') return false;
      if (!a.commentedAt) return false;
      return a.commentedAt.startsWith(todayStr);
    }).length;
    const likesBottedToday = assignments.filter(a => {
      if (a.status !== 'likes_botted') return false;
      if (!a.commentedAt) return false;
      return a.commentedAt.startsWith(todayStr);
    }).length;

    return {
      totalAssignments,
      pendingCount,
      verifiedToday,
      likesBottedToday,
    };
  }, [assignments]);

  const handleAutoAssign = useCallback(async () => {
    dispatch({ type: 'SET_IS_AUTO_ASSIGNING', payload: true });
    try {
      const res = await fetch('/api/comment-assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'auto-assign' }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Created ${data.count} assignments`, { icon: null });
        // Reload assignments
        const reloadRes = await fetch(`/api/comment-assignments?date_range=${uiState.dateRange}`);
        const reloadData = await reloadRes.json();
        setAssignments(reloadData.assignments || []);
      } else {
        throw new Error(data.error || 'Failed to auto-assign');
      }
    } catch (error) {
      errorHandler.handle(error);
      toast.error('Failed to auto-assign', { icon: null });
    } finally {
      dispatch({ type: 'SET_IS_AUTO_ASSIGNING', payload: false });
    }
  }, [uiState.dateRange, errorHandler]);

  const handleCheckComments = useCallback(async (assignmentId: string) => {
    dispatch({ type: 'SET_IS_CHECK_DIALOG_OPEN', payload: true });
    dispatch({ type: 'SET_SELECTED_ASSIGNMENT_ID', payload: assignmentId });
    setCheckingAssignment(assignmentId);
    setCheckResult(null);
    
    try {
      const res = await fetch('/api/comment-assignments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: assignmentId, action: 'check-comments' }),
      });
      const data = await res.json();
      if (res.ok) {
        setCheckResult(data);
        if (data.comment) {
          toast.success('Comment verified!', { icon: null });
          // Reload assignments
          const reloadRes = await fetch(`/api/comment-assignments?date_range=${uiState.dateRange}`);
          const reloadData = await reloadRes.json();
          setAssignments(reloadData.assignments || []);
        } else {
          toast.info('Comment not found', { icon: null });
        }
      } else {
        throw new Error(data.error || 'Failed to check comments');
      }
    } catch (error) {
      errorHandler.handle(error);
      toast.error('Failed to check comments', { icon: null });
    } finally {
      setCheckingAssignment(null);
    }
  }, [errorHandler, uiState.dateRange]);

  const handleBotLikes = useCallback(async (assignmentId: string) => {
    dispatch({ type: 'SET_IS_BOT_LIKES_DIALOG_OPEN', payload: true });
    dispatch({ type: 'SET_SELECTED_ASSIGNMENT_ID', payload: assignmentId });
  }, []);

  const handleConfirmBotLikes = useCallback(async () => {
    if (!uiState.selectedAssignmentId || !selectedServiceId) return;
    
    try {
      const res = await fetch('/api/comment-assignments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: uiState.selectedAssignmentId,
          action: 'bot-likes',
          serviceId: selectedServiceId,
          quantity: parseInt(likesQuantity) || 10,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Likes order created: ${data.orderId}`, { icon: null });
        dispatch({ type: 'SET_IS_BOT_LIKES_DIALOG_OPEN', payload: false });
        // Reload assignments
        const reloadRes = await fetch(`/api/comment-assignments?date_range=${uiState.dateRange}`);
        const reloadData = await reloadRes.json();
        setAssignments(reloadData.assignments || []);
      } else {
        throw new Error(data.error || 'Failed to bot likes');
      }
    } catch (error) {
      errorHandler.handle(error);
      toast.error('Failed to bot likes', { icon: null });
    }
  }, [uiState.selectedAssignmentId, selectedServiceId, likesQuantity, uiState.dateRange, errorHandler]);

  const handleDeleteAssignments = useCallback(async () => {
    const selectedIds = Object.keys(uiState.rowSelection);
    try {
      await Promise.all(
        selectedIds.map(id =>
          fetch(`/api/comment-assignments?id=${id}`, { method: 'DELETE' })
        )
      );
      toast.success(`Deleted ${selectedIds.length} assignment(s)`, { icon: null });
      dispatch({ type: 'SET_ROW_SELECTION', payload: {} });
      dispatch({ type: 'SET_IS_REMOVE_DIALOG_OPEN', payload: false });
      // Reload assignments
      const reloadRes = await fetch(`/api/comment-assignments?date_range=${uiState.dateRange}`);
      const reloadData = await reloadRes.json();
      setAssignments(reloadData.assignments || []);
    } catch (error) {
      errorHandler.handle(error);
      toast.error('Failed to delete assignments', { icon: null });
    }
  }, [uiState.rowSelection, uiState.dateRange, errorHandler]);

  const columns = useAssignmentColumns();

  // Update action buttons in columns
  const columnsWithActions = useMemo(() => {
    return columns.map((col: any) => {
      if (col.id === 'actions') {
        return {
          ...col,
          cell: (info: any) => {
            const assignment = info.row.original;
            return (
              <div className="flex items-center gap-2">
                <Button
                  size="1"
                  variant="ghost"
                  onClick={() => handleCheckComments(assignment.id)}
                  disabled={assignment.status === 'verified' || assignment.status === 'likes_botted'}
                >
                  <CheckCircle2 size={14} />
                </Button>
                <Button
                  size="1"
                  variant="ghost"
                  onClick={() => handleBotLikes(assignment.id)}
                  disabled={assignment.status !== 'verified'}
                >
                  <Heart size={14} />
                </Button>
              </div>
            );
          },
        };
      }
      if (col.id === 'creator') {
        return {
          ...col,
          cell: (info: any) => {
            const assignment = info.row.original;
            const creator = creatorMap.get(assignment.creatorId);
            return (
              <Text size="2" className="text-gray-12">
                {creator?.name || assignment.creatorId}
              </Text>
            );
          },
        };
      }
      return col;
    });
  }, [columns, handleCheckComments, handleBotLikes, creatorMap]);

  const filteredAssignments = useMemo(() => {
    return assignments;
  }, [assignments]);

  const table = useReactTable({
    data: filteredAssignments,
    columns: columnsWithActions,
    state: {
      rowSelection: uiState.rowSelection,
      sorting: uiState.sorting,
    },
    enableRowSelection: true,
    onRowSelectionChange: (updater) => {
      const newSelection = typeof updater === 'function' ? updater(uiState.rowSelection) : updater;
      dispatch({ type: 'SET_ROW_SELECTION', payload: newSelection });
    },
    onSortingChange: (updater) => {
      const newSorting = typeof updater === 'function' ? updater(uiState.sorting) : updater;
      dispatch({ type: 'SET_SORTING', payload: newSorting });
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    defaultColumn: {
      minSize: 50,
      size: 150,
      maxSize: 500,
    },
    initialState: {
      pagination: {
        pageSize: constants.table.defaultPageSize,
      },
    },
  });

  if (loading) {
    return null;
  }

  const selectedAssignment = uiState.selectedAssignmentId
    ? assignments.find(a => a.id === uiState.selectedAssignmentId)
    : null;

  return (
    <>
      <div className="flex-1 overflow-y-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex flex-col gap-1">
              <Text size="4" weight="bold" className="text-gray-12">
                Comments
              </Text>
            </div>
            <div className="flex gap-3">
              <Button
                color="green"
                size="2"
                variant="classic"
                onClick={handleAutoAssign}
                disabled={uiState.isAutoAssigning}
              >
                {uiState.isAutoAssigning ? (
                  <span className="text-gray-11">
                    <Spinner loading={true}>
                      <Plus16 />
                    </Spinner>
                  </span>
                ) : (
                  <Plus16 />
                )}
                Auto-Assign
              </Button>
              {Object.keys(uiState.rowSelection).length > 0 && (
                <Button
                  color="red"
                  variant="classic"
                  size="2"
                  onClick={() => dispatch({ type: 'SET_IS_REMOVE_DIALOG_OPEN', payload: true })}
                >
                  <Trash20 />
                  Remove
                </Button>
              )}
            </div>
          </div>

          <Stats
            creatorsThisWeek={stats.totalAssignments}
            postsThisWeek={stats.pendingCount}
            totalViews={stats.verifiedToday}
            likesBottedToday={stats.likesBottedToday}
          />

          <div className="flex gap-3 mb-6">
            <Select.Root
              value={uiState.platformFilter}
              onValueChange={(value) => dispatch({ type: 'SET_PLATFORM_FILTER', payload: value as any })}
            >
              <Select.Trigger className="w-[140px]">
                Platform: {uiState.platformFilter === 'all' ? 'All' : uiState.platformFilter}
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="all">All Platforms</Select.Item>
                <Select.Item value="tiktok">TikTok</Select.Item>
                <Select.Item value="instagram">Instagram</Select.Item>
              </Select.Content>
            </Select.Root>

            <Select.Root
              value={uiState.statusFilter}
              onValueChange={(value) => dispatch({ type: 'SET_STATUS_FILTER', payload: value as any })}
            >
              <Select.Trigger className="w-[140px]">
                Status: {uiState.statusFilter === 'all' ? 'All' : uiState.statusFilter}
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="all">All Status</Select.Item>
                <Select.Item value="pending">Pending</Select.Item>
                <Select.Item value="assigned">Assigned</Select.Item>
                <Select.Item value="commented">Commented</Select.Item>
                <Select.Item value="verified">Verified</Select.Item>
                <Select.Item value="likes_botted">Likes Botted</Select.Item>
              </Select.Content>
            </Select.Root>

            <div className="flex gap-2">
              <Button
                variant={uiState.dateRange === 'this-week' ? 'classic' : 'ghost'}
                size="2"
                onClick={() => dispatch({ type: 'SET_DATE_RANGE', payload: 'this-week' })}
              >
                This Week
              </Button>
              <Button
                variant={uiState.dateRange === 'last-week' ? 'classic' : 'ghost'}
                size="2"
                onClick={() => dispatch({ type: 'SET_DATE_RANGE', payload: 'last-week' })}
              >
                Last Week
              </Button>
            </div>
          </div>

          <Card className="overflow-hidden rounded-2xl border border-border bg-surface shadow-md [&>*]:p-0">
            <div className="overflow-x-auto">
              <Table.Root>
                <Table.Table>
                  <Table.Header>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <Table.Row key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <Table.ColumnHeaderCell
                            key={header.id}
                            className="whitespace-nowrap px-4 py-3"
                            style={{ width: header.getSize() }}
                          >
                            {header.isPlaceholder
                              ? null
                              : flexRender(
                                  header.column.columnDef.header,
                                  header.getContext()
                                )}
                          </Table.ColumnHeaderCell>
                        ))}
                      </Table.Row>
                    ))}
                  </Table.Header>
                  <Table.Body>
                    {table.getRowModel().rows.map((row) => (
                      <Table.Row key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <Table.Cell
                            key={cell.id}
                            className="px-4 py-3"
                            style={{ width: cell.column.getSize() }}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </Table.Cell>
                        ))}
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Table>
              </Table.Root>
            </div>

            <div className="flex items-center justify-between p-4 border-t border-border">
              <Text size="2" className="text-gray-11">
                Assignments: {filteredAssignments.length}
              </Text>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="1"
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                >
                  <ChevronLeft16 />
                  Previous
                </Button>
                {Array.from({ length: table.getPageCount() }, (_, i) => i).map((pageIndex) => (
                  <Button
                    key={pageIndex}
                    variant="ghost"
                    size="1"
                    onClick={() => table.setPageIndex(pageIndex)}
                    className={table.getState().pagination.pageIndex === pageIndex ? "bg-gray-4 text-gray-12" : ""}
                  >
                    {pageIndex + 1}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  size="1"
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                >
                  Next
                  <ChevronRight16 />
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Check Comments Dialog */}
      <Dialog.Root open={uiState.isCheckDialogOpen} onOpenChange={(open) => {
        dispatch({ type: 'SET_IS_CHECK_DIALOG_OPEN', payload: open });
        if (!open) {
          setCheckResult(null);
          setCheckingAssignment(null);
          dispatch({ type: 'SET_SELECTED_ASSIGNMENT_ID', payload: null });
        }
      }}>
        <Dialog.Content className="max-w-lg">
          <Dialog.Title>
            <Text size="4" weight="bold" className="text-gray-12">
              Check Comments
            </Text>
          </Dialog.Title>
          <div className="mt-4">
            {checkingAssignment ? (
              <div className="flex items-center gap-2">
                <Spinner loading={true} />
                <Text size="2" className="text-gray-11">
                  Checking comments...
                </Text>
              </div>
            ) : checkResult ? (
              <div className="space-y-4">
                {checkResult.comment ? (
                  <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <Text size="2" weight="medium" className="text-green-900 mb-2">
                      Comment Found!
                    </Text>
                    <Text size="2" className="text-gray-11">
                      {checkResult.comment.text}
                    </Text>
                    <Text size="1" className="text-gray-11 mt-2">
                      Likes: {checkResult.comment.likes}
                    </Text>
                  </div>
                ) : (
                  <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <Text size="2" className="text-yellow-900">
                      Comment not found. Please verify manually.
                    </Text>
                  </div>
                )}
              </div>
            ) : (
              <Text size="2" className="text-gray-11">
                Click the check button to verify comments.
              </Text>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Root>

      {/* Bot Likes Dialog */}
      <Dialog.Root open={uiState.isBotLikesDialogOpen} onOpenChange={(open) => {
        dispatch({ type: 'SET_IS_BOT_LIKES_DIALOG_OPEN', payload: open });
        if (!open) {
          setSelectedServiceId(null);
          setLikesQuantity('10');
          dispatch({ type: 'SET_SELECTED_ASSIGNMENT_ID', payload: null });
        }
      }}>
        <Dialog.Content className="max-w-lg">
          <Dialog.Title>
            <Text size="4" weight="bold" className="text-gray-12">
              Bot Likes
            </Text>
          </Dialog.Title>
          <div className="mt-4 space-y-4">
            <div>
              <Text as="label" size="2" className="block text-text-label font-medium mb-2">
                Service
              </Text>
              <Select.Root
                value={selectedServiceId?.toString() || ''}
                onValueChange={(value) => setSelectedServiceId(parseInt(value))}
              >
                <Select.Trigger className="w-full">
                  {selectedServiceId
                    ? panelServices.find(s => s.service === selectedServiceId)?.name || 'Select service'
                    : 'Select service'}
                </Select.Trigger>
                <Select.Content>
                  {panelServices.map((service) => (
                    <Select.Item key={service.service} value={service.service.toString()}>
                      {service.name} - ${service.rate}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </div>
            <div>
              <Text as="label" size="2" className="block text-text-label font-medium mb-2">
                Quantity
              </Text>
              <TextField.Root>
                <TextField.Input
                  type="number"
                  value={likesQuantity}
                  onChange={(e) => setLikesQuantity(e.target.value)}
                  placeholder="10"
                />
              </TextField.Root>
            </div>
            <div className="flex gap-3 pt-2 border-t border-border-light">
              <Dialog.Close>
                <Button variant="surface" size="2" className="flex-1">
                  Cancel
                </Button>
              </Dialog.Close>
              <Button
                color="green"
                size="2"
                variant="classic"
                onClick={handleConfirmBotLikes}
                disabled={!selectedServiceId || !likesQuantity}
                className="flex-1"
              >
                Submit Order
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Root>

      {/* Delete Dialog */}
      <AlertDialog.Root open={uiState.isRemoveDialogOpen} onOpenChange={(open) =>
        dispatch({ type: 'SET_IS_REMOVE_DIALOG_OPEN', payload: open })
      }>
        <AlertDialog.Content size="3" style={{ maxWidth: 450 }}>
          <AlertDialog.Title>
            Remove Assignments
          </AlertDialog.Title>
          <AlertDialog.Description>
            Are you sure you want to remove {Object.keys(uiState.rowSelection).length} assignment(s)? This action cannot be undone.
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
                onClick={handleDeleteAssignments}
              >
                Remove
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </>
  );
}
