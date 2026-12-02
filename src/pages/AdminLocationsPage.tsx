import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  MapPin,
  QrCode,
  Plus,
  Trash2,
  Printer,
  Sparkles,
  Search,
  CheckCircle2,
  X,
  Eye,
  Download,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { CampusLocationConfig } from '../types';

interface AdminLocationsPageProps {
  onNavigate: (view: string) => void;
}

export const AdminLocationsPage: React.FC<AdminLocationsPageProps> = ({ onNavigate }) => {
  const {
    currentTenant,
    campusLocations,
    addCampusLocation,
    deleteCampusLocation,
    supabaseRefs,
    dataError,
  } = useApp();
  const { isSupabaseMode } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBuildingFilter, setSelectedBuildingFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [viewingQRPlaque, setViewingQRPlaque] = useState<CampusLocationConfig | null>(null);

  // Form states for adding new location
  const [newBuilding, setNewBuilding] = useState('');
  const [newFloor, setNewFloor] = useState('1st Floor');
  const [selectedFloorId, setSelectedFloorId] = useState('');
  const [newRoom, setNewRoom] = useState('');
  const [newType, setNewType] = useState<CampusLocationConfig['type']>('Classroom');
  const [newDescription, setNewDescription] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dbFloorsWithBuilding = React.useMemo(() => {
    if (!isSupabaseMode || !supabaseRefs) return [];
    return supabaseRefs.floors
      .map((f) => {
        const bld = supabaseRefs.buildings.find((b) => b.id === f.building_id);
        return {
          floorId: f.id,
          floorName: f.name || `Floor ${f.floor_number}`,
          buildingName: bld?.name || 'Campus Block',
          collegeId: bld?.college_id || '',
        };
      })
      .filter((item) => !currentTenant.id || item.collegeId === currentTenant.id);
  }, [isSupabaseMode, supabaseRefs, currentTenant.id]);

  React.useEffect(() => {
    if (isSupabaseMode && dbFloorsWithBuilding.length > 0 && !selectedFloorId) {
      const first = dbFloorsWithBuilding[0];
      setSelectedFloorId(first.floorId);
      setNewBuilding(first.buildingName);
      setNewFloor(first.floorName);
    }
  }, [isSupabaseMode, dbFloorsWithBuilding, selectedFloorId]);

  // Extract unique buildings
  const buildings = Array.from(new Set(campusLocations.map((l) => l.building)));

  // Filter locations
  const filteredLocations = campusLocations.filter((loc) => {
    const matchesSearch =
      loc.building.toLowerCase().includes(searchQuery.toLowerCase()) ||
      loc.room.toLowerCase().includes(searchQuery.toLowerCase()) ||
      loc.qrCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (loc.description && loc.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesBuilding =
      selectedBuildingFilter === 'all' || loc.building === selectedBuildingFilter;

    return matchesSearch && matchesBuilding;
  });

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!isSupabaseMode && !newBuilding.trim()) || !newRoom.trim()) return;

    setFormError(null);
    setIsSubmitting(true);
    try {
      const selectedDbFloor = dbFloorsWithBuilding.find((f) => f.floorId === selectedFloorId);
      const created = await addCampusLocation({
        building: selectedDbFloor?.buildingName || newBuilding.trim(),
        floor: selectedDbFloor?.floorName || newFloor.trim(),
        floorId: isSupabaseMode ? selectedFloorId || undefined : undefined,
        room: newRoom.trim(),
        type: newType,
        description: newDescription.trim() || undefined,
      });

      setFormSuccess(`Location "${created.room}" in ${created.building} added with QR code!`);
      setTimeout(() => {
        setFormSuccess('');
        setShowAddModal(false);
        setNewRoom('');
        setNewDescription('');
      }, 1200);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create campus location.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {dataError && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {dataError}
        </div>
      )}
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Campus Location &amp; QR Configuration
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-100 text-blue-800">
              {currentTenant.shortName}
            </span>
            {currentTenant.isDemoWorkspace && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                Demo Workspace
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Configure {currentTenant.name} campus buildings, classrooms, labs, and generate physical QR door codes.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Campus Location</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-medium mb-1">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span>Configured Locations</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{campusLocations.length}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Scannable rooms &amp; areas</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-medium mb-1">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <span>Academic Blocks</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{buildings.length}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Information Technology Block</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-medium mb-1">
            <QrCode className="w-4 h-4 text-emerald-600" />
            <span>Active Door QRs</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{campusLocations.length}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">CF:{currentTenant.code}:* format</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-medium mb-1">
            <Layers className="w-4 h-4 text-amber-600" />
            <span>Tenant Isolation</span>
          </div>
          <div className="text-xs font-bold text-emerald-700 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>100% Isolated</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-1">Tenant ID: {currentTenant.id}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search room, building, or QR code..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-bold text-slate-500 shrink-0">Block:</span>
          <select
            value={selectedBuildingFilter}
            onChange={(e) => setSelectedBuildingFilter(e.target.value)}
            className="w-full sm:w-60 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
          >
            <option value="all">All Buildings ({buildings.length})</option>
            {buildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Locations Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Building / Block</th>
                <th className="py-3.5 px-4">Floor</th>
                <th className="py-3.5 px-4">Room / Area</th>
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4 font-mono">QR Plaque ID</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredLocations.map((loc) => (
                <tr key={loc.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{loc.building}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 font-medium">{loc.floor}</td>
                  <td className="py-3 px-4 font-bold text-slate-900">{loc.room}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                      {loc.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-blue-600 font-semibold">
                    {loc.qrCode}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setViewingQRPlaque(loc)}
                        className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                        title="View & Print Door QR Plaque"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete location ${loc.room}?`)) {
                            deleteCampusLocation(loc.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Delete Location"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Location */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 relative"
            >
              <button
                onClick={() => setShowAddModal(false)}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Add Campus Location</h3>
                  <p className="text-xs text-slate-500">
                    Configure a new room for {currentTenant.shortName}
                  </p>
                </div>
              </div>

              {formSuccess ? (
                <div className="py-6 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900">{formSuccess}</p>
                </div>
              ) : (
                <form onSubmit={handleAddSubmit} className="space-y-3.5">
                  {formError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                      {formError}
                    </div>
                  )}
                  {isSupabaseMode && dbFloorsWithBuilding.length > 0 ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Building &amp; Floor (Database)
                      </label>
                      <select
                        required
                        value={selectedFloorId}
                        onChange={(e) => {
                          setSelectedFloorId(e.target.value);
                          const match = dbFloorsWithBuilding.find((f) => f.floorId === e.target.value);
                          if (match) {
                            setNewBuilding(match.buildingName);
                            setNewFloor(match.floorName);
                          }
                        }}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      >
                        {dbFloorsWithBuilding.map((item) => (
                          <option key={item.floorId} value={item.floorId}>
                            {item.buildingName} — {item.floorName}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Building / Block Name</label>
                        <input
                          type="text"
                          required
                          value={newBuilding}
                          onChange={(e) => setNewBuilding(e.target.value)}
                          placeholder="e.g. Information Technology Block"
                          list="existing-buildings"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                        />
                        <datalist id="existing-buildings">
                          {buildings.map((b) => (
                            <option key={b} value={b} />
                          ))}
                        </datalist>
                      </div>
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    {!isSupabaseMode && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Floor</label>
                      <select
                        value={newFloor}
                        onChange={(e) => setNewFloor(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      >
                        <option value="Ground Floor">Ground Floor</option>
                        <option value="1st Floor">1st Floor</option>
                        <option value="2nd Floor">2nd Floor</option>
                        <option value="3rd Floor">3rd Floor</option>
                        <option value="Basement">Basement</option>
                      </select>
                    </div>
                    )}

                    <div className={isSupabaseMode ? 'col-span-2' : ''}>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Room / Space Type</label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as any)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                      >
                        <option value="Classroom">Classroom</option>
                        <option value="Lab">Laboratory</option>
                        <option value="Office">Office / Dept</option>
                        <option value="Hostel">Hostel Living</option>
                        <option value="Common Area">Common Area</option>
                        <option value="Washroom">Washroom</option>
                        <option value="Cafeteria">Cafeteria</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Room Name / Number</label>
                    <input
                      type="text"
                      required
                      value={newRoom}
                      onChange={(e) => setNewRoom(e.target.value)}
                      placeholder="e.g. Classroom 108 or CAD Lab 202"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Description (Optional)</label>
                    <input
                      type="text"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="e.g. 60 student capacity with smart projector"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {isSubmitting ? 'Saving to Supabase...' : 'Save & Generate CampusFix QR Plaque'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: View & Print Door QR Plaque */}
      <AnimatePresence>
        {viewingQRPlaque && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-sm w-full max-h-[90vh] overflow-y-auto p-6 text-center relative"
            >
              <button
                onClick={() => setViewingQRPlaque(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Physical Door Plaque Visual */}
              <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 text-white border-2 border-slate-800 shadow-xl space-y-3">
                <div className="flex items-center justify-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  <span className="font-black text-sm tracking-tight">CAMPUSFIX AI</span>
                </div>

                <div className="text-[10px] text-blue-300 font-bold uppercase tracking-wider">
                  {currentTenant.name}
                </div>

                {/* QR Graphic */}
                <div className="bg-white p-3 rounded-xl inline-block shadow-inner">
                  <div className="w-36 h-36 border-4 border-slate-900 p-1.5 flex flex-col justify-between">
                    <div className="flex justify-between">
                      <div className="w-9 h-9 bg-slate-900 rounded-sm flex items-center justify-center text-white text-[9px] font-bold">
                        QR
                      </div>
                      <div className="w-9 h-9 bg-slate-900 rounded-sm" />
                    </div>
                    <div className="text-[8px] font-mono text-slate-800 font-bold truncate max-w-[120px]">
                      {viewingQRPlaque.qrCode}
                    </div>
                    <div className="flex justify-between">
                      <div className="w-9 h-9 bg-slate-900 rounded-sm" />
                      <div className="w-5 h-5 bg-blue-600 rounded-full animate-pulse" />
                    </div>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-white">{viewingQRPlaque.room}</div>
                  <div className="text-[11px] text-slate-300 font-medium">
                    {viewingQRPlaque.floor} • {viewingQRPlaque.building}
                  </div>
                </div>

                <div className="text-[10px] text-slate-400 border-t border-slate-800 pt-2 font-mono">
                  Scan using student phone camera to report issue
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Door Plaque</span>
                </button>
                <button
                  onClick={() => setViewingQRPlaque(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
