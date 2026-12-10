import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Compass,
  Copy,
  Eraser,
  Eye,
  Flame,
  Globe,
  Hammer,
  Heart,
  Landmark,
  Layers,
  Moon,
  Mountain,
  Paintbrush,
  Plus,
  Redo2,
  RotateCw,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  IslandAtmosphere,
  IslandBiome,
  IslandPlacedItem,
  IslandPropKind,
  IslandTemplateId,
  OctoberIslandData,
  UserProfile,
  WritingDocument,
} from '../types';
import {
  BIOME_CODE,
  ISLAND_GRID_SIZE,
  ISLAND_MAX_ITEMS,
  ISLAND_PROP_CATALOG,
  ISLAND_PROP_MAP,
  ISLAND_TEMPLATES,
  TerrainBrushMode,
  applyTerrainBrush,
  createIslandFromTemplate,
  decodeHeights,
  encodeHeights,
  sampleGroundHeight,
  sanitizeIslandData,
} from '../utils/islandTerrain';
import { screenFieldsForSafety } from '../utils/safetyModeration';
import {
  IslandCameraPreset,
  IslandEditorMode,
  IslandViewport3D,
} from './island/IslandViewport3D';

export interface OctoberIslandViewProps {
  documents: WritingDocument[];
  profile: UserProfile;
  authUid: string | null;
  myIsland: OctoberIslandData;
  communityIslands: OctoberIslandData[];
  likedIslandIds: string[];
  onSaveMyIsland: (
    island: OctoberIslandData,
    options?: { syncCloud?: boolean; explicitPublish?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleLikeIsland: (island: OctoberIslandData) => Promise<void>;
  onOpenFlipbook: (docId: string) => void;
  onCreateBookForIsland: () => void;
  onSignIn: () => void;
  getAuthIdToken?: () => Promise<string | null>;
  showToast: (message: string) => void;
}

interface TerrainSnapshot {
  heights: Float32Array;
  paintBiomes: Uint8Array;
  items: IslandPlacedItem[];
}

const ATMOSPHERE_OPTIONS: {
  id: IslandAtmosphere;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'golden-hour', label: 'Golden Hour', icon: Sun },
  { id: 'morning-mist', label: 'Morning Mist', icon: Sunrise },
  { id: 'autumn-dusk', label: 'Autumn Dusk', icon: Sunset },
  { id: 'starlit-night', label: 'Starlit Night', icon: Moon },
];

const BIOME_OPTIONS: { id: IslandBiome; label: string; swatch: string }[] = [
  { id: 'sand', label: 'Sand', swatch: '#d6be92' },
  { id: 'meadow', label: 'Meadow', swatch: '#5f7748' },
  { id: 'autumn-leaves', label: 'Autumn', swatch: '#bc6430' },
  { id: 'moss', label: 'Moss', swatch: '#41613d' },
  { id: 'cobble', label: 'Cobble', swatch: '#91877b' },
  { id: 'auto', label: 'Auto', swatch: '#6d7068' },
];

const SCULPT_OPTIONS: { id: Exclude<TerrainBrushMode, 'paint'>; label: string }[] = [
  { id: 'raise', label: 'Raise' },
  { id: 'lower', label: 'Carve' },
  { id: 'smooth', label: 'Smooth' },
  { id: 'flatten', label: 'Flatten' },
];

function countWordsInHtml(html: string): number {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return plain ? plain.split(' ').length : 0;
}

export const OctoberIslandView: React.FC<OctoberIslandViewProps> = ({
  documents,
  profile,
  authUid,
  myIsland,
  communityIslands,
  likedIslandIds,
  onSaveMyIsland,
  onToggleLikeIsland,
  onOpenFlipbook,
  onCreateBookForIsland,
  onSignIn,
  getAuthIdToken,
  showToast,
}) => {
  // Active island being viewed (either user's own workspace or visiting a community island)
  const [visitingIsland, setVisitingIsland] = useState<OctoberIslandData | null>(null);
  const activeIslandSource = visitingIsland || myIsland;
  const isReadOnlyVisit = Boolean(visitingIsland);

  // Live working copy of the user's own island
  const [workingMeta, setWorkingMeta] = useState<{
    id: string;
    title: string;
    description: string;
    atmosphere: IslandAtmosphere;
    isPublic: boolean;
    templateId: IslandTemplateId;
    likes: number;
    remixes: number;
    createdAt: number;
  }>(() => ({
    id: myIsland.id,
    title: myIsland.title,
    description: myIsland.description,
    atmosphere: myIsland.atmosphere,
    isPublic: myIsland.isPublic,
    templateId: myIsland.templateId || 'october-harbour',
    likes: myIsland.likes,
    remixes: myIsland.remixes,
    createdAt: myIsland.createdAt,
  }));

  const [heights, setHeights] = useState<Float32Array>(() =>
    decodeHeights(myIsland.heightsQ, myIsland.gridSize || ISLAND_GRID_SIZE)
  );
  const [paintBiomes, setPaintBiomes] = useState<Uint8Array>(
    () => new Uint8Array(myIsland.paintBiomes)
  );
  const [items, setItems] = useState<IslandPlacedItem[]>(() => myIsland.items);
  const [terrainVersion, setTerrainVersion] = useState(1);

  // Sync incoming cloud/local island swap (e.g. account sign-in switching islands)
  const lastSyncedSourceIdRef = useRef<string>(`${myIsland.id}:${myIsland.updatedAt}`);
  useEffect(() => {
    const sig = `${myIsland.id}:${myIsland.updatedAt}`;
    if (sig === lastSyncedSourceIdRef.current) return;
    lastSyncedSourceIdRef.current = sig;
    if (!visitingIsland) {
      setWorkingMeta({
        id: myIsland.id,
        title: myIsland.title,
        description: myIsland.description,
        atmosphere: myIsland.atmosphere,
        isPublic: myIsland.isPublic,
        templateId: myIsland.templateId || 'october-harbour',
        likes: myIsland.likes,
        remixes: myIsland.remixes,
        createdAt: myIsland.createdAt,
      });
      setHeights(decodeHeights(myIsland.heightsQ, myIsland.gridSize || ISLAND_GRID_SIZE));
      setPaintBiomes(new Uint8Array(myIsland.paintBiomes));
      setItems(myIsland.items);
      setTerrainVersion((v) => v + 1);
    }
  }, [myIsland, visitingIsland]);

  // Display state (either visiting island's terrain or user's working terrain)
  const displayHeights = useMemo(() => {
    if (!visitingIsland) return heights;
    return decodeHeights(visitingIsland.heightsQ, visitingIsland.gridSize || ISLAND_GRID_SIZE);
  }, [visitingIsland, heights]);

  const displayBiomes = useMemo(() => {
    if (!visitingIsland) return paintBiomes;
    return new Uint8Array(visitingIsland.paintBiomes);
  }, [visitingIsland, paintBiomes]);

  const displayItems = visitingIsland ? visitingIsland.items : items;
  const displayAtmosphere = visitingIsland ? visitingIsland.atmosphere : workingMeta.atmosphere;
  const displayTitle = visitingIsland ? visitingIsland.title : workingMeta.title;

  // Editor tool state
  const [mode, setMode] = useState<IslandEditorMode>('explore');
  const [sculptMode, setSculptMode] = useState<Exclude<TerrainBrushMode, 'paint'>>('raise');
  const [paintBiome, setPaintBiome] = useState<IslandBiome>('autumn-leaves');
  const [brushRadius, setBrushRadius] = useState<number>(3.6);
  const [selectedPropKind, setSelectedPropKind] = useState<IslandPropKind>('writers-cottage');
  const [placementRotation, setPlacementRotation] = useState<number>(0);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [cameraPresetRequest, setCameraPresetRequest] = useState<{
    preset: IslandCameraPreset;
    nonce: number;
  } | null>(null);

  // Contextual drawers (closed by default for 100% unobstructed 3D viewport)
  const [openDrawer, setOpenDrawer] = useState<'none' | 'library' | 'community'>('none');
  const [communityTab, setCommunityTab] = useState<'community' | 'templates'>('community');
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'mine' | 'published'>('all');
  const [librarySearch, setLibrarySearch] = useState('');
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [dirtyLocal, setDirtyLocal] = useState(false);

  // Optional Gemini Island Architect
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<TerrainSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<TerrainSnapshot[]>([]);

  const heightsRef = useRef(heights);
  heightsRef.current = heights;
  const paintBiomesRef = useRef(paintBiomes);
  paintBiomesRef.current = paintBiomes;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const flattenTargetRef = useRef<number | undefined>(undefined);

  const pushUndoSnapshot = useCallback(() => {
    setUndoStack((prev) => {
      const snap: TerrainSnapshot = {
        heights: new Float32Array(heightsRef.current),
        paintBiomes: new Uint8Array(paintBiomesRef.current),
        items: itemsRef.current.map((it) => ({ ...it })),
      };
      return [...prev.slice(-19), snap];
    });
    setRedoStack([]);
  }, []);

  const buildCurrentIslandPayload = useCallback(
    (overrides?: Partial<OctoberIslandData>): OctoberIslandData => {
      const now = Date.now();
      return sanitizeIslandData({
        id: workingMeta.id,
        ownerId: authUid || profile.uid || 'local-writer',
        ownerName: profile.displayName || 'Writer',
        ownerHandle: profile.handle || 'writer',
        title: workingMeta.title.trim() || 'October Harbour',
        description: workingMeta.description.trim(),
        atmosphere: workingMeta.atmosphere,
        gridSize: ISLAND_GRID_SIZE,
        heightsQ: encodeHeights(heightsRef.current),
        paintBiomes: Array.from(paintBiomesRef.current),
        items: itemsRef.current,
        isPublic: workingMeta.isPublic,
        templateId: workingMeta.templateId,
        likes: workingMeta.likes,
        remixes: workingMeta.remixes,
        createdAt: workingMeta.createdAt || now,
        updatedAt: now,
        ...overrides,
      });
    },
    [workingMeta, authUid, profile]
  );

  // Debounced auto-save to local storage when editing own island
  const persistLocalTimerRef = useRef<number | null>(null);
  const scheduleLocalSave = useCallback(() => {
    setDirtyLocal(true);
    if (persistLocalTimerRef.current) {
      window.clearTimeout(persistLocalTimerRef.current);
    }
    persistLocalTimerRef.current = window.setTimeout(() => {
      const payload = buildCurrentIslandPayload();
      lastSyncedSourceIdRef.current = `${payload.id}:${payload.updatedAt}`;
      void onSaveMyIsland(payload, { syncCloud: false }).then((res) => {
        if (res.ok) setDirtyLocal(false);
      });
    }, 650);
  }, [buildCurrentIslandPayload, onSaveMyIsland]);

  useEffect(() => {
    return () => {
      if (persistLocalTimerRef.current) {
        window.clearTimeout(persistLocalTimerRef.current);
      }
    };
  }, []);

  const handleUndo = useCallback(() => {
    if (isReadOnlyVisit || undoStack.length === 0) return;
    const prevSnap = undoStack[undoStack.length - 1];
    const currentSnap: TerrainSnapshot = {
      heights: new Float32Array(heightsRef.current),
      paintBiomes: new Uint8Array(paintBiomesRef.current),
      items: itemsRef.current.map((it) => ({ ...it })),
    };
    setRedoStack((r) => [...r.slice(-19), currentSnap]);
    setUndoStack((u) => u.slice(0, -1));
    setHeights(prevSnap.heights);
    setPaintBiomes(prevSnap.paintBiomes);
    setItems(prevSnap.items);
    setTerrainVersion((v) => v + 1);
    scheduleLocalSave();
  }, [isReadOnlyVisit, undoStack, scheduleLocalSave]);

  const handleRedo = useCallback(() => {
    if (isReadOnlyVisit || redoStack.length === 0) return;
    const nextSnap = redoStack[redoStack.length - 1];
    const currentSnap: TerrainSnapshot = {
      heights: new Float32Array(heightsRef.current),
      paintBiomes: new Uint8Array(paintBiomesRef.current),
      items: itemsRef.current.map((it) => ({ ...it })),
    };
    setUndoStack((u) => [...u.slice(-19), currentSnap]);
    setRedoStack((r) => r.slice(0, -1));
    setHeights(nextSnap.heights);
    setPaintBiomes(nextSnap.paintBiomes);
    setItems(nextSnap.items);
    setTerrainVersion((v) => v + 1);
    scheduleLocalSave();
  }, [isReadOnlyVisit, redoStack, scheduleLocalSave]);

  // Keyboard shortcuts: R rotate placement, H hide/show controls, Ctrl+Z/Y undo/redo, Esc close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key.toLowerCase() === 'r' && mode === 'make') {
        e.preventDefault();
        setPlacementRotation((r) => (r + Math.PI / 4) % (Math.PI * 2));
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setDockCollapsed((c) => !c);
        return;
      }
      if (e.key === 'Escape') {
        setSelectedItemId(null);
        setOpenDrawer('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo, mode]);

  // Sculpt / Paint callbacks from 3D viewport
  const handleBrushStroke = useCallback(
    (worldX: number, worldZ: number, isStrokeStart: boolean) => {
      if (isReadOnlyVisit) return;
      if (isStrokeStart) {
        pushUndoSnapshot();
        flattenTargetRef.current = sampleGroundHeight(
          heightsRef.current,
          ISLAND_GRID_SIZE,
          worldX,
          worldZ
        );
      }

      const activeBrushMode: TerrainBrushMode = mode === 'paint' ? 'paint' : sculptMode;
      const res = applyTerrainBrush(
        heightsRef.current,
        paintBiomesRef.current,
        ISLAND_GRID_SIZE,
        {
          mode: activeBrushMode,
          worldX,
          worldZ,
          radius: brushRadius,
          strength: activeBrushMode === 'smooth' ? 0.42 : 0.24,
          flattenTargetHeight: flattenTargetRef.current,
          paintBiome,
        }
      );

      heightsRef.current = res.heights;
      paintBiomesRef.current = res.paintBiomes;
      setHeights(res.heights);
      setPaintBiomes(res.paintBiomes);
      setTerrainVersion((v) => v + 1);
    },
    [isReadOnlyVisit, pushUndoSnapshot, mode, sculptMode, brushRadius, paintBiome]
  );

  const handleBrushStrokeEnd = useCallback(() => {
    if (isReadOnlyVisit) return;
    flattenTargetRef.current = undefined;
    scheduleLocalSave();
  }, [isReadOnlyVisit, scheduleLocalSave]);

  const handlePlaceItem = useCallback(
    (worldX: number, worldZ: number) => {
      if (isReadOnlyVisit) return;
      if (itemsRef.current.length >= ISLAND_MAX_ITEMS) {
        showToast(`Island limit reached (${ISLAND_MAX_ITEMS} items). Erase an item first.`);
        return;
      }
      const def = ISLAND_PROP_MAP[selectedPropKind];
      const groundH = sampleGroundHeight(heightsRef.current, ISLAND_GRID_SIZE, worldX, worldZ);
      if (!def.allowInWater && groundH < -0.18) {
        showToast(`Raise the coastline first to place ${def.label} on dry land.`);
        return;
      }

      pushUndoSnapshot();
      const newItem: IslandPlacedItem = {
        id: `itm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind: selectedPropKind,
        x: Math.round(worldX * 100) / 100,
        z: Math.round(worldZ * 100) / 100,
        rotationY: Math.round(placementRotation * 100) / 100,
        scale: 1,
        label: def.defaultLabel,
        inscription: def.defaultInscription,
        createdAt: Date.now(),
      };
      const next = [...itemsRef.current, newItem];
      itemsRef.current = next;
      setItems(next);
      setSelectedItemId(newItem.id);
      scheduleLocalSave();
      showToast(`Built ${def.label} on the island.`);
    },
    [isReadOnlyVisit, selectedPropKind, placementRotation, pushUndoSnapshot, scheduleLocalSave, showToast]
  );

  const handleEraseItem = useCallback(
    (itemId: string) => {
      if (isReadOnlyVisit) return;
      const target = itemsRef.current.find((it) => it.id === itemId);
      if (!target) return;
      pushUndoSnapshot();
      const next = itemsRef.current.filter((it) => it.id !== itemId);
      itemsRef.current = next;
      setItems(next);
      if (selectedItemId === itemId) setSelectedItemId(null);
      scheduleLocalSave();
      showToast(`Removed ${target.label || ISLAND_PROP_MAP[target.kind].label}.`);
    },
    [isReadOnlyVisit, pushUndoSnapshot, selectedItemId, scheduleLocalSave, showToast]
  );

  const handleSelectItem = useCallback((itemId: string | null) => {
    setSelectedItemId(itemId);
    if (itemId) {
      setOpenDrawer('none');
    }
  }, []);

  const selectedItem = useMemo(
    () => displayItems.find((it) => it.id === selectedItemId) || null,
    [displayItems, selectedItemId]
  );

  const updateSelectedItem = useCallback(
    (patch: Partial<IslandPlacedItem>) => {
      if (isReadOnlyVisit || !selectedItemId) return;
      const next = itemsRef.current.map((it) =>
        it.id === selectedItemId ? { ...it, ...patch } : it
      );
      itemsRef.current = next;
      setItems(next);
      scheduleLocalSave();
    },
    [isReadOnlyVisit, selectedItemId, scheduleLocalSave]
  );

  // Explicit Save & Cloud Sync / Publish
  const handleSaveAndSync = async (publishPublic?: boolean) => {
    if (isReadOnlyVisit) return;
    const nextPublic = typeof publishPublic === 'boolean' ? publishPublic : workingMeta.isPublic;

    const payload = buildCurrentIslandPayload({ isPublic: nextPublic });
    const safety = screenFieldsForSafety(
      [
        payload.title,
        payload.description,
        ...payload.items.slice(0, 40).map((it) => `${it.label || ''} ${it.inscription || ''}`.trim()),
      ],
      'bookshelf_or_skin'
    );

    if (!safety.allowed) {
      showToast(safety.message || 'Please revise flagged wording before saving or publishing.');
      return;
    }

    setWorkingMeta((m) => ({ ...m, isPublic: nextPublic }));
    setIsSavingCloud(true);
    lastSyncedSourceIdRef.current = `${payload.id}:${payload.updatedAt}`;
    const res = await onSaveMyIsland(payload, {
      syncCloud: Boolean(authUid),
      explicitPublish: nextPublic,
    });
    setIsSavingCloud(false);

    if (res.ok) {
      setDirtyLocal(false);
      if (authUid) {
        showToast(
          nextPublic
            ? 'Island saved and published to the Community Island Library.'
            : 'Island saved to your October account.'
        );
      } else {
        showToast('Saved locally on this device. Sign in to sync or share publicly.');
      }
    } else {
      showToast(res.error || 'Could not sync island right now. Saved locally.');
    }
  };

  // Switch template onto own workspace
  const handleApplyTemplate = (templateId: IslandTemplateId) => {
    if (visitingIsland) setVisitingIsland(null);
    pushUndoSnapshot();
    const fresh = createIslandFromTemplate(
      templateId,
      {
        uid: authUid || profile.uid || 'local-writer',
        name: profile.displayName || 'Writer',
        handle: profile.handle || 'writer',
      },
      { id: workingMeta.id }
    );
    const decodedH = decodeHeights(fresh.heightsQ, fresh.gridSize);
    const decodedB = new Uint8Array(fresh.paintBiomes);
    heightsRef.current = decodedH;
    paintBiomesRef.current = decodedB;
    itemsRef.current = fresh.items;
    setHeights(decodedH);
    setPaintBiomes(decodedB);
    setItems(fresh.items);
    setWorkingMeta((prev) => ({
      ...prev,
      title: fresh.title,
      description: fresh.description,
      atmosphere: fresh.atmosphere,
      templateId,
    }));
    setTerrainVersion((v) => v + 1);
    setSelectedItemId(null);
    setCameraPresetRequest({ preset: 'overview', nonce: Date.now() });
    scheduleLocalSave();
    showToast(`Loaded "${fresh.title}" template (Ctrl+Z to undo).`);
  };

  // Remix a community island onto own workspace
  const handleRemixIsland = (source: OctoberIslandData) => {
    setVisitingIsland(null);
    pushUndoSnapshot();
    const decodedH = decodeHeights(source.heightsQ, source.gridSize || ISLAND_GRID_SIZE);
    const decodedB = new Uint8Array(source.paintBiomes);
    const clonedItems = source.items.map((it, idx) => ({
      ...it,
      id: `rmx-${Date.now().toString(36)}-${idx}`,
      linkedDocId: undefined,
    }));
    heightsRef.current = decodedH;
    paintBiomesRef.current = decodedB;
    itemsRef.current = clonedItems;
    setHeights(decodedH);
    setPaintBiomes(decodedB);
    setItems(clonedItems);
    setWorkingMeta((prev) => ({
      ...prev,
      title: `${source.title} (Remix)`.slice(0, 80),
      description: source.description,
      atmosphere: source.atmosphere,
      templateId: source.templateId || 'october-harbour',
    }));
    setTerrainVersion((v) => v + 1);
    setSelectedItemId(null);
    setOpenDrawer('none');
    setCameraPresetRequest({ preset: 'overview', nonce: Date.now() });
    scheduleLocalSave();
    showToast(`Remixed "${source.title}" onto your workspace!`);
  };

  // Optional Gemini Island Blueprint Generator
  const handleGenerateAiIsland = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = aiPrompt.trim();
    if (cleanPrompt.length < 6) {
      showToast('Describe the island vibe you want in a few words first.');
      return;
    }
    if (!authUid || !getAuthIdToken) {
      showToast('Sign in to generate a custom island layout with Gemini.');
      onSignIn();
      return;
    }
    setIsGeneratingAi(true);
    try {
      const token = await getAuthIdToken();
      if (!token) {
        showToast('Please sign in again to use the Island Architect.');
        setIsGeneratingAi(false);
        return;
      }
      const res = await fetch('/api/october-ai/island-blueprint', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ prompt: cleanPrompt }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        blueprint?: {
          title: string;
          description: string;
          templateId: IslandTemplateId;
          atmosphere: IslandAtmosphere;
          landmarks: Array<{
            kind: IslandPropKind;
            label: string;
            inscription: string;
            x: number;
            z: number;
            rotationY: number;
          }>;
        };
      };
      if (!res.ok || !data.ok || !data.blueprint) {
        showToast(data.error || 'Could not generate island layout right now.');
        setIsGeneratingAi(false);
        return;
      }

      const bp = data.blueprint;
      if (visitingIsland) setVisitingIsland(null);
      pushUndoSnapshot();
      const base = createIslandFromTemplate(
        bp.templateId,
        {
          uid: authUid,
          name: profile.displayName || 'Writer',
          handle: profile.handle || 'writer',
        },
        { id: workingMeta.id }
      );
      const decodedH = decodeHeights(base.heightsQ, base.gridSize);
      const decodedB = new Uint8Array(base.paintBiomes);

      const generatedItems: IslandPlacedItem[] = bp.landmarks
        .slice(0, 28)
        .map((lm, idx) => ({
          id: `ai-${Date.now().toString(36)}-${idx}`,
          kind: lm.kind,
          x: Math.max(-16, Math.min(16, Number(lm.x) || 0)),
          z: Math.max(-16, Math.min(16, Number(lm.z) || 0)),
          rotationY: Number(lm.rotationY) || 0,
          scale: 1,
          label: lm.label.slice(0, 64),
          inscription: lm.inscription.slice(0, 240),
          createdAt: Date.now() + idx,
        }));

      const finalItems = generatedItems.length >= 4 ? generatedItems : base.items;
      heightsRef.current = decodedH;
      paintBiomesRef.current = decodedB;
      itemsRef.current = finalItems;
      setHeights(decodedH);
      setPaintBiomes(decodedB);
      setItems(finalItems);
      setWorkingMeta((prev) => ({
        ...prev,
        title: bp.title.slice(0, 80),
        description: bp.description.slice(0, 320),
        atmosphere: bp.atmosphere,
        templateId: bp.templateId,
      }));
      setTerrainVersion((v) => v + 1);
      setSelectedItemId(null);
      setOpenDrawer('none');
      setAiPrompt('');
      setCameraPresetRequest({ preset: 'overview', nonce: Date.now() });
      scheduleLocalSave();
      showToast(`Sculpted "${bp.title}" on your island!`);
    } catch {
      showToast('Network error while contacting Island Architect.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  // Filtered books for The Grand Library drawer
  const libraryBooks = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return documents.filter((d) => {
      if (libraryFilter === 'mine' && d.ownerId !== (authUid || profile.uid) && d.ownerId !== 'local-writer') {
        return false;
      }
      if (libraryFilter === 'published' && !d.isPublic) {
        return false;
      }
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        (d.ownerName || '').toLowerCase().includes(q) ||
        (d.mood || '').toLowerCase().includes(q) ||
        (d.synopsis || '').toLowerCase().includes(q)
      );
    });
  }, [documents, libraryFilter, librarySearch, authUid, profile.uid]);

  // Books anchored to landmarks on this island
  const anchoredDocIds = useMemo(
    () => new Set(displayItems.map((it) => it.linkedDocId).filter(Boolean) as string[]),
    [displayItems]
  );

  const selectedLinkedDoc = useMemo(() => {
    if (!selectedItem?.linkedDocId) return null;
    return documents.find((d) => d.id === selectedItem.linkedDocId) || null;
  }, [selectedItem, documents]);

  const triggerCameraPreset = (preset: IslandCameraPreset) => {
    setCameraPresetRequest({ preset, nonce: Date.now() });
  };

  return (
    <div
      data-testid="october-island-view"
      className="relative w-full h-full overflow-hidden bg-[#181513] select-none"
    >
      {/* Full-Bleed 3D WebGL Living Island */}
      <IslandViewport3D
        heights={displayHeights}
        paintBiomes={displayBiomes}
        terrainVersion={visitingIsland ? -1 : terrainVersion}
        items={displayItems}
        atmosphere={displayAtmosphere}
        mode={isReadOnlyVisit ? 'explore' : mode}
        sculptMode={sculptMode}
        paintBiome={paintBiome}
        brushRadius={brushRadius}
        selectedPropKind={selectedPropKind}
        placementRotation={placementRotation}
        selectedItemId={selectedItemId}
        cameraPresetRequest={cameraPresetRequest}
        onBrushStroke={handleBrushStroke}
        onBrushStrokeEnd={handleBrushStrokeEnd}
        onPlaceItem={handlePlaceItem}
        onSelectItem={handleSelectItem}
        onEraseItem={handleEraseItem}
      />

      {/* Minimal Floating Top Bar (Solid/Semi-opaque — NO backdrop-blur over WebGL) */}
      <header className="pointer-events-none absolute top-3 inset-x-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#161514]/94 border border-[#3a332c]/80 shadow-xl max-w-[440px]">
          <Landmark className="w-4 h-4 text-[#d8a15d] shrink-0" />
          <div className="min-w-0">
            {isReadOnlyVisit ? (
              <div className="flex items-center gap-2">
                <span className="font-editorial text-[15px] font-medium text-[#f4ede2] truncate">
                  {displayTitle}
                </span>
                <span className="text-[11px] text-[#b4a796] shrink-0">
                  by {visitingIsland?.ownerName}
                </span>
              </div>
            ) : (
              <input
                type="text"
                aria-label="Island title"
                value={workingMeta.title}
                maxLength={80}
                onChange={(e) => {
                  setWorkingMeta((m) => ({ ...m, title: e.target.value }));
                  scheduleLocalSave();
                }}
                className="bg-transparent font-editorial text-[15px] font-medium text-[#f4ede2] focus:outline-none border-b border-transparent focus:border-[#d8a15d]/60 w-44 sm:w-56 truncate"
              />
            )}
            <div className="text-[11px] text-[#9e9283] flex items-center gap-1.5">
              <span>{displayItems.length} landmarks</span>
              <span>·</span>
              <span>
                {isReadOnlyVisit
                  ? 'Visiting'
                  : workingMeta.isPublic
                    ? 'Published'
                    : dirtyLocal
                      ? 'Saving…'
                      : authUid
                        ? 'Synced'
                        : 'Saved locally'}
              </span>
            </div>
          </div>
          {isReadOnlyVisit && visitingIsland && (
            <div className="flex items-center gap-1.5 pl-2 border-l border-[#3a332c]">
              <button
                type="button"
                onClick={() => handleRemixIsland(visitingIsland)}
                className="px-2.5 py-1 rounded-lg bg-[#d8a15d] text-[#171412] text-xs font-medium hover:opacity-90 whitespace-nowrap"
              >
                Remix
              </button>
              <button
                type="button"
                onClick={() => {
                  setVisitingIsland(null);
                  setSelectedItemId(null);
                }}
                className="px-2 py-1 rounded-lg bg-[#26221e] text-[#e7ded2] text-xs hover:bg-[#322d27] whitespace-nowrap"
              >
                My Island
              </button>
            </div>
          )}
        </div>

        {/* Right Floating Action Bar */}
        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
          {/* Atmosphere Switcher */}
          <div
            role="group"
            aria-label="Island atmosphere"
            className="flex items-center p-1 rounded-xl bg-[#161514]/94 border border-[#3a332c]/80 shadow-xl"
          >
            {ATMOSPHERE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = displayAtmosphere === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  data-testid={`island-atmo-${opt.id}`}
                  onClick={() => {
                    if (isReadOnlyVisit && visitingIsland) {
                      setVisitingIsland({ ...visitingIsland, atmosphere: opt.id });
                    } else {
                      setWorkingMeta((m) => ({ ...m, atmosphere: opt.id }));
                      scheduleLocalSave();
                    }
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#2c251f] text-[#f4ede2] font-medium'
                      : 'text-[#a39788] hover:text-[#f4ede2]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="island-open-library-btn"
            onClick={() => {
              setSelectedItemId(null);
              setOpenDrawer((d) => (d === 'library' ? 'none' : 'library'));
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium shadow-xl transition-colors whitespace-nowrap ${
              openDrawer === 'library'
                ? 'bg-[#d8a15d] text-[#171412] border-[#d8a15d]'
                : 'bg-[#161514]/94 text-[#f4ede2] border-[#3a332c]/80 hover:bg-[#24201c]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Grand Library</span>
          </button>

          <button
            type="button"
            data-testid="island-open-community-btn"
            onClick={() => {
              setSelectedItemId(null);
              setOpenDrawer((d) => (d === 'community' ? 'none' : 'community'));
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium shadow-xl transition-colors whitespace-nowrap ${
              openDrawer === 'community'
                ? 'bg-[#d8a15d] text-[#171412] border-[#d8a15d]'
                : 'bg-[#161514]/94 text-[#f4ede2] border-[#3a332c]/80 hover:bg-[#24201c]'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>Islands &amp; Templates</span>
          </button>

          {!isReadOnlyVisit && (
            <button
              type="button"
              disabled={isSavingCloud}
              onClick={() => void handleSaveAndSync()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#25211d]/95 border border-[#4a3e33] text-xs font-medium text-[#f4ede2] hover:bg-[#312b25] shadow-xl transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Cloud className="w-3.5 h-3.5 text-[#d8a15d] shrink-0" />
              <span>{isSavingCloud ? 'Saving…' : authUid ? 'Save' : 'Save Local'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Landmark Inspector Card (Right Floating Panel when clicking any landmark in Explore mode) */}
      {selectedItem && openDrawer === 'none' && (
        <aside
          data-testid="island-landmark-inspector"
          className="absolute top-20 right-3 z-20 w-[310px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#161514]/96 border border-[#3a332c] shadow-2xl p-4 text-[#f4ede2] space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#c99658] font-medium">
                {ISLAND_PROP_MAP[selectedItem.kind].label}
              </p>
              <h3 className="font-editorial text-base font-medium text-[#f6efe4] mt-0.5">
                {selectedItem.label || ISLAND_PROP_MAP[selectedItem.kind].defaultLabel}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItemId(null)}
              aria-label="Close inspector"
              className="p-1 rounded-lg text-[#9e9283] hover:text-[#f4ede2] hover:bg-[#26221e]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedItem.kind === 'grand-library' && (
            <button
              type="button"
              onClick={() => {
                setSelectedItemId(null);
                setOpenDrawer('library');
              }}
              className="w-full py-2 px-3 rounded-xl bg-[#d8a15d] text-[#171412] text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Enter The Grand Library ({documents.length} Books)</span>
            </button>
          )}

          {selectedLinkedDoc && (
            <div className="p-2.5 rounded-xl bg-[#221e1a] border border-[#3d342b] space-y-2">
              <div className="text-[11px] text-[#b4a796]">Anchored Manuscript</div>
              <div className="font-editorial text-sm text-[#f4ede2] font-medium truncate">
                {selectedLinkedDoc.title}
              </div>
              <button
                type="button"
                onClick={() => onOpenFlipbook(selectedLinkedDoc.id)}
                className="w-full py-1.5 px-3 rounded-lg bg-[#d8a15d] text-[#171412] text-xs font-medium hover:opacity-90 flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Read in Flipbook</span>
              </button>
            </div>
          )}

          {isReadOnlyVisit ? (
            <p className="text-xs text-[#cfc4b5] leading-relaxed italic">
              {selectedItem.inscription || ISLAND_PROP_MAP[selectedItem.kind].defaultInscription}
            </p>
          ) : (
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] text-[#a39788] mb-1">Landmark Name</label>
                <input
                  type="text"
                  maxLength={64}
                  value={selectedItem.label || ''}
                  onChange={(e) => updateSelectedItem({ label: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#211d19] border border-[#3a332c] text-xs text-[#f4ede2] focus:outline-none focus:border-[#d8a15d]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#a39788] mb-1">
                  Inscription or Quote
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={selectedItem.inscription || ''}
                  onChange={(e) => updateSelectedItem({ inscription: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#211d19] border border-[#3a332c] text-xs text-[#f4ede2] focus:outline-none focus:border-[#d8a15d] resize-none"
                />
              </div>

              {ISLAND_PROP_MAP[selectedItem.kind].canLinkBook && (
                <div>
                  <label className="block text-[11px] text-[#a39788] mb-1">
                    Anchor an October Book
                  </label>
                  <select
                    value={selectedItem.linkedDocId || ''}
                    onChange={(e) =>
                      updateSelectedItem({ linkedDocId: e.target.value || undefined })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#211d19] border border-[#3a332c] text-xs text-[#f4ede2] focus:outline-none focus:border-[#d8a15d]"
                  >
                    <option value="">No linked book</option>
                    {documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedItem({
                      rotationY: (selectedItem.rotationY + Math.PI / 4) % (Math.PI * 2),
                    })
                  }
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#24201c] border border-[#3a332c] text-xs text-[#e6ddd0] hover:bg-[#2f2a24] flex items-center justify-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEraseItem(selectedItem.id)}
                  className="py-1.5 px-2.5 rounded-lg bg-[#2b1d1d] border border-[#5a3131] text-xs text-rose-300 hover:bg-[#3a2424] flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* The Grand Library Drawer */}
      {openDrawer === 'library' && (
        <aside
          data-testid="island-library-drawer"
          className="absolute top-16 bottom-[112px] right-3 z-30 w-[360px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#161514]/97 border border-[#3a332c] shadow-2xl flex flex-col overflow-hidden text-[#f4ede2]"
        >
          <div className="px-4 py-3.5 border-b border-[#2f2924] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-lg font-medium text-[#f7f0e6]">
                The Grand Library
              </h2>
              <p className="text-[11px] text-[#9e9283]">
                Read manuscripts and published books right from your island.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              aria-label="Close Grand Library"
              className="p-1.5 rounded-lg text-[#9e9283] hover:text-[#f4ede2] hover:bg-[#26221e]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 border-b border-[#2f2924] space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#9e9283] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search titles, authors, genres…"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#211d19] border border-[#3a332c] text-xs text-[#f4ede2] placeholder:text-[#84796c] focus:outline-none focus:border-[#d8a15d]"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['all', 'mine', 'published'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setLibraryFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      libraryFilter === f
                        ? 'bg-[#2e2721] text-[#f4ede2]'
                        : 'text-[#9e9283] hover:text-[#f4ede2]'
                    }`}
                  >
                    {f === 'all' ? 'All Books' : f === 'mine' ? 'My Desk' : 'Published'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onCreateBookForIsland}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#d8a15d] text-[#171412] text-[11px] font-semibold hover:opacity-90 whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>Write Book</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {libraryBooks.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#9e9283] space-y-2">
                <p>No books match this shelf yet.</p>
                <button
                  type="button"
                  onClick={onCreateBookForIsland}
                  className="px-3 py-1.5 rounded-lg bg-[#28231e] text-[#f4ede2] hover:bg-[#342e28]"
                >
                  Start a new manuscript
                </button>
              </div>
            ) : (
              libraryBooks.map((doc) => {
                const words = doc.wordCount || countWordsInHtml(doc.contentHtml || '');
                const isAnchored = anchoredDocIds.has(doc.id);
                return (
                  <div
                    key={doc.id}
                    className="p-3 rounded-xl bg-[#1e1a17] border border-[#322b25] hover:border-[#55473a] transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="font-editorial text-[14.5px] font-medium text-[#f5eee4] truncate">
                        {doc.title || 'Untitled Manuscript'}
                      </div>
                      <div className="text-[11px] text-[#9e9283] flex items-center gap-1.5 flex-wrap">
                        <span>{doc.ownerName || profile.displayName}</span>
                        <span>·</span>
                        <span className="capitalize">{doc.mood || 'novel'}</span>
                        <span>·</span>
                        <span>{words.toLocaleString()} words</span>
                        {isAnchored && (
                          <>
                            <span>·</span>
                            <span className="text-[#d8a15d]">On this island</span>
                          </>
                        )}
                      </div>
                      {doc.synopsis && (
                        <p className="text-[11.5px] text-[#bdb1a2] line-clamp-2 leading-snug">
                          {doc.synopsis}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenFlipbook(doc.id)}
                      className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#2b2520] border border-[#453a30] text-[11px] font-medium text-[#f4ede2] hover:bg-[#d8a15d] hover:text-[#171412] hover:border-[#d8a15d] transition-colors"
                    >
                      Read
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Community Islands & Templates Drawer */}
      {openDrawer === 'community' && (
        <aside
          data-testid="island-community-drawer"
          className="absolute top-16 bottom-[112px] right-3 z-30 w-[370px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#161514]/97 border border-[#3a332c] shadow-2xl flex flex-col overflow-hidden text-[#f4ede2]"
        >
          <div className="px-4 py-3.5 border-b border-[#2f2924] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-lg font-medium text-[#f7f0e6]">
                Islands &amp; Templates
              </h2>
              <p className="text-[11px] text-[#9e9283]">
                Visit writers’ islands, remix layouts, or share your own.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              aria-label="Close Islands drawer"
              className="p-1.5 rounded-lg text-[#9e9283] hover:text-[#f4ede2] hover:bg-[#26221e]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 pt-2.5 pb-2 border-b border-[#2f2924] grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setCommunityTab('community')}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                communityTab === 'community'
                  ? 'bg-[#2c251f] text-[#f4ede2]'
                  : 'text-[#9e9283] hover:text-[#f4ede2]'
              }`}
            >
              Community Islands ({communityIslands.length})
            </button>
            <button
              type="button"
              onClick={() => setCommunityTab('templates')}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                communityTab === 'templates'
                  ? 'bg-[#2c251f] text-[#f4ede2]'
                  : 'text-[#9e9283] hover:text-[#f4ede2]'
              }`}
            >
              Templates &amp; Share
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {communityTab === 'community' ? (
              communityIslands.map((isl) => {
                const liked = likedIslandIds.includes(isl.id);
                const isCurrentVisit = visitingIsland?.id === isl.id;
                return (
                  <div
                    key={isl.id}
                    className={`p-3 rounded-xl border transition-colors space-y-2 ${
                      isCurrentVisit
                        ? 'bg-[#27211b] border-[#d8a15d]/70'
                        : 'bg-[#1e1a17] border-[#322b25] hover:border-[#4b4036]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-editorial text-[15px] font-medium text-[#f5eee4] truncate">
                          {isl.title}
                        </h3>
                        <p className="text-[11px] text-[#9e9283]">
                          by {isl.ownerName} · {isl.items.length} landmarks
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onToggleLikeIsland(isl)}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] border transition-colors ${
                          liked
                            ? 'bg-[#362222] border-[#7a4040] text-rose-300'
                            : 'bg-[#24201c] border-[#3a332c] text-[#b4a796] hover:text-[#f4ede2]'
                        }`}
                      >
                        <Heart className={`w-3 h-3 ${liked ? 'fill-current' : ''}`} />
                        <span className="tabular-nums">{isl.likes}</span>
                      </button>
                    </div>
                    {isl.description && (
                      <p className="text-[11.5px] text-[#c2b6a6] leading-snug">
                        {isl.description}
                      </p>
                    )}
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setVisitingIsland(isl);
                          setSelectedItemId(null);
                          setOpenDrawer('none');
                          setCameraPresetRequest({ preset: 'overview', nonce: Date.now() });
                          showToast(`Sailed to "${isl.title}".`);
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#2a241f] border border-[#44392f] text-xs font-medium text-[#f4ede2] hover:bg-[#352e27] flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Visit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemixIsland(isl)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#d8a15d] text-[#171412] text-xs font-semibold hover:opacity-90 flex items-center justify-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Remix</span>
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <>
                {/* Share / Publish My Island */}
                <div className="p-3 rounded-xl bg-[#1e1a17] border border-[#3a332c] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#f4ede2]">
                      Share Your Island
                    </span>
                    <span className="text-[11px] text-[#9e9283]">
                      {workingMeta.isPublic ? 'Listed publicly' : 'Private draft'}
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={320}
                    placeholder="Write a short invitation note for visiting readers…"
                    value={workingMeta.description}
                    onChange={(e) => {
                      setWorkingMeta((m) => ({ ...m, description: e.target.value }));
                      scheduleLocalSave();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#161412] border border-[#3a332c] text-xs text-[#f4ede2] placeholder:text-[#7e7366] focus:outline-none focus:border-[#d8a15d] resize-none"
                  />
                  {authUid ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSavingCloud}
                        onClick={() => void handleSaveAndSync(true)}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-[#d8a15d] text-[#171412] text-xs font-semibold hover:opacity-90 disabled:opacity-60"
                      >
                        {workingMeta.isPublic ? 'Update Published Island' : 'Publish to Community'}
                      </button>
                      {workingMeta.isPublic && (
                        <button
                          type="button"
                          disabled={isSavingCloud}
                          onClick={() => void handleSaveAndSync(false)}
                          className="py-1.5 px-2.5 rounded-lg bg-[#26221e] border border-[#3d342b] text-xs text-[#cfc4b5] hover:text-[#f4ede2]"
                        >
                          Make Private
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="w-full py-1.5 px-3 rounded-lg bg-[#2b241d] border border-[#524336] text-xs font-medium text-[#e9c18a] hover:bg-[#382f26]"
                    >
                      Sign in with Google to publish your island
                    </button>
                  )}
                </div>

                {/* Procedural Starting Templates */}
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-[#9e9283] font-medium px-0.5">
                    Starting Templates
                  </div>
                  {ISLAND_TEMPLATES.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="p-3 rounded-xl bg-[#1e1a17] border border-[#322b25] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-editorial text-sm font-medium text-[#f5eee4]">
                          {tpl.title}
                        </div>
                        <p className="text-[11px] text-[#9e9283] leading-snug mt-0.5">
                          {tpl.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid={`island-template-${tpl.id}`}
                        onClick={() => handleApplyTemplate(tpl.id)}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#29231e] border border-[#44392f] text-[11px] font-medium text-[#f4ede2] hover:bg-[#d8a15d] hover:text-[#171412] transition-colors"
                      >
                        Load
                      </button>
                    </div>
                  ))}
                </div>

                {/* Optional Gemini Literary Island Architect */}
                <form
                  onSubmit={handleGenerateAiIsland}
                  className="p-3 rounded-xl bg-[#1c1816] border border-[#43372c] space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#e9c18a]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Island Architect (Optional)</span>
                  </div>
                  <p className="text-[11px] text-[#a39788] leading-snug">
                    Describe a literary setting and generate a starting island layout with custom
                    signposts and buildings.
                  </p>
                  <input
                    type="text"
                    maxLength={180}
                    placeholder="e.g. A misty autumn lighthouse cove with two poetry cottages…"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#141210] border border-[#3a332c] text-xs text-[#f4ede2] placeholder:text-[#7a7064] focus:outline-none focus:border-[#d8a15d]"
                  />
                  <button
                    type="submit"
                    disabled={isGeneratingAi}
                    className="w-full py-1.5 px-3 rounded-lg bg-[#2c251f] border border-[#564637] text-xs font-medium text-[#f4ede2] hover:bg-[#3a3028] disabled:opacity-50"
                  >
                    {isGeneratingAi ? 'Sketching Island…' : 'Generate Island Layout'}
                  </button>
                </form>
              </>
            )}
          </div>
        </aside>
      )}

      {/* Single Collapsible Bottom Control Dock (NO backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute bottom-3 inset-x-3 z-20 flex justify-center">
        {dockCollapsed ? (
          <button
            type="button"
            data-testid="island-expand-dock-btn"
            onClick={() => setDockCollapsed(false)}
            className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#161514]/94 border border-[#3a332c] text-xs font-medium text-[#f4ede2] hover:bg-[#24201c] shadow-xl"
          >
            <ChevronUp className="w-3.5 h-3.5 text-[#d8a15d]" />
            <span>Show Controls (H)</span>
          </button>
        ) : (
          <div
            data-testid="island-control-dock"
            className="pointer-events-auto w-full max-w-[780px] rounded-2xl bg-[#161514]/95 border border-[#3a332c]/90 shadow-2xl px-3 py-2.5 space-y-2 text-[#f4ede2]"
          >
            {/* Row 1: Primary Mode Switcher + Undo/Redo + Camera Reset + Collapse */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'explore', label: 'Explore', icon: Compass },
                    { id: 'sculpt', label: 'Sculpt', icon: Mountain },
                    { id: 'paint', label: 'Paint', icon: Paintbrush },
                    { id: 'make', label: 'Make', icon: Hammer },
                    { id: 'erase', label: 'Erase', icon: Eraser },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const disabled = isReadOnlyVisit && m.id !== 'explore';
                  const active = (isReadOnlyVisit ? 'explore' : mode) === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={disabled}
                      data-testid={`island-mode-${m.id}`}
                      onClick={() => {
                        setMode(m.id);
                        if (m.id !== 'explore') setSelectedItemId(null);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#d8a15d] text-[#171412]'
                          : disabled
                            ? 'text-[#6a6258] cursor-not-allowed'
                            : 'text-[#cfc4b5] hover:bg-[#26221e] hover:text-[#f4ede2]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                {!isReadOnlyVisit && (
                  <>
                    <button
                      type="button"
                      disabled={undoStack.length === 0}
                      onClick={handleUndo}
                      title="Undo (Ctrl+Z)"
                      aria-label="Undo"
                      className="p-1.5 rounded-lg text-[#cfc4b5] hover:bg-[#26221e] disabled:opacity-35"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={redoStack.length === 0}
                      onClick={handleRedo}
                      title="Redo (Ctrl+Y)"
                      aria-label="Redo"
                      className="p-1.5 rounded-lg text-[#cfc4b5] hover:bg-[#26221e] disabled:opacity-35"
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => triggerCameraPreset('overview')}
                  className="px-2.5 py-1 rounded-lg bg-[#231f1b] border border-[#3a332c] text-[11px] text-[#d9cfc1] hover:bg-[#2f2924] whitespace-nowrap"
                >
                  Overview
                </button>
                <button
                  type="button"
                  data-testid="island-collapse-dock-btn"
                  onClick={() => setDockCollapsed(true)}
                  title="Hide controls (H)"
                  aria-label="Hide controls"
                  className="p-1.5 rounded-lg text-[#9e9283] hover:text-[#f4ede2] hover:bg-[#26221e]"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: Contextual Sub-Tools */}
            <div className="pt-1.5 border-t border-[#2c2621] flex items-center justify-between gap-3 flex-wrap">
              {(isReadOnlyVisit || mode === 'explore') && (
                <>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-[#9e9283] mr-1">Camera:</span>
                    {(
                      [
                        { id: 'overview', label: 'Overview' },
                        { id: 'library', label: 'Grand Library' },
                        { id: 'harbour', label: 'Harbour' },
                        { id: 'village', label: 'Village' },
                      ] as const
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => triggerCameraPreset(cam.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#221e1a] border border-[#362f28] text-[11px] text-[#e4dacd] hover:bg-[#2e2822] whitespace-nowrap"
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-[#9e9283]">
                    Drag to orbit · Click the Grand Library or any cottage to read or inspect.
                  </span>
                </>
              )}

              {!isReadOnlyVisit && mode === 'sculpt' && (
                <>
                  <div className="flex items-center gap-1">
                    {SCULPT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`island-sculpt-${opt.id}`}
                        onClick={() => setSculptMode(opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                          sculptMode === opt.id
                            ? 'bg-[#2e2721] text-[#f4ede2] border border-[#d8a15d]/60'
                            : 'text-[#a89c8d] hover:text-[#f4ede2]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-[#b4a796]">
                    <span>Brush {brushRadius.toFixed(1)}m</span>
                    <input
                      type="range"
                      min={1.8}
                      max={7}
                      step={0.2}
                      value={brushRadius}
                      onChange={(e) => setBrushRadius(Number(e.target.value))}
                      className="w-24 accent-[#d8a15d]"
                    />
                  </label>
                </>
              )}

              {!isReadOnlyVisit && mode === 'paint' && (
                <>
                  <div className="flex items-center gap-1 flex-wrap">
                    {BIOME_OPTIONS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setPaintBiome(b.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
                          paintBiome === b.id
                            ? 'bg-[#2e2721] text-[#f4ede2] border border-[#d8a15d]/60 font-medium'
                            : 'text-[#a89c8d] hover:text-[#f4ede2]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                          style={{ backgroundColor: b.swatch }}
                        />
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-[#b4a796]">
                    <span>Brush {brushRadius.toFixed(1)}m</span>
                    <input
                      type="range"
                      min={1.8}
                      max={7}
                      step={0.2}
                      value={brushRadius}
                      onChange={(e) => setBrushRadius(Number(e.target.value))}
                      className="w-24 accent-[#d8a15d]"
                    />
                  </label>
                </>
              )}

              {!isReadOnlyVisit && mode === 'make' && (
                <div className="w-full flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    {ISLAND_PROP_CATALOG.map((prop) => {
                      const active = selectedPropKind === prop.kind;
                      return (
                        <button
                          key={prop.kind}
                          type="button"
                          data-testid={`island-prop-${prop.kind}`}
                          onClick={() => setSelectedPropKind(prop.kind)}
                          title={prop.description}
                          className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#2e2721] text-[#f4ede2] border border-[#d8a15d]/70 font-medium'
                              : 'bg-[#1e1b18] text-[#b4a796] border border-transparent hover:text-[#f4ede2]'
                          }`}
                        >
                          {prop.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlacementRotation((r) => (r + Math.PI / 4) % (Math.PI * 2))}
                    title="Rotate placement (R)"
                    className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24201c] border border-[#3a332c] text-[11px] text-[#e4dacd] hover:bg-[#302a24]"
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>{Math.round((placementRotation * 180) / Math.PI)}°</span>
                  </button>
                </div>
              )}

              {!isReadOnlyVisit && mode === 'erase' && (
                <div className="flex items-center justify-between w-full text-[11px] text-[#b8ab9a]">
                  <span>
                    Click any placed building, signpost, bench, or tree on the island to remove it.
                  </span>
                  <span className="text-[#9e9283]">{items.length} / {ISLAND_MAX_ITEMS} items</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
