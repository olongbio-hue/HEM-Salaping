import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useSchool } from '../context/SchoolContext';
import {
  Student,
  DailyClassAttendance,
  DisciplineCase,
  CounselingSession,
  AssistanceRecord,
  HemMeeting,
  ClassInfo
} from '../types';
import {
  getStudents,
  getAttendanceList,
  getDisciplineCases,
  getCounselingSessions,
  getAssistanceRecords,
  getClassesList,
  getHemMeetings
} from '../services/dataService';
import { evaluateAllStudentsRisk, StudentRiskAssessment } from '../services/dropoutEngine';
import {
  Users,
  AlertTriangle,
  TrendingUp,
  ArrowUpRight,
  Filter,
  CalendarDays,
  UserPlus,
  MoreVertical,
  Plus,
  Play,
  ArrowUp,
  Layers,
  Sparkles,
  Target,
  RotateCcw,
  ChevronRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  ReferenceLine
} from 'recharts';
import { SkeletonCard, SkeletonTable } from '../components/SkeletonLoader';
import { SchoolLogo } from '../components/SchoolLogo';
import defaultBannerImg from '../assets/images/salaping_student_banner_1791731561584.jpg';

const FORM_BAR_COLORS = ['#0ea5e9', '#7c3aed', '#34d399', '#ff3e6c', '#ffc107'];

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  disabled?: boolean;
  className?: string;
}

const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  disabled = false,
  className = ''
}) => {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (disabled || prefersReduced) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = currentRef.current;
    const diff = value - startValue;
    if (Math.abs(diff) < 0.001) {
      setDisplayValue(value);
      return;
    }

    const duration = 520;
    let frameId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + diff * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, disabled]);

  const formatted =
    decimals > 0 ? displayValue.toFixed(decimals) : Math.round(displayValue).toString();

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface GlassSpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  spotlight?: boolean;
  isDark?: boolean;
  onClick?: () => void;
}

const GlassSpotlightCard: React.FC<GlassSpotlightCardProps> = ({
  children,
  className = '',
  spotlight = false,
  isDark = true,
  onClick
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!spotlight || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    cardRef.current.style.setProperty('--mx', `${x}px`);
    cardRef.current.style.setProperty('--my', `${y}px`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      ref={cardRef}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onMouseMove={handleMouseMove}
      onClick={onClick}
      onKeyDown={onClick ? handleKeyDown : undefined}
      className={`relative overflow-hidden group ${className}`}
    >
      {spotlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-0"
          style={{
            background: isDark
              ? 'radial-gradient(380px circle at var(--mx, 50%) var(--my, 0%), rgba(56, 189, 248, 0.14), transparent 70%)'
              : 'radial-gradient(380px circle at var(--mx, 50%) var(--my, 0%), rgba(255, 255, 255, 0.65), transparent 70%)'
          }}
        />
      )}
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </div>
  );
};

export const Dashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const {
    school,
    rules,
    dashboardSettings,
    theme,
    dashboardStyle,
    setDashboardStyle,
    lowDataMode
  } = useSchool();
  const navigate = useNavigate();

  const isPremium = dashboardStyle === 'premium';
  const isGlassy = dashboardStyle === 'glassy' || isPremium;
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<DailyClassAttendance[]>([]);
  const [discipline, setDiscipline] = useState<DisciplineCase[]>([]);
  const [counseling, setCounseling] = useState<CounselingSession[]>([]);
  const [assistance, setAssistance] = useState<AssistanceRecord[]>([]);
  const [meetings, setMeetings] = useState<HemMeeting[]>([]);
  const [classesList, setClassesList] = useState<ClassInfo[]>([]);
  const [riskList, setRiskList] = useState<StudentRiskAssessment[]>([]);

  // Penapis skop utama
  const [filterTingkatan, setFilterTingkatan] = useState<string>('semua');
  const [filterKelas, setFilterKelas] = useState<string>('semua');

  // Kawalan Analitik Interaktif
  const [trendRange, setTrendRange] = useState<7 | 14 | 30>(14);
  const [showTargetLine, setShowTargetLine] = useState<boolean>(true);
  const [formMetric, setFormMetric] = useState<'peratus' | 'enrolmen'>('peratus');
  const [donutMode, setDonutMode] = useState<'terkini' | 'purata'>('terkini');
  const [classRankMode, setClassRankMode] = useState<'lowest' | 'highest'>('lowest');

  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);
        const [stList, atList, dpList, csList, asList, mtList, clsList] = await Promise.all([
          getStudents(),
          getAttendanceList(),
          getDisciplineCases(),
          getCounselingSessions(),
          getAssistanceRecords(),
          getHemMeetings(),
          getClassesList()
        ]);

        setStudents(stList);
        setAttendance(atList);
        setDiscipline(dpList);
        setCounseling(csList);
        setAssistance(asList);
        setMeetings(mtList);
        setClassesList(clsList);

        const evaluatedRisks = evaluateAllStudentsRisk(stList, atList, rules);
        setRiskList(evaluatedRisks);
      } catch (err) {
        console.error('Ralat memuatkan data dashboard:', err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [rules]);

  if (loading) {
    return (
      <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
        <SkeletonCard count={4} />
        <SkeletonTable rows={4} />
      </div>
    );
  }

  const isFiltered = filterTingkatan !== 'semua' || filterKelas !== 'semua';

  const relevantStudents = students.filter(s => {
    if (filterTingkatan !== 'semua' && s.tingkatan !== Number(filterTingkatan)) return false;
    if (filterKelas !== 'semua' && s.kelas !== filterKelas) return false;
    return true;
  });

  const relevantStudentIds = new Set(relevantStudents.map(s => s.id));
  const selectedClassObj =
    filterKelas !== 'semua'
      ? classesList.find(c => c.nama.toLowerCase() === filterKelas.toLowerCase())
      : undefined;

  const totalEnrolment = relevantStudents.length;
  const totalLelaki = relevantStudents.filter(s => s.jantina === 'lelaki').length;
  const totalPerempuan = relevantStudents.filter(s => s.jantina === 'perempuan').length;
  const totalHostel = relevantStudents.filter(s => s.penghuniAsrama).length;
  const totalAssistance = assistance.filter(a => relevantStudentIds.has(a.studentId)).length;

  const uniqueDates = Array.from(new Set(attendance.map(a => a.tarikh))).sort();
  const latestDate = uniqueDates[uniqueDates.length - 1] || new Date().toISOString().split('T')[0];
  const latestAttendanceRecords = attendance.filter(a => a.tarikh === latestDate);

  let todayPresent = 0;
  let todayTotal = 0;

  latestAttendanceRecords.forEach(rec => {
    const entries = Object.entries(rec.rekod || {});
    if (entries.length > 0) {
      entries.forEach(([stuId, item]) => {
        if (relevantStudentIds.has(stuId)) {
          todayTotal++;
          if (item.status === 'hadir' || item.status === 'lewat' || item.status === 'urusan_rasmi') {
            todayPresent++;
          }
        }
      });
    } else {
      const matchesForm = filterTingkatan === 'semua' || rec.tingkatan === Number(filterTingkatan);
      const matchesClass =
        filterKelas === 'semua' ||
        (selectedClassObj
          ? rec.kelasId === selectedClassObj.id
          : rec.kelasId.replace(/-/g, ' ').toLowerCase() === filterKelas.toLowerCase());
      if (matchesForm && matchesClass) {
        todayPresent += rec.jumlahHadir;
        todayTotal += rec.jumlahMurid;
      }
    }
  });

  const todayPercentage = todayTotal > 0 ? Number(((todayPresent / todayTotal) * 100).toFixed(1)) : 0;

  const criticalRiskStudents = riskList.filter(
    r =>
      (r.riskTier === 'amaran3' || r.riskTier === 'amaran2') &&
      (!isFiltered || relevantStudentIds.has(r.student.id))
  );
  const openDisciplineCases = discipline.filter(
    d => d.statusKes !== 'selesai' && (!isFiltered || relevantStudentIds.has(d.studentId))
  );
  const openCounselingCases = counseling.filter(
    c => c.status === 'aktif' && (!isFiltered || relevantStudentIds.has(c.studentId))
  );
  const pendingMeetingTasks = meetings.flatMap(m =>
    m.tindakanSusulan
      .filter(fu => fu.status !== 'selesai')
      .map(fu => ({ ...fu, bil: m.bilangan, tajuk: m.tajuk }))
  );

  // Trend Data dinamik 7 / 14 / 30 hari mengikut tapisan semasa
  const slicedDates = uniqueDates.slice(-trendRange);
  const trendData = slicedDates.map(d => {
    const dayRecords = attendance.filter(a => a.tarikh === d);
    let hadir = 0;
    let total = 0;

    dayRecords.forEach(r => {
      if (!isFiltered) {
        hadir += r.jumlahHadir;
        total += r.jumlahMurid;
      } else {
        const entries = Object.entries(r.rekod || {});
        if (entries.length > 0) {
          entries.forEach(([stuId, item]) => {
            if (relevantStudentIds.has(stuId)) {
              total++;
              if (item.status === 'hadir' || item.status === 'lewat' || item.status === 'urusan_rasmi') {
                hadir++;
              }
            }
          });
        } else {
          const matchesForm = filterTingkatan === 'semua' || r.tingkatan === Number(filterTingkatan);
          const matchesClass =
            filterKelas === 'semua' ||
            (selectedClassObj
              ? r.kelasId === selectedClassObj.id
              : r.kelasId.replace(/-/g, ' ').toLowerCase() === filterKelas.toLowerCase());
          if (matchesForm && matchesClass) {
            hadir += r.jumlahHadir;
            total += r.jumlahMurid;
          }
        }
      }
    });

    const peratus = total > 0 ? Number(((hadir / total) * 100).toFixed(1)) : 0;
    const parts = d.split('-');
    return {
      tarikh: `${parts[2]}/${parts[1]}`,
      tarikhPenuh: d,
      peratus,
      hadir,
      jumlah: total,
      sasaran: rules.sasaranKehadiranSekolah
    };
  });

  const safeTrendData =
    trendData.length > 0
      ? trendData
      : [
          {
            tarikh: 'Hari 1',
            tarikhPenuh: latestDate,
            peratus: 0,
            hadir: 0,
            jumlah: 0,
            sasaran: rules.sasaranKehadiranSekolah
          },
          {
            tarikh: 'Hari 2',
            tarikhPenuh: latestDate,
            peratus: 0,
            hadir: 0,
            jumlah: 0,
            sasaran: rules.sasaranKehadiranSekolah
          }
        ];

  const validTrendPoints = trendData.filter(d => d.jumlah > 0);
  const periodAverage =
    validTrendPoints.length > 0
      ? Number(
          (validTrendPoints.reduce((acc, item) => acc + item.peratus, 0) / validTrendPoints.length).toFixed(1)
        )
      : todayPercentage;
  const periodMax =
    validTrendPoints.length > 0 ? Math.max(...validTrendPoints.map(item => item.peratus)) : todayPercentage;
  const periodMin =
    validTrendPoints.length > 0 ? Math.min(...validTrendPoints.map(item => item.peratus)) : todayPercentage;

  // Prestasi Mengikut Tingkatan (1 - 5) dengan data jantina untuk mod Enrolmen
  const formStats = [1, 2, 3, 4, 5].map((t, idx) => {
    const tStudents = students.filter(s => s.tingkatan === t);
    const tAttendance = attendance.filter(a => a.tingkatan === t && a.tarikh === latestDate);
    let hadir = 0;
    let total = 0;
    tAttendance.forEach(a => {
      hadir += a.jumlahHadir;
      total += a.jumlahMurid;
    });
    const peratus = total > 0 ? Number(((hadir / total) * 100).toFixed(1)) : 0;
    return {
      tingkatanNum: t,
      tingkatan: `T${t}`,
      namaPenuh: `Tingkatan ${t}`,
      peratus,
      jumlah: tStudents.length,
      lelaki: tStudents.filter(s => s.jantina === 'lelaki').length,
      perempuan: tStudents.filter(s => s.jantina === 'perempuan').length,
      color: FORM_BAR_COLORS[idx]
    };
  });

  // Donut Chart Data (Terkini vs Purata Tempoh)
  const donutValue = donutMode === 'terkini' ? todayPercentage : periodAverage;
  const donutAbsent = Math.max(0, Number((100 - donutValue).toFixed(1)));
  const donutData = [
    { name: 'Hadir', value: donutValue > 0 ? donutValue : 0.1 },
    { name: 'Tidak Hadir', value: donutAbsent }
  ];

  // Senarai semua kelas tersedia (untuk padanan klik penapis kelas)
  const availableClasses = Array.from(
    new Set([
      ...classesList
        .filter(c => filterTingkatan === 'semua' || c.tingkatan === Number(filterTingkatan))
        .map(c => c.nama),
      ...students
        .filter(s => filterTingkatan === 'semua' || s.tingkatan === Number(filterTingkatan))
        .map(s => s.kelas)
    ])
  ).sort();

  // Analisis kedudukan kelas minggu terkini
  const classAvgMap = new Map<string, { totalHadir: number; totalMurid: number; tingkatan: number }>();
  const recentWeekDates = uniqueDates.slice(-5);
  attendance
    .filter(a => recentWeekDates.includes(a.tarikh))
    .filter(a => filterTingkatan === 'semua' || a.tingkatan === Number(filterTingkatan))
    .forEach(a => {
      const current = classAvgMap.get(a.kelasId) || {
        totalHadir: 0,
        totalMurid: 0,
        tingkatan: a.tingkatan
      };
      classAvgMap.set(a.kelasId, {
        totalHadir: current.totalHadir + a.jumlahHadir,
        totalMurid: current.totalMurid + a.jumlahMurid,
        tingkatan: a.tingkatan
      });
    });

  const rankedClasses = Array.from(classAvgMap.entries())
    .map(([kelasId, val]) => {
      const matchedClassInfo = classesList.find(c => c.id === kelasId);
      const fallbackTitle = kelasId
        .replace(/-/g, ' ')
        .replace(/\b\w/g, char => char.toUpperCase());
      const matchedStudentClass = students.find(
        s => s.kelas.toLowerCase() === (matchedClassInfo?.nama || fallbackTitle).toLowerCase()
      )?.kelas;
      const namaAsal = matchedClassInfo?.nama || matchedStudentClass || fallbackTitle;
      return {
        kelasId,
        namaAsal,
        kelasPaparan: namaAsal.toUpperCase(),
        peratus: val.totalMurid > 0 ? Number(((val.totalHadir / val.totalMurid) * 100).toFixed(1)) : 0
      };
    })
    .sort((a, b) => (classRankMode === 'lowest' ? a.peratus - b.peratus : b.peratus - a.peratus));

  // Surface tokens (Klasik | Glassy | Premium)
  const gridColor = isDark
    ? isGlassy
      ? 'rgba(255,255,255,0.08)'
      : '#2e3959'
    : isGlassy
      ? 'rgba(15,23,42,0.07)'
      : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark
      ? isGlassy
        ? 'rgba(15, 23, 42, 0.9)'
        : '#1c2337'
      : isGlassy
        ? 'rgba(255, 255, 255, 0.94)'
        : '#ffffff',
    borderColor: isDark ? 'rgba(255,255,255,0.16)' : '#e2e8f0',
    backdropFilter: isGlassy ? 'blur(14px)' : undefined,
    borderRadius: '14px',
    color: isDark ? '#f8fafc' : '#0f172a',
    fontSize: '12px',
    boxShadow: '0 12px 28px rgba(2, 6, 23, 0.25)'
  };

  const cardSurface = isPremium
    ? 'bg-white/70 dark:bg-[#131d35]/68 backdrop-blur-2xl border border-white/85 dark:border-white/16 shadow-[0_12px_36px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[0_14px_40px_rgba(2,6,23,0.52),inset_0_1px_0_rgba(255,255,255,0.16)]'
    : isGlassy
      ? 'bg-white/65 dark:bg-white/[0.06] backdrop-blur-xl border border-white/80 dark:border-white/15 shadow-[0_8px_30px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_10px_32px_rgba(2,6,23,0.45),inset_0_1px_0_rgba(255,255,255,0.14)]'
      : 'bg-white dark:bg-[#222b42] border border-slate-200 dark:border-white/5';

  const cardInteractive = isPremium
    ? `${cardSurface} hover:-translate-y-0.5 hover:bg-white/85 dark:hover:bg-[#192644]/80 hover:border-sky-400/60 dark:hover:border-sky-400/35 hover:shadow-[0_16px_40px_rgba(14,165,233,0.15)] transition-all duration-200`
    : isGlassy
      ? `${cardSurface} hover:bg-white/80 dark:hover:bg-white/[0.11] hover:border-sky-400/50 dark:hover:border-white/30 transition-all`
      : `${cardSurface} hover:border-[#0ea5e9]/40 transition-all`;

  const selectSurface = isGlassy
    ? 'border border-white/75 dark:border-white/15 bg-white/70 dark:bg-[#11192d]/75 backdrop-blur-md text-slate-800 dark:text-slate-100'
    : 'border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161e31] text-slate-800 dark:text-slate-100';

  const quickLinkClass = isGlassy
    ? 'px-2.5 py-1.5 rounded-lg bg-white/65 dark:bg-white/[0.07] hover:bg-white/90 dark:hover:bg-white/15 border border-white/75 dark:border-white/12 text-slate-700 dark:text-slate-200 font-semibold transition-all duration-200 whitespace-nowrap shrink-0'
    : 'px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#161e31] hover:bg-slate-200 dark:hover:bg-[#2a3654] text-slate-700 dark:text-slate-300 font-semibold transition-colors whitespace-nowrap shrink-0';

  const modulTeras = [
    {
      code: 'K',
      title: 'Kehadiran & Kelas',
      subtitle: `${todayPresent} / ${todayTotal || totalEnrolment} Rekod Hadir`,
      actionLabel: 'Rekod',
      badgeBg: 'bg-[#ffc107] text-slate-950',
      btnClass: 'bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-[#fef3c7] dark:text-amber-900',
      to: '/kehadiran'
    },
    {
      code: 'D',
      title: 'Disiplin & Buli',
      subtitle: `${openDisciplineCases.length} Kes Aktif Dipantau`,
      actionLabel: 'Semak',
      badgeBg: 'bg-[#ff3e6c] text-white',
      btnClass: 'bg-rose-100 text-rose-800 hover:bg-rose-200 dark:bg-[#ffe4e6] dark:text-rose-800',
      to: '/disiplin'
    },
    {
      code: 'B',
      title: 'Biasiswa & Bantuan',
      subtitle: `${totalAssistance} Murid Penerima`,
      actionLabel: 'Lihat',
      badgeBg: 'bg-[#34d399] text-slate-950',
      btnClass: 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200 dark:bg-[#d1fae5] dark:text-emerald-900',
      to: '/bantuan'
    },
    {
      code: 'A',
      title: 'Asrama & 3K',
      subtitle: `${totalHostel} Penghuni Asrama`,
      actionLabel: 'Urus',
      badgeBg: 'bg-[#0ea5e9] text-white',
      btnClass: 'bg-sky-100 text-sky-900 hover:bg-sky-200 dark:bg-[#e0f2fe] dark:text-sky-900',
      to: '/asrama'
    }
  ];

  const handleToggleFormFilter = (tingkatanNum: number) => {
    const str = String(tingkatanNum);
    setFilterTingkatan(prev => (prev === str ? 'semua' : str));
    setFilterKelas('semua');
  };

  const resetAllFilters = () => {
    setFilterTingkatan('semua');
    setFilterKelas('semua');
  };

  const enterTransition = (delay = 0) => ({
    duration: 0.36,
    delay,
    ease: [0.16, 1, 0.3, 1] as const
  });

  const styleOptions: { id: 'classic' | 'glassy' | 'premium'; label: string; icon?: React.ReactNode }[] = [
    { id: 'classic', label: 'Klasik' },
    { id: 'glassy', label: 'Glassy', icon: <Layers className="w-3 h-3 shrink-0" /> },
    { id: 'premium', label: 'Premium', icon: <Sparkles className="w-3 h-3 shrink-0" /> }
  ];

  return (
    <div className="p-3.5 sm:p-6 space-y-5 max-w-[1440px] mx-auto pb-24 lg:pb-8">
      {/* BARIS 1: Hero Banner Mint-Teal + Panel Tindakan Pantas Kanan */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={enterTransition(0)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Hero Banner */}
        <div
          className={`lg:col-span-8 xl:col-span-9 rounded-2xl text-white p-5 sm:p-7 relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-6 ${
            isPremium
              ? 'bg-gradient-to-br from-[#3cc8ab]/90 via-[#1f9e8f]/85 to-[#0284c7]/85 backdrop-blur-2xl border border-white/45 dark:border-white/25 shadow-[0_20px_50px_rgba(14,165,233,0.28),inset_0_1px_0_rgba(255,255,255,0.48)]'
              : isGlassy
                ? 'bg-gradient-to-br from-[#4bcbb1]/85 via-[#2eb197]/75 to-[#0ea5e9]/70 backdrop-blur-2xl border border-white/40 dark:border-white/25 shadow-[0_16px_40px_rgba(14,165,233,0.2),inset_0_1px_0_rgba(255,255,255,0.4)]'
                : 'bg-gradient-to-r from-[#4bcbb1] via-[#3bc0a6] to-[#2eb197] shadow-lg'
          }`}
        >
          {/* Dekorasi latar lembut */}
          <div className="absolute -right-12 -bottom-16 w-64 h-64 rounded-full bg-white/12 pointer-events-none" />
          <div className="absolute right-32 -top-12 w-36 h-36 rounded-full bg-white/12 pointer-events-none" />
          {isPremium && (
            <div
              className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/75 to-transparent pointer-events-none"
              aria-hidden="true"
            />
          )}

          <div className="relative z-10 space-y-4 flex-1 min-w-0">
            <div className="flex items-center gap-3.5 sm:gap-4">
              <div
                className={`p-1.5 sm:p-2 rounded-2xl bg-white/95 shadow-lg shrink-0 transition-transform duration-200 hover:scale-105 ${
                  isGlassy ? 'ring-2 ring-white/55' : 'border border-white/40'
                }`}
              >
                <SchoolLogo size="lg" className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight text-white leading-snug">
                  Selamat Bertugas, {currentUser?.nama || 'Warga Pendidik'}!
                </h1>
                <p className="text-xs sm:text-sm text-white/90 font-medium max-w-xl">
                  {school.nama} ({school.kodSekolah}) • Sesi {school.sesi} Tahun {school.tahunSemasa}. Sasaran kehadiran sekolah ditetapkan pada{' '}
                  <strong className="font-extrabold text-white tabular-nums">{rules.sasaranKehadiranSekolah}%</strong>.
                </p>
              </div>
            </div>

            {/* 2 Lencana Bulat Pink & Kuning */}
            <div className="flex flex-wrap items-center gap-5 pt-1">
              <button
                onClick={() => navigate('/murid')}
                className="flex items-center gap-3 group text-left transition-transform hover:translate-x-0.5"
              >
                <div
                  className={`w-11 h-11 rounded-full bg-[#ff3e6c] text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0 ${
                    isGlassy ? 'ring-2 ring-white/45' : ''
                  }`}
                >
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-medium text-white/85 block">Enrolmen Murid</span>
                  <span className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                    <AnimatedNumber value={totalEnrolment} suffix=" Aktif" disabled={lowDataMode} />
                  </span>
                </div>
              </button>

              <button
                onClick={() => navigate('/kehadiran')}
                className="flex items-center gap-3 group text-left transition-transform hover:translate-x-0.5"
              >
                <div
                  className={`w-11 h-11 rounded-full bg-[#ffc107] text-slate-900 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0 ${
                    isGlassy ? 'ring-2 ring-white/50' : ''
                  }`}
                >
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-medium text-white/85 block">Kehadiran Terkini</span>
                  <span className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                    <AnimatedNumber value={todayPercentage} decimals={1} suffix="%" disabled={lowDataMode} /> ({todayPresent})
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Ilustrasi Pelajar Kanan */}
          <div className="relative z-10 hidden sm:block shrink-0">
            <div
              className={`w-48 md:w-56 lg:w-64 h-36 md:h-40 rounded-2xl overflow-hidden shadow-xl bg-teal-900/20 transition-transform duration-300 hover:scale-[1.02] ${
                isGlassy ? 'border-2 border-white/50 ring-1 ring-white/30' : 'border-2 border-white/30'
              }`}
            >
              <img
                src={
                  dashboardSettings?.gambarBannerUrl &&
                  !dashboardSettings.gambarBannerUrl.startsWith('/src/assets/images/')
                    ? dashboardSettings.gambarBannerUrl
                    : defaultBannerImg || '/banner.jpg'
                }
                alt="Kecemerlangan Murid SMK Salaping"
                onError={e => {
                  const target = e.currentTarget;
                  if (defaultBannerImg && target.src !== defaultBannerImg) {
                    target.src = defaultBannerImg;
                  } else if (!target.src.endsWith('/banner.jpg')) {
                    target.src = '/banner.jpg';
                  }
                }}
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        </div>

        {/* Panel Tindakan Kanan */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col justify-between gap-3.5">
          <div className="text-center space-y-2.5">
            <h2 className="text-sm font-bold text-slate-800 dark:text-white leading-snug">
              Urus Rekod Kehadiran Harian?
            </h2>
            <button
              onClick={() => navigate('/kehadiran')}
              className={`w-full py-2.5 px-4 rounded-xl text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer whitespace-nowrap hover:-translate-y-0.5 active:translate-y-0 ${
                isGlassy
                  ? 'bg-[#0ea5e9]/90 hover:bg-[#0ea5e9] backdrop-blur-md border border-white/40 shadow-[0_10px_28px_rgba(14,165,233,0.36),inset_0_1px_0_rgba(255,255,255,0.4)]'
                  : 'bg-[#0ea5e9] hover:bg-[#0284c7] shadow-md shadow-sky-500/20'
              }`}
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Rekod Kehadiran Hari Ini</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 flex-1">
            {/* Kaunter 1: Risiko Cicir */}
            <GlassSpotlightCard
              spotlight={isPremium && !lowDataMode}
              isDark={isDark}
              onClick={() => navigate('/risiko-cicir')}
              className={`rounded-xl cursor-pointer flex flex-col text-center ${cardInteractive}`}
            >
              <div
                className={`w-full text-[11px] font-bold py-1.5 px-2 truncate ${
                  isGlassy
                    ? 'bg-sky-400/25 dark:bg-sky-400/20 text-sky-900 dark:text-sky-200 border-b border-white/40 dark:border-white/10 backdrop-blur-md'
                    : 'bg-[#bae6fd] dark:bg-[#bfe3ff] text-[#0369a1] dark:text-[#0c4a6e]'
                }`}
              >
                Risiko Cicir (1:3:7)
              </div>
              <div className="flex-1 flex items-center justify-center py-3 px-2">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  <AnimatedNumber value={criticalRiskStudents.length} disabled={lowDataMode} />
                </span>
              </div>
            </GlassSpotlightCard>

            {/* Kaunter 2: Kes Disiplin */}
            <GlassSpotlightCard
              spotlight={isPremium && !lowDataMode}
              isDark={isDark}
              onClick={() => navigate('/disiplin')}
              className={`rounded-xl cursor-pointer flex flex-col text-center ${cardInteractive}`}
            >
              <div
                className={`w-full text-[11px] font-bold py-1.5 px-2 truncate ${
                  isGlassy
                    ? 'bg-sky-400/25 dark:bg-sky-400/20 text-sky-900 dark:text-sky-200 border-b border-white/40 dark:border-white/10 backdrop-blur-md'
                    : 'bg-[#bae6fd] dark:bg-[#bfe3ff] text-[#0369a1] dark:text-[#0c4a6e]'
                }`}
              >
                Kes Disiplin Aktif
              </div>
              <div className="flex-1 flex items-center justify-center py-3 px-2">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  <AnimatedNumber value={openDisciplineCases.length} disabled={lowDataMode} />
                </span>
              </div>
            </GlassSpotlightCard>
          </div>
        </div>
      </motion.div>

      {/* Onboarding Banner bila pangkalan data murid kosong */}
      {students.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.04)}
          className={`p-4 sm:p-5 rounded-2xl border border-dashed border-sky-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isGlassy
              ? 'bg-sky-100/60 dark:bg-sky-500/10 backdrop-blur-xl'
              : 'bg-sky-50/70 dark:bg-[#222b42]'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0ea5e9] text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Pangkalan Data Murid Bersih (Sedia untuk Data Sebenar)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
                Mulakan kemasukan rekod murid sebenar SMK Salaping melalui pendaftaran senarai sekelas, muat naik Excel, atau penyegerakan dari idMe KPM / MOEIS.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => navigate('/murid')}
              className="px-4 py-2 bg-[#0ea5e9] hover:bg-[#0284c7] text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Daftar / Import Murid</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* Bar Tapis, Pintasan Pantas & Penukar Versi (Klasik | Glassy | Premium) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={enterTransition(0.06)}
        className={`px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 mr-1">
            <Filter className="w-3.5 h-3.5 text-[#0ea5e9]" />
            <span>Tapis:</span>
          </div>
          <select
            value={filterTingkatan}
            onChange={e => {
              setFilterTingkatan(e.target.value);
              setFilterKelas('semua');
            }}
            className={`rounded-xl px-2.5 py-1.5 font-medium focus:outline-hidden focus:border-[#0ea5e9] transition-colors ${selectSurface}`}
          >
            <option value="semua">Semua Tingkatan</option>
            <option value="1">Tingkatan 1</option>
            <option value="2">Tingkatan 2</option>
            <option value="3">Tingkatan 3</option>
            <option value="4">Tingkatan 4</option>
            <option value="5">Tingkatan 5</option>
          </select>

          <select
            value={filterKelas}
            onChange={e => setFilterKelas(e.target.value)}
            className={`rounded-xl px-2.5 py-1.5 font-medium focus:outline-hidden focus:border-[#0ea5e9] transition-colors ${selectSurface}`}
          >
            <option value="semua">Semua Kelas</option>
            {availableClasses.map(cls => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          {isFiltered && (
            <button
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-[#0ea5e9] hover:underline font-semibold whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Set Semula</span>
            </button>
          )}
        </div>

        {/* Pautan pantas + Penukar Versi Paparan (Klasik | Glassy | Premium) */}
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => navigate('/3k')} className={quickLinkClass}>
            Kesihatan &amp; 3K
          </button>
          <button onClick={() => navigate('/pengawas')} className={quickLinkClass}>
            Badan Pengawas
          </button>
          <button onClick={() => navigate('/program-mesyuarat')} className={quickLinkClass}>
            Takwim &amp; Mesyuarat
          </button>

          {/* Segmented Switcher: Klasik | Glassy | Premium */}
          <div
            className={`inline-flex items-center p-0.5 rounded-xl border ml-0 sm:ml-1 ${
              isGlassy
                ? 'bg-white/55 dark:bg-[#0f172a]/60 border-white/80 dark:border-white/15 backdrop-blur-md'
                : 'bg-slate-100 dark:bg-[#161e31] border-slate-200 dark:border-white/10'
            }`}
            role="group"
            aria-label="Pilih gaya paparan dashboard"
          >
            {styleOptions.map(opt => {
              const active = dashboardStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDashboardStyle(opt.id)}
                  className={`relative px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? opt.id === 'classic'
                        ? 'text-slate-900 dark:text-white'
                        : 'text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="dashboardStylePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={`absolute inset-0 rounded-lg ${
                        opt.id === 'premium'
                          ? 'bg-gradient-to-r from-[#0ea5e9] to-[#4bcbb1] shadow-sm shadow-sky-500/30'
                          : opt.id === 'glassy'
                            ? 'bg-[#0ea5e9] shadow-xs'
                            : 'bg-white dark:bg-[#2a3654] shadow-xs'
                      }`}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1">
                    {opt.icon}
                    <span>{opt.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Ringkasan Skop Terpilih (muncul licin apabila Tingkatan/Kelas ditapis) */}
      <AnimatePresence>
        {isFiltered && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className={`px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs ${
              isGlassy
                ? 'bg-sky-500/12 dark:bg-sky-500/15 backdrop-blur-xl border border-sky-400/40 dark:border-sky-400/25'
                : 'bg-sky-50 dark:bg-[#1b2740] border border-sky-200 dark:border-sky-500/25'
            }`}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-2.5 py-1 rounded-lg bg-[#0ea5e9] text-white font-bold whitespace-nowrap">
                Skop Aktif:{' '}
                {filterKelas !== 'semua'
                  ? filterKelas
                  : `Tingkatan ${filterTingkatan}`}
              </span>
              <span className="text-slate-700 dark:text-slate-200 font-semibold tabular-nums">
                {totalEnrolment} Murid ({totalLelaki}L / {totalPerempuan}P)
              </span>
              <span className="text-slate-400">•</span>
              <span className="text-slate-700 dark:text-slate-200 font-semibold tabular-nums">
                Kehadiran Terkini: <strong className="text-[#0ea5e9]">{todayPercentage}%</strong>
              </span>
              <span className="text-slate-400 hidden sm:inline">•</span>
              <span className="text-slate-700 dark:text-slate-200 font-semibold tabular-nums hidden sm:inline">
                Risiko Cicir: <strong className="text-[#ff3e6c]">{criticalRiskStudents.length}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate('/murid')}
                className="px-3 py-1.5 rounded-lg bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-800 dark:text-white font-bold transition-colors flex items-center gap-1 whitespace-nowrap"
              >
                <span>Senarai Murid</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={resetAllFilters}
                className="px-3 py-1.5 rounded-lg bg-slate-900/10 dark:bg-white/10 hover:bg-slate-900/15 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-semibold transition-colors whitespace-nowrap"
              >
                Papar Semua
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BARIS 2: 3 Kolum Utama (Modul Teras | Aktiviti Semasa + 2 Kad Warna | Intervensi Segera) */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={enterTransition(0.11)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Kolum Kiri: Modul Teras HEM */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Modul Teras HEM</h2>
            <button
              onClick={() => navigate('/murid')}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0ea5e9] transition-colors"
            >
              Semua Modul
            </button>
          </div>

          <div className="space-y-3">
            {modulTeras.map(mod => (
              <GlassSpotlightCard
                key={mod.code}
                spotlight={isPremium && !lowDataMode}
                isDark={isDark}
                onClick={() => navigate(mod.to)}
                className={`rounded-2xl p-3.5 cursor-pointer ${cardInteractive}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 transition-transform duration-200 group-hover:scale-105 ${mod.badgeBg}`}
                    >
                      {mod.code}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{mod.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {mod.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${mod.btnClass}`}>
                      {mod.actionLabel}
                    </span>
                    <MoreVertical className="w-4 h-4 text-slate-400 dark:text-slate-500 hidden sm:block" />
                  </div>
                </div>
              </GlassSpotlightCard>
            ))}
          </div>
        </div>

        {/* Kolum Tengah: Aktiviti Semasa (Carta Area Interaktif + Kad Kuning & Pink) */}
        <div className="lg:col-span-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Aktiviti Semasa</h2>

            {/* Kawalan Julat Masa 7H / 14H / 30H */}
            <div
              className={`inline-flex items-center p-0.5 rounded-lg border text-[11px] ${
                isGlassy
                  ? 'bg-white/55 dark:bg-white/[0.06] border-white/75 dark:border-white/12'
                  : 'bg-slate-100 dark:bg-[#161e31] border-slate-200 dark:border-white/10'
              }`}
            >
              {([7, 14, 30] as const).map(range => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setTrendRange(range)}
                  className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                    trendRange === range
                      ? 'bg-[#0ea5e9] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {range}H
                </button>
              ))}
            </div>
          </div>

          <GlassSpotlightCard
            spotlight={isPremium && !lowDataMode}
            isDark={isDark}
            className={`rounded-2xl p-4 flex-1 ${cardSurface}`}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Trend Kehadiran</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Prestasi {trendRange} hari berbanding sasaran {rules.sasaranKehadiranSekolah}%
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowTargetLine(prev => !prev)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    showTargetLine
                      ? 'bg-amber-500/15 border-amber-400/50 text-amber-600 dark:text-amber-300'
                      : 'bg-slate-100/70 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400'
                  }`}
                  title="Tunjuk atau sembunyi garisan sasaran KPM"
                >
                  <Target className="w-3 h-3" />
                  <span>Sasaran</span>
                </button>
                <button
                  onClick={() => navigate('/kehadiran')}
                  className="w-8 h-8 rounded-full bg-sky-50 dark:bg-white text-[#0ea5e9] flex items-center justify-center shrink-0 hover:scale-105 transition-transform shadow-xs"
                  title="Buka Rekod Kehadiran"
                >
                  <CalendarDays className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Statistik Ringkas Tempoh */}
            <div className="grid grid-cols-3 gap-2 py-1.5 px-2.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-100 dark:border-white/5 mb-2 text-center">
              <div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Purata</span>
                <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                  <AnimatedNumber value={periodAverage} decimals={1} suffix="%" disabled={lowDataMode} />
                </span>
              </div>
              <div className="border-x border-slate-200/70 dark:border-white/10">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Tertinggi</span>
                <span className="text-xs font-extrabold text-[#34d399] tabular-nums">
                  <AnimatedNumber value={periodMax} decimals={1} suffix="%" disabled={lowDataMode} />
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Terendah</span>
                <span className="text-xs font-extrabold text-[#ff3e6c] tabular-nums">
                  <AnimatedNumber value={periodMin} decimals={1} suffix="%" disabled={lowDataMode} />
                </span>
              </div>
            </div>

            <div className="h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={safeTrendData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hemAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.68} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="tarikh" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    formatter={(val: any, _name: any, props: any) => {
                      const row = props?.payload;
                      const detail = row?.jumlah ? ` (${row.hadir}/${row.jumlah} murid)` : '';
                      return [`${val}%${detail}`, 'Kehadiran'];
                    }}
                    contentStyle={tooltipStyle}
                  />
                  {showTargetLine && (
                    <ReferenceLine
                      y={rules.sasaranKehadiranSekolah}
                      stroke="#ffc107"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="peratus"
                    stroke="#0ea5e9"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#hemAreaFill)"
                    activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2, fill: '#0ea5e9' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassSpotlightCard>

          {/* 2 Kad KPI Warna Cerah (Kuning & Merah Jambu) */}
          <div className="grid grid-cols-2 gap-3.5">
            <button
              onClick={() => navigate('/kaunseling')}
              className={`rounded-2xl text-slate-950 p-4 text-left flex flex-col justify-between min-h-[116px] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                isGlassy
                  ? 'bg-[#ffc107]/88 hover:bg-[#ffc107]/96 backdrop-blur-xl border border-white/55 shadow-[0_12px_28px_rgba(255,193,7,0.24),inset_0_1px_0_rgba(255,255,255,0.55)]'
                  : 'bg-[#ffc107] hover:bg-[#f5b800] shadow-sm'
              }`}
            >
              <div>
                <div className="text-2xl font-extrabold tabular-nums leading-tight">
                  <AnimatedNumber value={openCounselingCases.length} suffix=" Sesi" disabled={lowDataMode} />
                </div>
                <div className="text-xs font-bold text-slate-900/85 mt-0.5">Kaunseling Aktif</div>
              </div>
              <div className="flex items-end justify-between gap-2 mt-3">
                <span className="text-[11px] font-semibold text-slate-900/75 leading-tight">
                  Bimbingan Berfokus
                </span>
                <span className="w-8 h-8 rounded-full bg-white text-amber-600 flex items-center justify-center shrink-0 shadow-xs">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </button>

            <button
              onClick={() => navigate('/program-mesyuarat')}
              className={`rounded-2xl text-white p-4 text-left flex flex-col justify-between min-h-[116px] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                isGlassy
                  ? 'bg-[#ff3e6c]/88 hover:bg-[#ff3e6c]/96 backdrop-blur-xl border border-white/35 shadow-[0_12px_28px_rgba(255,62,108,0.28),inset_0_1px_0_rgba(255,255,255,0.38)]'
                  : 'bg-[#ff3e6c] hover:bg-[#f02f5e] shadow-sm'
              }`}
            >
              <div>
                <div className="text-2xl font-extrabold tabular-nums leading-tight">
                  <AnimatedNumber value={pendingMeetingTasks.length} suffix=" Tugasan" disabled={lowDataMode} />
                </div>
                <div className="text-xs font-bold text-white/90 mt-0.5">Amanah Mesyuarat</div>
              </div>
              <div className="flex items-end justify-between gap-2 mt-3">
                <span className="text-[11px] font-medium text-white/80 leading-tight">
                  Susulan Jawatankuasa
                </span>
                <span className="w-8 h-8 rounded-full bg-white text-[#ff3e6c] flex items-center justify-center shrink-0 shadow-xs">
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Kolum Kanan: Intervensi Segera */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Intervensi Segera</h2>
            <button
              onClick={() => navigate('/risiko-cicir')}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0ea5e9] transition-colors"
            >
              Lihat Semua
            </button>
          </div>

          <div className="space-y-3">
            {criticalRiskStudents.length > 0 ? (
              criticalRiskStudents.slice(0, 4).map(risk => {
                const isCritical = risk.riskTier === 'amaran3';
                return (
                  <GlassSpotlightCard
                    key={risk.student.id}
                    spotlight={isPremium && !lowDataMode}
                    isDark={isDark}
                    onClick={() => navigate('/risiko-cicir')}
                    className={`rounded-2xl p-3.5 cursor-pointer ${cardInteractive}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 ${
                            isCritical
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}
                        >
                          {risk.student.nama.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {risk.student.nama}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {risk.student.kelas} • {risk.consecutiveAbsences}H Tidak Hadir
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1.5 rounded-lg hover:bg-[#0ea5e9] hover:text-white text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors shrink-0 ${
                          isGlassy ? 'bg-white/60 dark:bg-white/10 border border-white/60 dark:border-white/10' : 'bg-slate-100 dark:bg-[#13192b]'
                        }`}
                      >
                        Tindakan
                      </span>
                    </div>
                  </GlassSpotlightCard>
                );
              })
            ) : pendingMeetingTasks.length > 0 ? (
              pendingMeetingTasks.slice(0, 4).map(task => (
                <GlassSpotlightCard
                  key={task.id}
                  spotlight={isPremium && !lowDataMode}
                  isDark={isDark}
                  onClick={() => navigate('/program-mesyuarat')}
                  className={`rounded-2xl p-3.5 cursor-pointer ${cardInteractive}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 flex items-center justify-center font-extrabold text-xs shrink-0">
                        {task.namaTindakanOleh.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{task.perkara}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {task.namaTindakanOleh} • {task.tarikhAkhir}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1.5 rounded-lg text-slate-700 dark:text-slate-200 text-xs font-semibold shrink-0 ${
                        isGlassy ? 'bg-white/60 dark:bg-white/10 border border-white/60 dark:border-white/10' : 'bg-slate-100 dark:bg-[#13192b]'
                      }`}
                    >
                      Semak
                    </span>
                  </div>
                </GlassSpotlightCard>
              ))
            ) : (
              <div className={`rounded-2xl p-6 text-center space-y-2 ${cardSurface}`}>
                <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Tiada Kes Cicir Kritikal</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Semua murid berada di bawah ambang amaran ketidakhadiran semasa.
                </p>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* BARIS 3: 3 Kad Analitik & Carta Interaktif Bawah */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={enterTransition(0.17)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Carta 1: Prestasi Kehadiran & Enrolmen Tingkatan 1-5 (Klik untuk tapis) */}
        <GlassSpotlightCard
          spotlight={isPremium && !lowDataMode}
          isDark={isDark}
          className={`lg:col-span-5 rounded-2xl p-5 ${cardSurface}`}
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Prestasi Mengikut Tingkatan
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Klik mana-mana bar atau label tingkatan untuk menapis papan pemuka
                </p>
              </div>

              {/* Switcher % Hadir | Enrolmen */}
              <div
                className={`inline-flex items-center p-0.5 rounded-lg border text-[11px] ${
                  isGlassy
                    ? 'bg-white/55 dark:bg-white/[0.06] border-white/75 dark:border-white/12'
                    : 'bg-slate-100 dark:bg-[#161e31] border-slate-200 dark:border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setFormMetric('peratus')}
                  className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer whitespace-nowrap ${
                    formMetric === 'peratus'
                      ? 'bg-[#0ea5e9] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  % Hadir
                </button>
                <button
                  type="button"
                  onClick={() => setFormMetric('enrolmen')}
                  className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer whitespace-nowrap ${
                    formMetric === 'enrolmen'
                      ? 'bg-[#0ea5e9] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Enrolmen
                </button>
              </div>
            </div>

            {formMetric === 'peratus' ? (
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {formStats.map(f => {
                  const active = filterTingkatan === String(f.tingkatanNum);
                  return (
                    <button
                      key={f.tingkatan}
                      type="button"
                      onClick={() => handleToggleFormFilter(f.tingkatanNum)}
                      className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-sky-500/20 text-sky-700 dark:text-white ring-1 ring-[#0ea5e9]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: f.color }} />
                      <span>{f.namaPenuh}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4 mb-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0ea5e9]" />
                  <span>Murid Lelaki</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#ff3e6c]" />
                  <span>Murid Perempuan</span>
                </div>
              </div>
            )}
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={formStats} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="tingkatan" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={formMetric === 'peratus' ? [0, 100] : [0, 'auto']}
                  tick={{ fontSize: 10, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                  unit={formMetric === 'peratus' ? '%' : ''}
                />
                <Tooltip
                  formatter={(val: any, name: any) => {
                    if (formMetric === 'peratus') return [`${val}%`, 'Kehadiran'];
                    return [`${val} murid`, name === 'lelaki' ? 'Lelaki' : 'Perempuan'];
                  }}
                  contentStyle={tooltipStyle}
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                />
                {formMetric === 'peratus' ? (
                  <Bar
                    dataKey="peratus"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    className="cursor-pointer"
                    onClick={(_entry, index) => {
                      const target = formStats[index];
                      if (target) handleToggleFormFilter(target.tingkatanNum);
                    }}
                  >
                    {formStats.map((entry, index) => {
                      const dimmed =
                        filterTingkatan !== 'semua' && filterTingkatan !== String(entry.tingkatanNum);
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.color}
                          fillOpacity={dimmed ? 0.32 : 1}
                        />
                      );
                    })}
                  </Bar>
                ) : (
                  <>
                    <Bar
                      dataKey="lelaki"
                      fill="#0ea5e9"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={22}
                      className="cursor-pointer"
                      onClick={(_entry, index) => {
                        const target = formStats[index];
                        if (target) handleToggleFormFilter(target.tingkatanNum);
                      }}
                    />
                    <Bar
                      dataKey="perempuan"
                      fill="#ff3e6c"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={22}
                      className="cursor-pointer"
                      onClick={(_entry, index) => {
                        const target = formStats[index];
                        if (target) handleToggleFormFilter(target.tingkatanNum);
                      }}
                    />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassSpotlightCard>

        {/* Carta 2: Peratus Kehadiran Keseluruhan (Donut Interaktif: Terkini | Purata) */}
        <GlassSpotlightCard
          spotlight={isPremium && !lowDataMode}
          isDark={isDark}
          className={`lg:col-span-3 rounded-2xl p-5 ${cardSurface}`}
        >
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                Peratus Kehadiran
              </h3>
              <div
                className={`inline-flex items-center p-0.5 rounded-lg border text-[10px] shrink-0 ${
                  isGlassy
                    ? 'bg-white/55 dark:bg-white/[0.06] border-white/75 dark:border-white/12'
                    : 'bg-slate-100 dark:bg-[#161e31] border-slate-200 dark:border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setDonutMode('terkini')}
                  className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer whitespace-nowrap ${
                    donutMode === 'terkini'
                      ? 'bg-[#0ea5e9] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Terkini
                </button>
                <button
                  type="button"
                  onClick={() => setDonutMode('purata')}
                  className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer whitespace-nowrap ${
                    donutMode === 'purata'
                      ? 'bg-[#0ea5e9] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Purata
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Sasaran KPM: {rules.sasaranKehadiranSekolah}% •{' '}
              <span
                className={
                  donutValue >= rules.sasaranKehadiranSekolah
                    ? 'text-[#34d399] font-bold'
                    : 'text-[#ff3e6c] font-bold'
                }
              >
                {donutValue >= rules.sasaranKehadiranSekolah ? 'Mencapai Sasaran' : 'Di Bawah Sasaran'}
              </span>
            </p>
          </div>

          <div className="relative h-44 w-full flex items-center justify-center my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={70}
                  startAngle={90}
                  endAngle={-270}
                  dataKey="value"
                  stroke="none"
                >
                  <Cell fill="#0ea5e9" />
                  <Cell fill="#7c3aed" />
                </Pie>
                <Tooltip formatter={(val: any) => [`${val}%`, 'Peratus']} contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                <AnimatedNumber value={donutValue} decimals={1} suffix="%" disabled={lowDataMode} />
              </span>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {donutMode === 'terkini' ? 'Hadir Terkini' : `Purata ${trendRange}H`}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-white/10">
            <span className="text-slate-500 dark:text-slate-400">
              {donutMode === 'terkini' ? 'Jumlah Rekod:' : 'Tempoh Analisis:'}
            </span>
            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
              {donutMode === 'terkini'
                ? `${todayPresent} / ${todayTotal} murid`
                : `${validTrendPoints.length} hari direkod`}
            </span>
          </div>
        </GlassSpotlightCard>

        {/* Carta 3: Pemantauan Kelas & Enrolmen (Klik kelas untuk tapis terus) */}
        <GlassSpotlightCard
          spotlight={isPremium && !lowDataMode}
          isDark={isDark}
          className={`lg:col-span-4 rounded-2xl p-5 ${cardSurface}`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Pemantauan Kelas</h3>
              <div className="flex items-center gap-1.5">
                <div
                  className={`inline-flex items-center p-0.5 rounded-lg border text-[10px] ${
                    isGlassy
                      ? 'bg-white/55 dark:bg-white/[0.06] border-white/75 dark:border-white/12'
                      : 'bg-slate-100 dark:bg-[#161e31] border-slate-200 dark:border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setClassRankMode('lowest')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer whitespace-nowrap ${
                      classRankMode === 'lowest'
                        ? 'bg-[#ff3e6c] text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Terendah
                  </button>
                  <button
                    type="button"
                    onClick={() => setClassRankMode('highest')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer whitespace-nowrap ${
                      classRankMode === 'highest'
                        ? 'bg-[#34d399] text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Tertinggi
                  </button>
                </div>

                <button
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="w-7 h-7 rounded-lg bg-[#ffc107] text-slate-950 flex items-center justify-center shadow-xs hover:bg-[#f5b800] transition-colors cursor-pointer"
                  title="Kembali ke atas"
                  aria-label="Kembali ke atas"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-xs font-semibold text-[#0ea5e9] mt-1 tabular-nums">
              Enrolmen: {totalLelaki} Lelaki • {totalPerempuan} Perempuan
            </p>
          </div>

          <div className="h-24 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={safeTrendData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <Tooltip formatter={(val: any) => [`${val}%`, 'Kehadiran']} contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="peratus"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#ffffff', stroke: '#0ea5e9', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              <span>
                {classRankMode === 'lowest' ? 'Kelas Perlu Perhatian (Klik untuk tapis)' : 'Kelas Kehadiran Terbaik'}
              </span>
              <span>Kehadiran</span>
            </div>
            {rankedClasses.length > 0 ? (
              rankedClasses.slice(0, 4).map(cls => {
                const isSelected = filterKelas.toLowerCase() === cls.namaAsal.toLowerCase();
                return (
                  <button
                    key={cls.kelasId}
                    type="button"
                    onClick={() =>
                      setFilterKelas(prev =>
                        prev.toLowerCase() === cls.namaAsal.toLowerCase() ? 'semua' : cls.namaAsal
                      )
                    }
                    className={`w-full flex items-center justify-between text-xs px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/20 text-sky-700 dark:text-white ring-1 ring-[#0ea5e9]'
                        : 'hover:bg-slate-100/80 dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {cls.kelasPaparan}
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        cls.peratus < rules.sasaranKehadiranSekolah ? 'text-[#ff3e6c]' : 'text-[#34d399]'
                      }`}
                    >
                      {cls.peratus}%
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada rekod kehadiran mingguan direkodkan.
              </p>
            )}
          </div>
        </GlassSpotlightCard>
      </motion.div>
    </div>
  );
};
