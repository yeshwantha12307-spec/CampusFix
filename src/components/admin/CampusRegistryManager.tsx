'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  Cpu,
  Edit3,
  Layers,
  MapPin,
  Monitor,
  Plus,
  RefreshCw,
  Route,
  Search,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  CampusAsset,
  Floor,
  LocationItem,
  LocationType,
  ProblemCategory,
  ResponsibleTeam,
  RoutingRule,
} from '@/types';

interface RegistryNotice {
  type: 'success' | 'error';
  message: string;
}

interface CampusRegistryManagerProps {
  onNotice: (notice: RegistryNotice | null) => void;
}

const LOCATION_TYPE_OPTIONS: Array<{ value: LocationType; label: string }> = [
  { value: 'CLASSROOM', label: 'Classroom' },
  { value: 'LAB', label: 'Computer / IT Lab' },
  { value: 'OFFICE', label: 'Department / HOD Office' },
  { value: 'SERVER_ROOM', label: 'Server / Network Room' },
  { value: 'RESTROOM', label: 'Restroom' },
  { value: 'HANDWASH', label: 'Handwash / Water Point' },
  { value: 'STAIRCASE_COMMON', label: 'Staircase / Common Area' },
];

const ASSET_TYPE_OPTIONS: Array<{
  value: CampusAsset['assetType'];
  label: string;
}> = [
  { value: 'COMPUTER', label: 'PC / Lab Workstation' },
  { value: 'PROJECTOR', label: 'Projector / Smart Display' },
  { value: 'ELECTRICAL_EQUIPMENT', label: 'Ceiling Fans, Lights & Electrical' },
  { value: 'PLUMBING_FIXTURE', label: 'Plumbing Fixture / Tap / Basin' },
  { value: 'NETWORK_SWITCH', label: 'Network Switch' },
  { value: 'ROUTER', label: 'Wi-Fi Router / Access Point' },
  { value: 'PRINTER', label: 'Printer / Scanner' },
  { value: 'SERVER', label: 'Server / Rack Unit' },
  { value: 'UPS', label: 'UPS / Power Backup' },
  { value: 'AIR_CONDITIONER', label: 'Air Conditioner (AC)' },
  { value: 'FURNITURE', label: 'Desks, Benches & Chairs' },
  { value: 'OTHER', label: 'Other Facility Asset' },
];

const ASSET_STATUS_OPTIONS: Array<{
  value: CampusAsset['status'];
  label: string;
  badgeClass: string;
}> = [
  {
    value: 'OPERATIONAL',
    label: 'Operational',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    value: 'NEEDS_MAINTENANCE',
    label: 'Needs Maintenance',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    value: 'OUT_OF_SERVICE',
    label: 'Out of Service',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  {
    value: 'RETIRED',
    label: 'Retired',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-300',
  },
];

function getAssetTypeLabel(type: CampusAsset['assetType']): string {
  return (
    ASSET_TYPE_OPTIONS.find((opt) => opt.value === type)?.label ||
    type.replace(/_/g, ' ')
  );
}

function getLocationTypeLabel(type: LocationType): string {
  return (
    LOCATION_TYPE_OPTIONS.find((opt) => opt.value === type)?.label ||
    type.replace(/_/g, ' ')
  );
}

export function CampusRegistryManager({ onNotice }: CampusRegistryManagerProps) {
  const router = useRouter();
  const [activePanel, setActivePanel] = useState<'rooms' | 'assets' | 'teams'>('rooms');

  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  const [floors, setFloors] = useState<Floor[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [assets, setAssets] = useState<CampusAsset[]>([]);
  const [teams, setTeams] = useState<ResponsibleTeam[]>([]);
  const [categories, setCategories] = useState<ProblemCategory[]>([]);
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>([]);

  // Filters
  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [roomSearch, setRoomSearch] = useState('');
  const [showInactiveRooms, setShowInactiveRooms] = useState(false);

  const [assetRoomFilter, setAssetRoomFilter] = useState<string>('ALL');
  const [assetTypeFilter, setAssetTypeFilter] = useState<string>('ALL');
  const [showRetiredAssets, setShowRetiredAssets] = useState(false);

  // Room Modal State
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<LocationItem | null>(null);
  const [roomName, setRoomName] = useState('');
  const [roomFloorId, setRoomFloorId] = useState('');
  const [roomType, setRoomType] = useState<LocationType>('CLASSROOM');
  const [roomCode, setRoomCode] = useState('');
  const [roomActive, setRoomActive] = useState(true);

  // Asset Modal State
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<CampusAsset | null>(null);
  const [assetName, setAssetName] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [assetType, setAssetType] = useState<CampusAsset['assetType']>('COMPUTER');
  const [assetLocationId, setAssetLocationId] = useState('');
  const [assetStatus, setAssetStatus] =
    useState<CampusAsset['status']>('OPERATIONAL');
  const [assetNotes, setAssetNotes] = useState('');

  // Team Modal State
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<ResponsibleTeam | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamCode, setTeamCode] = useState('');
  const [teamLeadName, setTeamLeadName] = useState('');
  const [teamEmail, setTeamEmail] = useState('');
  const [teamDescription, setTeamDescription] = useState('');
  const [teamActive, setTeamActive] = useState(true);

  // Routing Rule Modal State
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RoutingRule | null>(null);
  const [ruleName, setRuleName] = useState('');
  const [ruleCategoryId, setRuleCategoryId] = useState<string>('');
  const [ruleLocationType, setRuleLocationType] = useState<string>('ALL');
  const [ruleTeamId, setRuleTeamId] = useState<string>('');
  const [rulePriority, setRulePriority] = useState<number>(95);
  const [ruleActive, setRuleActive] = useState(true);

  const loadRegistry = useCallback(async (silent = false) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const res = await fetch('/api/admin/registry', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (!silent) {
          onNotice({
            type: 'error',
            message: data.error || 'Could not load Campus Registry data.',
          });
        }
        return;
      }
      setFloors(Array.isArray(data.floors) ? data.floors : []);
      setLocations(Array.isArray(data.locations) ? data.locations : []);
      setAssets(Array.isArray(data.assets) ? data.assets : []);
      setTeams(Array.isArray(data.responsibleTeams) ? data.responsibleTeams : []);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setRoutingRules(Array.isArray(data.routingRules) ? data.routingRules : []);
    } catch {
      if (!silent) {
        onNotice({
          type: 'error',
          message: 'Network error fetching Campus Registry.',
        });
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [onNotice]);

  useEffect(() => {
    void loadRegistry();
  }, [loadRegistry]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadRegistry(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [loadRegistry]);

  useEffect(() => {
    const hasOpenModal =
      roomModalOpen || assetModalOpen || teamModalOpen || ruleModalOpen;
    if (!hasOpenModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRoomModalOpen(false);
        setAssetModalOpen(false);
        setTeamModalOpen(false);
        setRuleModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [roomModalOpen, assetModalOpen, teamModalOpen, ruleModalOpen]);

  // Modal Open Helpers
  const openCreateRoomModal = () => {
    setEditingRoom(null);
    setRoomName('');
    setRoomFloorId(floors[0]?.id || 'floor-g');
    setRoomType('CLASSROOM');
    setRoomCode('');
    setRoomActive(true);
    setRoomModalOpen(true);
  };

  const openEditRoomModal = (room: LocationItem) => {
    setEditingRoom(room);
    setRoomName(room.name);
    setRoomFloorId(room.floorId || floors[0]?.id || 'floor-g');
    setRoomType(room.locationType);
    setRoomCode(room.roomNumber || '');
    setRoomActive(room.isActive !== false);
    setRoomModalOpen(true);
  };

  const openCreateAssetModal = (preselectedLocationId?: string) => {
    setEditingAsset(null);
    setAssetName('');
    setAssetCode('');
    setAssetType('COMPUTER');
    setAssetLocationId(
      preselectedLocationId ||
        (assetRoomFilter !== 'ALL' ? assetRoomFilter : locations[0]?.id || '')
    );
    setAssetStatus('OPERATIONAL');
    setAssetNotes('');
    setAssetModalOpen(true);
  };

  const openEditAssetModal = (asset: CampusAsset) => {
    setEditingAsset(asset);
    setAssetName(asset.name);
    setAssetCode(asset.assetCode || '');
    setAssetType(asset.assetType);
    setAssetLocationId(asset.locationId);
    setAssetStatus(asset.status);
    setAssetNotes(asset.notes || '');
    setAssetModalOpen(true);
  };

  const openCreateTeamModal = () => {
    setEditingTeam(null);
    setTeamName('');
    setTeamCode('');
    setTeamLeadName('');
    setTeamEmail('');
    setTeamDescription('');
    setTeamActive(true);
    setTeamModalOpen(true);
  };

  const openEditTeamModal = (team: ResponsibleTeam) => {
    setEditingTeam(team);
    setTeamName(team.name);
    setTeamCode(team.code);
    setTeamLeadName(team.leadName || '');
    setTeamEmail(team.contactEmail || '');
    setTeamDescription(team.description || '');
    setTeamActive(team.isActive !== false);
    setTeamModalOpen(true);
  };

  const openCreateRuleModal = () => {
    setEditingRule(null);
    setRuleName('');
    setRuleCategoryId(categories[0]?.id || '');
    setRuleLocationType('ALL');
    setRuleTeamId(teams.find((t) => t.isActive !== false)?.id || teams[0]?.id || '');
    setRulePriority(95);
    setRuleActive(true);
    setRuleModalOpen(true);
  };

  const openEditRuleModal = (rule: RoutingRule) => {
    setEditingRule(rule);
    setRuleName(rule.name);
    setRuleCategoryId(rule.categoryId || '');
    setRuleLocationType(rule.locationType || 'ALL');
    setRuleTeamId(rule.responsibleTeamId);
    setRulePriority(rule.priority);
    setRuleActive(rule.isActive);
    setRuleModalOpen(true);
  };

  // Room Mutations
  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !roomFloorId) return;

    onNotice(null);
    setIsMutating(true);
    const prevLocations = locations;

    try {
      const method = editingRoom ? 'PATCH' : 'POST';
      const targetFloor = floors.find((f) => f.id === roomFloorId);

      if (editingRoom) {
        setLocations((curr) =>
          curr.map((loc) =>
            loc.id === editingRoom.id
              ? {
                  ...loc,
                  name: roomName.trim(),
                  floorId: roomFloorId,
                  floorName: targetFloor?.name || loc.floorName,
                  floorNumber: targetFloor?.floorNumber ?? loc.floorNumber,
                  locationType: roomType,
                  roomNumber: roomCode.trim() || undefined,
                  isActive: roomActive,
                }
              : loc
          )
        );
      }

      const res = await fetch('/api/admin/registry', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType: 'location',
          id: editingRoom?.id,
          name: roomName.trim(),
          floorId: roomFloorId,
          locationType: roomType,
          roomCode: roomCode.trim(),
          isActive: roomActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLocations(prevLocations);
        onNotice({
          type: 'error',
          message: data.error || 'Could not save room details.',
        });
        return;
      }

      if (!editingRoom && data.item) {
        setLocations((curr) => [...curr, data.item]);
      }
      setRoomModalOpen(false);
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message: data.message || 'Room updated in Campus Registry.',
      });
    } catch {
      setLocations(prevLocations);
      onNotice({ type: 'error', message: 'Network error saving room record.' });
    } finally {
      setIsMutating(false);
    }
  };

  const handleToggleRoomActive = async (room: LocationItem) => {
    onNotice(null);
    const nextActive = room.isActive === false;
    const prevLocations = locations;

    setLocations((curr) =>
      curr.map((loc) =>
        loc.id === room.id ? { ...loc, isActive: nextActive } : loc
      )
    );

    try {
      const res = nextActive
        ? await fetch('/api/admin/registry', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              resourceType: 'location',
              id: room.id,
              isActive: true,
            }),
          })
        : await fetch(
            `/api/admin/registry?resourceType=location&id=${encodeURIComponent(
              room.id
            )}`,
            { method: 'DELETE' }
          );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLocations(prevLocations);
        onNotice({
          type: 'error',
          message: data.error || 'Failed to update room status.',
        });
        return;
      }
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message: data.message || (nextActive ? 'Room reactivated.' : 'Room deactivated.'),
      });
    } catch {
      setLocations(prevLocations);
      onNotice({ type: 'error', message: 'Network error updating room status.' });
    }
  };

  // Asset Mutations
  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim() || !assetLocationId) return;

    onNotice(null);
    setIsMutating(true);
    const prevAssets = assets;

    if (editingAsset) {
      const loc = locations.find((l) => l.id === assetLocationId);
      setAssets((curr) =>
        curr.map((a) =>
          a.id === editingAsset.id
            ? {
                ...a,
                name: assetName.trim(),
                assetCode: assetCode.trim() || undefined,
                assetType,
                locationId: assetLocationId,
                locationName: loc?.name || a.locationName,
                floorName: loc?.floorName || a.floorName,
                status: assetStatus,
                notes: assetNotes.trim() || undefined,
              }
            : a
        )
      );
    }

    try {
      const method = editingAsset ? 'PATCH' : 'POST';
      const res = await fetch('/api/admin/registry', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType: 'asset',
          id: editingAsset?.id,
          name: assetName.trim(),
          assetCode: assetCode.trim(),
          assetType,
          locationId: assetLocationId,
          status: assetStatus,
          notes: assetNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAssets(prevAssets);
        onNotice({
          type: 'error',
          message: data.error || 'Could not save room asset.',
        });
        return;
      }

      if (!editingAsset && data.item) {
        setAssets((curr) => [...curr, data.item]);
      }
      setAssetModalOpen(false);
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message: data.message || 'Asset record saved.',
      });
    } catch {
      setAssets(prevAssets);
      onNotice({ type: 'error', message: 'Network error saving asset record.' });
    } finally {
      setIsMutating(false);
    }
  };

  const handleQuickAssetStatus = async (
    asset: CampusAsset,
    nextStatus: CampusAsset['status']
  ) => {
    onNotice(null);
    const prevAssets = assets;
    setAssets((curr) =>
      curr.map((a) => (a.id === asset.id ? { ...a, status: nextStatus } : a))
    );

    try {
      const res =
        nextStatus === 'RETIRED'
          ? await fetch(
              `/api/admin/registry?resourceType=asset&id=${encodeURIComponent(
                asset.id
              )}`,
              { method: 'DELETE' }
            )
          : await fetch('/api/admin/registry', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                resourceType: 'asset',
                id: asset.id,
                status: nextStatus,
              }),
            });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAssets(prevAssets);
        onNotice({
          type: 'error',
          message: data.error || 'Could not update asset status.',
        });
        return;
      }
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message: data.message || `Asset "${asset.name}" set to ${nextStatus}.`,
      });
    } catch {
      setAssets(prevAssets);
      onNotice({ type: 'error', message: 'Network error updating asset status.' });
    }
  };

  // Team Mutations
  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;

    onNotice(null);
    setIsMutating(true);
    const prevTeams = teams;

    if (editingTeam) {
      setTeams((curr) =>
        curr.map((t) =>
          t.id === editingTeam.id
            ? {
                ...t,
                name: teamName.trim(),
                code: teamCode.trim() || t.code,
                leadName: teamLeadName.trim() || undefined,
                contactEmail: teamEmail.trim(),
                description: teamDescription.trim(),
                isActive: teamActive,
              }
            : t
        )
      );
    }

    try {
      const method = editingTeam ? 'PATCH' : 'POST';
      const res = await fetch('/api/admin/registry', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType: 'team',
          id: editingTeam?.id,
          name: teamName.trim(),
          code: teamCode.trim() || undefined,
          leadName: teamLeadName.trim(),
          contactEmail: teamEmail.trim(),
          description: teamDescription.trim(),
          isActive: teamActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTeams(prevTeams);
        onNotice({
          type: 'error',
          message: data.error || 'Could not save maintenance team.',
        });
        return;
      }

      if (!editingTeam && data.item) {
        setTeams((curr) => [...curr, data.item]);
      }
      setTeamModalOpen(false);
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message: data.message || 'Maintenance team updated.',
      });
    } catch {
      setTeams(prevTeams);
      onNotice({ type: 'error', message: 'Network error saving maintenance team.' });
    } finally {
      setIsMutating(false);
    }
  };

  const handleToggleTeamActive = async (team: ResponsibleTeam) => {
    onNotice(null);
    const nextActive = team.isActive === false;
    const prevTeams = teams;
    setTeams((curr) =>
      curr.map((t) => (t.id === team.id ? { ...t, isActive: nextActive } : t))
    );

    try {
      const res = nextActive
        ? await fetch('/api/admin/registry', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              resourceType: 'team',
              id: team.id,
              isActive: true,
            }),
          })
        : await fetch(
            `/api/admin/registry?resourceType=team&id=${encodeURIComponent(team.id)}`,
            { method: 'DELETE' }
          );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTeams(prevTeams);
        onNotice({
          type: 'error',
          message: data.error || 'Could not update maintenance team status.',
        });
        return;
      }
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message:
          data.message || (nextActive ? 'Team reactivated.' : 'Team deactivated.'),
      });
    } catch {
      setTeams(prevTeams);
      onNotice({ type: 'error', message: 'Network error toggling team status.' });
    }
  };

  // Routing Rule Mutations
  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleTeamId) return;

    onNotice(null);
    setIsMutating(true);
    const prevRules = routingRules;
    const targetTeam = teams.find((t) => t.id === ruleTeamId);
    const targetCat = ruleCategoryId
      ? categories.find((c) => c.id === ruleCategoryId)
      : undefined;

    if (editingRule) {
      setRoutingRules((curr) =>
        curr.map((r) =>
          r.id === editingRule.id
            ? {
                ...r,
                name: ruleName.trim() || r.name,
                categoryId: ruleCategoryId || undefined,
                categoryName: targetCat?.name,
                categorySlug: targetCat?.slug,
                locationType:
                  ruleLocationType && ruleLocationType !== 'ALL'
                    ? (ruleLocationType as LocationType)
                    : undefined,
                responsibleTeamId: ruleTeamId,
                teamName: targetTeam?.name,
                teamCode: targetTeam?.code,
                priority: Number(rulePriority) || 95,
                isActive: ruleActive,
              }
            : r
        )
      );
    }

    try {
      const method = editingRule ? 'PATCH' : 'POST';
      const res = await fetch('/api/admin/registry', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType: 'routing_rule',
          id: editingRule?.id,
          name: ruleName.trim() || undefined,
          categoryId: ruleCategoryId || null,
          locationType: ruleLocationType === 'ALL' ? null : ruleLocationType,
          teamId: ruleTeamId,
          priority: Number(rulePriority) || 95,
          isActive: ruleActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRoutingRules(prevRules);
        onNotice({
          type: 'error',
          message: data.error || 'Could not save category routing rule.',
        });
        return;
      }

      if (!editingRule && data.item) {
        setRoutingRules((curr) => [...curr, data.item]);
      }
      setRuleModalOpen(false);
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message: data.message || 'In-Charge routing rule saved.',
      });
    } catch {
      setRoutingRules(prevRules);
      onNotice({ type: 'error', message: 'Network error saving routing rule.' });
    } finally {
      setIsMutating(false);
    }
  };

  const handleQuickAssignRuleTeam = async (rule: RoutingRule, nextTeamId: string) => {
    if (!nextTeamId || nextTeamId === rule.responsibleTeamId) return;
    onNotice(null);
    const prevRules = routingRules;
    const nextTeam = teams.find((t) => t.id === nextTeamId);
    setRoutingRules((curr) =>
      curr.map((r) =>
        r.id === rule.id
          ? {
              ...r,
              responsibleTeamId: nextTeamId,
              teamName: nextTeam?.name || r.teamName,
              teamCode: nextTeam?.code || r.teamCode,
            }
          : r
      )
    );

    try {
      const res = await fetch('/api/admin/registry', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType: 'routing_rule',
          id: rule.id,
          teamId: nextTeamId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRoutingRules(prevRules);
        onNotice({
          type: 'error',
          message: data.error || 'Could not reassign team in-charge.',
        });
        return;
      }
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message: `Assigned ${nextTeam?.name || 'Maintenance Team'} to "${rule.name}".`,
      });
    } catch {
      setRoutingRules(prevRules);
      onNotice({ type: 'error', message: 'Network error updating routing rule.' });
    }
  };

  const handleToggleRuleActive = async (rule: RoutingRule) => {
    onNotice(null);
    const nextActive = !rule.isActive;
    const prevRules = routingRules;
    setRoutingRules((curr) =>
      curr.map((r) => (r.id === rule.id ? { ...r, isActive: nextActive } : r))
    );

    try {
      const res = nextActive
        ? await fetch('/api/admin/registry', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              resourceType: 'routing_rule',
              id: rule.id,
              isActive: true,
            }),
          })
        : await fetch(
            `/api/admin/registry?resourceType=routing_rule&id=${encodeURIComponent(
              rule.id
            )}`,
            { method: 'DELETE' }
          );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRoutingRules(prevRules);
        onNotice({
          type: 'error',
          message: data.error || 'Could not update routing rule status.',
        });
        return;
      }
      await loadRegistry(true);
      router.refresh();
      onNotice({
        type: 'success',
        message:
          data.message ||
          (nextActive ? 'Routing rule enabled.' : 'Routing rule deactivated.'),
      });
    } catch {
      setRoutingRules(prevRules);
      onNotice({ type: 'error', message: 'Network error updating routing rule.' });
    }
  };

  // Filtered Views
  const assetCountByLocation = assets.reduce<Record<string, number>>((acc, asset) => {
    if (asset.status !== 'RETIRED') {
      acc[asset.locationId] = (acc[asset.locationId] || 0) + 1;
    }
    return acc;
  }, {});

  const filteredRooms = locations.filter((loc) => {
    if (!showInactiveRooms && loc.isActive === false) return false;
    if (floorFilter !== 'ALL' && loc.floorId !== floorFilter) return false;
    if (roomSearch.trim()) {
      const q = roomSearch.toLowerCase();
      return (
        loc.name.toLowerCase().includes(q) ||
        (loc.roomNumber || '').toLowerCase().includes(q) ||
        loc.locationType.toLowerCase().includes(q) ||
        loc.floorName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredAssets = assets.filter((asset) => {
    if (!showRetiredAssets && asset.status === 'RETIRED') return false;
    if (assetRoomFilter !== 'ALL' && asset.locationId !== assetRoomFilter) return false;
    if (assetTypeFilter !== 'ALL' && asset.assetType !== assetTypeFilter) return false;
    return true;
  });

  const roomsToDisplayForAssets = locations.filter((loc) => {
    if (assetRoomFilter !== 'ALL') return loc.id === assetRoomFilter;
    return loc.isActive !== false || filteredAssets.some((a) => a.locationId === loc.id);
  });

  const activeTeams = teams.filter((t) => t.isActive !== false);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-20 bg-white rounded-xl border border-slate-200" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 bg-white rounded-xl border border-slate-200 p-4"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-Navigation Bar for the 3 Registry Management Panels */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePanel('rooms')}
            className={`inline-flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded-lg transition-colors cursor-pointer ${
              activePanel === 'rooms'
                ? 'bg-[#0B1B3D] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>
              Floor &amp; Room Directory ({locations.filter((l) => l.isActive !== false).length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel('assets')}
            className={`inline-flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded-lg transition-colors cursor-pointer ${
              activePanel === 'assets'
                ? 'bg-[#0B1B3D] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>
              Room Assets Manager ({assets.filter((a) => a.status !== 'RETIRED').length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel('teams')}
            className={`inline-flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded-lg transition-colors cursor-pointer ${
              activePanel === 'teams'
                ? 'bg-[#0B1B3D] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              Teams &amp; In-Charge Mapping ({teams.filter((t) => t.isActive !== false).length})
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadRegistry(true)}
          disabled={isRefreshing}
          className="inline-flex items-center justify-center gap-1.5 btn-outline text-xs self-start lg:self-auto cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Syncing Registry...' : 'Sync Registry'}</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* PANEL 1: FLOOR & ROOM DIRECTORY                                           */}
      {/* ========================================================================= */}
      {activePanel === 'rooms' && (
        <section className="space-y-4 animate-fade-in">
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B1B3D] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#A6192E] shrink-0" />
                  <span>Floor &amp; Room Directory (IT Block)</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 break-words">
                  Manage Ground Floor &amp; First Floor classrooms, labs, restrooms, and facilities synced directly with the complaint submission wizard.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateRoomModal}
                className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Room / Facility</span>
              </button>
            </div>

            {/* Floor Pills & Search */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFloorFilter('ALL')}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${
                    floorFilter === 'ALL'
                      ? 'bg-[#0B1B3D] text-white border-[#0B1B3D]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  All Floors ({locations.length})
                </button>
                {floors.map((floor) => (
                  <button
                    key={floor.id}
                    type="button"
                    onClick={() => setFloorFilter(floor.id)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${
                      floorFilter === floor.id
                        ? 'bg-[#0B1B3D] text-white border-[#0B1B3D]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {floor.name} (
                    {locations.filter((l) => l.floorId === floor.id).length})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-64 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={roomSearch}
                    onChange={(e) => setRoomSearch(e.target.value)}
                    placeholder="Filter rooms or codes..."
                    className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showInactiveRooms}
                    onChange={(e) => setShowInactiveRooms(e.target.checked)}
                    className="rounded"
                  />
                  <span>Show Inactive</span>
                </label>
              </div>
            </div>

            {filteredRooms.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                No rooms match your floor or search filter.
              </div>
            ) : (
              <>
                {/* Desktop Rooms Table */}
                <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="py-2.5 px-3.5">Room / Facility</th>
                        <th className="py-2.5 px-3.5">Floor</th>
                        <th className="py-2.5 px-3.5">Type</th>
                        <th className="py-2.5 px-3.5">Code</th>
                        <th className="py-2.5 px-3.5">Assets</th>
                        <th className="py-2.5 px-3.5">Status</th>
                        <th className="py-2.5 px-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRooms.map((loc) => {
                        const isActive = loc.isActive !== false;
                        const count = assetCountByLocation[loc.id] || 0;
                        return (
                          <tr
                            key={loc.id}
                            className={`hover:bg-slate-50/70 transition-colors ${
                              !isActive ? 'opacity-65 bg-slate-50/50' : ''
                            }`}
                          >
                            <td className="py-3 px-3.5 font-bold text-[#0B1B3D]">
                              {loc.name}
                            </td>
                            <td className="py-3 px-3.5 text-slate-700">
                              {loc.floorName}
                            </td>
                            <td className="py-3 px-3.5">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                {getLocationTypeLabel(loc.locationType)}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 font-mono text-slate-600">
                              {loc.roomNumber || '—'}
                            </td>
                            <td className="py-3 px-3.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setAssetRoomFilter(loc.id);
                                  setActivePanel('assets');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B1B3D] hover:text-[#A6192E] hover:underline cursor-pointer"
                              >
                                <Monitor className="w-3 h-3" />
                                <span>{count} active</span>
                              </button>
                            </td>
                            <td className="py-3 px-3.5">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-500 border-slate-300'
                                }`}
                              >
                                {isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => openEditRoomModal(loc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleRoomActive(loc)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                                  isActive
                                    ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                }`}
                              >
                                <span>{isActive ? 'Deactivate' : 'Reactivate'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Room Cards */}
                <div className="md:hidden grid grid-cols-1 gap-3">
                  {filteredRooms.map((loc) => {
                    const isActive = loc.isActive !== false;
                    const count = assetCountByLocation[loc.id] || 0;
                    return (
                      <div
                        key={loc.id}
                        className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white shadow-2xs text-xs min-w-0"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-bold text-[#0B1B3D] break-words">
                              {loc.name}
                            </h3>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {loc.floorName} • {getLocationTypeLabel(loc.locationType)}
                              {loc.roomNumber ? ` • Code ${loc.roomNumber}` : ''}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-300'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setAssetRoomFilter(loc.id);
                              setActivePanel('assets');
                            }}
                            className="text-[11px] font-semibold text-[#0B1B3D] underline cursor-pointer"
                          >
                            {count} Registered Assets
                          </button>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditRoomModal(loc)}
                              className="px-2.5 py-1.5 rounded border border-slate-300 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleRoomActive(loc)}
                              className={`px-2.5 py-1.5 rounded text-[11px] font-semibold border cursor-pointer ${
                                isActive
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {isActive ? 'Deactivate' : 'Reactivate'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* PANEL 2: ROOM ASSETS MANAGER                                              */}
      {/* ========================================================================= */}
      {activePanel === 'assets' && (
        <section className="space-y-4 animate-fade-in">
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B1B3D] flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#A6192E] shrink-0" />
                  <span>Room Assets Manager</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 break-words">
                  Register lab PCs, projectors, ceiling fans &amp; lights, and plumbing fixtures per room. Retired assets hide from new reports without breaking ticket history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateAssetModal()}
                className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Room Asset</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <select
                value={assetRoomFilter}
                onChange={(e) => setAssetRoomFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium max-w-full min-w-0 flex-1 sm:flex-none"
              >
                <option value="ALL">All Rooms ({locations.length})</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.floorName})
                  </option>
                ))}
              </select>

              <select
                value={assetTypeFilter}
                onChange={(e) => setAssetTypeFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium max-w-full min-w-0 flex-1 sm:flex-none"
              >
                <option value="ALL">All Asset Types</option>
                {ASSET_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showRetiredAssets}
                  onChange={(e) => setShowRetiredAssets(e.target.checked)}
                  className="rounded"
                />
                <span>Show Retired</span>
              </label>
            </div>

            <div className="space-y-4">
              {roomsToDisplayForAssets.map((room) => {
                const roomAssets = filteredAssets.filter(
                  (a) => a.locationId === room.id
                );
                return (
                  <div
                    key={room.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#A6192E] shrink-0" />
                          <span className="font-bold text-xs sm:text-sm text-[#0B1B3D]">
                            {room.name}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {room.floorName}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCreateAssetModal(room.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A6192E] hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Asset Here</span>
                      </button>
                    </div>

                    {roomAssets.length === 0 ? (
                      <div className="px-4 py-4 text-xs text-slate-400 italic">
                        No assets match filters in {room.name}.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-200 bg-white">
                        {roomAssets.map((asset) => (
                          <div
                            key={asset.id}
                            className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900 break-words">
                                  {asset.name}
                                </span>
                                {asset.assetCode && (
                                  <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-slate-600">
                                    {asset.assetCode}
                                  </span>
                                )}
                                <span className="text-[10px] font-semibold text-[#0B1B3D] bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                                  {getAssetTypeLabel(asset.assetType)}
                                </span>
                              </div>
                              {asset.notes && (
                                <p className="text-[11px] text-slate-500 break-words">
                                  {asset.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <select
                                value={asset.status}
                                onChange={(e) =>
                                  void handleQuickAssetStatus(
                                    asset,
                                    e.target.value as CampusAsset['status']
                                  )
                                }
                                aria-label={`Status for ${asset.name}`}
                                className="px-2 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-700"
                              >
                                {ASSET_STATUS_OPTIONS.map((st) => (
                                  <option key={st.value} value={st.value}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                onClick={() => openEditAssetModal(asset)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>

                              {asset.status !== 'RETIRED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleQuickAssetStatus(asset, 'RETIRED')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Retire</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* PANEL 3: MAINTENANCE TEAMS & CATEGORY IN-CHARGE MAPPING                   */}
      {/* ========================================================================= */}
      {activePanel === 'teams' && (
        <section className="space-y-6 animate-fade-in">
          {/* 3A. Maintenance Teams Directory */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B1B3D] flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#A6192E] shrink-0" />
                  <span>Maintenance Teams Directory</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 break-words">
                  Configure institutional teams, In-Charge Leads, and team contact emails.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateTeamModal}
                className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Maintenance Team</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((team) => {
                const isActive = team.isActive !== false;
                return (
                  <div
                    key={team.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 min-w-0 transition-colors ${
                      isActive
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-50 border-slate-200 opacity-65'
                    }`}
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#0B1B3D] break-words">
                            {team.name}
                          </h3>
                          <span className="inline-block font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded mt-1">
                            {team.code}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-300'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      {team.leadName && (
                        <div className="text-[11px] font-semibold text-[#A6192E] break-words">
                          In-Charge: {team.leadName}
                        </div>
                      )}
                      {team.contactEmail && (
                        <div className="text-[11px] font-mono text-slate-500 break-all">
                          {team.contactEmail}
                        </div>
                      )}
                      {team.description && (
                        <p className="text-xs text-slate-600 leading-relaxed break-words">
                          {team.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditTeamModal(team)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleTeamActive(team)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                          isActive
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3B. Problem Category & Location Type In-Charge Routing Rules */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B1B3D] flex items-center gap-2">
                  <Route className="w-4 h-4 text-[#A6192E] shrink-0" />
                  <span>Category &amp; Location In-Charge Mapping</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 break-words">
                  Assign which maintenance team owns each problem category and location type. Highest priority active rule executes first during report triage.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateRuleModal}
                className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add In-Charge Rule</span>
              </button>
            </div>

            {routingRules.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                No routing rules configured yet. Add one to map categories to a maintenance team.
              </div>
            ) : (
              <>
                {/* Desktop Rules Table */}
                <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="py-2.5 px-3.5">Priority</th>
                        <th className="py-2.5 px-3.5">Rule Name</th>
                        <th className="py-2.5 px-3.5">Problem Category</th>
                        <th className="py-2.5 px-3.5">Room / Zone Type</th>
                        <th className="py-2.5 px-3.5">Assigned Team In-Charge</th>
                        <th className="py-2.5 px-3.5">Status</th>
                        <th className="py-2.5 px-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {routingRules.map((rule) => (
                        <tr
                          key={rule.id}
                          className={`hover:bg-slate-50/70 transition-colors ${
                            !rule.isActive ? 'opacity-65 bg-slate-50/50' : ''
                          }`}
                        >
                          <td className="py-3 px-3.5 font-mono font-bold text-[#0B1B3D]">
                            P{rule.priority}
                          </td>
                          <td className="py-3 px-3.5 font-semibold text-slate-800">
                            {rule.name}
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 text-[11px] font-semibold">
                              {rule.categoryName || 'All Categories'}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-slate-600">
                            {rule.locationType
                              ? getLocationTypeLabel(rule.locationType)
                              : 'All Room Types'}
                          </td>
                          <td className="py-3 px-3.5">
                            <select
                              value={rule.responsibleTeamId}
                              onChange={(e) =>
                                void handleQuickAssignRuleTeam(rule, e.target.value)
                              }
                              aria-label={`Assign team for ${rule.name}`}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-semibold text-[#0B1B3D] max-w-[220px]"
                            >
                              {teams.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                  {t.isActive === false ? ' (Inactive)' : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                rule.isActive
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-300'
                              }`}
                            >
                              {rule.isActive ? 'Active' : 'Disabled'}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => openEditRuleModal(rule)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleRuleActive(rule)}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                                rule.isActive
                                  ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {rule.isActive ? 'Disable' : 'Enable'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Routing Rules Cards */}
                <div className="md:hidden grid grid-cols-1 gap-3">
                  {routingRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white text-xs min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-[#0B1B3D] bg-slate-100 px-1.5 py-0.5 rounded">
                              P{rule.priority}
                            </span>
                            <span className="font-bold text-slate-900 break-words">
                              {rule.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 break-words">
                            {rule.categoryName || 'All Categories'} •{' '}
                            {rule.locationType
                              ? getLocationTypeLabel(rule.locationType)
                              : 'All Room Types'}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                            rule.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-300'
                          }`}
                        >
                          {rule.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-slate-500 block">
                          Assigned Team In-Charge
                        </label>
                        <select
                          value={rule.responsibleTeamId}
                          onChange={(e) =>
                            void handleQuickAssignRuleTeam(rule, e.target.value)
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B1B3D]"
                        >
                          {teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => openEditRuleModal(rule)}
                          className="px-2.5 py-1.5 rounded border border-slate-300 text-slate-700 text-[11px] font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleRuleActive(rule)}
                          className={`px-2.5 py-1.5 rounded text-[11px] font-semibold border cursor-pointer ${
                            rule.isActive
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {rule.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD / EDIT ROOM LOCATION                                         */}
      {/* ========================================================================= */}
      {roomModalOpen && (
        <div
          onClick={() => setRoomModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0B1B3D]">
                {editingRoom ? 'Edit Room / Facility' : 'Add Room / Facility'}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoom} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Room / Facility Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="e.g. Lab 4 - AI Computing Lab"
                  className="w-full p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Floor <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={roomFloorId}
                    onChange={(e) => setRoomFloorId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {floors.map((floor) => (
                      <option key={floor.id} value={floor.id}>
                        {floor.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Room Type <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value as LocationType)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {LOCATION_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Room Code (Optional)
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  placeholder="e.g. IT-104"
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>

              {editingRoom && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roomActive}
                    onChange={(e) => setRoomActive(e.target.checked)}
                    className="rounded"
                  />
                  <span>Active (Visible in complaint submission wizard)</span>
                </label>
              )}

              <div className="pt-2 border-t border-slate-100 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(false)}
                  className="btn-outline text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || !roomName.trim()}
                  className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isMutating ? 'Saving...' : 'Save Room'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ADD / EDIT ROOM ASSET                                            */}
      {/* ========================================================================= */}
      {assetModalOpen && (
        <div
          onClick={() => setAssetModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0B1B3D]">
                {editingAsset ? 'Edit Room Asset' : 'Register Room Asset'}
              </h3>
              <button
                type="button"
                onClick={() => setAssetModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAsset} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Assigned Room / Facility <span className="text-red-600">*</span>
                </label>
                <select
                  value={assetLocationId}
                  onChange={(e) => setAssetLocationId(e.target.value)}
                  required
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.floorName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Asset Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="e.g. Computer 07, Ceiling Fans & Lighting Bank, Overhead Projector"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Asset Code / Tag
                  </label>
                  <input
                    type="text"
                    value={assetCode}
                    onChange={(e) => setAssetCode(e.target.value)}
                    placeholder="e.g. IT-LAB1-PC-007"
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Asset Type
                  </label>
                  <select
                    value={assetType}
                    onChange={(e) =>
                      setAssetType(e.target.value as CampusAsset['assetType'])
                    }
                    className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {ASSET_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Operational Status
                </label>
                <select
                  value={assetStatus}
                  onChange={(e) =>
                    setAssetStatus(e.target.value as CampusAsset['status'])
                  }
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {ASSET_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Specification / Maintenance Notes
                </label>
                <textarea
                  rows={2}
                  value={assetNotes}
                  onChange={(e) => setAssetNotes(e.target.value)}
                  placeholder="Optional hardware specs, warranty, or servicing note..."
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssetModalOpen(false)}
                  className="btn-outline text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || !assetName.trim() || !assetLocationId}
                  className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Cpu className="w-4 h-4" />
                  <span>{isMutating ? 'Saving...' : 'Save Asset'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: ADD / EDIT MAINTENANCE TEAM                                      */}
      {/* ========================================================================= */}
      {teamModalOpen && (
        <div
          onClick={() => setTeamModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0B1B3D]">
                {editingTeam ? 'Edit Maintenance Team' : 'Add Maintenance Team'}
              </h3>
              <button
                type="button"
                onClick={() => setTeamModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeam} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Team Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. IT Infrastructure Team"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Team Code
                  </label>
                  <input
                    type="text"
                    value={teamCode}
                    onChange={(e) => setTeamCode(e.target.value)}
                    placeholder="e.g. IT_INFRA"
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    In-Charge Lead Name
                  </label>
                  <input
                    type="text"
                    value={teamLeadName}
                    onChange={(e) => setTeamLeadName(e.target.value)}
                    placeholder="e.g. Mr. Karthik Raja"
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={teamEmail}
                  onChange={(e) => setTeamEmail(e.target.value)}
                  placeholder="e.g. electrical.maint@mamcet.com"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Responsibility Scope &amp; Description
                </label>
                <textarea
                  rows={2}
                  value={teamDescription}
                  onChange={(e) => setTeamDescription(e.target.value)}
                  placeholder="Describe the systems and floors handled by this unit..."
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              {editingTeam && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teamActive}
                    onChange={(e) => setTeamActive(e.target.checked)}
                    className="rounded"
                  />
                  <span>Active Team (Available for routing &amp; assignment)</span>
                </label>
              )}

              <div className="pt-2 border-t border-slate-100 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTeamModalOpen(false)}
                  className="btn-outline text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || !teamName.trim()}
                  className="bg-[#0B1B3D] hover:bg-[#162B57] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isMutating ? 'Saving...' : 'Save Team'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: ADD / EDIT CATEGORY & LOCATION ROUTING RULE                      */}
      {/* ========================================================================= */}
      {ruleModalOpen && (
        <div
          onClick={() => setRuleModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0B1B3D]">
                {editingRule ? 'Edit In-Charge Routing Rule' : 'Add In-Charge Routing Rule'}
              </h3>
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Problem Category <span className="text-red-600">*</span>
                </label>
                <select
                  value={ruleCategoryId}
                  onChange={(e) => setRuleCategoryId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">Any Problem Category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Room / Location Type Scope
                  </label>
                  <select
                    value={ruleLocationType}
                    onChange={(e) => setRuleLocationType(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="ALL">All Room Types</option>
                    {LOCATION_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Priority (Higher Runs First)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={rulePriority}
                    onChange={(e) => setRulePriority(Number(e.target.value))}
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Assigned Maintenance Team In-Charge <span className="text-red-600">*</span>
                </label>
                <select
                  value={ruleTeamId}
                  onChange={(e) => setRuleTeamId(e.target.value)}
                  required
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {activeTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Rule Description / Label (Optional)
                </label>
                <input
                  type="text"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="Auto-generated if left blank"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              {editingRule && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ruleActive}
                    onChange={(e) => setRuleActive(e.target.checked)}
                    className="rounded"
                  />
                  <span>Rule Enabled</span>
                </label>
              )}

              <div className="pt-2 border-t border-slate-100 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRuleModalOpen(false)}
                  className="btn-outline text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || !ruleTeamId}
                  className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isMutating ? 'Saving...' : 'Save Rule'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
