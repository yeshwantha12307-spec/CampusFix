import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  GraduationCap,
  Building2,
  Users,
  Wifi,
  Crown,
  Briefcase,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { IT_STAFF_RECORDS } from '../data/mamcetItDepartment';

interface LoginPageProps {
  onNavigate: (view: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const { switchStaffUser } = useApp();

  const [selectedUserKey, setSelectedUserKey] = useState<string>('analraj');

  /**
   * ONLY PROVIDED STAFF DATA:
   * 1. Analraj Sir (Responsibility: Network issues in the IT Department)
   * 2. Mathumitha Mam (Designation: IT Department HOD)
   * 3. Lillypet Mam (Responsibility: 2nd Year Class Coordinator)
   * 4. Revathy Mam (Responsibility: 3rd Year Class Coordinator)
   * 5. Priyanka Mam (Responsibility: Final Year Class Coordinator, Placement coordination, Coordination of participation in activities/events outside the college)
   */
  const staffPersonas = [
    {
      key: 'analraj',
      name: 'Analraj Sir',
      designation: IT_STAFF_RECORDS.analraj.designation,
      responsibility: 'Network issues in the IT Department',
      icon: Wifi,
    },
    {
      key: 'mathumitha',
      name: 'Mathumitha Mam',
      designation: IT_STAFF_RECORDS.mathumitha.designation,
      responsibility: 'IT Department HOD',
      icon: Crown,
    },
    {
      key: 'lillypet',
      name: 'Lillypet Mam',
      designation: IT_STAFF_RECORDS.lillypet.designation,
      responsibility: '2nd Year Class Coordinator',
      icon: GraduationCap,
    },
    {
      key: 'revathy',
      name: 'Revathy Mam',
      designation: IT_STAFF_RECORDS.revathy.designation,
      responsibility: '3rd Year Class Coordinator',
      icon: Users,
    },
    {
      key: 'priyanka',
      name: 'Priyanka Mam',
      designation: IT_STAFF_RECORDS.priyanka.designation,
      responsibility: 'Final Year Class Coordinator • Placement • Outside-college activities',
      icon: Briefcase,
    },
  ];

  const handle1ClickLogin = (userKey: string) => {
    switchStaffUser(userKey);
    if (userKey === 'admin') {
      onNavigate('admin-dashboard');
    } else if (userKey === 'student') {
      onNavigate('dashboard');
    } else {
      onNavigate('staff-dashboard');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-slate-50 via-blue-50/25 to-slate-50">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-4xl w-full bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6"
      >
        {/* Institutional Header Banner */}
        <div className="text-center space-y-2 border-b border-slate-100 pb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <Building2 className="w-3.5 h-3.5" />
            <span>M.A.M. College of Engineering and Technology</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            CAMPUS<span className="text-blue-600">FIX</span> AI
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-semibold max-w-lg mx-auto">
            Information Technology (IT) Department
          </p>
        </div>

        {/* 1-Click IT Staff Personas */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700">
              1-Click Login — Configured IT Department Staff (5 Staff):
            </span>
            <span className="text-[11px] text-blue-600 font-bold">Authorized Staff</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {staffPersonas.map((staff) => {
              const isSelected = selectedUserKey === staff.key;
              const IconComp = staff.icon;
              return (
                <div
                  key={staff.key}
                  onClick={() => {
                    setSelectedUserKey(staff.key);
                    handle1ClickLogin(staff.key);
                  }}
                  className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 shadow-md ring-2 ring-blue-600/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-black text-slate-900 truncate">{staff.name}</h4>
                        <span className="text-[9px] font-bold text-blue-700 block truncate">
                          {staff.designation}
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-snug line-clamp-3">
                      {staff.responsibility}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handle1ClickLogin(staff.key);
                    }}
                    className="w-full py-1.5 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                  >
                    <span>Login</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Student & Department HOD Administration Portals */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          {/* Student Access */}
          <div className="space-y-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 block">
              Student Portal Access:
            </span>
            <div
              onClick={() => handle1ClickLogin('student')}
              className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50 hover:border-blue-300 transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 group-hover:text-blue-600">Student Portal</h4>
                  <p className="text-[11px] text-slate-500">Report &amp; Track IT Department Issues</p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs group-hover:bg-blue-700 transition-colors">
                Enter Student Portal →
              </span>
            </div>
          </div>

          {/* Department Administration (Mathumitha Mam) */}
          <div className="space-y-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 block">
              Department Administration:
            </span>
            <div
              onClick={() => handle1ClickLogin('admin')}
              className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                  <Shield className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 group-hover:text-blue-600">Mathumitha Mam</h4>
                  <p className="text-[11px] text-slate-500">IT Department HOD</p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-xs group-hover:bg-blue-600 transition-colors">
                HOD Portal →
              </span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
