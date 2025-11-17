import { useReducer, useMemo, useCallback } from "react";
import type { Creator } from "@/lib/types";
import { removeDuplicates } from "@/lib/utils";

interface CreatorsState {
  creators: Creator[];
  profilePictureCache: Record<string, string>;
  loadedImages: Set<string>;
  loading: boolean;
}

type CreatorsAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_CREATORS'; payload: Creator[] }
  | { type: 'ADD_CREATOR'; payload: Creator }
  | { type: 'ADD_CREATORS'; payload: Creator[] }
  | { type: 'UPDATE_CREATOR'; payload: { id: string; updates: Partial<Creator> } }
  | { type: 'REMOVE_CREATORS'; payload: string[] }
  | { type: 'SET_PROFILE_PICTURE'; payload: { id: string; url: string } }
  | { type: 'SET_LOADED_IMAGE'; payload: string }
  | { type: 'CLEAR_ALL' }
  | { type: 'REFRESH_START' }
  | { type: 'REFRESH_COMPLETE'; payload: Creator[] };

function creatorsReducer(state: CreatorsState, action: CreatorsAction): CreatorsState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_CREATORS':
      return { ...state, creators: action.payload };
    case 'ADD_CREATOR':
      return {
        ...state,
        creators: removeDuplicates([...state.creators, action.payload]),
      };
    case 'ADD_CREATORS':
      return {
        ...state,
        creators: removeDuplicates([...state.creators, ...action.payload]),
      };
    case 'UPDATE_CREATOR':
      return {
        ...state,
        creators: state.creators.map(c =>
          c.id === action.payload.id ? { ...c, ...action.payload.updates } : c
        ),
      };
    case 'REMOVE_CREATORS':
      return {
        ...state,
        creators: state.creators.filter(c => !action.payload.includes(c.id)),
      };
    case 'SET_PROFILE_PICTURE':
      return {
        ...state,
        profilePictureCache: {
          ...state.profilePictureCache,
          [action.payload.id]: action.payload.url,
        },
      };
    case 'SET_LOADED_IMAGE':
      return {
        ...state,
        loadedImages: new Set(state.loadedImages).add(action.payload),
      };
    case 'CLEAR_ALL':
      return {
        ...state,
        creators: [],
        profilePictureCache: {},
        loadedImages: new Set(),
      };
    case 'REFRESH_START':
      return {
        ...state,
        creators: [],
        profilePictureCache: {},
        loadedImages: new Set(),
      };
    case 'REFRESH_COMPLETE':
      return {
        ...state,
        creators: action.payload,
      };
    default:
      return state;
  }
}

const initialState: CreatorsState = {
  creators: [],
  profilePictureCache: {},
  loadedImages: new Set(),
  loading: true,
};

export function useCreators() {
  const [state, dispatch] = useReducer(creatorsReducer, initialState);

  const visibleCreators = useMemo(() => state.creators, [state.creators]);

  const stats = useMemo(() => {
    const totalCreators = visibleCreators.length;
    const activeCreators = visibleCreators.filter(c => c.status === 'active').length;
    return { totalCreators, activeCreators };
  }, [visibleCreators]);

  const addCreator = useCallback((creator: Creator) => {
    dispatch({ type: 'ADD_CREATOR', payload: creator });
  }, []);

  const addCreators = useCallback((creators: Creator[]) => {
    dispatch({ type: 'ADD_CREATORS', payload: creators });
  }, []);

  const updateCreator = useCallback((id: string, updates: Partial<Creator>) => {
    dispatch({ type: 'UPDATE_CREATOR', payload: { id, updates } });
  }, []);

  const removeCreators = useCallback((ids: string[]) => {
    dispatch({ type: 'REMOVE_CREATORS', payload: ids });
  }, []);

  const setProfilePicture = useCallback((id: string, url: string) => {
    dispatch({ type: 'SET_PROFILE_PICTURE', payload: { id, url } });
  }, []);

  const setLoadedImage = useCallback((id: string) => {
    dispatch({ type: 'SET_LOADED_IMAGE', payload: id });
  }, []);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  const startRefresh = useCallback(() => {
    dispatch({ type: 'REFRESH_START' });
  }, []);

  const completeRefresh = useCallback((creators: Creator[]) => {
    dispatch({ type: 'REFRESH_COMPLETE', payload: creators });
  }, []);

  const setLoading = useCallback((loading: boolean) => {
    dispatch({ type: 'SET_LOADING', payload: loading });
  }, []);

  return {
    creators: state.creators,
    visibleCreators,
    profilePictureCache: state.profilePictureCache,
    loadedImages: state.loadedImages,
    loading: state.loading,
    stats,
    addCreator,
    addCreators,
    updateCreator,
    removeCreators,
    setProfilePicture,
    setLoadedImage,
    clearAll,
    startRefresh,
    completeRefresh,
    setLoading,
  };
}

