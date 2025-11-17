"use client";

import { useReducer, useMemo, useEffect, useRef, useCallback } from "react";
import { FormProvider } from "react-hook-form";
import { toast } from "sonner";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  flexRender,
  type SortingState,
} from "@tanstack/react-table";
import {
  Button,
  Card,
  Text,
  Table,
  Dialog,
  Spinner,
  AlertDialog,
} from "frosted-ui";
import {
  ChevronLeft16,
  ChevronRight16,
  Upload16,
  Plus16,
  Trash20,
  Download16,
} from "@frosted-ui/icons";
import type { DateRange } from "@/lib/types";
import { getWeekRange, filterVideosByDateRange } from "@/lib/calc";
import { validateCSVFile } from "@/lib/csv";
import { useColumns } from "@/components/table/columns";
import { Stats } from "@/components/stats";
import { useCreators } from "@/hooks/useCreators";
import { useMigrate } from "@/hooks/useMigrate";
import { useCreatorForm, type CreatorFormData } from "@/hooks/useForm";
import { useRefresh } from "@/hooks/useRefresh";
import { CreatorForm } from "@/components/form";
import { fetchCreatorData, updateCreatorFromApiData, createCreatorFromFormData, refreshCreatorsData } from "@/lib/helpers";
import { processMigration } from "@/lib/migration";
import { colors, constants } from "@/lib/tokens";
import { createErrorHandler } from "@/lib/error-handler";
import { saveCreatorToSupabase, loadCreatorsFromSupabase, deleteCreatorsFromSupabase } from "@/lib/supabase";
import { CreatorDetailsSheet } from "@/components/creator-sheet";
import { addTaskForCreator, removeTaskForCreator } from "@/lib/tasks";
import { calculateStatusFromVideos } from "@/lib/calc";

interface UIState {
  rowSelection: Record<string, boolean>;
  sorting: SortingState;
  isRemoveDialogOpen: boolean;
  isModalOpen: boolean;
  isSubmitting: boolean;
  dateRange: DateRange;
  selectedCreatorId: string | null;
  isSheetOpen: boolean;
}

type UIAction =
  | { type: 'SET_ROW_SELECTION'; payload: Record<string, boolean> }
  | { type: 'SET_SORTING'; payload: SortingState }
  | { type: 'SET_IS_REMOVE_DIALOG_OPEN'; payload: boolean }
  | { type: 'SET_IS_MODAL_OPEN'; payload: boolean }
  | { type: 'SET_IS_SUBMITTING'; payload: boolean }
  | { type: 'SET_DATE_RANGE'; payload: DateRange }
  | { type: 'SET_SELECTED_CREATOR_ID'; payload: string | null }
  | { type: 'SET_IS_SHEET_OPEN'; payload: boolean };

function uiReducer(state: UIState, action: UIAction): UIState {
  switch (action.type) {
    case 'SET_ROW_SELECTION':
      return { ...state, rowSelection: action.payload };
    case 'SET_SORTING':
      return { ...state, sorting: action.payload };
    case 'SET_IS_REMOVE_DIALOG_OPEN':
      return { ...state, isRemoveDialogOpen: action.payload };
    case 'SET_IS_MODAL_OPEN':
      return { ...state, isModalOpen: action.payload };
    case 'SET_IS_SUBMITTING':
      return { ...state, isSubmitting: action.payload };
    case 'SET_DATE_RANGE':
      return { ...state, dateRange: action.payload };
    case 'SET_SELECTED_CREATOR_ID':
      return { ...state, selectedCreatorId: action.payload };
    case 'SET_IS_SHEET_OPEN':
      return { ...state, isSheetOpen: action.payload };
    default:
      return state;
  }
}

const initialState: UIState = {
  rowSelection: {},
  sorting: [],
  isRemoveDialogOpen: false,
  isModalOpen: false,
  isSubmitting: false,
  dateRange: 'this-week',
  selectedCreatorId: null,
  isSheetOpen: false,
};

export default function Creators() {
  const [uiState, dispatch] = useReducer(uiReducer, initialState);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const errorHandler = useMemo(() => createErrorHandler({ component: 'Creators' }), []);

  const currentWeek = useMemo(() => {
    const currentDay = new Date().getDate();
    return Math.min(Math.ceil(currentDay / constants.week.divisor), constants.week.maxWeeksPerMonth);
  }, []);

  const creatorsHook = useCreators();
  const migrateHook = useMigrate();
  const form = useCreatorForm();

  const {
    creators,
    visibleCreators,
    profilePictureCache,
    loading,
    addCreator,
    addCreators,
    removeCreators,
    setProfilePicture,
    setLoadedImage,
    startRefresh,
    completeRefresh,
    setLoading,
  } = creatorsHook;

  const creatorsThisWeek = useMemo(() => {
    return visibleCreators.length;
  }, [visibleCreators]);

  const postsThisWeek = useMemo(() => {
    const { start, end } = getWeekRange('this-week');
    return visibleCreators.reduce((count, creator) => {
      if (!creator.videos || creator.videos.length === 0) return count;
      const weekPosts = creator.videos.filter((video) => {
        const timestamp = video.createTime || video.timestamp;
        if (!timestamp) return false;
        const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
        return videoDate >= start && videoDate <= end;
      });
      return count + weekPosts.length;
    }, 0);
  }, [visibleCreators]);

  const totalViews = useMemo(() => {
    const { start, end } = getWeekRange('this-week');
    return visibleCreators.reduce((sum, creator) => {
      if (!creator.videos || creator.videos.length === 0) return sum;
      const weekVideos = creator.videos.filter((video) => {
        const timestamp = video.createTime || video.timestamp;
        if (!timestamp) return false;
        const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
        return videoDate >= start && videoDate <= end;
      });
      const weekViews = weekVideos.reduce((videoSum, video) => videoSum + (video.views || 0), 0);
      return sum + weekViews;
    }, 0);
  }, [visibleCreators]);

  useEffect(() => {
    const loadCreators = async () => {
      try {
        setLoading(true);
        const loadedCreators = await loadCreatorsFromSupabase();
        const sortedCreators = [...loadedCreators].sort((a, b) => {
          const aVideos = filterVideosByDateRange(a.videos || [], uiState.dateRange);
          const bVideos = filterVideosByDateRange(b.videos || [], uiState.dateRange);
          const aViews = aVideos.reduce((sum, video) => sum + (video.views || 0), 0);
          const bViews = bVideos.reduce((sum, video) => sum + (video.views || 0), 0);
          return bViews - aViews;
        });
        addCreators(sortedCreators);
        dispatch({ type: 'SET_SORTING', payload: [{ id: 'totalViews', desc: true }] });
      } catch (error) {
        errorHandler.handle(error);
        toast.error('Failed to load creators from database', { icon: null });
      } finally {
        setLoading(false);
      }
    };
    loadCreators();
  }, [addCreators, errorHandler, setLoading, uiState.dateRange, dispatch]);

  useEffect(() => {
    if (loading || visibleCreators.length === 0) return;

    visibleCreators.forEach((creator) => {
      const computedStatus = creator.videos && creator.videos.length > 0
        ? calculateStatusFromVideos(creator.videos, creator.status)
        : creator.status || "attention";

      if (computedStatus === "attention") {
        addTaskForCreator(creator.id, creator.name);
      } else {
        removeTaskForCreator(creator.id, creator.name);
      }
    });
  }, [visibleCreators, loading]);

  const handleCreateCreator = useCallback(async (data: CreatorFormData) => {
    dispatch({ type: 'SET_IS_SUBMITTING', payload: true });
    dispatch({ type: 'SET_IS_MODAL_OPEN', payload: false });
      
    try {
      const newCreatorId = `temp-${Date.now()}`;
      let newCreator = createCreatorFromFormData(data, newCreatorId);
      
      const apiData = await fetchCreatorData(data.instagramUrl, data.tiktokUrl);
      
      if (apiData) {
        newCreator = updateCreatorFromApiData(newCreator, apiData, uiState.dateRange);
        
        if (newCreator.profilePictureUrl) {
          setProfilePicture(newCreatorId, newCreator.profilePictureUrl);
        }
      } else {
        toast.error('Failed to fetch creator data. Please try again.', { icon: null });
      }
      
      try {
        await saveCreatorToSupabase(newCreator);
        addCreator(newCreator);
      } catch (error) {
        errorHandler.handle(error);
        toast.error('Failed to save creator to database', { icon: null });
        return;
      }
      form.reset();
      toast.success('Creator added successfully', { icon: null });
    } catch (error) {
      errorHandler.handle(error);
      toast.error('Failed to create creator. Please check your input and try again.', { icon: null });
    } finally {
      dispatch({ type: 'SET_IS_SUBMITTING', payload: false });
    }
  }, [uiState.dateRange, addCreator, setProfilePicture, form, errorHandler]);

  const handleDownloadTemplate = () => {
    const csvContent = `name,instagram_url,tiktok_url,created_at
Creator 1,https://www.instagram.com/example,https://www.tiktok.com/@example,Nov 1
Creator 2,https://www.instagram.com/example,https://www.tiktok.com/@example,Nov 2`;
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const { timeUntilRefresh, setIsRefreshing } = useRefresh({ refreshHour: 0, refreshMinute: 0 });

  const performRefresh = useCallback(async () => {
    if (creators.length === 0) return;
    
    setIsRefreshing(true);
    const creatorsToRefresh = [...creators];
    startRefresh();
    
    try {
      const result = await refreshCreatorsData(
        creatorsToRefresh,
        uiState.dateRange,
        (updatedCreator) => {
            if (updatedCreator.profilePictureUrl) {
            setProfilePicture(updatedCreator.id, updatedCreator.profilePictureUrl);
              }
        }
      );
      
      for (const creator of result.creators) {
        try {
          await saveCreatorToSupabase(creator);
        } catch (error) {
          errorHandler.handle(error);
          console.error(`Failed to save creator ${creator.id}:`, error);
        }
      }
      
      const sortedCreators = [...result.creators].sort((a, b) => {
        const aVideos = filterVideosByDateRange(a.videos || [], uiState.dateRange);
        const bVideos = filterVideosByDateRange(b.videos || [], uiState.dateRange);
        const aViews = aVideos.reduce((sum, video) => sum + (video.views || 0), 0);
        const bViews = bVideos.reduce((sum, video) => sum + (video.views || 0), 0);
          return bViews - aViews;
      });
      
      completeRefresh(sortedCreators);
      
      dispatch({ type: 'SET_SORTING', payload: [{ id: 'totalViews', desc: true }] });
      
      if (result.failedCount > 0) {
        toast.error(
          `Refresh completed with errors: ${result.failedCount} creator(s) failed after retries. Some data may be outdated.`,
          { icon: null }
        );
      } else {
        toast.success('Creators refreshed successfully', { icon: null });
      }
    } catch (error) {
      errorHandler.handle(error);
      toast.error('Failed to refresh creator data. Please try again later.', { icon: null });
    } finally {
      setIsRefreshing(false);
    }
  }, [creators, uiState.dateRange, startRefresh, completeRefresh, setProfilePicture, errorHandler, setIsRefreshing]);

  const handleMigrate = useCallback(() => {
    migrateHook.openModal();
  }, [migrateHook]);

  const handleFileSelect = useCallback(async (file: File) => {
    migrateHook.setCsvError('');
    const validation = await validateCSVFile(file);
    if (validation.valid) {
      migrateHook.setSelectedFile(file);
    } else {
      migrateHook.setCsvError(validation.error || 'Invalid CSV file');
      migrateHook.setSelectedFile(null);
    }
  }, [migrateHook]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    migrateHook.setDragging(true);
  }, [migrateHook]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    migrateHook.setDragging(false);
  }, [migrateHook]);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    migrateHook.setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFileSelect(file);
    }
  }, [migrateHook, handleFileSelect]);


  const handleStartMigration = useCallback(async () => {
    if (!migrateHook.selectedFile) return;
    
    try {
      const validation = await validateCSVFile(migrateHook.selectedFile);
      if (!validation.valid) {
        migrateHook.setCsvError(validation.error || 'Invalid CSV file');
        return;
      }
    } catch {
      migrateHook.setCsvError('Failed to validate CSV file');
      return;
    }
    
    migrateHook.setMigrating(true);
    migrateHook.closeModal();
    
    try {
      const result = await processMigration(
        migrateHook.selectedFile,
        uiState.dateRange,
        {
          onCreatorAdded: async (creator) => {
            try {
              await saveCreatorToSupabase(creator);
              addCreator(creator);
            } catch (error) {
              errorHandler.handle(error);
              throw error;
            }
          },
          onProfilePictureSet: (id, url) => {
            setProfilePicture(id, url);
          },
          onImageLoaded: (id) => {
            setLoadedImage(id);
          },
          onProgress: () => {
          },
        }
      );

      if (result.failedCount > 0) {
        toast.error(
          `Migration completed with errors: ${result.failedCount} creator(s) failed after ${result.totalAttempts} attempts. Some data may be incomplete.`,
          { icon: null }
        );
      } else {
        toast.success(`Migration complete: ${result.processedCount} creators processed successfully`, { icon: null });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to process migration';
      if (errorMessage === 'CSV file is empty') {
        toast.error('CSV file is empty', { icon: null });
      } else {
        toast.error(errorMessage, { icon: null });
      }
    } finally {
      migrateHook.setMigrating(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [migrateHook, uiState.dateRange, addCreator, setProfilePicture, setLoadedImage, errorHandler]);

  const handleOpenCreator = useCallback((creatorId: string) => {
    dispatch({ type: 'SET_SELECTED_CREATOR_ID', payload: creatorId });
    dispatch({ type: 'SET_IS_SHEET_OPEN', payload: true });
  }, []);

  const columns = useColumns({
    profilePictureCache,
    dateRange: uiState.dateRange,
    setLoadedImages: setLoadedImage,
    onOpenCreator: handleOpenCreator,
  });

  const tableColumns = useMemo(() => columns, [columns]);

  const filteredCreators = useMemo(() => {
    return visibleCreators;
  }, [visibleCreators]);

  const table = useReactTable({
    data: filteredCreators,
    columns: tableColumns,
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
    columnResizeMode: 'onChange',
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

  return (
    <>
      <div className="flex-1 overflow-y-auto">
      <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex flex-col gap-1">
              <Text size="4" weight="bold" className="text-gray-12">
                Creator Database - Week {currentWeek}
              </Text>
              <Text size="1" className="text-gray-11">
                Next refresh in {timeUntilRefresh.hours}h {timeUntilRefresh.minutes}m ({timeUntilRefresh.localTime})
              </Text>
            </div>
            <div className="flex gap-3">
              <Button 
                color="green"
                size="2"
                variant="classic"
                onClick={handleDownloadTemplate}
              >
                <Download16 />
                CSV Template
              </Button>
              <Button 
                color="green"
                size="2"
                variant="classic"
                onClick={handleMigrate}
                disabled={migrateHook.isMigrating}
              >
                {migrateHook.isMigrating ? (
                  <span className="text-gray-11">
                    <Spinner loading={true}>
                      <Upload16 />
                    </Spinner>
                  </span>
                ) : (
                  <Upload16 />
                )}
                Migrate
              </Button>
              <Button 
                color="green"
                size="2"
                variant="classic"
                onClick={() => dispatch({ type: 'SET_IS_MODAL_OPEN', payload: true })}
                disabled={uiState.isSubmitting}
              >
                {uiState.isSubmitting ? (
                  <span className="text-gray-11">
                    <Spinner loading={true}>
                      <Plus16 />
                    </Spinner>
                  </span>
                ) : (
                  <Plus16 />
                )}
                Add Creator
              </Button>
              {Object.keys(uiState.rowSelection).length > 0 && (
                <AlertDialog.Root open={uiState.isRemoveDialogOpen} onOpenChange={(open) => dispatch({ type: 'SET_IS_REMOVE_DIALOG_OPEN', payload: open })}>
                  <AlertDialog.Trigger>
                    <Button 
                      color="red"
                      variant="classic" 
                      size="2"
                    >
                      <Trash20 />
                      Remove
                    </Button>
                  </AlertDialog.Trigger>
                  <AlertDialog.Content size="3" style={{ maxWidth: 450 }}>
                    <AlertDialog.Title>
                      Remove
                    </AlertDialog.Title>
                    <AlertDialog.Description>
                      Are you sure you want to remove {Object.keys(uiState.rowSelection).length} {Object.keys(uiState.rowSelection).length === 1 ? 'creator' : 'creators'}? This action cannot be undone.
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
                          onClick={async () => {
                            const selectedRows = table.getSelectedRowModel().rows;
                            const selectedIds = Array.from(new Set(selectedRows.map(row => row.original.id)));
                            try {
                              await deleteCreatorsFromSupabase(selectedIds);
                              removeCreators(selectedIds);
                              dispatch({ type: 'SET_ROW_SELECTION', payload: {} });
                              dispatch({ type: 'SET_IS_REMOVE_DIALOG_OPEN', payload: false });
                              toast.error(selectedIds.length === 1 
                                ? `Removed ${selectedIds.length} creator` 
                                : `Removed ${selectedIds.length} creators`,
                                { icon: null });
                            } catch (error) {
                              errorHandler.handle(error);
                              toast.error('Failed to remove creators from database', { icon: null });
                            }
                          }}
                        >
                          Remove
                        </Button>
                      </AlertDialog.Action>
                    </div>
                  </AlertDialog.Content>
                </AlertDialog.Root>
              )}
            </div>
          </div>

          <Stats 
            creatorsThisWeek={creatorsThisWeek}
            postsThisWeek={postsThisWeek}
            totalViews={totalViews}
          />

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
                  Creators: {filteredCreators.length}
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

      <Dialog.Root open={uiState.isModalOpen} onOpenChange={(open) => {
        dispatch({ type: 'SET_IS_MODAL_OPEN', payload: open });
        if (!open) {
          form.reset();
                    }
      }}>
        <FormProvider {...form}>
          <CreatorForm 
            onSubmit={handleCreateCreator}
            isSubmitting={uiState.isSubmitting}
            onClose={() => dispatch({ type: 'SET_IS_MODAL_OPEN', payload: false })}
          />
        </FormProvider>
      </Dialog.Root>

      <Dialog.Root open={migrateHook.isModalOpen} onOpenChange={(open) => {
        if (migrateHook.isMigrating) return; // prevent closing while migrating
        if (open) {
          migrateHook.openModal();
        } else {
          migrateHook.closeModal();
        }
      }}>
        <Dialog.Content className="max-w-lg">
          <Dialog.Title>
            <Text size="4" weight="bold" className="text-gray-12">
              Migrate Creators
            </Text>
          </Dialog.Title>
          <div className="space-y-5">
            <div className="space-y-1">
              <input
                id="csv-upload"
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    await handleFileSelect(file);
                  }
                }}
                aria-required="true"
                aria-invalid={migrateHook.csvError ? 'true' : 'false'}
                aria-describedby={migrateHook.csvError ? 'csv-error' : undefined}
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg py-10 px-6 text-center cursor-pointer transition-colors ${
                  migrateHook.isDragging 
                    ? 'border-brand-green' 
                    : 'border-border-light hover:border-brand-green'
                }`}
                style={{
                  backgroundColor: migrateHook.isDragging ? colors.background.greenTint : 'transparent',
                }}
                role="button"
                tabIndex={0}
                aria-label="Upload CSV file"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
              >
                {migrateHook.selectedFile ? (
                  <Text size="3" weight="medium" className="text-brand-green break-all">
                    {migrateHook.selectedFile.name.length > 40 ? `${migrateHook.selectedFile.name.substring(0, 37)}...` : migrateHook.selectedFile.name}
                  </Text>
                ) : (
                  <Text size="3" weight="medium" className="text-gray-12">
                    Click to upload CSV
                  </Text>
                )}
              </div>
              {migrateHook.csvError && (
                <Text id="csv-error" size="1" className="mt-1 text-brand-red" role="alert" aria-live="polite">
                  {migrateHook.csvError}
                  </Text>
              )}
            </div>
            <div className="flex gap-3 pt-2 border-t border-border-light">
              <Dialog.Close>
                <Button
                  variant="surface"
                  size="2"
                  className="flex-1 bg-surface text-text border border-border"
                  aria-label="Cancel migration"
                >
                  Cancel
                </Button>
              </Dialog.Close>
              <Button
                color="green"
                size="2"
                variant="classic"
                onClick={handleStartMigration}
                disabled={!migrateHook.selectedFile || !!migrateHook.csvError || migrateHook.isMigrating}
                className="flex-1"
                aria-label={migrateHook.isMigrating ? 'Migrating creators...' : 'Start migration'}
              >
                {migrateHook.isMigrating ? (
                  <span className="text-gray-11 mr-2">
                    <Spinner loading={true} />
                  </span>
                ) : null}
                {migrateHook.isMigrating ? 'Migrating...' : 'Start Migration'}
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Root>

      {/* Creator Details Sheet */}
      <CreatorDetailsSheet
        creator={uiState.selectedCreatorId ? visibleCreators.find(
          (c) => c.id === uiState.selectedCreatorId
        ) || null : null}
        isOpen={uiState.isSheetOpen}
        onOpenChange={(open) => {
          dispatch({ type: 'SET_IS_SHEET_OPEN', payload: open });
          if (!open) {
            dispatch({ type: 'SET_SELECTED_CREATOR_ID', payload: null });
          }
        }}
      />

    </>
  );
}