import { useReducer, useCallback } from "react";

interface MigrateState {
  isMigrating: boolean;
  isModalOpen: boolean;
  selectedFile: File | null;
  csvError: string;
  isDragging: boolean;
}

type MigrateAction =
  | { type: 'SET_MIGRATING'; payload: boolean }
  | { type: 'SET_MODAL_OPEN'; payload: boolean }
  | { type: 'SET_SELECTED_FILE'; payload: File | null }
  | { type: 'SET_CSV_ERROR'; payload: string }
  | { type: 'SET_DRAGGING'; payload: boolean }
  | { type: 'RESET' };

function migrateReducer(state: MigrateState, action: MigrateAction): MigrateState {
  switch (action.type) {
    case 'SET_MIGRATING':
      return { ...state, isMigrating: action.payload };
    case 'SET_MODAL_OPEN':
      return { ...state, isModalOpen: action.payload };
    case 'SET_SELECTED_FILE':
      return { ...state, selectedFile: action.payload };
    case 'SET_CSV_ERROR':
      return { ...state, csvError: action.payload };
    case 'SET_DRAGGING':
      return { ...state, isDragging: action.payload };
    case 'RESET':
      return {
        isMigrating: false,
        isModalOpen: false,
        selectedFile: null,
        csvError: '',
        isDragging: false,
      };
    default:
      return state;
  }
}

const initialState: MigrateState = {
  isMigrating: false,
  isModalOpen: false,
  selectedFile: null,
  csvError: '',
  isDragging: false,
};

export function useMigrate() {
  const [state, dispatch] = useReducer(migrateReducer, initialState);

  const setMigrating = useCallback((isMigrating: boolean) => {
    dispatch({ type: 'SET_MIGRATING', payload: isMigrating });
  }, []);

  const openModal = useCallback(() => {
    dispatch({ type: 'SET_MODAL_OPEN', payload: true });
    dispatch({ type: 'SET_CSV_ERROR', payload: '' });
  }, []);

  const closeModal = useCallback(() => {
    dispatch({ type: 'SET_MODAL_OPEN', payload: false });
  }, []);

  const setSelectedFile = useCallback((file: File | null) => {
    dispatch({ type: 'SET_SELECTED_FILE', payload: file });
  }, []);

  const setCsvError = useCallback((error: string) => {
    dispatch({ type: 'SET_CSV_ERROR', payload: error });
  }, []);

  const setDragging = useCallback((isDragging: boolean) => {
    dispatch({ type: 'SET_DRAGGING', payload: isDragging });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  return {
    isMigrating: state.isMigrating,
    isModalOpen: state.isModalOpen,
    selectedFile: state.selectedFile,
    csvError: state.csvError,
    isDragging: state.isDragging,
    setMigrating,
    openModal,
    closeModal,
    setSelectedFile,
    setCsvError,
    setDragging,
    reset,
  };
}

