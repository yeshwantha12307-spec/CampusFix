import React, { useState } from 'react';
import {
  GitFork,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Clock,
  Sparkles,
  ArrowRight,
  Shield,
  AlertTriangle,
  Play,
  Loader2,
  MapPin,
} from 'lucide-react';
import { Category, Priority, RoutingRule } from '../../types';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { routeComplaint } from '../../services/routing/routingEngine';
import { classifyIssue } from '../../services/routing/issueClassifier';
import { evaluateSmartPriority } from '../../services/routing/priorityEngine';
import {
  SERVICE_DEPARTMENTS,
  ACADEMIC_DEPARTMENTS,
  getTeamNamesForDepartment,
} from '../../services/routing/departmentResolver';
import { PriorityBadge } from '../complaints/StatusBadge';
import { CrossDepartmentTag } from '../complaints/CrossDepartmentBadge';

export const RoutingRulesManager: React.FC = () => {
  const {
    routingRules,
    addRoutingRule,
    updateRoutingRule,
    toggleRoutingRule,
    deleteRoutingRule,
    supabaseRefs,
  } = useApp();
  const { isSupabaseMode } = useAuth();

  const [ruleError, setRuleError] = useState<string | null>(null);
  const [ruleSuccess, setRuleSuccess] = useState<string | null>(null);
  const [ruleModalError, setRuleModalError] = useState<string | null>(null);
  const [isSavingRule, setIsSavingRule] = useState(false);
  const [togglingRuleId, setTogglingRuleId] = useState<string | null>(null);
  const [deletingRuleId, setDeletingRuleId] = useState<string | null>(null);
  const [pendingDeleteRuleId, setPendingDeleteRuleId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'rules' | 'test'>('rules');

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RoutingRule | null>(null);

  // Form State
  const [formCategory, setFormCategory] = useState<Category>('Plumbing');
  const [formSubCategory, setFormSubCategory] = useState('');
  const [formLocationKeyword, setFormLocationKeyword] = useState('');
  const [formKeywords, setFormKeywords] = useState('');
  const [formResponsibleDept, setFormResponsibleDept] = useState(SERVICE_DEPARTMENTS[0].name);
  const [formResponsibleTeam, setFormResponsibleTeam] = useState(
    SERVICE_DEPARTMENTS[0].teams[0]?.name || 'General Maintenance'
  );
  const [formResponsibleTeamId, setFormResponsibleTeamId] = useState('');
  const [formPriority, setFormPriority] = useState<Priority>('High');
  const [formSlaHours, setFormSlaHours] = useState(4);
  const [formDescription, setFormDescription] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);

  // Interactive Live Routing Sandbox
  const [testTitle, setTestTitle] = useState('Water leaking from ceiling pipe near lab switchboard');
  const [testDescription, setTestDescription] = useState('Heavy water drops near the lab power panel in Room 204. Need urgent repair.');
  const [testOriginDept, setTestOriginDept] = useState('Information Technology (IT)');
  const [testBuilding, setTestBuilding] = useState('Information Technology Block');
  const [testResult, setTestResult] = useState<any>(null);

  const handleRunSimulator = () => {
    const classification = classifyIssue(testTitle, testDescription, undefined, {
      building: testBuilding,
      room: 'Room 204',
    });
    const priorityEval = evaluateSmartPriority(testTitle, testDescription, classification.category, {
      building: testBuilding,
      room: 'Room 204',
    });
    const routing = routeComplaint(
      classification,
      priorityEval,
      { building: testBuilding, floor: '2nd Floor', room: 'Room 204' },
      testOriginDept,
      routingRules
    );
    setTestResult({ classification, priorityEval, routing });
  };

  const supabaseTeams = supabaseRefs?.responsibleTeams || [];

  const handleOpenAdd = () => {
    const defaultTeam = supabaseTeams[0];
    setEditingRule(null);
    setRuleModalError(null);
    setFormCategory('Plumbing');
    setFormSubCategory('');
    setFormLocationKeyword('');
    setFormKeywords('');
    setFormResponsibleDept(
      isSupabaseMode && defaultTeam ? defaultTeam.name : SERVICE_DEPARTMENTS[0].name
    );
    setFormResponsibleTeam(
      isSupabaseMode && defaultTeam
        ? defaultTeam.name
        : SERVICE_DEPARTMENTS[0].teams[0]?.name || 'General Team'
    );
    setFormResponsibleTeamId(defaultTeam?.id || '');
    setFormPriority('High');
    setFormSlaHours(4);
    setFormDescription('');
    setFormIsActive(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rule: RoutingRule) => {
    setEditingRule(rule);
    setRuleModalError(null);
    setFormCategory(rule.category);
    setFormSubCategory(rule.subCategory || '');
    setFormLocationKeyword(rule.locationOverride?.buildingKeyword || '');
    setFormKeywords((rule.keywords || []).join(', '));
    setFormResponsibleDept(rule.responsibleDepartment);
    setFormResponsibleTeam(rule.responsibleTeam);
    setFormResponsibleTeamId(rule.responsible_team_id || '');
    setFormPriority(rule.priority);
    setFormSlaHours(rule.slaHours || rule.sla_hours || 4);
    setFormDescription(rule.description || '');
    setFormIsActive(rule.isActive !== undefined ? rule.isActive : rule.is_active);
    setIsModalOpen(true);
  };

  const handleDeptChange = (dept: string) => {
    setFormResponsibleDept(dept);
    if (isSupabaseMode && supabaseTeams.length > 0) {
      const matched =
        supabaseTeams.find((t) => t.name.toLowerCase() === dept.toLowerCase()) || supabaseTeams[0];
      setFormResponsibleTeam(matched.name);
      setFormResponsibleTeamId(matched.id);
      return;
    }
    const teams = getTeamNamesForDepartment(dept);
    setFormResponsibleTeam(teams[0] || 'General Service Team');
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingRule) return;

    setRuleModalError(null);
    setRuleError(null);
    setRuleSuccess(null);

    const trimmedSub = formSubCategory.trim();
    const trimmedLoc = formLocationKeyword.trim();
    const trimmedDesc = formDescription.trim();
    const trimmedTeam = formResponsibleTeam.trim();
    const keywordsArray = formKeywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length > 0);
    const sla = Number(formSlaHours);

    if (!trimmedTeam) {
      setRuleModalError('Responsible team is required.');
      return;
    }
    if (isSupabaseMode && !formResponsibleTeamId && supabaseTeams.length > 0) {
      setRuleModalError('Please select a valid registered responsible team.');
      return;
    }
    if (!Number.isFinite(sla) || sla < 1 || sla > 72) {
      setRuleModalError('Target SLA must be between 1 and 72 hours.');
      return;
    }
    if (!trimmedSub && !trimmedLoc && keywordsArray.length === 0 && !trimmedDesc) {
      setRuleModalError(
        'Provide at least a rule name/subcategory, location scope, trigger keyword, or description.'
      );
      return;
    }
    if (trimmedSub.length > 100 || trimmedLoc.length > 100) {
      setRuleModalError('Subcategory and location scope must each be 100 characters or fewer.');
      return;
    }

    setIsSavingRule(true);
    const locationOverride = trimmedLoc
      ? {
          buildingKeyword: trimmedLoc,
          department: formResponsibleDept,
          team: trimmedTeam,
        }
      : undefined;

    try {
      if (editingRule) {
        await updateRoutingRule(editingRule.id, {
          category: formCategory,
          subCategory: trimmedSub || undefined,
          keywords: keywordsArray,
          responsible_department_id: formResponsibleDept,
          responsibleDepartment: formResponsibleDept,
          responsible_team_id: formResponsibleTeamId || trimmedTeam,
          responsibleTeam: trimmedTeam,
          responsibleTeamId: formResponsibleTeamId || undefined,
          priority: formPriority,
          severity: formPriority.toUpperCase(),
          sla_hours: sla,
          slaHours: sla,
          description: trimmedDesc,
          is_active: formIsActive,
          isActive: formIsActive,
          locationOverride,
        });
        setRuleSuccess(`Routing rule "${trimmedSub || formCategory}" updated successfully.`);
      } else {
        await addRoutingRule({
          category: formCategory,
          subCategory: trimmedSub || undefined,
          keywords: keywordsArray,
          responsible_department_id: formResponsibleDept,
          responsibleDepartment: formResponsibleDept,
          responsible_team_id: formResponsibleTeamId || trimmedTeam,
          responsibleTeam: trimmedTeam,
          responsibleTeamId: formResponsibleTeamId || undefined,
          priority: formPriority,
          severity: formPriority.toUpperCase(),
          sla_hours: sla,
          slaHours: sla,
          description: trimmedDesc,
          is_active: formIsActive,
          isActive: formIsActive,
          locationOverride,
        });
        setRuleSuccess(`New routing rule for "${formCategory}" created successfully.`);
      }
      setIsModalOpen(false);
    } catch (err) {
      setRuleModalError(err instanceof Error ? err.message : 'Failed to save routing rule.');
    } finally {
      setIsSavingRule(false);
    }
  };

  const handleToggleRule = async (id: string) => {
    if (togglingRuleId || deletingRuleId) return;
    setRuleError(null);
    setRuleSuccess(null);
    setTogglingRuleId(id);
    try {
      await toggleRoutingRule(id);
      setRuleSuccess('Routing rule status updated.');
    } catch (err) {
      setRuleError(err instanceof Error ? err.message : 'Failed to toggle routing rule.');
    } finally {
      setTogglingRuleId(null);
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (deletingRuleId || togglingRuleId) return;
    if (pendingDeleteRuleId !== id) {
      setPendingDeleteRuleId(id);
      return;
    }
    setRuleError(null);
    setRuleSuccess(null);
    setDeletingRuleId(id);
    try {
      await deleteRoutingRule(id);
      setPendingDeleteRuleId(null);
      setRuleSuccess('Routing rule deleted.');
    } catch (err) {
      setRuleError(err instanceof Error ? err.message : 'Failed to delete routing rule.');
    } finally {
      setDeletingRuleId(null);
    }
  };

  // Filtered Rules
  const filteredRules = routingRules.filter((rule) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      rule.category.toLowerCase().includes(q) ||
      rule.responsibleDepartment.toLowerCase().includes(q) ||
      rule.responsibleTeam.toLowerCase().includes(q) ||
      (rule.subCategory && rule.subCategory.toLowerCase().includes(q)) ||
      (rule.keywords && rule.keywords.some((k) => k.toLowerCase().includes(q)));

    const matchCategory = categoryFilter === 'all' || rule.category === categoryFilter;

    return matchSearch && matchCategory;
  });

  const activeCount = routingRules.filter((r) => (r.isActive !== undefined ? r.isActive : r.is_active)).length;
  const categoriesCount = Array.from(new Set(routingRules.map((r) => r.category))).length;
  const avgSla = Math.round(
    routingRules.reduce((acc, r) => acc + (r.slaHours || r.sla_hours || 4), 0) / (routingRules.length || 1)
  );

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
              <GitFork className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                Cross-Department Routing Rules
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Core Principle: <span className="font-semibold text-slate-700">Problem Department ≠ Responsible Department</span>.
                Rules determine which service team resolves issues regardless of where they occur.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('rules')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'rules'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Configured Rules ({routingRules.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('test');
                if (!testResult) handleRunSimulator();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'test'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Live Routing Sandbox
            </button>
          </div>

          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Routing Rule
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      {ruleError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center justify-between gap-2">
          <span>{ruleError}</span>
          <button
            type="button"
            onClick={() => setRuleError(null)}
            className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {ruleSuccess && (
        <div
          role="status"
          className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center justify-between gap-2"
        >
          <span>{ruleSuccess}</span>
          <button
            type="button"
            onClick={() => setRuleSuccess(null)}
            className="text-emerald-600 hover:text-emerald-800 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Rules</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{routingRules.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Across {categoriesCount} categories</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Active Rules</div>
          <div className="text-2xl font-black text-emerald-700 mt-1">{activeCount}</div>
          <div className="text-[11px] text-emerald-600 mt-0.5">
            {Math.round((activeCount / (routingRules.length || 1)) * 100)}% coverage
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Cross-Dept Service Units</div>
          <div className="text-2xl font-black text-indigo-700 mt-1">{SERVICE_DEPARTMENTS.length}</div>
          <div className="text-[11px] text-indigo-600 mt-0.5">Dedicated resolution teams</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Avg Target SLA</div>
          <div className="text-2xl font-black text-amber-700 mt-1">{avgSla}h</div>
          <div className="text-[11px] text-amber-600 mt-0.5">Automated time commitment</div>
        </div>
      </div>

      {activeTab === 'rules' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search rules by category, keyword, responsible team..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-auto"
              >
                <option value="all">All Categories</option>
                <option value="Plumbing">Plumbing</option>
                <option value="Electrical">Electrical</option>
                <option value="Network">Network / Wi-Fi</option>
                <option value="Infrastructure">Infrastructure</option>
                <option value="Classroom & Lab">Classroom & Lab</option>
                <option value="Sanitation">Sanitation</option>
                <option value="Safety & Security">Safety & Security</option>
              </select>
            </div>
          </div>

          {/* Rules Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                <tr>
                  <th className="py-3 px-4">Category & Subcategory</th>
                  <th className="py-3 px-4">Keywords & Triggers</th>
                  <th className="py-3 px-4">Responsible Service Unit</th>
                  <th className="py-3 px-4">Priority / SLA</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRules.map((rule) => {
                  const isActive = rule.isActive !== undefined ? rule.isActive : rule.is_active;
                  const sla = rule.slaHours || rule.sla_hours || 4;

                  return (
                    <tr key={rule.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Category & Subcategory */}
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        <div className="font-bold text-slate-900">{rule.category}</div>
                        {rule.subCategory && (
                          <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                            {rule.subCategory}
                          </div>
                        )}
                        {rule.locationOverride?.buildingKeyword && (
                          <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold">
                            <MapPin className="w-3 h-3" />
                            <span>{rule.locationOverride.buildingKeyword}</span>
                          </div>
                        )}
                        {rule.description && (
                          <div className="text-[10px] text-slate-400 font-normal italic mt-0.5">
                            {rule.description}
                          </div>
                        )}
                      </td>

                      {/* Keywords */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex flex-wrap gap-1">
                          {(rule.keywords || []).slice(0, 4).map((kw, i) => (
                            <span
                              key={i}
                              className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono"
                            >
                              {kw}
                            </span>
                          ))}
                          {(rule.keywords || []).length > 4 && (
                            <span className="text-[10px] text-slate-400 self-center">
                              +{(rule.keywords || []).length - 4} more
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Responsible Unit */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-indigo-900">
                          {rule.responsibleDepartment}
                        </div>
                        <div className="text-[11px] font-medium text-indigo-600 mt-0.5">
                          {rule.responsibleTeam}
                        </div>
                      </td>

                      {/* Priority & SLA */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <PriorityBadge priority={rule.priority} size="sm" />
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 font-medium ml-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {sla}h
                          </span>
                        </div>
                      </td>

                      {/* Status Toggle */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          disabled={togglingRuleId === rule.id}
                          onClick={() => void handleToggleRule(rule.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition-all disabled:opacity-60 cursor-pointer ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-400 border border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {togglingRuleId === rule.id ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin" /> Updating...
                            </>
                          ) : isActive ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 text-slate-400" /> Inactive
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(rule)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                            title="Edit Rule"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {pendingDeleteRuleId === rule.id ? (
                            <>
                              <button
                                type="button"
                                disabled={deletingRuleId === rule.id}
                                onClick={() => void handleDeleteRule(rule.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                              >
                                {deletingRuleId === rule.id ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteRuleId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleDeleteRule(rule.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete Rule"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Live Routing Sandbox */}
      {activeTab === 'test' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50/60 via-purple-50/40 to-slate-50 border border-indigo-100 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-indigo-600 mt-0.5 shrink-0" />
            <div className="text-xs">
              <div className="font-bold text-indigo-950">CampusFix AI Multi-Rule Simulator</div>
              <div className="text-indigo-700 mt-0.5">
                Type any campus incident description below (including Tanglish or Tamil keywords like "water leak aagudhu", "fan suthala", "wifi switchboard"). The AI will test match your active rules and show the exact routing explanation.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Input Controls */}
            <div className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3.5 text-xs">
              <div className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                Incident Simulation Input
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Issue Title / Subject
                </label>
                <input
                  type="text"
                  value={testTitle}
                  onChange={(e) => setTestTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Incident Description
                </label>
                <textarea
                  rows={3}
                  value={testDescription}
                  onChange={(e) => setTestDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Student / Reporter Dept
                  </label>
                  <select
                    value={testOriginDept}
                    onChange={(e) => setTestOriginDept(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {ACADEMIC_DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.name}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Campus Location (Block)
                  </label>
                  <input
                    type="text"
                    value={testBuilding}
                    onChange={(e) => setTestBuilding(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={handleRunSimulator}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-all shadow-sm"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Evaluate &amp; Route
                </button>

                <button
                  onClick={() => {
                    setTestTitle('Water pipe burst near lab power circuit breaker');
                    setTestDescription('Major water gushing right next to the electric distribution box. Big shock hazard.');
                    setTestOriginDept('Information Technology (IT)');
                    setTestBuilding('Information Technology Block');
                    setTimeout(handleRunSimulator, 50);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 transition-all"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                  Load Multi-Hazard Preset
                </button>
              </div>
            </div>

            {/* Simulation Output Card */}
            <div className="p-5 rounded-2xl bg-white border border-indigo-100 shadow-sm space-y-4 text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="font-bold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-indigo-600" />
                  AI Decision Outcome
                </div>
                {testResult?.routing && (
                  <CrossDepartmentTag
                    isCrossDepartment={testResult.routing.isCrossDepartment}
                    reportedDepartment={testResult.routing.reportedDepartment}
                    responsibleDepartment={testResult.routing.responsibleDepartment}
                    size="sm"
                  />
                )}
              </div>

              {testResult ? (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Classified Category
                      </div>
                      <div className="font-bold text-slate-800 mt-0.5">
                        {testResult.classification.category} ({testResult.classification.confidence}%)
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {testResult.classification.detectedProblem}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                        Target Resolution Team
                      </div>
                      <div className="font-bold text-indigo-950 mt-0.5">
                        {testResult.routing.responsibleDepartment}
                      </div>
                      <div className="text-[10px] text-indigo-700 font-medium">
                        {testResult.routing.responsibleTeam}
                      </div>
                    </div>
                  </div>

                  {/* Priority & SLA */}
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Determined Priority
                      </div>
                      <div className="mt-1">
                        <PriorityBadge priority={testResult.routing.priority} size="sm" />
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Response SLA
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {testResult.routing.suggestedSlaHours} Hours
                      </div>
                    </div>
                  </div>

                  {/* Reasoning */}
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 text-amber-900">
                    <div className="font-bold text-[11px] mb-0.5">Rule Explanation:</div>
                    <div className="text-[11px] leading-relaxed">
                      {testResult.routing.reasoningSummary}
                    </div>
                    {testResult.routing.ruleMatched && (
                      <div className="text-[10px] text-amber-700 font-mono mt-1">
                        Matched Rule ID: {testResult.routing.ruleMatched}
                      </div>
                    )}
                  </div>

                  {/* Collaborators if any */}
                  {testResult.routing.collaboratingDepartments &&
                    testResult.routing.collaboratingDepartments.length > 0 && (
                      <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-200 text-purple-900">
                        <div className="font-bold text-[11px] mb-1">
                          Joint / Multi-Department Collaboration:
                        </div>
                        {testResult.routing.collaboratingDepartments.map((collab: any, i: number) => (
                          <div key={i} className="text-[11px] flex items-center gap-1.5">
                            <span className="font-bold">{collab.department}</span> ({collab.team})
                            <span className="text-[10px] uppercase text-purple-600 font-semibold">
                              [{collab.role}]
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              ) : (
                <div className="py-8 text-center text-slate-400 text-xs">
                  Click "Evaluate &amp; Route" to simulate dispatch logic.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Rule */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700">
                  <GitFork className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingRule ? 'Edit Routing Rule' : 'Create Routing Rule'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRule} noValidate className="p-5 space-y-4 text-xs">
              {ruleModalError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
                >
                  {ruleModalError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Issue Category</label>
                  <select
                    disabled={isSavingRule}
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as Category)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Plumbing">Plumbing</option>
                    <option value="Electrical">Electrical</option>
                    <option value="Network">Network</option>
                    <option value="Infrastructure">Infrastructure</option>
                    <option value="Classroom & Lab">Classroom &amp; Lab</option>
                    <option value="Sanitation">Sanitation</option>
                    <option value="Safety & Security">Safety &amp; Security</option>
                    <option value="Transport">Transport</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subcategory / Rule Name</label>
                  <input
                    type="text"
                    disabled={isSavingRule}
                    placeholder="e.g. Lathe / CNC Machinery"
                    value={formSubCategory}
                    onChange={(e) => setFormSubCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Location Type / Building Scope
                  </label>
                  <input
                    type="text"
                    disabled={isSavingRule}
                    placeholder="e.g. LABORATORY, IT Block, Hostel"
                    value={formLocationKeyword}
                    onChange={(e) => setFormLocationKeyword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Trigger Keywords (Comma separated)
                  </label>
                  <input
                    type="text"
                    disabled={isSavingRule}
                    placeholder="e.g. leak, pipe, tap, flush"
                    value={formKeywords}
                    onChange={(e) => setFormKeywords(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-[11px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {isSupabaseMode && supabaseTeams.length > 0
                      ? 'Service Team Unit'
                      : 'Responsible Department (Service Unit)'}
                  </label>
                  {isSupabaseMode && supabaseTeams.length > 0 ? (
                    <select
                      disabled={isSavingRule}
                      value={formResponsibleTeamId}
                      onChange={(e) => {
                        const team = supabaseTeams.find((t) => t.id === e.target.value);
                        setFormResponsibleTeamId(e.target.value);
                        if (team) {
                          setFormResponsibleTeam(team.name);
                          setFormResponsibleDept(team.name);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {supabaseTeams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name} ({team.code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      disabled={isSavingRule}
                      value={formResponsibleDept}
                      onChange={(e) => handleDeptChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {SERVICE_DEPARTMENTS.map((dept) => (
                        <option key={dept.id} value={dept.name}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Responsible Team</label>
                  {isSupabaseMode && supabaseTeams.length > 0 ? (
                    <input
                      type="text"
                      readOnly
                      value={formResponsibleTeam}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 focus:outline-none"
                    />
                  ) : (
                    <select
                      disabled={isSavingRule}
                      value={formResponsibleTeam}
                      onChange={(e) => setFormResponsibleTeam(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {getTeamNamesForDepartment(formResponsibleDept).map((team) => (
                        <option key={team} value={team}>
                          {team}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority Override</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as Priority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target SLA (Hours)</label>
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={formSlaHours}
                    onChange={(e) => setFormSlaHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rule Description / Rationale</label>
                <textarea
                  rows={2}
                  placeholder="Explain why this issue routes to this service unit..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="formIsActive"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <label htmlFor="formIsActive" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Activate this rule immediately across the college tenant
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSavingRule}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingRule}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 shadow-sm transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isSavingRule && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {isSavingRule ? 'Saving...' : editingRule ? 'Save Changes' : 'Create Rule'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
