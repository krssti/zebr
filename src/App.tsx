import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Sprout, LayoutDashboard, Map, LandPlot, Search, Bot, ShieldCheck, CalendarDays, Wallet, ReceiptText, AlertTriangle, FolderOpen, Settings, Menu, Bell, Plus, ChevronRight, Clock3, Leaf, Activity, X, Sparkles, CheckCircle2, Command, FileText } from 'lucide-react';
import { agents, parcels, tasks } from './data/demo';

const nav = [
  ['Обзор', LayoutDashboard], ['Карта и геоданные', Map], ['Земельный портфель', LandPlot],
  ['Поиск участков и торги', Search], ['Агенты и отделы', Bot], ['Безопасность и аудит', ShieldCheck],
  ['Состояние и агрономия', Leaf], ['Задачи и календарь', CalendarDays], ['Финансы и платежи', Wallet],
  ['Налоги', ReceiptText], ['Риски', AlertTriangle], ['Документы', FolderOpen], ['Настройки', Settings]
] as const;

export default function App() {
  const [page, setPage] = useState('Обзор');
  const [mobile, setMobile] = useState(false);
  const [compact, setCompact] = useState(true);
  const [search, setSearch] = useState('');
  const [showTask, setShowTask] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [taskList, setTaskList] = useState(tasks);
  const filteredTasks = useMemo(() => taskList.filter(t => (t.title + t.owner + t.parcel).toLowerCase().includes(search.toLowerCase())), [taskList, search]);
  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    setTaskList(current => [{ id: 'T-' + String(current.length + 1).padStart(3, '0'), title: newTask.trim(), parcel: 'Не назначен', owner: 'Ожидает распределения', status: 'Принята', eta: 'Срок не задан' }, ...current]);
    setNewTask('');
    setShowTask(false);
    setPage('Задачи и календарь');
  };
  const changePage = (label: string) => { setPage(label); setMobile(false); setSearch(''); };
  return <div className={compact ? 'shell compact' : 'shell comfortable'}>
    {mobile && <button className="scrim" aria-label="Закрыть меню" onClick={() => setMobile(false)} />}
    <aside className={mobile ? 'sidebar open' : 'sidebar'}>
      <div className="brand">
        <div className="brandmark"><Sprout size={24}/><span className="brand-spark">✳</span></div>
        <div><b>AgroKossti</b><small>LAND • FIELD • INTELLIGENCE</small></div>
        <button className="close" onClick={() => setMobile(false)} aria-label="Закрыть"><X size={19}/></button>
      </div>
      <div className="workspace-label">ЛИЧНОЕ ПРОСТРАНСТВО <span>01</span></div>
      <nav>{nav.map(([label, Icon], i) => <button key={label} className={page === label ? 'navitem active' : 'navitem'} onClick={() => changePage(label)}>
        <Icon size={17}/><span>{label}</span>{label === 'Безопасность и аудит' && <i className="nav-dot"/>}
        {i === 0 && <small className="nav-key">⌘1</small>}
      </button>)}</nav>
      <div className="sidebar-bottom">
        <div className="sidebar-ornament"><span>✳</span><span>❧</span><span>✳</span></div>
        <div className="secure"><ShieldCheck size={17}/><div><b>Демо-контур</b><small>Внешние подключения выключены</small></div><i/></div>
        <div className="profile"><div className="avatar">AK</div><div><b>Владелец</b><small>Личный аккаунт · макет</small></div><Settings size={15}/></div>
      </div>
    </aside>

    <main className="main">
      <header>
        <div className="header-left"><button className="hamb" onClick={() => setMobile(true)} aria-label="Открыть меню"><Menu/></button><div className="crumb"><span>AgroKossti</span><ChevronRight size={14}/><b>{page}</b></div></div>
        <div className="head-actions">
          <label className="searchbox"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Найти в системе…"/><kbd>⌘ K</kbd></label>
          <button className="density" onClick={() => setCompact(v => !v)} title="Переключить плотность">{compact ? 'Компактно' : 'Комфортно'}</button>
          <span className="live"><i/> DEMO</span><button className="iconbtn" title="Уведомления"><Bell size={18}/><i/></button><div className="avatar small">AK</div>
        </div>
      </header>

      <div className="content">
        <div className="pagehead">
          <div><div className="eyebrow"><span className="eyebrow-mark">✳</span> ЗЕМЕЛЬНЫЕ АКТИВЫ <span className="eyebrow-slash">/</span> УПРАВЛЕНИЕ</div><h1>{page}</h1><p>Земля, процессы и команда — в одном рабочем пространстве.</p></div>
          <button className="primary" onClick={() => setShowTask(true)}><Plus size={16}/> Новая задача</button>
        </div>

        <div className="notice"><div className="notice-icon"><ShieldCheck size={18}/></div><div><b>Приватный демонстрационный контур</b><p>Только синтетические данные. Документы и реальные сведения не загружаются.</p></div><span className="demo-pill">DEMO ONLY</span></div>

        {page === 'Обзор' ? <>
          <div className="metrics">
            <Metric label="Участки в портфеле" value="02" note="Демо-объекты" icon={<LandPlot/>} trend="портфель"/>
            <Metric label="Общая площадь" value="4,2 га" note="Синтетические данные" icon={<Map/>} trend="площадь"/>
            <Metric label="Задачи в работе" value={String(taskList.filter(t => t.status === 'В работе').length).padStart(2,'0')} note="Текущая нагрузка" icon={<Activity/>} trend="процессы"/>
            <Metric label="Контрольные точки" value="04" note="Требуют сверки" icon={<ShieldCheck/>} trend="контроль"/>
          </div>
          <div className="twocol">
            <section className="panel">
              <div className="panelhead"><div><div className="section-kicker">АКТИВЫ <span>01—02</span></div><h2>Земельный портфель</h2><p>Состояние и ответственные управляющие</p></div><button className="textbtn" onClick={() => changePage('Земельный портфель')}>Все участки <ChevronRight size={14}/></button></div>
              {parcels.map((p, i) => <div className="parcel" key={p.id}><div className="fieldthumb"><div className="field-lines"/><Sprout size={19}/><span>0{i+1}</span></div><div className="grow"><b>{p.name}</b><small>{p.id} · {p.area} га</small><small className="subtle">{p.manager}</small></div><span className="status amber">{p.health}</span><ChevronRight size={15} className="row-chevron"/></div>)}
              <button className="add-inline" onClick={() => changePage('Земельный портфель')}><Plus size={14}/> Открыть реестр участков</button>
            </section>
            <section className="panel">
              <div className="panelhead"><div><div className="section-kicker">WORKFLOW <span>03 АКТИВНЫЕ</span></div><h2>Контроль задач</h2><p>Принятие, сроки и проверка результата</p></div><button className="textbtn" onClick={() => changePage('Задачи и календарь')}>Календарь <ChevronRight size={14}/></button></div>
              {filteredTasks.slice(0,4).map(t => <div className="task" key={t.id}><div className="taskstate"><Clock3 size={15}/></div><div className="grow"><b>{t.title}</b><small>{t.owner}</small></div><div className="taskmeta"><span className="status blue">{t.status}</span><small>{t.eta}</small></div></div>)}
              {filteredTasks.length === 0 && <p className="no-results">Ничего не найдено по запросу.</p>}
              <button className="add-inline" onClick={() => setShowTask(true)}><Plus size={14}/> Добавить задачу</button>
            </section>
          </div>
          <div className="twocol lower">
            <section className="panel">
              <div className="panelhead"><div><div className="section-kicker">КОМАНДА <span>BOUNDed</span></div><h2>Агенты и контроль качества</h2><p>Распределение ответственности</p></div><button className="textbtn" onClick={() => changePage('Агенты и отделы')}>Команда <ChevronRight size={14}/></button></div>
              {agents.slice(0,4).map(a => <div className="agentrow" key={a.name}><div className="agentavatar"><Bot size={16}/></div><div className="grow"><b>{a.name}</b><small>{a.role}</small></div><span className="status green">{a.state}</span></div>)}
            </section>
            <section className="field-panel">
              <div className="field-panel-top"><span className="section-kicker">FIELD NOTES / 001</span><span className="field-stamp">✳</span></div>
              <div className="field-art"><div className="stem stem-one"><i/><i/><i/></div><div className="stem stem-two"><i/><i/><i/><i/></div><div className="sun-disc"/></div>
              <div className="field-copy"><div className="eyebrow">ПОЛЕВОЙ МОНИТОРИНГ</div><h2>Состояние земли — в динамике</h2><p>Фото, видео, почва, спутниковые наблюдения и отчёты будут собраны в историю каждого участка.</p><span className="status muted">Источники пока не подключены</span></div>
              <div className="leopard-mark">AGROKOSSTI · CULTIVATE WITH CARE</div>
            </section>
          </div>
        </> : <section className="panel detailpage">
          <div className="panelhead"><div><div className="section-kicker">WORKSPACE / MODULE</div><h2>{page}</h2><p>Рабочий модуль и его структура.</p></div><span className="demo-pill">DEMO</span></div>
          {page === 'Агенты и отделы' ? agents.map(a => <div className="agentrow" key={a.name}><div className="agentavatar"><Bot size={16}/></div><div className="grow"><b>{a.name}</b><small>{a.role} · {a.team}</small></div><span className="status green">{a.state}</span></div>) :
          page === 'Задачи и календарь' ? filteredTasks.map(t => <div className="task" key={t.id}><div className="taskstate"><Clock3 size={15}/></div><div className="grow"><b>{t.title}</b><small>{t.owner} · {t.parcel}</small></div><div className="taskmeta"><span className="status blue">{t.status}</span><small>{t.eta}</small></div></div>) :
          page === 'Земельный портфель' ? parcels.map(p => <div className="parcel" key={p.id}><div className="fieldthumb"><Sprout size={19}/></div><div className="grow"><b>{p.name}</b><small>{p.id} · {p.area} га · {p.manager}</small></div><span className="status amber">{p.health}</span></div>) :
          <div className="empty"><div className="emptyicon"><Sprout/></div><h3>Модуль подготовлен к разработке</h3><p>Здесь появятся реестр, фильтры, история событий и инструменты выбранного направления. Сейчас нет подключённых источников и рабочих данных.</p><span className="status muted">Нет внешних подключений</span></div>}
        </section>}
        <footer><span>AgroKossti <b>✳</b> Личная система управления земельными активами</span><span>v0.2 · PRIVATE DEMO</span></footer>
      </div>
    </main>

    {showTask && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowTask(false); }}><form className="task-modal" onSubmit={addTask}><div className="modal-top"><div><span className="section-kicker">WORKFLOW / NEW</span><h2>Новая задача</h2></div><button type="button" className="iconbtn" onClick={() => setShowTask(false)}><X size={18}/></button></div><label>Что необходимо сделать?<input autoFocus value={newTask} onChange={e => setNewTask(e.target.value)} placeholder="Например, проверить документы участка" /></label><p className="modal-note"><Sparkles size={14}/> После создания задача появится в списке как «Принята». Исполнитель и срок пока не назначаются автоматически.</p><div className="modal-actions"><button type="button" className="secondary" onClick={() => setShowTask(false)}>Отмена</button><button type="submit" className="primary" disabled={!newTask.trim()}><Plus size={15}/> Создать задачу</button></div></form></div>}
  </div>;
}

function Metric({ label, value, note, icon, trend }: { label: string; value: string; note: string; icon: ReactNode; trend: string }) {
  return <div className="metric"><div className="metric-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><div className="metric-foot"><small>{note}</small><span>{trend}</span></div></div>;
}