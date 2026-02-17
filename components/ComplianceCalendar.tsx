
import React, { useState, useMemo } from 'react';
import { RegulationUpdate, ImpactLevel } from '../types';
import { 
  ChevronLeft, ChevronRight, CalendarDays, RefreshCw, 
  ArrowRight, LayoutGrid, List, Clock, AlertTriangle,
  Calendar as CalendarIcon, Filter
} from 'lucide-react';

type CalendarView = 'day' | 'week' | 'bi-weekly' | 'month' | 'quarter' | 'bi-yearly' | 'year';

interface ComplianceCalendarProps {
  regulations: RegulationUpdate[];
  onSelectEvent: (id: string) => void;
}

const ComplianceCalendar: React.FC<ComplianceCalendarProps> = ({ regulations, onSelectEvent }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>('month');

  const monthNames = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
  ];

  const dayNames = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  // --- Logic Helpers ---

  const getStartOfWeek = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
    return new Date(d.setDate(diff));
  };

  const addDays = (date: Date, days: number) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  };

  const formatDateKey = (date: Date) => {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.getDate() === today.getDate() && 
           date.getMonth() === today.getMonth() && 
           date.getFullYear() === today.getFullYear();
  };

  // --- Data Mapping ---

  const eventsByDate = useMemo(() => {
    const map: Record<string, RegulationUpdate[]> = {};
    regulations.filter(r => r.status === 'Analysé' && r.analysis?.deadline).forEach(reg => {
      const parts = reg.analysis!.deadline!.split('/');
      if (parts.length === 3) {
        const key = `${parseInt(parts[2])}-${parseInt(parts[1]) - 1}-${parseInt(parts[0])}`;
        if (!map[key]) map[key] = [];
        map[key].push(reg);
      }
    });
    return map;
  }, [regulations]);

  // --- Navigation ---

  const navigate = (direction: 'prev' | 'next') => {
    const amount = direction === 'next' ? 1 : -1;
    const newDate = new Date(currentDate);

    switch (view) {
      case 'day': newDate.setDate(newDate.getDate() + amount); break;
      case 'week': newDate.setDate(newDate.getDate() + (amount * 7)); break;
      case 'bi-weekly': newDate.setDate(newDate.getDate() + (amount * 14)); break;
      case 'month': newDate.setMonth(newDate.getMonth() + amount); break;
      case 'quarter': newDate.setMonth(newDate.getMonth() + (amount * 3)); break;
      case 'bi-yearly': newDate.setMonth(newDate.getMonth() + (amount * 6)); break;
      case 'year': newDate.setFullYear(newDate.getFullYear() + amount); break;
    }
    setCurrentDate(newDate);
  };

  // --- Render Components ---

  const EventBadge = ({ event }: { event: RegulationUpdate }) => {
    const isCritical = event.analysis?.impactLevel === ImpactLevel.CRITICAL;
    const isHigh = event.analysis?.impactLevel === ImpactLevel.HIGH;
    return (
      <button
        onClick={() => onSelectEvent(event.id)}
        className={`w-full text-left p-1.5 rounded-lg text-[9px] font-bold truncate transition-all flex items-center gap-1.5 border group/item shadow-sm ${
          isCritical ? 'bg-red-50 text-red-700 border-red-100 hover:bg-red-100' :
          isHigh ? 'bg-orange-50 text-orange-700 border-orange-100 hover:bg-orange-100' :
          'bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100'
        }`}
      >
        <div className={`w-1 h-1 rounded-full shrink-0 ${isCritical ? 'bg-red-600' : isHigh ? 'bg-orange-600' : 'bg-blue-600'}`}></div>
        <span className="truncate flex-1">{event.reference || 'DOSSIER'}</span>
        <ArrowRight size={10} className="opacity-0 group-hover/item:opacity-100" />
      </button>
    );
  };

  const MiniMonth = ({ year, month }: { year: number, month: number }) => {
    const days = new Date(year, month + 1, 0).getDate();
    const startDay = (new Date(year, month, 1).getDay() + 6) % 7;
    const items = [];
    for (let i = 0; i < startDay; i++) items.push(null);
    for (let i = 1; i <= days; i++) items.push(i);

    return (
      <div className="bg-slate-50/50 p-3 rounded-2xl border border-slate-100 flex flex-col h-full">
        <h4 className="text-[10px] font-black uppercase text-slate-400 mb-2 text-center tracking-widest">{monthNames[month]}</h4>
        <div className="grid grid-cols-7 gap-0.5 flex-1">
          {items.map((d, i) => {
            const hasEvents = d ? (eventsByDate[`${year}-${month}-${d}`]?.length || 0) > 0 : false;
            const critical = d ? eventsByDate[`${year}-${month}-${d}`]?.some(e => e.analysis?.impactLevel === ImpactLevel.CRITICAL) : false;
            return (
              <div key={i} className={`aspect-square rounded-[2px] flex items-center justify-center text-[7px] ${
                !d ? '' : 
                critical ? 'bg-red-500 text-white' : 
                hasEvents ? 'bg-blue-500 text-white' : 'bg-white text-slate-300'
              }`}>
                {d}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderView = () => {
    switch (view) {
      case 'day': {
        const key = formatDateKey(currentDate);
        const events = eventsByDate[key] || [];
        return (
          <div className="flex-1 p-8 flex flex-col items-center justify-center text-center">
             <div className={`w-20 h-20 rounded-3xl mb-6 flex items-center justify-center shadow-xl ${isToday(currentDate) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                <span className="text-3xl font-black">{currentDate.getDate()}</span>
             </div>
             <h3 className="text-2xl font-black text-slate-800 mb-8">
                {dayNames[(currentDate.getDay() + 6) % 7]} {currentDate.getDate()} {monthNames[currentDate.getMonth()]}
             </h3>
             <div className="w-full max-w-md space-y-3">
                {events.length > 0 ? events.map(e => <EventBadge key={e.id} event={e} />) : (
                  <div className="p-8 border-2 border-dashed border-slate-100 rounded-3xl text-slate-400 italic text-sm">
                    Aucune échéance pour ce jour.
                  </div>
                )}
             </div>
          </div>
        );
      }

      case 'week':
      case 'bi-weekly': {
        const daysToShow = view === 'week' ? 7 : 14;
        const start = getStartOfWeek(currentDate);
        const days = Array.from({ length: daysToShow }, (_, i) => addDays(start, i));
        return (
          <div className={`flex-1 grid ${view === 'week' ? 'grid-cols-7' : 'grid-cols-7 grid-rows-2'} min-h-0 overflow-auto`}>
            {days.map((date, i) => {
              const key = formatDateKey(date);
              const events = eventsByDate[key] || [];
              return (
                <div key={i} className={`p-3 border-r border-b border-slate-50 min-h-[150px] ${isToday(date) ? 'bg-blue-50/20' : ''}`}>
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-[10px] font-black uppercase text-slate-400">{dayNames[(date.getDay() + 6) % 7]}</span>
                    <span className={`text-xs font-black p-1 rounded-md ${isToday(date) ? 'bg-blue-600 text-white shadow-md' : 'text-slate-700'}`}>{date.getDate()}</span>
                  </div>
                  <div className="space-y-1.5">
                    {events.map(e => <EventBadge key={e.id} event={e} />)}
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'quarter':
      case 'bi-yearly':
      case 'year': {
        const monthsCount = view === 'quarter' ? 3 : view === 'bi-yearly' ? 6 : 12;
        const startMonth = view === 'quarter' ? Math.floor(currentDate.getMonth() / 3) * 3 : 
                           view === 'bi-yearly' ? Math.floor(currentDate.getMonth() / 6) * 6 : 0;
        return (
          <div className="flex-1 p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto">
             {Array.from({ length: monthsCount }, (_, i) => {
                const m = (startMonth + i) % 12;
                const y = currentDate.getFullYear() + Math.floor((startMonth + i) / 12);
                return <MiniMonth key={i} year={y} month={m} />;
             })}
          </div>
        );
      }

      default: { // Month View (Standard Grid)
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const totalDays = new Date(year, month + 1, 0).getDate();
        const startDay = (new Date(year, month, 1).getDay() + 6) % 7;
        const calendarDays = [];
        for (let i = 0; i < startDay; i++) calendarDays.push(null);
        for (let i = 1; i <= totalDays; i++) calendarDays.push(i);

        return (
          <div className="flex-1 flex flex-col">
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/30">
               {dayNames.map(d => <div key={d} className="p-3 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">{d}</div>)}
            </div>
            <div className="flex-1 grid grid-cols-7 auto-rows-fr min-h-0 overflow-y-auto">
               {calendarDays.map((d, i) => {
                 const date = d ? new Date(year, month, d) : null;
                 const key = date ? formatDateKey(date) : '';
                 const events = date ? eventsByDate[key] || [] : [];
                 return (
                   <div key={i} className={`p-2 border-r border-b border-slate-50 min-h-[100px] hover:bg-slate-50/50 transition-colors ${!d ? 'bg-slate-50/20' : ''}`}>
                      {d && (
                        <>
                          <span className={`text-[10px] font-black ${isToday(date!) ? 'w-6 h-6 bg-blue-600 text-white flex items-center justify-center rounded-lg shadow-md' : 'text-slate-400'}`}>{d}</span>
                          <div className="mt-2 space-y-1">
                            {events.map(e => <EventBadge key={e.id} event={e} />)}
                          </div>
                        </>
                      )}
                   </div>
                 );
               })}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      {/* Header with View Switcher */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <CalendarDays className="text-blue-600" size={28} />
            Calendrier Expert
          </h2>
          <p className="text-slate-500 text-sm mt-1 font-medium">Vue temporelle des échéances de conformité.</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
           <div className="flex bg-slate-100 p-1 rounded-xl">
              {[
                { id: 'day', l: 'Jour' },
                { id: 'week', l: 'Semaine' },
                { id: 'bi-weekly', l: 'Bi-hebdo' },
                { id: 'month', l: 'Mois' },
                { id: 'quarter', l: 'Trimestre' },
                { id: 'bi-yearly', l: 'Semestre' },
                { id: 'year', l: 'Année' }
              ].map(v => (
                <button
                  key={v.id}
                  onClick={() => setView(v.id as CalendarView)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-tight transition-all ${
                    view === v.id ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {v.l}
                </button>
              ))}
           </div>
           
           <div className="h-6 w-px bg-slate-200 hidden md:block"></div>

           <div className="flex items-center gap-2">
              <button onClick={() => navigate('prev')} className="p-2 hover:bg-slate-100 rounded-xl text-slate-500 transition-colors"><ChevronLeft size={18}/></button>
              <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1.5 text-[10px] font-black uppercase text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-blue-100">Aujourd'hui</button>
              <button onClick={() => navigate('next')} className="p-2 hover:bg-slate-100 rounded-xl text-slate-500 transition-colors"><ChevronRight size={18}/></button>
           </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 bg-white rounded-[2.5rem] border border-slate-200 shadow-xl overflow-hidden flex flex-col animate-in fade-in duration-500">
        {/* Navigation Info Bar */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
           <div className="flex items-center gap-4">
              <div className="p-2.5 bg-white rounded-2xl shadow-sm border border-slate-200 text-blue-600">
                 <CalendarIcon size={20} />
              </div>
              <h3 className="text-xl font-black text-slate-800 tracking-tight">
                {view === 'day' ? `${dayNames[(currentDate.getDay() + 6) % 7]} ${currentDate.getDate()} ${monthNames[currentDate.getMonth()]}` :
                 view === 'year' ? currentDate.getFullYear() :
                 `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`}
              </h3>
           </div>

           <div className="hidden md:flex gap-6 items-center">
              <div className="flex gap-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-sm shadow-red-200"></div> Critique</div>
                <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-200"></div> Planifié</div>
              </div>
              <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100">
                <RefreshCw size={14} /> Synchronisation
              </button>
           </div>
        </div>

        {/* Dynamic Grid Rendering */}
        {renderView()}
      </div>

      {/* Legend Footer for Mobile */}
      <div className="md:hidden flex justify-center gap-4 text-[9px] font-black text-slate-400 uppercase tracking-tighter bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-red-500"></div> Critique</div>
          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-500"></div> Normal</div>
      </div>
    </div>
  );
};

export default ComplianceCalendar;
